# syntax=docker/dockerfile:1

# Build stage. The output is static files, so it runs on the build machine's own platform.
FROM --platform=$BUILDPLATFORM node:26.14.0-alpine3.24 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG GIT_SHA=""
ARG BUILD_TIME=""
ENV GIT_SHA=$GIT_SHA BUILD_TIME=$BUILD_TIME
RUN npm run build

# Runtime stage: unprivileged nginx (uid 101, port 8080), static files only.
FROM nginxinc/nginx-unprivileged:1.30.6-alpine
ARG GIT_SHA=""
LABEL org.opencontainers.image.title="nupurshahalabs-web" \
      org.opencontainers.image.source="https://github.com/NupurShaha/nupurshahalabs" \
      org.opencontainers.image.revision="$GIT_SHA"
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
USER 101
