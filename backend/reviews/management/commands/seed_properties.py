from django.core.management.base import BaseCommand
from reviews.models import Property


class Command(BaseCommand):
    help = "Seed the database with the four Azzurro Hotel properties"

    PROPERTIES = [
        {
            "name": "Olympic Hotel Paddington",
            "slug": "olympic-paddington",
            "booking_url": "https://www.booking.com/hotel/au/olympic-paddington.html",
        },
        {
            "name": "Potts Point",
            "slug": "potts-point",
            "booking_url": "https://www.booking.com/hotel/au/venus-potts-point-sydney.html",
        },
        {
            "name": "Central Sydney",
            "slug": "central-sydney",
            "booking_url": "https://www.booking.com/hotel/au/venus-surry-hills.html",
        },
        {
            "name": "Darling Harbour",
            "slug": "darling-harbour",
            "booking_url": "https://www.booking.com/hotel/au/chateau-de-venus.html",
        },
    ]

    def handle(self, *args, **options):
        created = 0
        for props in self.PROPERTIES:
            obj, was_created = Property.objects.get_or_create(
                slug=props["slug"],
                defaults={"name": props["name"], "booking_url": props["booking_url"]},
            )
            if was_created:
                created += 1
                self.stdout.write(f"  Created: {obj.name}")
            else:
                self.stdout.write(f"  Already exists: {obj.name}")

        self.stdout.write(self.style.SUCCESS(f"\nDone. {created} new, {len(self.PROPERTIES) - created} existing."))
