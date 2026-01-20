# frontend/Dockerfile
FROM node:18-alpine

# Thiết lập thư mục làm việc
WORKDIR /app

# Sao chép package.json và package-lock.json
COPY package*.json ./

# Cài đặt dependencies
RUN npm install

# Sao chép mã nguồn vào container
COPY . .

# Expose cổng mà React sẽ chạy
EXPOSE 3000

# Khởi động ứng dụng React
CMD ["npm", "start"]