# PgBouncer for the site's database. There is no official image, so it is built here from the
# Alpine package, scanned and signed like every other image in this repository.
FROM alpine:3.25.0@sha256:69447917796609cfd4bc55d0e4989e311549510ca3c5ee4eb768e25dce5f78bc
ARG VERSION=dev
LABEL org.opencontainers.image.title="nupurshahalabs-pgbouncer" \
      org.opencontainers.image.source="https://github.com/NupurShaha/nupurshahalabs" \
      org.opencontainers.image.revision="$VERSION"
RUN apk upgrade --no-cache && apk add --no-cache pgbouncer=~1.26 \
 && pgbouncer --version
# Config and the user list are mounted from a ConfigMap and a Secret at run time.
USER 10001:10001
EXPOSE 6432
ENTRYPOINT ["pgbouncer"]
CMD ["/etc/pgbouncer/pgbouncer.ini"]
