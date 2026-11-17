#!/usr/bin/env bash
# DRUNIX development network for TruSpend, built from the official DRUNIX source
# (https://github.com/npci/drunix, checked out in network/drunix) and its published images.
# Laid out like DRUNIX's drunix-network/test-network; the chaincode lives in network/chaincode.
# Needs only Docker: the DRUNIX tools (configtxgen, osnadmin, peer CLI) run in a container.
#
#   ./network.sh up       create crypto material (Fabric CA), start the network, create the channel
#   ./network.sh deploy   build the JavaScript chaincode image and deploy it as a service (CCaaS)
#   ./network.sh smoke    query the chaincode as the API identity, check ABAC and the peer roles
#   ./network.sh status   show containers and the committed chaincode
#   ./network.sh stop     stop the containers, keeping ledger data (./network.sh up resumes)
#   ./network.sh down     stop everything and delete ledger data, crypto material and secrets
set -euo pipefail

# Like the official DRUNIX network.sh: work from this script's folder, so every path below is built
# from ${PWD} and the network runs the same on any machine and from any directory.
cd "$(dirname "${BASH_SOURCE[0]}")"
CHAINCODE_DIR="${PWD}/../chaincode/truspend"

DRUNIX_REPO=https://github.com/npci/drunix.git
DRUNIX_COMMIT=${DRUNIX_COMMIT:-b1abeb6}
DRUNIX_SRC="${PWD}/../drunix"
export DRUNIX_VERSION=${DRUNIX_VERSION:-1.0.0}
export CA_VERSION=${CA_VERSION:-1.5.22}
export YUGABYTE_VERSION=${YUGABYTE_VERSION:-2025.2.0.0-b131}
export KEYDB_VERSION=${KEYDB_VERSION:-latest}
export FABRIC_UID FABRIC_GID
FABRIC_UID=$(id -u)
FABRIC_GID=$(id -g)
TOOLS_IMAGE=npcioss/drunix-tools:$DRUNIX_VERSION
PEER_IMAGE=truspend/drunix-peer:$DRUNIX_VERSION

CHANNEL=truspend-channel
CC_NAME=truspend
CC_LABEL=truspend_1.0
CC_VERSION=1.0
DOCKER_NET=drunix_net
ORGS="${PWD}/organizations"
SECRETS_FILE="${PWD}/.secrets/network.env"

# In-container paths (this folder is mounted at /network).
ORDERER_TLS_CA=/network/organizations/ordererOrganizations/drunix.local/orderers/orderer.drunix.local/tls/ca.crt
ORDERER_TLS_DIR=/network/organizations/ordererOrganizations/drunix.local/orderers/orderer.drunix.local/tls
TRUSPEND_DIR=/network/organizations/peerOrganizations/truspend.drunix.local
DIT_DIR=/network/organizations/peerOrganizations/dit.drunix.local

log() { printf '\033[1;34m[drunix]\033[0m %s\n' "$*"; }
fail() { printf '\033[1;31m[drunix] %s\033[0m\n' "$*" >&2; exit 1; }

compose_net() { docker compose -p drunix -f "${PWD}/compose/compose-drunix.yaml" "$@"; }
compose_cc() { docker compose -p drunix-chaincode -f "${PWD}/compose/compose-chaincode.yaml" "$@"; }

# Runs a DRUNIX CLI tool on the network as the host user (generated files stay yours).
tools() {
  docker run --rm --network "$DOCKER_NET" -u "$FABRIC_UID:$FABRIC_GID" -e HOME=/tmp \
    -v "${PWD}:/network" -w /network "$TOOLS_IMAGE" "$@"
}

# Each organisation runs a Lite Peer (peer0: endorses) and a Committing Peer (peer1: validates and
# commits, with the Validation Service vs0). Ports: truspend 7051/7061, dit 9051/9061.
PEERS=(peer0 peer1)

