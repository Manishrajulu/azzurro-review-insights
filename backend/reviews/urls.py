from django.urls import path
from .views import ReviewListView, WeeklyStatsView, TopicSummaryView

urlpatterns = [
    path("reviews/", ReviewListView.as_view(), name="review-list"),
    path("stats/weekly/", WeeklyStatsView.as_view(), name="weekly-stats"),
    path("topics/summary/", TopicSummaryView.as_view(), name="topic-summary"),
]
