# syntax=docker/dockerfile:1
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.30-alpine-slim@sha256:5d8bb9437d74a600ec5dbf90c035451c724dc33eac8d3a71078f6f8612c345f6

FROM node:22-slim@sha256:de170b39439eb0e5a3444ad7d60b015614a381e10fecae2e30ec9e735122f38d AS build
WORKDIR /app
RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
# Token chỉ gắn tạm vào env của bước cài gói, không lưu vào layer hay metadata image.
RUN --mount=type=secret,id=FAMIZI_PACKAGES_TOKEN,env=FAMIZI_PACKAGES_TOKEN,required=true \
  yarn install --immutable

COPY index.html vite.config.ts tsconfig.json ./
COPY src ./src
COPY public ./public
RUN yarn build
# Đặt quyền ở đây vì COPY --chmod với X tùy bản BuildKit: bản cũ bỏ quyền x của thư mục, nginx trả 404.
RUN chmod -R u=rwX,go=rX dist

FROM ${NGINX_IMAGE} AS runtime

LABEL org.opencontainers.image.source=https://github.com/trinhquocthinh/anmongi
ENV TZ=Asia/Ho_Chi_Minh

COPY --chmod=0644 nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/

USER 10001:10001
EXPOSE 8080
ENTRYPOINT []
CMD ["nginx", "-g", "daemon off;"]