# peer CLI as an organisation's identity: peer_as <truspend|dit> <user> <peer args...>.
# Talks to the Lite Peer (peer0) unless PEER=peer1 is set.
peer_as() {
  local org=$1 user=${2:-Admin} node=${PEER:-peer0}
  shift 2
  local msp dir port
  case "$org:$node" in
    truspend:peer0) msp=TruSpendMSP dir=$TRUSPEND_DIR port=7051 ;;
    truspend:peer1) msp=TruSpendMSP dir=$TRUSPEND_DIR port=7061 ;;
    dit:peer0) msp=InstitutionMSP dir=$DIT_DIR port=9051 ;;
    dit:peer1) msp=InstitutionMSP dir=$DIT_DIR port=9061 ;;
    *) fail "unknown peer $node of $org" ;;
  esac
  local domain=${dir##*/}
  # Bounded, so a peer that cannot reach its chaincode fails the command instead of hanging.
  timeout "${PEER_TIMEOUT:-120}" docker run --rm --network "$DOCKER_NET" -u "$FABRIC_UID:$FABRIC_GID" -e HOME=/tmp \
    -v "${PWD}:/network" -w /network \
    -e CORE_PEER_TLS_ENABLED=true -e CORE_PEER_LOCALMSPID="$msp" -e CORE_PEER_ADDRESS="$node.$domain:$port" \
    -e CORE_PEER_TLS_ROOTCERT_FILE="$dir/peers/$node.$domain/tls/ca.crt" \
    -e CORE_PEER_MSPCONFIGPATH="$dir/users/$user@$domain/msp" \
    "$TOOLS_IMAGE" peer "$@"
}

ORDERER_ARGS=(-o orderer.drunix.local:7050 --ordererTLSHostnameOverride orderer.drunix.local --tls --cafile "$ORDERER_TLS_CA")

require_docker() {
  docker info >/dev/null 2>&1 || fail "Docker is not reachable. Start Docker (or run 'docker context use default') and try again."
}

load_secrets() {
  [ -f "$SECRETS_FILE" ] || fail "Network not created yet. Run ./network.sh up"
  set -a
  # shellcheck disable=SC1090
  . "$SECRETS_FILE"
  set +a
}

retry() {
  local attempts=$1 delay=$2
  shift 2
  for ((i = 1; i <= attempts; i++)); do
    if "$@"; then return 0; fi
    sleep "$delay"
  done
  return 1
}

# The DRUNIX source, pinned to a known commit. Its Dockerfiles build the tools image, which DRUNIX
# does not publish, and the CCaaS builder that the published peer image leaves out.
ensure_drunix_src() {
  if [ ! -d "$DRUNIX_SRC/.git" ]; then
    log "Cloning DRUNIX ($DRUNIX_REPO at $DRUNIX_COMMIT) into network/drunix"
    git clone --quiet "$DRUNIX_REPO" "$DRUNIX_SRC"
    git -C "$DRUNIX_SRC" -c advice.detachedHead=false checkout --quiet "$DRUNIX_COMMIT"
  fi
}

ensure_images() {
  if ! docker image inspect "$TOOLS_IMAGE" >/dev/null 2>&1; then
    ensure_drunix_src
    log "Building $TOOLS_IMAGE from the DRUNIX source (first run only; takes a few minutes)"
    docker build -q -f "$DRUNIX_SRC/images/tools/Dockerfile" -t "$TOOLS_IMAGE" \
      --build-arg UBUNTU_VER=22.04 --build-arg GO_VER=1.26.1 --build-arg DRUNIX_VER="$DRUNIX_VERSION" \
      --build-arg TARGETOS=linux "$DRUNIX_SRC" >/dev/null
  fi
  if ! docker image inspect "$PEER_IMAGE" >/dev/null 2>&1; then
    ensure_drunix_src
    log "Building $PEER_IMAGE (npcioss/drunix-peer plus the CCaaS builder)"
    docker build -q -f "${PWD}/images/drunix-peer.Dockerfile" --build-arg DRUNIX_VERSION="$DRUNIX_VERSION" \
      -t "$PEER_IMAGE" "$DRUNIX_SRC" >/dev/null
  fi
}

# ---------------------------------------------------------------------------

