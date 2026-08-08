from rest_framework import serializers
from .models import Property, Review


class PropertySerializer(serializers.ModelSerializer):
    class Meta:
        model = Property
        fields = ["id", "name", "slug", "booking_url"]


class ReviewSerializer(serializers.ModelSerializer):
    property_name = serializers.CharField(source="property.name", read_only=True)
    property_slug = serializers.CharField(source="property.slug", read_only=True)

    class Meta:
        model = Review
        fields = [
            "id",
            "property_name",
            "property_slug",
            "reviewer_name",
            "rating",
            "review_text",
            "review_date",
            "sentiment",
            "topics",
            "scraped_at",
        ]


class WeeklyStatsSerializer(serializers.Serializer):
    current_week_avg = serializers.FloatField(allow_null=True)
    previous_week_avg = serializers.FloatField(allow_null=True)
    delta = serializers.FloatField(allow_null=True)
    current_week_count = serializers.IntegerField()
    previous_week_count = serializers.IntegerField()
    per_property = serializers.DictField()


class TopicSummarySerializer(serializers.Serializer):
    topic = serializers.CharField()
    count = serializers.IntegerField()
    percentage = serializers.FloatField()
