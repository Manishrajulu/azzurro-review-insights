"""
Booking.com Review Scraper

Approach: Use Playwright with stealth evasions to load the hotel page and
trigger CloudFlare's challenge. Once the challenge passes and the page JS
executes, we intercept the GraphQL request to Booking.com's internal
review API (dml/graphql). We capture the request URL, headers, and body,
then replay it to extract review data.

This avoids CloudFlare's bot detection because the GraphQL request is made
within the same browser session that passed the CloudFlare challenge.
"""
import asyncio
import hashlib
import json
import os
import sys
import time
from datetime import datetime
from pathlib import Path

from playwright.async_api import async_playwright
from playwright_stealth import Stealth


# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
PROPERTIES = [
    {
        "slug": "olympic-paddington",
        "url": "https://www.booking.com/hotel/au/olympic-paddington.html",
    },
    {
        "slug": "potts-point",
        "url": "https://www.booking.com/hotel/au/venus-potts-point-sydney.html",
    },
    {
        "slug": "central-sydney",
        "url": "https://www.booking.com/hotel/au/venus-surry-hills.html",
    },
    {
        "slug": "darling-harbour",
        "url": "https://www.booking.com/hotel/au/chateau-de-venus.html",
    },
]

OUTPUT_DIR = Path(__file__).parent.parent / "data" / "raw"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

REVIEWS_PER_PAGE = 20
MAX_RETRIES = 3
PAGE_LOAD_WAIT = 5  # seconds
CHALLENGE_WAIT = 8  # seconds after clicking reviews link


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def compute_hash(slug: str, reviewer: str, date: str, text: str) -> str:
    """Deterministic dedup hash."""
    key = f"{slug}|{reviewer}|{date}|{text[:50]}"
    return hashlib.sha256(key.encode()).hexdigest()


def unix_to_date(unix_ts: int) -> str:
    """Convert Unix timestamp to YYYY-MM-DD."""
    return datetime.utcfromtimestamp(unix_ts).strftime("%Y-%m-%d")


def rating_to_sentiment(rating: float) -> str:
    """Booking.com uses 0-10 scale."""
    if rating is None:
        return ""
    if rating >= 7:
        return "positive"
    if rating <= 4:
        return "negative"
    return "neutral"


def extract_review_text(review_card: dict) -> str:
    """Combine positive and negative review text."""
    td = review_card.get("textDetails", {}) or {}
    pos = td.get("positiveText") or ""
    neg = td.get("negativeText") or ""
    return (pos + " " + neg).strip()


def extract_reviewer_name(review_card: dict) -> str:
    """Get reviewer name or 'Anonymous'."""
    gd = review_card.get("guestDetails", {}) or {}
    if gd.get("anonymous", True):
        return "Anonymous"
    return gd.get("username") or "Anonymous"