cmd_up() {
  require_docker
  ensure_images
  if [ -f "$SECRETS_FILE" ] && [ -d "$ORGS/peerOrganizations" ]; then
    log "Network already created; starting containers (ledger data is kept)"
    load_secrets
    compose_net up -d --wait
    if [ -f "${PWD}/packages/$CC_NAME.tar.gz" ]; then
      export CHAINCODE_ID
      CHAINCODE_ID=$(package_id)
      compose_cc up -d
    fi
    return
  fi

  log "Generating CA, state database and KeyDB secrets (kept in network/truspend-network/.secrets, gitignored)"
  mkdir -p "${PWD}/.secrets" "$ORGS/fabric-ca/truspend" "$ORGS/fabric-ca/dit" "$ORGS/fabric-ca/orderer" "${PWD}/channel-artifacts"
  chmod 700 "${PWD}/.secrets"
  umask 077
  {
    echo "CA_ADMIN_USER=ca-admin"
    for name in CA_TRUSPEND_PASS CA_DIT_PASS CA_ORDERER_PASS STATEDB_TRUSPEND_PASS STATEDB_DIT_PASS KEYDB_TRUSPEND_PASS KEYDB_DIT_PASS; do
      echo "$name=$(openssl rand -hex 16)"
    done
  } >"$SECRETS_FILE"
  umask 022
  load_secrets

  log "Starting certificate authorities"
  compose_net up -d ca_truspend ca_dit ca_orderer
  for org in truspend dit orderer; do
    retry 30 1 test -f "$ORGS/fabric-ca/$org/tls-cert.pem" || fail "CA $org did not start (docker logs ca_$org)"
  done
  sleep 2

  log "Enrolling identities"
  docker exec -e CLIENTS="truspend-api truspend.role=operator:ecert
sponsor-auditor truspend.role=auditor:ecert" ca_truspend sh /scripts/ca-enroll.sh peer truspend.drunix.local ca-truspend 7054 "${PEERS[*]}"
  docker exec -e CLIENTS="dit-grants-office truspend.role=institution:ecert,truspend.institutionId=INST-DIT:ecert" \
    ca_dit sh /scripts/ca-enroll.sh peer dit.drunix.local ca-dit 8054 "${PEERS[*]}"
  docker exec ca_orderer sh /scripts/ca-enroll.sh orderer drunix.local ca-orderer 9054 orderer

  log "Starting orderer, state databases, KeyDB, validation services and peers (YugabyteDB takes about a minute)"
  compose_net up -d --wait

  log "Creating channel $CHANNEL"
  docker run --rm -u "$FABRIC_UID:$FABRIC_GID" -e HOME=/tmp -e FABRIC_CFG_PATH=/network/configtx \
    -v "${PWD}:/network" -w /network "$TOOLS_IMAGE" \
    configtxgen -profile TruSpendChannel -outputBlock "/network/channel-artifacts/$CHANNEL.block" -channelID "$CHANNEL"
  retry 20 2 tools osnadmin channel join --channelID "$CHANNEL" \
    --config-block "/network/channel-artifacts/$CHANNEL.block" -o orderer.drunix.local:7053 \
    --ca-file "$ORDERER_TLS_CA" --client-cert "$ORDERER_TLS_DIR/server.crt" --client-key "$ORDERER_TLS_DIR/server.key" \
    || fail "orderer could not join the channel"
  # Committing peer first, then the Lite Peer, as in the official test network.
  for org in truspend dit; do
    for node in peer1 peer0; do
      log "Joining $node.$org to $CHANNEL"
      PEER=$node retry 20 2 peer_as "$org" Admin channel join -b "/network/channel-artifacts/$CHANNEL.block" || fail "$node.$org could not join"
    done
  done
  log "DRUNIX network is up. Next: ./network.sh deploy"
}

package_id() {
  tools peer lifecycle chaincode calculatepackageid "/network/packages/$CC_NAME.tar.gz" | tr -d '\r'
}

