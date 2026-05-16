from django.urls import path

from . import views

app_name = "gallery"

urlpatterns = [
    path("", views.home, name="home"),
    path("events/", views.event_list, name="event_list"),
    path("events/create/", views.event_create, name="event_create"),
    path("event/<slug:slug>/", views.event_detail, name="event_detail"),
    path("event/<slug:slug>/upload/", views.event_upload, name="event_upload"),
    path("event/<slug:slug>/gallery/", views.event_gallery, name="event_gallery"),
    path("event/<slug:slug>/selected/", views.event_selected, name="event_selected"),
    path("event/<slug:slug>/toggle/<int:photo_id>/", views.toggle_photo, name="toggle_photo"),
    path("event/<slug:slug>/confirm/", views.confirm_selection, name="confirm_selection"),
    path("event/<slug:slug>/export/", views.export_selected, name="export_selected"),
    path("access/<slug:token>/gallery/", views.client_gallery, name="client_gallery"),
    path("access/<slug:token>/selected/", views.client_selected, name="client_selected"),
    path("access/<slug:token>/toggle/<int:photo_id>/", views.toggle_photo_token, name="toggle_photo_token"),
    path("access/<slug:token>/confirm/", views.confirm_selection_token, name="confirm_selection_token"),
    path("access/<slug:token>/export/", views.export_selected_token, name="export_selected_token"),
    path("dashboard/", views.dashboard, name="dashboard"),
]
