"""
Views for the event photo gallery.
"""
import io
import json
import zipfile

from django.contrib import messages
from django.contrib.admin.views.decorators import staff_member_required
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator
from django.db.models import Count, Q
from django.http import Http404, HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_POST

from .forms import EventForm, PhotoUploadForm
from .models import Event, Photo


def _get_event_by_token(token):
    event = get_object_or_404(Event, access_token=token)
    if not event.is_token_valid:
        raise Http404("Link expired")
    return event


def home(request):
    """Landing page — show recent events."""
    recent = Event.objects.all()[:6]
    return render(request, "gallery/home.html", {"events": recent})


@login_required
def event_list(request):
    events = Event.objects.all()
    return render(request, "gallery/event_list.html", {"events": events})


@login_required
def event_create(request):
    if request.method == "POST":
        form = EventForm(request.POST)
        if form.is_valid():
            event = form.save()
            messages.success(request, f"Event '{event.name}' created.")
            return redirect("gallery:event_detail", slug=event.slug)
    else:
        form = EventForm()
    return render(request, "gallery/event_form.html", {"form": form})


@login_required
def event_detail(request, slug):
    event = get_object_or_404(Event, slug=slug)
    return render(request, "gallery/event_detail.html", {"event": event})


@login_required
def event_upload(request, slug):
    event = get_object_or_404(Event, slug=slug)
    if request.method == "POST":
        form = PhotoUploadForm(request.POST, request.FILES)
        if form.is_valid():
            files = form.cleaned_data["images"]
            count = 0
            try:
                for f in files:
                    Photo.objects.create(event=event, image=f)
                    count += 1
            except Exception as exc:
                if request.headers.get("x-requested-with") == "XMLHttpRequest":
                    return JsonResponse(
                        {"ok": False, "error": str(exc)},
                        status=500,
                    )
                messages.error(request, f"Upload failed: {exc}")
                return render(request, "gallery/event_upload.html", {"event": event, "form": form})

            if request.headers.get("x-requested-with") == "XMLHttpRequest":
                return JsonResponse(
                    {"ok": True, "redirect": reverse("gallery:event_gallery", args=[event.slug])}
                )
            messages.success(request, f"Uploaded {count} photo(s).")
            return redirect("gallery:event_gallery", slug=event.slug)
        if request.headers.get("x-requested-with") == "XMLHttpRequest":
            errors = form.errors.get_json_data()
            return JsonResponse({"ok": False, "errors": errors}, status=400)
    else:
        form = PhotoUploadForm()
    return render(request, "gallery/event_upload.html", {"event": event, "form": form})


@login_required
def event_gallery(request, slug):
    event = get_object_or_404(Event, slug=slug)
    photos = event.photos.order_by("uploaded_at")
    paginator = Paginator(photos, 60)
    page = paginator.get_page(request.GET.get("page"))
    for photo in page.object_list:
        try:
            photo.web_image.generate()
        except Exception:
            pass
    context = {
        "event": event,
        "page_obj": page,
    }
    if request.headers.get("x-requested-with") == "XMLHttpRequest":
        return render(request, "gallery/partials/event_gallery_grid.html", context)
    return render(request, "gallery/event_gallery.html", context)


@login_required
def event_selected(request, slug):
    event = get_object_or_404(Event, slug=slug)
    photos = event.photos.filter(is_selected=True)
    return render(request, "gallery/event_selected.html", {
        "event": event,
        "photos": photos,
        "access_token": None,
    })


def client_gallery(request, token):
    event = _get_event_by_token(token)
    photos = event.photos.order_by("uploaded_at")
    paginator = Paginator(photos, 60)
    page = paginator.get_page(request.GET.get("page"))
    for photo in page.object_list:
        try:
            photo.web_image.generate()
        except Exception:
            pass
    context = {
        "event": event,
        "page_obj": page,
        "access_token": token,
    }
    if request.headers.get("x-requested-with") == "XMLHttpRequest":
        return render(request, "gallery/partials/event_gallery_grid.html", context)
    return render(request, "gallery/event_gallery.html", context)


def client_selected(request, token):
    event = _get_event_by_token(token)
    photos = event.photos.filter(is_selected=True)
    return render(request, "gallery/event_selected.html", {
        "event": event,
        "photos": photos,
        "access_token": token,
    })


@require_POST
def toggle_photo(request, slug, photo_id):
    """AJAX endpoint: toggle the is_selected flag for a photo."""
    photo = get_object_or_404(Photo, pk=photo_id, event__slug=slug)
    photo.is_selected = not photo.is_selected
    photo.save(update_fields=["is_selected"])
    return JsonResponse({"id": photo.id, "is_selected": photo.is_selected})


@require_POST
def toggle_photo_token(request, token, photo_id):
    event = _get_event_by_token(token)
    photo = get_object_or_404(Photo, pk=photo_id, event=event)
    photo.is_selected = not photo.is_selected
    photo.save(update_fields=["is_selected"])
    return JsonResponse({"id": photo.id, "is_selected": photo.is_selected})


@require_POST
def confirm_selection(request, slug):
    """Persist the full selection set submitted from the gallery page."""
    event = get_object_or_404(Event, slug=slug)
    try:
        data = json.loads(request.body or "{}")
        ids = [int(x) for x in data.get("selected_ids", [])]
    except (ValueError, TypeError):
        return JsonResponse({"ok": False, "error": "Invalid payload"}, status=400)

    event.photos.update(is_selected=False)
    event.photos.filter(id__in=ids).update(is_selected=True)
    return JsonResponse({"ok": True, "selected": len(ids)})


@require_POST
def confirm_selection_token(request, token):
    event = _get_event_by_token(token)
    try:
        data = json.loads(request.body or "{}")
        ids = [int(x) for x in data.get("selected_ids", [])]
    except (ValueError, TypeError):
        return JsonResponse({"ok": False, "error": "Invalid payload"}, status=400)

    event.photos.update(is_selected=False)
    event.photos.filter(id__in=ids).update(is_selected=True)
    return JsonResponse({"ok": True, "selected": len(ids)})


def _build_zip_response(event, photos):
    if not photos.exists():
        raise Http404("No selected photos")

    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zip_file:
        for photo in photos:
            photo.image.open("rb")
            content = photo.image.read()
            filename = photo.image.name.split("/")[-1]
            zip_file.writestr(f"selected/{filename}", content)
    archive.seek(0)
    response = HttpResponse(archive.getvalue(), content_type="application/zip")
    response["Content-Disposition"] = f'attachment; filename="{event.slug}-selected.zip"'
    return response


def export_selected(request, slug):
    event = get_object_or_404(Event, slug=slug)
    photos = event.photos.filter(is_selected=True)
    return _build_zip_response(event, photos)


def export_selected_token(request, token):
    event = _get_event_by_token(token)
    photos = event.photos.filter(is_selected=True)
    return _build_zip_response(event, photos)


@staff_member_required
def dashboard(request):
    total_events = Event.objects.count()
    total_photos = Photo.objects.count()
    total_selected = Photo.objects.filter(is_selected=True).count()
    recent_events = Event.objects.order_by("-created_at")[:5]
    top_events = Event.objects.annotate(
        selected=Count("photos", filter=Q(photos__is_selected=True))
    ).order_by("-selected")[:5]
    return render(request, "gallery/dashboard.html", {
        "total_events": total_events,
        "total_photos": total_photos,
        "total_selected": total_selected,
        "recent_events": recent_events,
        "top_events": top_events,
    })
