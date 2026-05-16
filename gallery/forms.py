from django import forms

from .models import Event


class EventForm(forms.ModelForm):
    """Create/edit an event."""
    class Meta:
        model = Event
        fields = ["name", "client_name", "event_date"]
        widgets = {
            "name": forms.TextInput(attrs={"class": "form-control", "placeholder": "Wedding of John & Jane"}),
            "client_name": forms.TextInput(attrs={"class": "form-control", "placeholder": "Client full name"}),
            "event_date": forms.DateInput(attrs={"class": "form-control", "type": "date"}),
        }


class MultiFileInput(forms.ClearableFileInput):
    allow_multiple_selected = True


class MultiImageField(forms.FileField):
    """A FileField that accepts multiple files in one submit."""
    def to_python(self, data):
        return data

    def validate(self, data):
        if not data:
            raise forms.ValidationError("Please select at least one image.")


class PhotoUploadForm(forms.Form):
    """Bulk upload form — accepts multiple images at once."""
    images = MultiImageField(
        widget=MultiFileInput(attrs={
            "class": "form-control",
            "multiple": True,
            "accept": "image/*",
            "id": "id_images",
        })
    )

    def clean_images(self):
        files = self.files.getlist("images")
        if not files:
            raise forms.ValidationError("Please select at least one image.")
        valid_types = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
        for f in files:
            ctype = getattr(f, "content_type", "")
            if ctype and ctype not in valid_types:
                raise forms.ValidationError(f"Unsupported file type: {f.name} ({ctype})")
        return files
