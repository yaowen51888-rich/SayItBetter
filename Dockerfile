# ===== 构建阶段 =====
FROM node:20-alpine AS build
WORKDIR /app

# 先装依赖（利用层缓存）
COPY package*.json ./
RUN npm ci

# 拷源码并构建（产物输出到 dist/）
COPY . .
RUN npm run build

# ===== 运行阶段：nginx 托管静态产物 =====
FROM nginx:alpine

# SPA 路由 + 静态资源配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

# 拷构建产物
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
