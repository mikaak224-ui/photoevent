#!/usr/bin/env python
"""
Test script to upload an image to Cloudinary.
"""
import os
import cloudinary
from cloudinary import uploader
from dotenv import load_dotenv
from pathlib import Path

# Load environment
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / '.env')

# Configure Cloudinary
cloudinary.config(
    cloud_name=os.getenv('CLOUDINARY_CLOUD_NAME'),
    api_key=os.getenv('CLOUDINARY_API_KEY'),
    api_secret=os.getenv('CLOUDINARY_API_SECRET')
)

def test_upload():
    # Create a simple test image if none exists
    test_image_path = BASE_DIR / 'test_image.jpg'
    if not test_image_path.exists():
        from PIL import Image
        img = Image.new('RGB', (100, 100), color='red')
        img.save(test_image_path)

    try:
        # Upload to Cloudinary
        result = uploader.upload(str(test_image_path), folder='test_gallery/')
        print("Upload successful!")
        print(f"Public ID: {result['public_id']}")
        print(f"URL: {result['url']}")
        print(f"Secure URL: {result['secure_url']}")
        return result
    except Exception as e:
        print(f"Upload failed: {e}")
        return None

if __name__ == '__main__':
    test_upload()