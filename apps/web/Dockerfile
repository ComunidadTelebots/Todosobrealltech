FROM node:24.22.3-slim AS build

WORKDIR /repo

COPY package*.json ./
COPY apps/web/package*.json apps/web/
RUN npm ci --workspace apps/web --include-workspace-root

COPY apps/web apps/web
ARG VITE_GOOGLE_ANALYTICS_ID=
ARG VITE_ADSENSE_ID=
ARG VITE_RELEASE_CHANNEL=stable
ARG VITE_RELEASE_VERSION=local
ENV VITE_GOOGLE_ANALYTICS_ID=$VITE_GOOGLE_ANALYTICS_ID
ENV VITE_ADSENSE_ID=$VITE_ADSENSE_ID
ENV VITE_RELEASE_CHANNEL=$VITE_RELEASE_CHANNEL
ENV VITE_RELEASE_VERSION=$VITE_RELEASE_VERSION
RUN npm run build --prefix apps/web

FROM nginx:1.30.8-alpine

COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/dist/apps/web /usr/share/nginx/html

EXPOSE 80
