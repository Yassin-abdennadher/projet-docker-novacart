# Image Nginx officielle "unprivileged" : tourne en utilisateur non root (port 8080)
FROM nginxinc/nginx-unprivileged:1.27.3-alpine3.20

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/nginx-health || exit 1
