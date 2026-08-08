# Azzurro Review Insights Dashboard

Guest review analytics for four Azzurro Hotels properties, built as a trial project.

**Live data:** 9,305 reviews across four properties, scraped from Booking.com in August 2026.

---

## What this does

Operations staff can open the dashboard to:
- See this week's average guest rating vs. last week
- Compare each property's performance
- Browse individual reviews with filters (property, date range, sentiment)
- Identify recurring operational issues (cleanliness, staff, noise, etc.)

---

## Architecture

```
Booking.com  →  Playwright Scraper  →  JSON files (data/raw/)

Django Management Command (import_reviews)
    → classifies sentiment + topics
    → inserts into SQLite via Django ORM

Django REST Framework API
    GET /api/reviews/
    GET /api/stats/weekly/
    GET /api/topics/summary/

React Dashboard (Vite)
    → fetches from DRF API
    → renders charts + review feed
```

### Tech stack

| Layer | Technology |
|---|---|
| Scraper | Python 3.11 + Playwright + playwright-stealth |
| Database | SQLite (Django ORM) |
| Backend | Django 6 + Django REST Framework |
| Frontend | React 19 + Vite + Tailwind CSS v4 + Recharts + Lucide React |
| Fonts | Fraunces (headings) + Poppins (body) |

---

## Setup

### Prerequisites

