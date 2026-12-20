# --- build: Angular with prerendered pages ---------------------------------
FROM node:24-alpine AS build
WORKDIR /app
# build context = the repository (docker-compose.yml), the root .dockerignore lets in only frontend/ and instances/
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ .
# the kingdom (KD_INSTANCE, compose passes it from .env): its pack writes src/app/core/instance.ts, index.html, the
# manifest and its graphics into public/ – a no-op for kd1035, whose generated files are in git
ARG KD_INSTANCE=kd1035
COPY instances/ /instances/
RUN node scripts/instance.mjs /instances/$KD_INSTANCE
# the split app shell for the guide pages (scripts/guide-shell.mjs, nginx SSI)
RUN npx ng build && node scripts/guide-shell.mjs

# --- serve: nginx (static pages + proxy to Django) --------------------------
FROM nginx:1.29-alpine
COPY frontend/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY frontend/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 80
