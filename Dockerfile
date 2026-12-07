# ===== 构建阶段 =====
FROM node:20-alpine AS build
WORKDIR /app

# 先装依赖（利用层缓存）
COPY package*.json ./
RUN npm ci

# 拷源码并构建（产物输出到 dist/）
# 浏览器直连厂商 API 会被 CORS 拦截，构建期固定走容器内 nginx 同源代理（nginx.conf 已配各厂商反代）
# 注意：必须在构建阶段设置，Vite 在 build 时内联该变量；docker-compose 的 env_file 是运行时变量，不生效
ENV VITE_API_PROXY_URL=/api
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
