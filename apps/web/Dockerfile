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
# Published as nginx/nginx-unprivileged since 1.30.7 (the old nginxinc/ repo is no longer updated).
# The slim variant leaves out curl, libxml2 and xslt, which nginx does not need here.
FROM nginx/nginx-unprivileged:1.30.7-alpine-slim@sha256:8432c57ac86f178741af2b89948bd9087cb9df1c415bc1ab4d23735c4f0e3e61
ARG GIT_SHA=""
LABEL org.opencontainers.image.title="nupurshahalabs-web" \
      org.opencontainers.image.source="https://github.com/NupurShaha/nupurshahalabs" \
      org.opencontainers.image.revision="$GIT_SHA"
# Upstream images lag Alpine security fixes by days or weeks, and the pipeline fails on any
# fixable HIGH or CRITICAL finding, so take the fixed packages now.
USER root
RUN apk upgrade --no-cache
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
USER 101