cmd_deploy() {
  require_docker
  load_secrets

  log "Building chaincode image truspend-chaincode (network/chaincode/truspend)"
  docker build -q -t truspend-chaincode:latest "$CHAINCODE_DIR" >/dev/null

  log "Packaging chaincode-as-a-service ($CC_LABEL)"
  local work
  work=$(mktemp -d)
  mkdir -p "${PWD}/packages"
  cat >"$work/connection.json" <<'JSON'
{ "address": "{{.peername}}_truspend_ccaas:9999", "dial_timeout": "10s", "tls_required": false }
JSON
  printf '{ "type": "ccaas", "label": "%s" }\n' "$CC_LABEL" >"$work/metadata.json"
  # Reproducible archives: the package ID is a hash of the file, so it only changes when the
  # connection details do. New chaincode code ships in the image, not in the package.
  local tar_opts=(--sort=name --mtime='UTC 2026-01-01' --owner=0 --group=0 --numeric-owner)
  tar -C "$work" "${tar_opts[@]}" -cf - connection.json | gzip -n >"$work/code.tar.gz"
  tar -C "$work" "${tar_opts[@]}" -cf - metadata.json code.tar.gz | gzip -n >"${PWD}/packages/$CC_NAME.tar.gz"
  rm -r "$work"

  local pkg
  pkg=$(package_id)
  log "Package ID $pkg"
  # Installed on the Lite Peers, which execute chaincode. Committing peers never run it.
  for org in truspend dit; do
    if peer_as "$org" Admin lifecycle chaincode queryinstalled --output json | grep -q "\"$pkg\""; then
      log "Already installed on Lite Peer peer0.$org"
    else
      log "Installing on Lite Peer peer0.$org"
      peer_as "$org" Admin lifecycle chaincode install "/network/packages/$CC_NAME.tar.gz"
    fi
  done

  log "Starting chaincode containers"
  export CHAINCODE_ID=$pkg
  compose_cc up -d --force-recreate

  # Lifecycle transactions go through the committing peers: the CLI waits for the commit event,
  # and only a CP keeps the ledger and serves block events (a Lite Peer stays at the genesis block).
  local committed sequence org
  committed=$(PEER=peer1 peer_as truspend Admin lifecycle chaincode querycommitted -C "$CHANNEL" -n "$CC_NAME" --output json 2>/dev/null |
    sed -n 's/.*"sequence": *\([0-9]*\).*/\1/p' || true)
  sequence=$((${committed:-0} + 1))
  if [ -n "$committed" ]; then
    # Committed already: nothing to do if both organisations approved this package.
    for org in truspend dit; do
      PEER=peer1 peer_as "$org" Admin lifecycle chaincode queryapproved -C "$CHANNEL" -n "$CC_NAME" --output json 2>/dev/null |
        grep -q "\"$pkg\"" || break
      [ "$org" = dit ] && sequence=
    done
  fi
  if [ -z "$sequence" ]; then
    log "Chaincode definition already committed for this package; new code is live after the container restart"
  else
    [ "$sequence" = 1 ] || log "Package changed; upgrading the chaincode definition to sequence $sequence"
    for org in truspend dit; do
      log "Approving definition for $org"
      PEER=peer1 peer_as "$org" Admin lifecycle chaincode approveformyorg "${ORDERER_ARGS[@]}" --channelID "$CHANNEL" \
        --name "$CC_NAME" --version "$CC_VERSION" --package-id "$pkg" --sequence "$sequence"
    done
    log "Committing definition (both organisations must endorse)"
    PEER=peer1 peer_as truspend Admin lifecycle chaincode commit "${ORDERER_ARGS[@]}" --channelID "$CHANNEL" \
      --name "$CC_NAME" --version "$CC_VERSION" --sequence "$sequence" \
      --peerAddresses peer1.truspend.drunix.local:7061 --tlsRootCertFiles "$TRUSPEND_DIR/peers/peer1.truspend.drunix.local/tls/ca.crt" \
      --peerAddresses peer1.dit.drunix.local:9061 --tlsRootCertFiles "$DIT_DIR/peers/peer1.dit.drunix.local/tls/ca.crt"
  fi

  write_api_env
  cmd_smoke
  log "Deployed. Run the app against DRUNIX with: npm run dev:drunix"
}

write_api_env() {
  # Paths are relative to the repository root, so the file holds nothing machine-specific;
  # npm run dev:drunix resolves them from there.
  local base="network/truspend-network/organizations/peerOrganizations/truspend.drunix.local"
  cat >"${PWD}/drunix-api.env" <<EOF
# Generated by network/truspend-network/network.sh. Points the TruSpend API at the local DRUNIX network.
# Paths are relative to the repository root.
LEDGER_MODE=fabric
FABRIC_PEER_ENDPOINT=localhost:7051
FABRIC_PEER_HOST_ALIAS=peer0.truspend.drunix.local
FABRIC_TLS_CERT_PATH=$base/peers/peer0.truspend.drunix.local/tls/ca.crt
FABRIC_MSP_ID=TruSpendMSP
FABRIC_CERT_PATH=$base/users/truspend-api@truspend.drunix.local/msp/signcerts/cert.pem
FABRIC_KEY_PATH=$base/users/truspend-api@truspend.drunix.local/msp/keystore/key.pem
FABRIC_CHANNEL=$CHANNEL
FABRIC_CHAINCODE=$CC_NAME
EOF
  log "Wrote network/truspend-network/drunix-api.env"
}

