# Event Photo Gallery (Django 5)

A scalable MVP for photographers and event companies to organize, share, and collect client photo selections.

## Features
- Event management (create, list, detail)
- Bulk photo upload with drag & drop
- Automatic thumbnail generation + image compression (Pillow)
- Responsive Bootstrap 5 gallery grid with lazy loading
- Click-to-zoom lightbox
- Click-to-select with visual feedback
- "Confirm Selection" persists choices to the database
- Pagination for large galleries (60 photos/page)
- Django admin for full backend management

## Tech Stack
- Python 3.12+
- Django 5+
- SQLite (dev) — easily swappable to PostgreSQL
- Pillow for image processing
- Bootstrap 5 + Bootstrap Icons

## Installation

```bash
# 1. Clone / unzip the project, then:
cd gallery_project

# 2. Create a virtual environment
python -m venv venv
source venv/bin/activate          # macOS / Linux
# venv\Scripts\activate           # Windows

# 3. Install dependencies
pip install -r requirements.txt

# 4. Configure environment variables
copy .env.example .env
# then edit .env and add your Django secret key, debug mode and optional Cloudinary credentials

# 5. Apply database migrations
python manage.py makemigrations gallery
python manage.py migrate

# 5. Create an admin user (optional)
python manage.py createsuperuser

# 6. Run the development server
python manage.py runserver
```

Then open http://127.0.0.1:8000/

## Local tests

1. Activate your virtual environment.
2. Start the Django development server:

```bash
python manage.py runserver
```

3. Open `http://127.0.0.1:8000/` and create an event.
4. Test bulk upload from `/event/<slug>/upload/` and verify the gallery page updates.
5. Optional upload verification script:

```bash
python tmp_upload_test.py
```

6. If Cloudinary is enabled, confirm uploaded image URLs contain `res.cloudinary.com`.

## Deployment on Render

1. Push your repo to GitHub and create a free account on [Render](https://render.com/).
2. Create a new **Web Service** connected to your GitHub repository.
3. Configure the service:
   - Build command: `pip install -r requirements.txt && python manage.py collectstatic --noinput`
   - Start command: `gunicorn gallery_project.wsgi:application --bind 0.0.0.0:$PORT`
   - Branch: `main`
4. Add environment variables in Render dashboard:
   - `DJANGO_SECRET_KEY` = a secure secret
   - `DJANGO_DEBUG` = `False`
   - `DJANGO_ALLOWED_HOSTS` = your service URL (ex: `your-app-name.onrender.com`)
   - `DJANGO_CSRF_TRUSTED_ORIGINS` = `https://your-app-name.onrender.com`
   - `CLOUDINARY_URL` or `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` if you want uploads to go to Cloudinary.
5. Deploy and test your app.

> If you use Cloudinary, uploaded media will be stored there instead of the Render instance filesystem.

## Production deployment (Hostinger)

1. Set the environment in `.env`:

```env
DJANGO_DEBUG=False
DJANGO_ALLOWED_HOSTS=your-domain.com,www.your-domain.com
DJANGO_SECRET_KEY=your-secure-secret-key
DJANGO_SECURE_SSL_REDIRECT=True
DJANGO_CSRF_TRUSTED_ORIGINS=https://your-domain.com,https://www.your-domain.com
```

2. Install dependencies on the VPS:

```bash
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

3. Apply migrations:

```bash
python manage.py migrate
```

4. Collect static assets:

```bash
python manage.py collectstatic --noinput
```

5. Configure your Hostinger Python app or WSGI application to use `gallery_project.wsgi.application`.

6. If you use Cloudinary for media storage, keep the Cloudinary settings in `.env`:

```env
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
```

7. Create the `.env` file on the server and do not commit it to version control.

## Notes

- `.env` is ignored by Git via `.gitignore`.
- Local media files are stored under `media/`; in production, Cloudinary can be used for uploads when the Cloudinary environment variables are configured.

## URLs
| Path | Purpose |
|------|---------|
| `/` | Home / recent events |
| `/events/` | All events |
| `/events/create/` | New event form |
| `/event/<slug>/` | Event detail |
| `/event/<slug>/upload/` | Bulk upload |
| `/event/<slug>/gallery/` | Gallery + selection UI |
| `/event/<slug>/selected/` | Confirmed selections |
| `/admin/` | Django admin |

## Project Tree
```
gallery_project/
├── manage.py
├── requirements.txt
├── README.md
├── gallery_project/
│   ├── __init__.py
│   ├── settings.py
│   ├── urls.py
│   ├── wsgi.py
│   └── asgi.py
└── gallery/
    ├── __init__.py
    ├── apps.py
    ├── admin.py
    ├── forms.py
    ├── models.py
    ├── urls.py
    ├── views.py
    ├── migrations/
    │   └── __init__.py
    ├── static/gallery/css/styles.css
    └── templates/gallery/
        ├── base.html
        ├── home.html
        ├── event_list.html
        ├── event_form.html
        ├── event_detail.html
        ├── event_upload.html
        ├── event_gallery.html
        └── event_selected.html
```

## Going to Production / Cloud
- Set `DEBUG = False`, configure `ALLOWED_HOSTS`, rotate `SECRET_KEY` (use env vars).
- Switch DB to PostgreSQL.
- Move media to S3 / GCS via `django-storages`: uncomment the `STORAGES` block in `settings.py`.
- Serve static via WhiteNoise or a CDN.
- Run with Gunicorn/Uvicorn behind Nginx.
- Offload thumbnail generation to Celery for very large batches.
