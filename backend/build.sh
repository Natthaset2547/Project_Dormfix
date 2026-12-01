#!/usr/bin/env bash
# exit on error
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --no-input
python manage.py migrate
# สร้างข้อมูลตัวอย่าง (ทำเฉพาะตอนฐานข้อมูลยังไม่มีหอพัก จึงรันซ้ำได้ปลอดภัย)
python manage.py seed_demo
