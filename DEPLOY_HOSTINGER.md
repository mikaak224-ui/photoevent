Hostinger deployment checklist — Gallery Project

Prerequisites
- Domain name and Hostinger account with Python app support or VPS access
- Cloudinary account and credentials (if using Cloudinary for media)

1) Prepare the server
- SSH into the server (or use Hostinger control panel Python app)
- Update system packages

2) Create virtualenv and install dependencies
```bash
python -m venv venv
source venv/bin/activate    # or venv\Scripts\Activate.ps1 on Windows
pip install --upgrade pip
pip install -r requirements.txt
```

3) Environment variables
- Create a `.env` file in the project root (do NOT commit it). Required keys:
  - `DJANGO_SECRET_KEY`
  - `DJANGO_DEBUG=False`
  - `DJANGO_ALLOWED_HOSTS=your-domain.com,www.your-domain.com`
  - Cloudinary keys (if used): `CLOUDINARY_URL` or `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  - Optional security flags: `DJANGO_SECURE_SSL_REDIRECT=True`, `DJANGO_CSRF_TRUSTED_ORIGINS=https://your-domain.com`

4) Database migrations and static files
```bash
python manage.py migrate
python manage.py collectstatic --noinput
```

5) Application server
- If using Hostinger Managed Python app: configure the entrypoint to `gallery_project.wsgi:application` and point the app to the project folder.
- If using VPS: configure Gunicorn + Nginx
  - Example Gunicorn systemd unit:

```
[Unit]
Description=Gunicorn daemon for gallery_project
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/home/youruser/gallery_project
EnvironmentFile=/home/youruser/gallery_project/.env
ExecStart=/home/youruser/gallery_project/venv/bin/gunicorn --workers 3 --bind unix:/run/gunicorn/gallery.sock gallery_project.wsgi:application

[Install]
WantedBy=multi-user.target
```

6) Nginx config (VPS)
- Proxy to Gunicorn socket, serve static from `STATIC_ROOT` and media if not using Cloudinary

7) SSL
- Use certbot to obtain HTTPS certs and configure auto-renewal

8) Monitoring and backups
- Monitor disk, memory, Cloudinary usage, and database backups (Postgres recommended in production)

9) Optional improvements
- Use Celery + Redis for async thumbnail generation and heavy jobs
- Use Cloudinary unsigned preset for direct uploads (requires client & server changes)

Notes specific to your project
- Current code uploads files to Cloudinary via server; client-side compression + batching implemented.
- For large volumes (500+ uploads), recommend moving heavy image processing to Celery workers and keep the upload endpoint lightweight.