- **Redis** — required for Celery broker and result backend.

  | OS | Install command |
  |---|---|
  | macOS | `brew install redis` |
  | Windows | Download [Memurai](https://www.memurai.com/) (recommended) or [Redis for Windows](https://github.com/microsoftarchive/redis/releases) |
  | Ubuntu/Debian | `sudo apt install redis-server` |
  | WSL2 | `sudo apt install redis-server` then `sudo service redis-server start` |

  Start Redis with `redis-server` (or `memurai-server` on Windows). Verify it's running: `redis-cli ping` should return `PONG`.

### 1. Backend

```bash
cd backend

# Create and activate virtual environment
python -m venv venv
.\venv\Scripts\activate      # Windows
# source venv/bin/activate    # macOS/Linux

# Install dependencies
pip install django djangorestframework django-cors-headers celery django-celery-beat redis

# Apply migrations and seed properties
python manage.py migrate
python manage.py seed_properties

# Import the scraped review data
python manage.py import_reviews

# Start the dev server
python manage.py runserver
```

The API will be available at `http://localhost:8000`.

### 2. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

The dashboard will be available at `http://localhost:5173`.

### 3. Scraper (optional — data already included)

The sample data in `data/raw/` was collected on 8 August 2026. To re-scrape:

```bash
cd scraper

# Install dependencies
pip install -r requirements.txt

# Install Chromium browser for Playwright
python -m playwright install chromium

# Run the scraper (this will take several minutes)
python scraper.py
```

**Note:** Scraping requires a live network connection to Booking.com. The scraper uses CloudFlare evasion techniques that may stop working if Booking.com changes their bot detection. See §Scraping method below.

---

## End-to-end run

```bash
# Terminal 1 — Redis
redis-server

# Terminal 2 — Django
cd backend
.\venv\Scripts\activate
python manage.py runserver

# Terminal 3 — Celery worker (--pool=solo required on Windows)
cd backend
.\venv\Scripts\activate
celery -A core worker -l info --pool=solo

# Terminal 4 — Celery Beat (runs scrape+import every 15 minutes)
cd backend
.\venv\Scripts\activate
celery -A core beat -l info

# Terminal 5 — Frontend
cd frontend
npm run dev

# Open http://localhost:5173 in your browser
```

The dashboard polls for new reviews every 30 seconds automatically.

---

## API Reference

### `GET /api/reviews/`

Paginated review list. Ordered by date descending.

| Param | Description |
|---|---|
| `property` | Property slug (e.g. `potts-point`) |
| `date_from` | Start date, YYYY-MM-DD |
| `date_to` | End date, YYYY-MM-DD |
| `sentiment` | `positive`, `neutral`, or `negative` |
| `page` | Page number (default 1, 20 per page) |

### `GET /api/stats/weekly/`

Weekly rating statistics. "Current week" = last 7 days from today. "Previous week" = the 7 days before that.

Returns: `current_week_avg`, `previous_week_avg`, `delta`, `current_week_count`, `previous_week_count`, `per_property` (object keyed by slug).

### `GET /api/topics/summary/`

Topic frequency breakdown.

| Param | Description |
|---|---|
| `date_from` | Start date, YYYY-MM-DD (default: 90 days ago) |
| `date_to` | End date, YYYY-MM-DD (default: today) |
| `sentiment` | `positive`, `neutral`, or `negative` |

Returns a list of `{ topic, count, percentage }` sorted by count descending.

---

## Scraping method

Booking.com renders reviews entirely via client-side JavaScript. The scraper works as follows:

1. **Browser launch** — Playwright launches a headless Chromium browser with evasions applied (hides `navigator.webdriver`, spoofs `navigator.plugins`, etc.).

2. **CloudFlare challenge** — Booking.com is protected by CloudFlare Bot Management. The stealth plugin partially evades detection; the initial page load succeeds and CloudFlare issues a challenge token (`?chal_t=...`) in the URL.

3. **Review trigger** — After the page loads, the scraper clicks the "Guest reviews" anchor link (`#blockdisplay4`). This causes the page's JavaScript to fire an internal GraphQL query (`POST /dml/graphql`) to fetch review data.

4. **Request interception** — The scraper intercepts that GraphQL request (its URL includes the CloudFlare challenge token from the session). It captures the full request URL and body.

5. **Replay with pagination** — Rather than navigating further, the scraper replays the captured GraphQL request directly via Playwright's `page.request.post()`, incrementing the `skip` variable on each iteration to paginate through all reviews. This stays within the valid session.

6. **Dedup** — Each review's hash is `SHA256(slug + reviewer_name + review_date + review_text[:50])`. The import command uses `get_or_create` with this hash as the unique key, so re-running never creates duplicates.

### Why not `requests` / BeautifulSoup?

Booking.com renders all content with JavaScript. `requests` would receive an almost-empty HTML shell (the actual review data is fetched by JS after the page loads). Playwright can execute the page's JS in a real browser context, which is the minimum required to reach the review data.

### Limitations of this approach

- **CloudFlare dependency** — The scraper relies on CloudFlare accepting the headless browser session. If Booking.com tightens their bot detection, the scraper may stop working or return partial data.
- **Session tokens expire** — The `chal_t` token from CloudFlare is session-scoped. The scraper must complete within an active session.
- **No retry-with-backoff** — The current scraper retries each property up to 3 times, but has no exponential backoff. A more robust implementation would back off progressively.
- **No incremental scraping** — Re-scraping fetches all reviews and relies on `get_or_create` dedup rather than tracking "reviews since last scrape" by date. For large properties (4,000+ reviews) this means unnecessary GraphQL requests.
- **No CAPTCHA handling** — If CloudFlare issues a CAPTCHA instead of a challenge token, the scraper will fail silently.

---

## Classification methodology

### Sentiment

Derived entirely from the numerical rating (Booking.com uses a 0–10 scale):

| Rating | Sentiment |
|---|---|
| ≥ 7 | `positive` |
| 5–6 | `neutral` |
| ≤ 4 | `negative` |

**Limitation:** This is a crude heuristic. A review with rating 6 could be titled "Pretty good, minor issues" — it's counted as neutral even though the text might be largely positive. Conversely, a positive-sounding review with a 4 from a guest who had unrealistic expectations is counted negative.

### Topics

Keyword substring matching across 8 categories:

| Topic | Keywords (subset) |
|---|---|
| `cleanliness` | dirty, dust, smell, clean, tidy, spotless, grimy... |
| `check-in` | check-in, front desk, reception, arrival, late check-in... |
| `staff` | staff, receptionist, rude, friendly, helpful, manager, service... |
| `noise` | noise, loud, noisy, quiet, soundproof, thin walls, traffic... |
| `facilities` | pool, gym, wifi, elevator, air con, parking, kitchen... |
| `location` | location, walk, distance, central, nearby, transport, airport... |
| `room condition` | broken, old, worn, maintenance, leak, shower, bed, mattress... |
| `value` | price, value, expensive, worth, overpriced, cheap, budget... |

A review can match multiple topics. Matching is case-insensitive substring on the full review text.

**Limitations:**
- A review saying "the staff were great but the walls were incredibly thin" will match both `staff` and `noise` — this is correct but naive.
- Sarcasm is not detected ("The 'free wifi' worked about half the time" would not match `facilities` under a strict keyword approach — but it does, because "wifi" appears).
- Non-English reviews may match English keywords spuriously or not match when they should.
- Reviews that are just a rating with no text (common) will have `topics: []`.
- The keyword dictionary was built for English-speaking guests. The sample data includes reviews in other languages.

---

## Known limitations

1. **Scraping fragility** — The entire data pipeline depends on CloudFlare not blocking the headless browser. A change to Booking.com's infrastructure can break the scraper without warning.

2. **No incremental updates** — The scraper re-collects all reviews each run. For a property with thousands of reviews, this takes minutes and generates thousands of API requests. A production version would track the last-scraped review date and only fetch new reviews.

3. **No scheduled scraping** — The scraper is a manual script. Celery Beat is set up to run it every 15 minutes.

4. **SQLite in production** — Fine for a trial/demo, but SQLite has write concurrency limits. A production system with multiple users and a scraper running on a schedule would need PostgreSQL.

5. **Classification accuracy** — The keyword-based approach misses context, sarcasm, and negations. An LLM-based classifier (e.g., via Groq or OpenAI) would be significantly more accurate but adds latency, cost, and an external API dependency.

6. **No review text for some entries** — A significant portion of Booking.com reviews consist of only a numerical rating with no written text. These will have empty `review_text` and `topics: []`.

7. **Sample data age** — The included scraped data is from August 2026. It will become stale over time and needs periodic re-scraping.

8. **No authentication** — The dashboard is fully open. Any visitor can see all reviews and data. A production version would require auth.

---

## What I'd add with more time

- **LLM-based topic/sentiment classification** — Replace keyword matching with a small, fast LLM (e.g., Groq with Llama 3) for significantly more accurate and context-aware tagging.

- **PostgreSQL + Docker Compose** — The SQLite swap is a one-line change in `settings.py`. Docker Compose would make the full stack runnable anywhere with `docker compose up`.

- **Real-time WebSocket push** — Replace 30-second polling with Django Channels + Redis WebSocket push so the banner appears instantly when new reviews are scraped.

- **Review response tracking** — Whether management has responded to a negative review. Shows in the feed.

- **Multi-language review detection** — Auto-detect and flag non-English reviews for human translation.

- **Alerting on rating drops** — If a property's 7-day rolling average drops below a threshold, send an email/Slack notification.

- **Better date picker UX** — A dedicated calendar range picker with preset options (last 7 days, last 30 days, last 90 days, custom) would be more user-friendly for non-technical ops staff.
