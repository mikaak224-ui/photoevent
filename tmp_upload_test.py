import os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'gallery_project.settings')
import django
django.setup()
from django.test import Client
from django.contrib.auth import get_user_model
from gallery.models import Event
from django.core.files.uploadedfile import SimpleUploadedFile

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
print('GET', url)
res = c.get(url)
print('GET status', res.status_code)
print('CSRF cookie', c.cookies.get('csrftoken'))

try:
    from PIL import Image
    from io import BytesIO
    buf = BytesIO()
    Image.new('RGBA', (10, 10), color=(255, 0, 0, 255)).save(buf, format='PNG')
    image_bytes = buf.getvalue()
except Exception:
    image_bytes = b'PNG\r\n\x1a\n' + b'\x00' * 64

file1 = SimpleUploadedFile('test1.png', image_bytes, content_type='image/png')
res2 = c.post(url, {'images': file1}, follow=True)
print('POST status', res2.status_code)
print('redirect chain', res2.redirect_chain)
print('response url', res2.request.get('PATH_INFO'))
print('response content', res2.content[:400])
