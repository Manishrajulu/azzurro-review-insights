"""
Django management command: import_reviews

Reads scraped JSON files from data/raw/, classifies sentiment and topics,
then inserts into the Review table using raw_hash for deduplication.

Run: python manage.py import_reviews
"""
import hashlib
import json
import os
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from reviews.models import Property, Review


# ---------------------------------------------------------------------------
# Topic classification — keyword dictionary
# ---------------------------------------------------------------------------
TOPIC_KEYWORDS = {
    "cleanliness": [
        "dirty", "dust", "smell", "stain", "unclean", "clean",
        "tidy", "spotless", "grimy", "filthy", "grime", "mess",
    ],
    "check-in": [
        "check-in", "checkin", "front desk", "reception wait",
        "arrival", "late check-in", "early check-in", "express check",
    ],
    "staff": [
        "staff", "receptionist", "rude", "friendly", "helpful",
        "manager", "team", "service", "host", "welcome", "attentive",
        "unfriendly", "disappointing", "professional",
    ],
    "noise": [
        "noise", "loud", "noisy", "quiet", "soundproof", "thin walls",
        "traffic", "music", "party", "disturb", "sleep", "thin wall",
    ],
    "facilities": [
        "pool", "gym", "wifi", "elevator", "air con", "ac ",
        "airconditioning", "parking", "kitchen", "laundry", "facility",
        "amenities", "breakfast", "bar", "restaurant", "spa",
    ],
    "location": [
        "location", "walk", "distance", "central", "nearby",
        "convenient", "transport", "train", "bus", "subway",
        "airport", "beach", "city centre", "挨过",
    ],
    "room condition": [
        "broken", "old", "worn", "maintenance", "repair", "leak",
        "shower", "bathroom", "toilet", "bed", "mattress", "pillow",
        "furnitur", "curtain", "window", "door", "lock", "broken",
        "renovat", "dated", "tired", "worn out",
    ],
    "value": [
        "price", "value", "expensive", "worth", "overpriced",
        "cheap", "affordable", "money", "cost", "budget", "deal",
        "rate", "overpriced", "reasonable",
    ],
}


def classify_topics(text: str) -> list[str]:
    """Return list of matched topic strings. Case-insensitive substring match."""
    text_lower = text.lower()
    matched = []
    for topic, keywords in TOPIC_KEYWORDS.items():
        for kw in keywords:
            if kw.lower() in text_lower:
                matched.append(topic)
                break
    return matched


def classify_sentiment(rating: float) -> str:
    """Booking.com uses 0-10 scale."""
    if rating is None:
        return ""
    if rating >= 7:
        return "positive"
    if rating <= 4:
        return "negative"
    return "neutral"


# ---------------------------------------------------------------------------
# Reusable import logic — used by both the management command and Celery tasks
# ---------------------------------------------------------------------------
def do_import(dry_run=False, broadcast=False):
    """
    Read JSON files from data/raw/, classify sentiment and topics,
    and insert new reviews into the database via get_or_create.

    Returns the count of newly inserted reviews.
    If broadcast=True, sends a WebSocket notification via Django Channels.
    """
    # Find data/raw/ relative to project root
    project_root = Path(__file__).resolve().parents[4]
    raw_dir = project_root / "data" / "raw"

    if not raw_dir.exists():
        return 0

    json_files = sorted(raw_dir.glob("*.json"))
    if not json_files:
        return 0

    total_new = 0

    for json_path in json_files:
        slug = json_path.stem

        try:
            property_obj = Property.objects.get(slug=slug)
        except Property.DoesNotExist:
            continue

        with open(json_path, "r", encoding="utf-8") as f:
            reviews = json.load(f)

        for review_data in reviews:
            rating = review_data.get("rating")
            review_text = review_data.get("review_text", "")
            review_date_str = review_data.get("review_date", "")
            reviewer_name = review_data.get("reviewer_name", "Anonymous") or "Anonymous"

            raw_hash = review_data.get("raw_hash")
            if not raw_hash:
                key = f"{slug}|{reviewer_name}|{review_date_str}|{review_text[:50]}"
                raw_hash = hashlib.sha256(key.encode()).hexdigest()

            sentiment = classify_sentiment(rating)
            topics = classify_topics(review_text)

            if dry_run:
                continue

            _, created = Review.objects.get_or_create(
                raw_hash=raw_hash,
                defaults={
                    "property": property_obj,
                    "reviewer_name": reviewer_name,
                    "rating": rating,
                    "review_text": review_text,
                    "review_date": review_date_str,
                    "sentiment": sentiment,
                    "topics": topics,
                },
            )

            if created:
                total_new += 1

    if broadcast and total_new > 0:
        try:
            from reviews.tasks import broadcast_new_reviews
            broadcast_new_reviews(total_new)
        except Exception:
            pass  # Non-fatal — don't fail the import if Channels is unavailable

    return total_new


