# syntax=docker/dockerfile:1
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.30-alpine-slim@sha256:5d8bb9437d74a600ec5dbf90c035451c724dc33eac8d3a71078f6f8612c345f6
FROM ${NGINX_IMAGE} AS runtime

LABEL org.opencontainers.image.source=https://github.com/trinhquocthinh/anmongi
ENV TZ=Asia/Ho_Chi_Minh

COPY --chmod=0644 nginx/default.conf /etc/nginx/conf.d/default.conf
# Chỉ chép đích danh để tránh file rác ._* do exFAT trên macOS sinh ra.
COPY --chmod=0644 public/welcome.html public/robots.txt /usr/share/nginx/html/
# X: thư mục mới cần quyền x, nếu để 0644 thì nginx không vào được và trả 404.
COPY --chmod=u=rwX,go=rX \
  public/welcome-assets/logo-anmongi.webp \
  public/welcome-assets/bemainoi-1-cam-gio.webp \
  public/welcome-assets/bemainoi-2-di-cho.webp \
  public/welcome-assets/bemainoi-3-day-xe.webp \
  public/welcome-assets/bemainoi-4-nau-an.webp \
  public/welcome-assets/welcome.js \
  /usr/share/nginx/html/welcome-assets/

USER 10001:10001
EXPOSE 8080
ENTRYPOINT []
CMD ["nginx", "-g", "daemon off;"]
