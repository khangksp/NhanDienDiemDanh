#!/bin/bash
# docker-entrypoint.sh

# Đợi MySQL khởi động
echo "Đang đợi MySQL khởi động..."
python -c "
import socket
import time
import sys

s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
while True:
    try:
        s.connect(('db', 3306))
        s.close()
        break
    except socket.error:
        time.sleep(1)  # Tăng thời gian chờ lên 1 giây để đảm bảo MySQL sẵn sàng
"
echo "MySQL đã sẵn sàng!"

# Tạo thư mục migrations nếu chưa tồn tại
mkdir -p face/migrations
mkdir -p attendance/migrations
touch face/migrations/__init__.py
touch attendance/migrations/__init__.py

mkdir -p /app/staticfiles
chmod -R 777 /app/staticfiles

# Áp dụng migrations
echo "Thực hiện migrations..."
python manage.py makemigrations face
python manage.py makemigrations attendance
python manage.py migrate

# Tạo superuser nếu có biến môi trường
if [ "$DJANGO_SUPERUSER_USERNAME" ] && [ "$DJANGO_SUPERUSER_EMAIL" ] && [ "$DJANGO_SUPERUSER_PASSWORD" ]; then
  echo "Tạo Django superuser..."
  python manage.py createsuperuser --noinput || echo "Superuser đã tồn tại, bỏ qua."
fi

# Thu thập tài nguyên tĩnh
echo "Thu thập tài nguyên tĩnh..."
python manage.py collectstatic --noinput || echo "Không thể thu thập tài nguyên tĩnh, bỏ qua."

# Khởi động Django server
echo "Khởi động Django server..."
exec python manage.py runserver 0.0.0.0:8000