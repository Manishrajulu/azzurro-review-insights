from datetime import timedelta

from django.db.models import Avg, Count
from django.utils import timezone
from rest_framework import serializers
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Property, Review
from .serializers import ReviewSerializer, WeeklyStatsSerializer, TopicSummarySerializer


# ---------------------------------------------------------------------------
# Pagination
# ---------------------------------------------------------------------------
class ReviewPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


# ---------------------------------------------------------------------------
# GET /api/reviews/
# ---------------------------------------------------------------------------
class ReviewListView(APIView):
    """
    Paginated review feed.

    Query params:
      property (slug)     — filter by property
      date_from          — YYYY-MM-DD
      date_to            — YYYY-MM-DD
      sentiment          — positive / neutral / negative
      page              — page number
    """

    def get(self, request):
        qs = Review.objects.select_related("property").order_by("-review_date")

        # Filter by property slug
        prop_slug = request.query_params.get("property")
        if prop_slug:
            qs = qs.filter(property__slug=prop_slug)

        # Filter by date range
        date_from = request.query_params.get("date_from")
        if date_from:
            qs = qs.filter(review_date__gte=date_from)

        date_to = request.query_params.get("date_to")
        if date_to:
            qs = qs.filter(review_date__lte=date_to)

        # Filter by sentiment
        sentiment = request.query_params.get("sentiment")
        if sentiment in ["positive", "neutral", "negative"]:
            qs = qs.filter(sentiment=sentiment)

        paginator = ReviewPagination()
        page = paginator.paginate_queryset(qs, request)
        serializer = ReviewSerializer(page, many=True)

        return paginator.get_paginated_response(serializer.data)


# ---------------------------------------------------------------------------
# GET /api/stats/weekly/
# ---------------------------------------------------------------------------
class WeeklyStatsView(APIView):
    """
    Weekly rating stats: current week avg, previous week avg, delta,
    and per-property breakdown for current week.

    "Current week" = last 7 days from today.
    "Previous week" = the 7 days before that.
    """

    def get(self, request):
        today = timezone.now().date()
        current_week_start = today - timedelta(days=7)
        previous_week_start = current_week_start - timedelta(days=7)

        def week_stats(start_date, end_date):
            qs = Review.objects.filter(review_date__gte=start_date, review_date__lt=end_date)
            agg = qs.aggregate(avg=Avg("rating"), count=Count("id"))
            return {
                "avg": round(agg["avg"], 2) if agg["avg"] else None,
                "count": agg["count"],
            }

        current = week_stats(current_week_start, today)
        previous = week_stats(previous_week_start, current_week_start)

        # Delta
        if current["avg"] is not None and previous["avg"] is not None and previous["avg"] > 0:
            delta = round(current["avg"] - previous["avg"], 2)
        else:
            delta = None

        # Per-property breakdown for current week
        per_property = {}
        for prop in Property.objects.all():
            agg = Review.objects.filter(
                property=prop,
                review_date__gte=current_week_start,
                review_date__lt=today,
            ).aggregate(avg=Avg("rating"), count=Count("id"))
            per_property[prop.slug] = {
                "name": prop.name,
                "avg": round(agg["avg"], 2) if agg["avg"] else None,
                "count": agg["count"],
            }

        data = {
            "current_week_avg": current["avg"],
            "previous_week_avg": previous["avg"],
            "delta": delta,
            "current_week_count": current["count"],
            "previous_week_count": previous["count"],
            "per_property": per_property,
        }

        serializer = WeeklyStatsSerializer(data)
        return Response(serializer.data)


# ---------------------------------------------------------------------------
# GET /api/topics/summary/
# ---------------------------------------------------------------------------
class TopicSummaryView(APIView):
    """
    Topic frequency breakdown.

    Query params:
      date_from  — YYYY-MM-DD (optional, default last 90 days)
      date_to    — YYYY-MM-DD (optional)
      sentiment  — positive / neutral / negative (optional)
    """

    def get(self, request):
        today = timezone.now().date()
        date_from_str = request.query_params.get("date_from")
        date_to_str = request.query_params.get("date_to")

        # Default to last 90 days
        date_from = date_from_str if date_from_str else (today - timedelta(days=90))
        date_to = date_to_str if date_to_str else today

        qs = Review.objects.filter(
            review_date__gte=date_from,
            review_date__lte=date_to,
        )

        sentiment = request.query_params.get("sentiment")
        if sentiment in ["positive", "neutral", "negative"]:
            qs = qs.filter(sentiment=sentiment)

        total_reviews = qs.count()
        if total_reviews == 0:
            return Response([])

        # Count topic occurrences
        topic_counts = {}
        for review in qs:
            for topic in review.topics:
                topic_counts[topic] = topic_counts.get(topic, 0) + 1

        results = [
            {
                "topic": topic,
                "count": count,
                "percentage": round(count / total_reviews * 100, 1),
            }
            for topic, count in sorted(topic_counts.items(), key=lambda x: -x[1])
        ]

        serializer = TopicSummarySerializer(results, many=True)
        return Response(serializer.data)
