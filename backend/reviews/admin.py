from django.contrib import admin
from .models import Property, Review


@admin.register(Property)
class PropertyAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "booking_url"]


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ["property", "reviewer_name", "rating", "review_date", "sentiment"]
    list_filter = ["property", "sentiment", "review_date"]
    search_fields = ["review_text", "reviewer_name"]
    ordering = ["-review_date"]