# ---------------------------------------------------------------------------
# Scraper
# ---------------------------------------------------------------------------
async def scrape_hotel(slug: str, url: str, stealth: Stealth) -> list[dict]:
    """Scrape all reviews for one hotel using the GraphQL interception method."""

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/126.0.0.0 Safari/537.36"
            ),
            viewport={"width": 1920, "height": 1080},
            locale="en-US",
        )
        page = await context.new_page()
        await stealth.apply_stealth_async(page)

        captured_request = {}

        def on_request(request):
            if "dml/graphql" in request.url and "ReviewList" in (request.post_data or ""):
                pd = request.post_data
                body = pd.decode() if isinstance(pd, bytes) else pd
                captured_request["body"] = body
                captured_request["url"] = request.url

        page.on("request", on_request)

        # 1. Navigate to the hotel page
        print(f"  Navigating to {url}...")
        try:
            await page.goto(url, wait_until="load", timeout=30000)
        except Exception as e:
            print(f"  Navigation error: {e}")
            await browser.close()
            return []

        await asyncio.sleep(PAGE_LOAD_WAIT)

        # 2. Click to the reviews section to trigger the review GraphQL query
        try:
            reviews_link = page.locator("a[href='#blockdisplay4']")
            if await reviews_link.count() > 0:
                await reviews_link.first.click()
                print(f"  Clicked reviews link, waiting {CHALLENGE_WAIT}s...")
                await asyncio.sleep(CHALLENGE_WAIT)
            else:
                # Reviews section may be below fold — just scroll
                await page.evaluate("window.scrollBy(0, 800)")
                await asyncio.sleep(2)
        except Exception as e:
            print(f"  Could not click reviews link: {e}")

        if not captured_request.get("body"):
            print(f"  WARNING: ReviewList GraphQL request not captured for {slug}")
            await browser.close()
            return []

        # 3. Replay the GraphQL request to get review data
        all_reviews = []
        skip = 0

        while True:
            # Modify skip/limit in the request body
            body_json = json.loads(captured_request["body"])
            body_json["variables"]["input"]["skip"] = skip
            body_json["variables"]["input"]["limit"] = REVIEWS_PER_PAGE
            modified_body = json.dumps(body_json)

            try:
                resp = await page.request.post(
                    captured_request["url"],
                    headers={"Content-Type": "application/json"},
                    data=modified_body,
                    timeout=15000,
                )
            except Exception as e:
                print(f"  GraphQL request failed at skip={skip}: {e}")
                break

            if resp.status != 200:
                print(f"  GraphQL returned status {resp.status} at skip={skip}")
                break

            try:
                data = await resp.json()
            except Exception:
                print(f"  Could not parse JSON response at skip={skip}")
                break

            rlf = data.get("data", {}).get("reviewListFrontend", {})
            review_cards = rlf.get("reviewCard") or []
            total_count = rlf.get("reviewsCount", 0)

            if not review_cards:
                break

            for card in review_cards:
                reviewer = extract_reviewer_name(card)
                rating = card.get("reviewScore")
                review_text = extract_review_text(card)
                date_ts = card.get("reviewedDate")
                date_str = unix_to_date(date_ts) if date_ts else ""

                all_reviews.append({
                    "slug": slug,
                    "reviewer_name": reviewer,
                    "rating": rating,
                    "review_text": review_text,
                    "review_date": date_str,
                    "raw_hash": compute_hash(slug, reviewer, date_str, review_text),
                })

            print(f"  Got {len(review_cards)} reviews (skip={skip}, total so far: {len(all_reviews)})")

            if len(all_reviews) >= total_count:
                break

            skip += REVIEWS_PER_PAGE

            # Be polite
            await asyncio.sleep(1.5)

        await browser.close()
        return all_reviews


async def scrape_all() -> dict[str, list[dict]]:
    """Scrape all 4 properties."""
    stealth = Stealth(
        webgl_vendor=True,
        navigator_webdriver=True,
        chrome_load_times=True,
        navigator_hardware_concurrency=True,
        navigator_permissions=True,
    )

    results = {}
    for props in PROPERTIES:
        slug = props["slug"]
        url = props["url"]
        print(f"\nScraping {slug}...")

        for attempt in range(1, MAX_RETRIES + 1):
            print(f"  Attempt {attempt}/{MAX_RETRIES}")
            reviews = await scrape_hotel(slug, url, stealth)
            if reviews:
                results[slug] = reviews
                print(f"  SUCCESS: {len(reviews)} reviews collected for {slug}")
                break
            elif attempt < MAX_RETRIES:
                wait = attempt * 5
                print(f"  Retrying in {wait}s...")
                await asyncio.sleep(wait)
            else:
                print(f"  FAILED: no reviews after {MAX_RETRIES} attempts")
                results[slug] = []

        # Delay between hotels
        if PROPERTIES.index(props) < len(PROPERTIES) - 1:
            print("  Waiting 3s before next hotel...")
            await asyncio.sleep(3)

    return results


def write_output(results: dict[str, list[dict]]):
    """Write deduped reviews to JSON files."""
    for slug, reviews in results.items():
        out_path = OUTPUT_DIR / f"{slug}.json"

        # Load existing so we can merge
        existing = []
        if out_path.exists():
            with open(out_path, "r", encoding="utf-8") as f:
                existing = json.load(f)

        existing_hashes = {r["raw_hash"] for r in existing}
        new_reviews = [r for r in reviews if r["raw_hash"] not in existing_hashes]

        merged = existing + new_reviews

        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(merged, f, ensure_ascii=False, indent=2)

        print(f"  Wrote {len(merged)} total reviews to {out_path} ({len(new_reviews)} new)")


def main():
    print(f"Booking.com Review Scraper — {datetime.now().isoformat()}")
    print(f"Output directory: {OUTPUT_DIR}")
    print(f"Properties: {[p['slug'] for p in PROPERTIES]}")

    results = asyncio.run(scrape_all())

    total = sum(len(v) for v in results.values())
    print(f"\n{'='*60}")
    print(f"Scraping complete. Total reviews collected: {total}")
    for slug, reviews in results.items():
        print(f"  {slug}: {len(reviews)} reviews")

    write_output(results)
    print("\nDone.")


if __name__ == "__main__":
    main()
