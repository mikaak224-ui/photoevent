"""
Domain models for the event photo gallery.
"""
import os
import secrets
from datetime import timedelta
from io import BytesIO

from django.core.files.base import ContentFile
from django.db import models
from django.utils import timezone
from django.utils.text import slugify
from cloudinary_storage.storage import MediaCloudinaryStorage
from imagekit.models import ImageSpecField
from imagekit.processors import ResizeToFit, Transpose
from PIL import Image, ImageOps

cloudinary_storage = MediaCloudinaryStorage()


def event_photo_path(instance, filename):
    """Store originals under media/events/<slug>/originals/<filename>."""
    return f"events/{instance.event.slug}/originals/{filename}"


def event_thumb_path(instance, filename):
    """Store thumbnails under media/events/<slug>/thumbs/<filename>."""
    return f"events/{instance.event.slug}/thumbs/{filename}"


class Event(models.Model):
    """An event groups a batch of photos for a single client."""
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    client_name = models.CharField(max_length=200)
    event_date = models.DateField()
    access_token = models.CharField(max_length=64, blank=True, unique=True)
    token_expires_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-event_date", "-created_at"]

    def __str__(self) -> str:
        return f"{self.name} — {self.client_name}"

    def save(self, *args, **kwargs):
        # Generate a unique slug from the name on first save
        if not self.slug:
            base = slugify(self.name) or "event"
            slug = base
            i = 2
            while Event.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base}-{i}"
                i += 1
            self.slug = slug

        if not self.access_token:
            self.access_token = self._generate_access_token()
            self.token_expires_at = timezone.now() + timedelta(days=30)

        super().save(*args, **kwargs)

    def _generate_access_token(self) -> str:
        token = secrets.token_urlsafe(22)
        while Event.objects.filter(access_token=token).exists():
            token = secrets.token_urlsafe(22)
        return token

    @property
    def is_token_valid(self) -> bool:
        return not self.token_expires_at or self.token_expires_at >= timezone.now()

    def get_access_url(self) -> str:
        return f"/access/{self.access_token}/gallery/"

    @property
    def photo_count(self) -> int:
        return self.photos.count()

    @property
    def selected_count(self) -> int:
        return self.photos.filter(is_selected=True).count()


class Photo(models.Model):
    """A single photo belonging to an event."""
    THUMB_SIZE = (600, 600)
    MAX_ORIGINAL_SIZE = (2560, 2560)
    JPEG_QUALITY = 85

    event = models.ForeignKey(Event, related_name="photos", on_delete=models.CASCADE)
    image = models.ImageField(upload_to=event_photo_path, storage=cloudinary_storage)
    thumbnail = models.ImageField(upload_to=event_thumb_path, blank=True, null=True, storage=cloudinary_storage)
    web_image = ImageSpecField(
        source='image',
        processors=[Transpose(), ResizeToFit(1600, 1600)],
        format='WEBP',
        options={'quality': 70}
    )
    is_selected = models.BooleanField(default=False, db_index=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["uploaded_at", "id"]

    def __str__(self) -> str:
        return f"Photo #{self.pk} ({self.event.name})"

    def save(self, *args, **kwargs):
        # First save to get a path on disk for the original.
        super().save(*args, **kwargs)
        if self.image and not self.thumbnail:
            self._process_image()
            super().save(update_fields=["image", "thumbnail"])

    def _process_image(self):
        """Compress original (in-place) and generate a thumbnail."""
        try:
            self.image.open("rb")
            img = Image.open(self.image)
            img = ImageOps.exif_transpose(img)  # respect EXIF orientation

            # ---- Compress original ----
            original = img.copy()
            original.thumbnail(self.MAX_ORIGINAL_SIZE, Image.LANCZOS)
            if original.mode in ("RGBA", "P"):
                original = original.convert("RGB")
            buf = BytesIO()
            original.save(buf, format="JPEG", quality=self.JPEG_QUALITY, optimize=True)
            base = os.path.splitext(os.path.basename(self.image.name))[0]
            self.image.save(f"{base}.jpg", ContentFile(buf.getvalue()), save=False)

            # ---- Generate thumbnail ----
            thumb = img.copy()
            thumb.thumbnail(self.THUMB_SIZE, Image.LANCZOS)
            if thumb.mode in ("RGBA", "P"):
                thumb = thumb.convert("RGB")
            tbuf = BytesIO()
            thumb.save(tbuf, format="JPEG", quality=80, optimize=True)
            self.thumbnail.save(
                f"{base}_thumb.jpg", ContentFile(tbuf.getvalue()), save=False
            )
        except Exception as e:
            # Don't crash uploads if a single image is malformed
            print(f"[Photo._process_image] Failed for {self.image.name}: {e}")
