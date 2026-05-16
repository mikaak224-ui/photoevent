from django.contrib import admin

from .models import Event, Photo


class PhotoInline(admin.TabularInline):
    model = Photo
    extra = 0
    readonly_fields = ("uploaded_at", "thumbnail")
    fields = ("image", "thumbnail", "is_selected", "uploaded_at")


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ("name", "client_name", "event_date", "photo_count", "selected_count", "created_at")
    search_fields = ("name", "client_name")
    prepopulated_fields = {"slug": ("name",)}
    inlines = [PhotoInline]


@admin.register(Photo)
class PhotoAdmin(admin.ModelAdmin):
    list_display = ("id", "event", "is_selected", "uploaded_at")
    list_filter = ("is_selected", "event")
    search_fields = ("event__name",)
