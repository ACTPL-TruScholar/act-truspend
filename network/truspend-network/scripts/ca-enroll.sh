#!/bin/sh
# Runs inside a Fabric CA container (POSIX sh). Enrols the CA admin, registers and enrols the
# organisation's node, admin and application users, and lays out MSP/TLS folders the way
# peers, orderers and clients expect.
#
# Usage: ca-enroll.sh <peer|orderer> <domain> <ca-name> <port> "<node-name> [<node-name>...]"
# Env:   CA_ADMIN_USER, CA_ADMIN_PASS (from the container), CLIENTS (one "name attrs" per line;
#        attrs is "-" or a fabric-ca --id.attrs value such as truspend.role=operator:ecert)
set -eu

KIND=$1
DOMAIN=$2
CA_NAME=$3
PORT=$4
NODES=$5
CLIENTS=${CLIENTS:-}

CA_CERT=/etc/hyperledger/fabric-ca-server/ca-cert.pem
CA_URL=localhost:$PORT
CA_FILE=localhost-$PORT-$CA_NAME.pem

if [ "$KIND" = peer ]; then
  BASE=/organizations/peerOrganizations/$DOMAIN
  NODE_PARENT=$BASE/peers
  NODE_TYPE=peer
else
  BASE=/organizations/ordererOrganizations/$DOMAIN
  NODE_PARENT=$BASE/orderers
  NODE_TYPE=orderer
fi

secret() { head -c 24 /dev/urandom | base64 | tr -d '/+=\n'; }
client() { fabric-ca-client "$@" --caname "$CA_NAME" --tls.certfiles "$CA_CERT"; }

node_ous() {
  cat <<EOF
NodeOUs:
  Enable: true
  ClientOUIdentifier:
    Certificate: cacerts/$CA_FILE
    OrganizationalUnitIdentifier: client
  PeerOUIdentifier:
    Certificate: cacerts/$CA_FILE
    OrganizationalUnitIdentifier: peer
  AdminOUIdentifier:
    Certificate: cacerts/$CA_FILE
    OrganizationalUnitIdentifier: admin
  OrdererOUIdentifier:
    Certificate: cacerts/$CA_FILE
    OrganizationalUnitIdentifier: orderer
EOF
}

# Normalise key and TLS file names so configuration can use fixed paths.
finish_msp() {
  node_ous > "$1/config.yaml"
  for key in "$1"/keystore/*_sk; do [ -e "$key" ] && mv "$key" "$1/keystore/key.pem"; done
  return 0
}

echo "[$CA_NAME] enrolling CA admin"
export FABRIC_CA_CLIENT_HOME=$BASE
mkdir -p "$BASE"
client enroll -u "https://$CA_ADMIN_USER:$CA_ADMIN_PASS@$CA_URL"
node_ous > "$BASE/msp/config.yaml"
mkdir -p "$BASE/msp/tlscacerts" "$BASE/tlsca" "$BASE/ca"
cp "$CA_CERT" "$BASE/msp/tlscacerts/ca.crt"
cp "$CA_CERT" "$BASE/tlsca/tlsca.$DOMAIN-cert.pem"
cp "$CA_CERT" "$BASE/ca/ca.$DOMAIN-cert.pem"

for NODE in $NODES; do
  NODE_DIR=$NODE_PARENT/$NODE.$DOMAIN
  NODE_SECRET=$(secret)
  echo "[$CA_NAME] registering and enrolling $NODE.$DOMAIN (MSP and TLS)"
  client register --id.name "$NODE" --id.secret "$NODE_SECRET" --id.type "$NODE_TYPE" >/dev/null
  client enroll -u "https://$NODE:$NODE_SECRET@$CA_URL" -M "$NODE_DIR/msp"
  finish_msp "$NODE_DIR/msp"
  client enroll -u "https://$NODE:$NODE_SECRET@$CA_URL" -M "$NODE_DIR/tls" --enrollment.profile tls \
    --csr.hosts "$NODE.$DOMAIN" --csr.hosts localhost
  cp "$NODE_DIR"/tls/tlscacerts/* "$NODE_DIR/tls/ca.crt"
  cp "$NODE_DIR"/tls/signcerts/* "$NODE_DIR/tls/server.crt"
  cp "$NODE_DIR"/tls/keystore/* "$NODE_DIR/tls/server.key"
  if [ "$KIND" = orderer ]; then
    mkdir -p "$NODE_DIR/msp/tlscacerts"
    cp "$CA_CERT" "$NODE_DIR/msp/tlscacerts/tlsca.$DOMAIN-cert.pem"
  fi
done

echo "[$CA_NAME] registering Admin"
ADMIN_SECRET=$(secret)
client register --id.name "admin-$NODE_TYPE-org" --id.secret "$ADMIN_SECRET" --id.type admin >/dev/null

echo "[$CA_NAME] enrolling Admin@$DOMAIN"
client enroll -u "https://admin-$NODE_TYPE-org:$ADMIN_SECRET@$CA_URL" -M "$BASE/users/Admin@$DOMAIN/msp"
finish_msp "$BASE/users/Admin@$DOMAIN/msp"

# Application users carry the ABAC attributes the truspend chaincode checks.
echo "$CLIENTS" | while read -r NAME ATTRS; do
  [ -n "$NAME" ] || continue
  USER_SECRET=$(secret)
  echo "[$CA_NAME] registering client $NAME ${ATTRS:+($ATTRS)}"
  if [ "$ATTRS" = "-" ]; then
    client register --id.name "$NAME" --id.secret "$USER_SECRET" --id.type client >/dev/null
  else
    client register --id.name "$NAME" --id.secret "$USER_SECRET" --id.type client --id.attrs "$ATTRS" >/dev/null
  fi
  client enroll -u "https://$NAME:$USER_SECRET@$CA_URL" -M "$BASE/users/$NAME@$DOMAIN/msp"
  finish_msp "$BASE/users/$NAME@$DOMAIN/msp"
done

echo "[$CA_NAME] done"
