import os
import subprocess
import sys

from celery import shared_task
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer


def broadcast_new_reviews(count):
    """Send new_review event to all WebSocket clients in the reviews group."""
    channel_layer = get_channel_layer()
    async_to_sync(channel_layer.group_send)(
        "reviews",
        {
            "type": "review_new",
            "count": count,
        }
    )


@shared_task(bind=True)
def scrape_and_import_reviews(self):
    """
    Celery task: runs the Playwright scraper then imports reviews into DB.

    Scraper errors are non-fatal so network issues don't break the import step.
    After import, broadcasts the new_review count via Django Channels WebSocket.
    """
    # Project root: 4 dirs up from reviews/tasks.py
    PROJECT_ROOT = os.path.dirname(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    )

    scraper_path = os.path.join(PROJECT_ROOT, 'scraper', 'scraper.py')
    manage_py = os.path.join(PROJECT_ROOT, 'backend', 'manage.py')

    # 1. Run scraper (best-effort — network issues are non-fatal)
    try:
        result = subprocess.run(
            [sys.executable, scraper_path],
            capture_output=True,
            text=True,
            timeout=600,
            cwd=PROJECT_ROOT,
        )
        if result.returncode != 0:
            print(f"Scraper warning: exit {result.returncode}\n{result.stderr[:500]}")
        else:
            print(f"Scraper output:\n{result.stdout[:500]}")
    except Exception as exc:
        print(f"Scraper error (non-fatal): {exc}")

    # 2. Run import_reviews — call do_import() directly
    new_count = 0
    try:
        # Add backend to path so we can import the command module
        backend_path = os.path.join(PROJECT_ROOT, 'backend')
        if backend_path not in sys.path:
            sys.path.insert(0, backend_path)

        from reviews.management.commands.import_reviews import do_import
        new_count = do_import(dry_run=False, broadcast=True)
    except Exception as exc:
        print(f"Import error: {exc}")

    return {"new_reviews": new_count}
