"""
Batch upload test script: creates N small PNG images in memory and uploads them
in batches to the event upload endpoint using Django test client.

Usage: run with the project venv python: python tmp_batch_upload_test.py [N]
Default N=100

WARNING: This will perform real uploads to configured storage (Cloudinary) using
current .env credentials. Only run if you consent to storing test images in your
Cloudinary account.
"""
import os
import sys
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'gallery_project.settings')
import django
django.setup()
from django.test import Client
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from io import BytesIO
from PIL import Image
from gallery.models import Event

N = int(sys.argv[1]) if len(sys.argv) > 1 else 100
BATCH = 30
User = get_user_model()
user, created = User.objects.get_or_create(username='testuser', defaults={'email': 'test@example.com'})
if created:
    user.set_password('testpass123')
    user.save()

c = Client(HTTP_HOST='127.0.0.1')
if not c.login(username='testuser', password='testpass123'):
    raise SystemExit('login failed')
event = Event.objects.first()
if not event:
    raise SystemExit('no event')
url = f'/event/{event.slug}/upload/'
print('Uploading', N, 'images to', url)

images = []
for i in range(N):
    buf = BytesIO()
    # small 100x100 PNG with colored rectangle to vary payloads
    img = Image.new('RGB', (100, 100), (i % 255, (i*2) % 255, (i*3) % 255))
    img.save(buf, format='PNG')
    images.append(SimpleUploadedFile(f'test_{i}.png', buf.getvalue(), content_type='image/png'))

# upload in batches
uploaded = 0
for i in range(0, N, BATCH):
    batch = images[i:i+BATCH]
    data = [('images', f) for f in batch]
    print(f'Posting batch {i//BATCH + 1} with {len(batch)} files...')
    res = c.post(url, dict(data), HTTP_X_REQUESTED_WITH='XMLHttpRequest')
    print('status', res.status_code)
    try:
        print('response', res.json())
    except Exception:
        print('response text (start):', res.content[:200])
    if res.status_code >= 400:
        print('Batch failed; aborting')
        break
    uploaded += len(batch)

print('Finished. Uploaded', uploaded, 'files.')
