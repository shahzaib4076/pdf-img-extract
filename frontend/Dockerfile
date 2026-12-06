# Build the Angular app, then serve it from nginx.
# No build args: the frontend talks to same-origin /api only.

FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:stable-alpine AS runtime

# Worker processes run as the unprivileged "nginx" user; the master binds :80.
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html

EXPOSE 80
