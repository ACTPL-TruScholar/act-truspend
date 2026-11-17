# syntax=docker/dockerfile:1
#
# TruSpend chaincode as an external Chaincode-as-a-Service (CCaaS) server.
#
#   docker build -t truspend-ccaas:1.0 .
#   docker run --rm -p 9999:9999 \
#     -e CHAINCODE_ID=<package id from `peer lifecycle chaincode install`> \
#     -e CHAINCODE_TLS_KEY=/tls/server.key -e CHAINCODE_TLS_CERT=/tls/server.crt \
#     -v "$PWD/tls:/tls:ro" truspend-ccaas:1.0
#
# TLS is on by default; set CHAINCODE_TLS_DISABLED=true only for local development.

# Must be >= the go directive in go.mod (1.25.0); 1.27 is the current supported
# release and the version the module was tested with.
ARG GO_VERSION=1.27

FROM golang:${GO_VERSION}-alpine AS build
WORKDIR /src
ENV CGO_ENABLED=0 GOTOOLCHAIN=local
COPY go.mod go.sum ./
RUN go mod download && go mod verify
COPY . .
RUN go build -trimpath -ldflags="-s -w" -o /out/truspend .

FROM gcr.io/distroless/static-debian13:nonroot
COPY --from=build /out/truspend /usr/local/bin/truspend
USER 65532:65532
ENV CHAINCODE_SERVER_ADDRESS=0.0.0.0:9999
EXPOSE 9999
ENTRYPOINT ["/usr/local/bin/truspend"]
