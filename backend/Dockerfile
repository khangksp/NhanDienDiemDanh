FROM python:3.10-slim

# Thiết lập biến môi trường để giảm kích thước output
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Cài đặt múi giờ trước các bước khác để tối ưu cache
RUN apt-get update && apt-get install -y tzdata \
    && ln -sf /usr/share/zoneinfo/Asia/Ho_Chi_Minh /etc/localtime \
    && echo "Asia/Ho_Chi_Minh" > /etc/timezone \
    && dpkg-reconfigure -f noninteractive tzdata \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Cài đặt các dependency cần thiết
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    default-libmysqlclient-dev \
    libopenblas-dev \
    libx11-dev \
    libgtk-3-dev \
    pkg-config \
    netcat-openbsd \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Thiết lập thư mục làm việc
WORKDIR /app

# Cài đặt các thư viện Python
RUN pip install --no-cache-dir \
    django==3.2.19 \
    djangorestframework==3.14.0 \
    django-cors-headers==3.14.0 \
    mysqlclient==2.1.1 \
    pillow==9.5.0 \
    opencv-python-headless==4.7.0.72 \
    numpy==1.24.2 \
    scikit-learn==1.2.2

# Cài đặt các thư viện AI riêng biệt
RUN pip install --no-cache-dir tensorflow-cpu mtcnn facenet-pytorch

# Cài đặt PyTorch riêng (phiên bản CPU)
RUN pip install --no-cache-dir torch==2.0.0 torchvision==0.15.0 --index-url https://download.pytorch.org/whl/cpu

# Sao chép requirements riêng trước để tận dụng cache
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Sao chép mã nguồn vào container
COPY . .

# Expose cổng mà Django sẽ chạy
EXPOSE 8000

# Script để đợi MySQL và khởi động Django
COPY ./docker-entrypoint.sh /
RUN chmod +x /docker-entrypoint.sh

# Chạy script khởi động
ENTRYPOINT ["/docker-entrypoint.sh"]