# ---------------------------------------------------------------------------
# Management command
# ---------------------------------------------------------------------------
class Command(BaseCommand):
    help = "Import reviews from data/raw/*.json into the database"

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Parse and classify but don't write to the database",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]

        project_root = Path(__file__).resolve().parents[4]
        raw_dir = project_root / "data" / "raw"

        if not raw_dir.exists():
            self.stderr.write(f"Data directory not found: {raw_dir}")
            return

        json_files = sorted(raw_dir.glob("*.json"))
        if not json_files:
            self.stderr.write(f"No JSON files found in {raw_dir}")
            return

        self.stdout.write(f"Found {len(json_files)} JSON files in {raw_dir}")

        total_processed = 0
        total_new = 0
        total_duplicates = 0
        per_property = {}

        for json_path in json_files:
            slug = json_path.stem

            try:
                property_obj = Property.objects.get(slug=slug)
            except Property.DoesNotExist:
                self.stdout.write(
                    self.style.WARNING(f"  SKIP: Property '{slug}' not in database (run seed_properties first)")
                )
                continue

            self.stdout.write(f"\nProcessing {slug}...")

            with open(json_path, "r", encoding="utf-8") as f:
                reviews = json.load(f)

            self.stdout.write(f"  {len(reviews)} reviews in file")

            new_count = 0
            dup_count = 0

            for review_data in reviews:
                total_processed += 1

                rating = review_data.get("rating")
                review_text = review_data.get("review_text", "")
                review_date_str = review_data.get("review_date", "")
                reviewer_name = review_data.get("reviewer_name", "Anonymous") or "Anonymous"

                raw_hash = review_data.get("raw_hash")
                if not raw_hash:
                    key = f"{slug}|{reviewer_name}|{review_date_str}|{review_text[:50]}"
                    raw_hash = hashlib.sha256(key.encode()).hexdigest()

                sentiment = classify_sentiment(rating)
                topics = classify_topics(review_text)

                if dry_run:
                    continue

                _, created = Review.objects.get_or_create(
                    raw_hash=raw_hash,
                    defaults={
                        "property": property_obj,
                        "reviewer_name": reviewer_name,
                        "rating": rating,
                        "review_text": review_text,
                        "review_date": review_date_str,
                        "sentiment": sentiment,
                        "topics": topics,
                    },
                )

                if created:
                    new_count += 1
                else:
                    dup_count += 1

            per_property[slug] = {"new": new_count, "duplicate": dup_count}
            total_new += new_count
            total_duplicates += dup_count

            self.stdout.write(
                f"  {new_count} new, {dup_count} duplicate (already in DB)"
            )

        self.stdout.write(f"\n{'='*60}")
        self.stdout.write(f"Import complete")
        self.stdout.write(f"  Total processed: {total_processed}")
        self.stdout.write(f"  New inserts:     {total_new}")
        self.stdout.write(f"  Duplicates skip: {total_duplicates}")
        self.stdout.write(f"\nPer-property breakdown:")
        for slug, counts in per_property.items():
            self.stdout.write(f"  {slug}: {counts['new']} new, {counts['duplicate']} dup")

        if dry_run:
            self.stdout.write(self.style.WARNING("\n[DRY RUN] — no records written"))
        else:
            self.stdout.write(self.style.SUCCESS("\nDone."))