cmd_smoke() {
  require_docker
  local out
  log "Query as truspend-api (role operator); waits for the chaincode containers to start"
  out=$(retry 15 2 peer_as truspend truspend-api chaincode query -C "$CHANNEL" -n "$CC_NAME" -c '{"Args":["GetGrantHistory","GRANT-SMOKETEST"]}' 2>/dev/null) \
    || fail "chaincode query failed (docker logs peer0truspend_truspend_ccaas)"
  [ "$out" = "[]" ] || fail "unexpected query result: $out"
  log "OK: chaincode answered $out"
  log "Query as Admin (no truspend.role) must be refused"
  if out=$(peer_as truspend Admin chaincode query -C "$CHANNEL" -n "$CC_NAME" -c '{"Args":["GetGrantHistory","GRANT-SMOKETEST"]}' 2>&1); then
    fail "ABAC check failed: Admin query succeeded"
  fi
  echo "$out" | grep -q ACCESS_DENIED || fail "unexpected error: $out"
  log "OK: ACCESS_DENIED as expected"
  check_peer_roles
}

block_height() {
  PEER=$2 peer_as "$1" Admin channel getinfo -c "$CHANNEL" 2>/dev/null | sed -n 's/.*"height":\([0-9]*\).*/\1/p'
}

installed_count() {
  PEER=$2 peer_as "$1" Admin lifecycle chaincode queryinstalled --output json 2>/dev/null | grep -c '"package_id"' || true
}

# Lite Peers run the chaincode and keep no ledger; committing peers keep the ledger and never run
# chaincode. Both organisations' CPs must hold the same blocks.
check_peer_roles() {
  log "Checking peer roles and ledger replication"
  local expected
  expected=$(block_height truspend peer1)
  for org in truspend dit; do
    local height
    [ "$(installed_count "$org" peer0)" != 0 ] || fail "Lite Peer peer0.$org should have the chaincode installed"
    height=$(block_height "$org" peer0)
    [ "$height" = 1 ] || fail "Lite Peer peer0.$org should keep no ledger, but is at block height $height"
    log "OK: peer0.$org  Lite Peer       chaincode installed, no ledger (genesis block only)"
    [ "$(installed_count "$org" peer1)" = 0 ] || fail "Committing Peer peer1.$org should not have chaincode installed"
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      height=$(block_height "$org" peer1)
      [ "$height" = "$expected" ] && break
      sleep 1
    done
    [ "$height" = "$expected" ] || fail "peer1.$org is at block height $height, expected $expected"
    log "OK: peer1.$org  Committing Peer no chaincode, ledger at block height $height"
  done
}

cmd_status() {
  require_docker
  docker ps --filter network="$DOCKER_NET" --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
  if [ -f "$SECRETS_FILE" ]; then
    PEER=peer1 peer_as truspend Admin lifecycle chaincode querycommitted -C "$CHANNEL" 2>/dev/null || true
  fi
}

cmd_stop() {
  require_docker
  load_secrets
  export CHAINCODE_ID=unused
  compose_cc stop
  compose_net stop
  log "Stopped. Ledger data is kept; ./network.sh up starts it again."
}

cmd_down() {
  require_docker
  log "Stopping chaincode containers and the network"
  export CHAINCODE_ID=unused
  compose_cc down --remove-orphans 2>/dev/null || true
  if [ -f "$SECRETS_FILE" ]; then
    load_secrets
  else
    export CA_ADMIN_USER=x CA_TRUSPEND_PASS=x CA_DIT_PASS=x CA_ORDERER_PASS=x \
      STATEDB_TRUSPEND_PASS=x STATEDB_DIT_PASS=x KEYDB_TRUSPEND_PASS=x KEYDB_DIT_PASS=x
  fi
  compose_net down --volumes --remove-orphans
  docker image rm truspend-chaincode:latest >/dev/null 2>&1 || true
  log "Deleting generated crypto material, channel artifacts and secrets"
  rm -rf -- "${PWD}/organizations" "${PWD}/channel-artifacts" "${PWD}/packages" "${PWD}/.secrets" "${PWD}/drunix-api.env"
  log "Done. For a fresh off-chain store, also drop the MongoDB database TruSpend and delete services/api/.data-drunix (see network/README.md)."
}

case "${1:-}" in
  up) cmd_up ;;
  deploy) cmd_deploy ;;
  smoke) cmd_smoke ;;
  status) cmd_status ;;
  stop) cmd_stop ;;
  down) cmd_down ;;
  *)
    sed -n '2,13p' "${PWD}/$(basename "${BASH_SOURCE[0]}")" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
