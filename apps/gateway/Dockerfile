# The gateway and the sandbox demo app, built from one module. Pick one with --target.
# Build stage on the build platform; Go cross-compiles for the target.
FROM --platform=$BUILDPLATFORM golang:1.27.4-alpine3.24@sha256:70bd7ddea8b6cbe5d6943cde279d6b67feb10cc924fb9100d1d8757c1575b280 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
ARG TARGETOS TARGETARCH
ARG VERSION=dev
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags "-s -w -X main.version=${VERSION}" -o /out/gateway ./cmd/gateway \
 && CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags "-s -w" -o /out/sandbox ./cmd/sandbox

# Distroless static, nonroot (uid 65532): no shell, no package manager.
FROM gcr.io/distroless/static-debian13:nonroot@sha256:8ce6dd87e9823c5b48dcfb2c8604714ccb351ce59607327bcc4957448da279b5 AS sandbox
COPY --from=build /out/sandbox /sandbox
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/sandbox"]

FROM gcr.io/distroless/static-debian13:nonroot@sha256:8ce6dd87e9823c5b48dcfb2c8604714ccb351ce59607327bcc4957448da279b5 AS gateway
ARG VERSION=dev
LABEL org.opencontainers.image.title="nupurshahalabs-gateway" \
      org.opencontainers.image.source="https://github.com/NupurShaha/nupurshahalabs" \
      org.opencontainers.image.revision="$VERSION"
COPY --from=build /out/gateway /gateway
USER 65532:65532
EXPOSE 8080 9090
ENTRYPOINT ["/gateway"]
