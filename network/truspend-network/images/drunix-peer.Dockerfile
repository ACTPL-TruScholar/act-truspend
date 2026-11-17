# DRUNIX peer plus the chaincode-as-a-service (CCaaS) external builder.
# The published npcioss/drunix-peer image leaves the builder out (see the commented-out COPY in
# drunix/images/peer/Dockerfile), and its core.yaml expects it at /opt/hyperledger/ccaas_builder.
# Build context: the DRUNIX source checkout (network/drunix). Built by network.sh.
ARG DRUNIX_VERSION=1.0.0

FROM golang:1.26 AS ccaas
WORKDIR /src
COPY ccaas_builder/ .
RUN CGO_ENABLED=0 go build -trimpath -o /out/ ./cmd/build ./cmd/detect ./cmd/release

FROM npcioss/drunix-peer:${DRUNIX_VERSION}
COPY --from=ccaas /out/ /opt/hyperledger/ccaas_builder/bin/
