from django.db import models


class Property(models.Model):
    name = models.CharField(max_length=255)
    slug = models.CharField(max_length=100, unique=True)
    booking_url = models.URLField()

    class Meta:
        verbose_name_plural = "properties"

    def __str__(self):
        return self.name


class Review(models.Model):
    SENTIMENT_CHOICES = [
        ("positive", "Positive"),
        ("neutral", "Neutral"),
        ("negative", "Negative"),
    ]

    property = models.ForeignKey(
        Property, on_delete=models.CASCADE, related_name="reviews"
    )
    reviewer_name = models.CharField(max_length=255, blank=True)
    rating = models.FloatField(null=True, blank=True)
    review_text = models.TextField(blank=True)
    review_date = models.DateField()
    scraped_at = models.DateTimeField(auto_now_add=True)
    raw_hash = models.CharField(max_length=64, unique=True)
    sentiment = models.CharField(max_length=10, choices=SENTIMENT_CHOICES, blank=True)
    topics = models.JSONField(default=list)

    def __str__(self):
        return f"{self.property.name} — {self.reviewer_name} ({self.review_date})"
