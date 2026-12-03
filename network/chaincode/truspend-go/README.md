<img src="../../../docs/assets/truspend-mark.svg" alt="TruSpend" width="44">

# TruSpend chaincode, Go implementation (alternative)

> The chaincode deployed by `network/truspend-network/network.sh` and used by the API's local simulator is the **JavaScript** version in [`network/chaincode/truspend`](../truspend). This Go version implements the same contract and is kept as an alternative; it is not deployed by default.

Go chaincode for DRUNIX (Hyperledger Fabric-compatible). It implements the ledger contract in [`docs/drunix-ledger.md`](../../docs/drunix-ledger.md): issuers, purpose-bound grants, AI-Powered Risk Intelligence decisions, reviews and utilisation. The API's local simulator follows the same contract.

No personal data goes on the ledger: only references, SHA-256 hashes, amounts in paise and state changes.

## Layout

| Path | Purpose |
|---|---|
| `main.go` | Entry point: peer-launched mode, or CCaaS server when `CHAINCODE_SERVER_ADDRESS` and `CHAINCODE_ID` are set |
| `contract/contract.go` | `TruSpendContract`: write and query functions, state helpers, events |
| `contract/models.go` | World-state documents (JSON field order follows the spec) |
| `contract/validation.go` | Strict input decoding and field validation |
| `contract/access.go` | ABAC from certificate attributes |
| `contract/errors.go` | `"<CODE>: <message>"` errors |
| `contract/*_test.go` | Unit tests with an in-memory Fabric stub, plus an end-to-end test through `contractapi` |

## Versions

Default (patched) dependency set:

- `go 1.26.0` in `go.mod`.
- `fabric-contract-api-go/v2 v2.2.2`. This pulls in `fabric-chaincode-go/v2 v2.3.1-0.20260319210430-56968fdc7833`, a pre-release pseudo-version that contract-api v2.2.2 itself requires.
- `google.golang.org/grpc v1.83.2` and `golang.org/x/net v0.62.0` (v0.60.0 and later fix the HTTP/2 and HTML advisories in x/net; they need go 1.26).
- `govulncheck` reports no vulnerabilities for this set.

Where it runs:

- **CCaaS (option B, recommended):** works on every Fabric 2.5 peer. The `Dockerfile` builds with its own Go toolchain (`golang:1.27-alpine`, which must be at least the `go` directive), so the Go version in the peer's ccenv does not matter.
- **Peer-launched (option A):** needs a ccenv with Go 1.26 or newer. No Fabric 2.5 ccenv ships Go 1.26, so use CCaaS (option B), or vendor and build against a ccenv that has it.

Contract-api v2.2.3 (the latest) needs go 1.26.7, which no Fabric 2.5 ccenv ships, so it is not used.

### Fallback for in-peer builds on Fabric < 2.5.14 (not recommended)

Use this only if peers must build the chaincode themselves and run Fabric 2.5.10–2.5.13 (ccenv Go 1.23.x). Pin `go 1.23.0` with contract-api `v2.2.0`:

Rebuild `go.mod` from a minimal file. Downgrading in place with `go get` leaves other modules at go-1.25-only versions, and the `go` directive then moves back up.

```bash
cat > go.mod <<'EOF'
module github.com/ACTPL-TruScholar/act-truspend/network/chaincode/truspend-go

go 1.23.0

require (
	github.com/hyperledger/fabric-chaincode-go/v2 v2.3.0
	github.com/hyperledger/fabric-contract-api-go/v2 v2.2.0
)
EOF
rm go.sum
go get google.golang.org/grpc@v1.75.1 golang.org/x/net@v0.43.0 github.com/hyperledger/fabric-protos-go-apiv2@v0.3.7
go mod tidy   # the go directive stays 1.23.0; all tests pass on this set
```

**This fallback carries four known gRPC advisories that `govulncheck` reports as reachable.** They are fixed only in grpc ≥ v1.83.1, which needs go ≥ 1.25:

- GO-2026-4762: authorisation bypass via a missing leading slash in `:path`.
- GO-2026-6061: xDS RBAC engine and HTTP/2 transport server.
- GO-2026-6348
- GO-2026-6443

Move to the default set (or CCaaS) as soon as the peers allow it.

## Build and test

```bash
cd network/chaincode/truspend-go
go mod tidy
go build ./...
go vet ./...
go test -race ./...
gofmt -l .        # must print nothing
```

## Functions

Write functions take **one JSON string argument**, return the updated document as JSON and emit exactly one event. Unknown fields, wrong-case keys, duplicate keys and trailing data are rejected with `INVALID_ARGUMENT`. Query functions take plain strings.

| Function | Roles | Event |
|---|---|---|
| `RegisterIssuer` `{did, name, publicKeyJwk}` | operator | `IssuerRegistered` |
| `RevokeIssuer` `{did, reason}` | operator | `IssuerRevoked` |
| `CreateGrant` `{grantId, programRef, institutionId, beneficiaryRef, amountPaise, currency, validFrom, validUntil, consentPolicyHash}` | operator, institution (own) | `GrantCreated` |
| `UpdateConsentPolicy` `{grantId, consentVersion, consentPolicyHash}` | operator, institution (own) | `ConsentPolicyUpdated` |
| `ActivateGrant` `{grantId, presentationHash, issuerDid, termsHash}` | operator | `GrantActivated` |
| `RecordDecision` `{txnRef, grantId, amountPaise, category, merchantId, decision, riskScore, reasonCodes, decisionHash}` | operator | `TransactionDecided` |
| `RecordReview` `{txnRef, outcome, reviewerRef, noteHash}` | operator, institution (own grant) | `TransactionReviewed` |
| `RecordUtilisation` `{txnRef, paymentRefHash}` returns `{decision, grant}` | operator | `UtilisationRecorded` |
| `UpdateGrantStatus` `{grantId, status, reason}` | operator, institution (own) | `GrantStatusChanged` |
| `GetIssuer(did)`, `GetGrant(grantId)`, `GetDecision(txnRef)` | operator, institution, auditor | – |
| `ListDecisionsByGrant(grantId)` sorted by `txnRef`, `[]` if none | operator, institution, auditor | – |
| `GetGrantHistory(grantId)` `[{txId, timestamp, isDelete, value}]` | operator, institution, auditor | – |

Error codes: `INVALID_ARGUMENT`, `ACCESS_DENIED`, `ALREADY_EXISTS`, `NOT_FOUND`, `INVALID_STATE`, `GRANT_EXPIRED`, `INSUFFICIENT_BALANCE`, `ISSUER_NOT_TRUSTED`.

Implementation choices where the spec is silent:

- Timestamps must use the canonical form `YYYY-MM-DDTHH:MM:SS.sssZ` (the output of `Date.prototype.toISOString`).
- `did` must follow W3C DID syntax.
- Lengths are counted in UTF-16 code units, as JavaScript does.
- `riskScore` and `reasonCodes` must be present (`null` and `[]` are allowed).
- Query arguments are format-checked (`INVALID_ARGUMENT`).
- `GetGrantHistory` keeps the ledger's order, which is newest first on Fabric 2.x.
- Unexpected ledger failures are reported as `INVALID_STATE`.

## Identities (Fabric CA attributes)

Access control reads two attributes from the caller's enrolment certificate, so they **must be registered with `:ecert`**. Re-enrol after you change them.

```bash
# Secrets come from the environment; never put them in scripts or history.
fabric-ca-client register --id.name truspend-operator --id.type client \
  --id.secret "$OPERATOR_SECRET" --id.attrs 'truspend.role=operator:ecert'

fabric-ca-client register --id.name inst-dit-admin --id.type client \
  --id.secret "$INSTITUTION_SECRET" \
  --id.attrs 'truspend.role=institution:ecert,truspend.institutionId=INST-DIT:ecert'

fabric-ca-client register --id.name sponsor-auditor --id.type client \
  --id.secret "$AUDITOR_SECRET" --id.attrs 'truspend.role=auditor:ecert'
```

Roles are `operator`, `institution` or `auditor` (case-sensitive). Any other value, a missing role, or an institution identity without a valid `truspend.institutionId` is denied.

ABAC does not check the MSP ID. Only CAs of trusted organisations should issue `truspend.role`. Combine this with a suitable endorsement policy.

## Deploy to a Fabric / DRUNIX channel

> Follow your change-management process and get the deployment reviewed before you touch a shared or production network.

The peer needs `core.ledger.history.enableHistoryDatabase=true` (the default) for `GetGrantHistory`.

### Option A: peer-launched (golang builder)

```bash
# Optional, for peers without internet access:
go mod vendor
peer lifecycle chaincode package truspend.tar.gz --path ./network/chaincode/truspend-go --lang golang --label truspend_1.0
peer lifecycle chaincode install truspend.tar.gz                  # on every Lite Peer (DRUNIX) or endorsing peer
peer lifecycle chaincode queryinstalled                           # note the package ID
export CC_PACKAGE_ID=truspend_1.0:<hash>

peer lifecycle chaincode approveformyorg -o "$ORDERER" --tls --cafile "$ORDERER_CA" \
  --channelID "$CHANNEL" --name truspend --version 1.0 --sequence 1 --package-id "$CC_PACKAGE_ID"
peer lifecycle chaincode checkcommitreadiness --channelID "$CHANNEL" --name truspend --version 1.0 --sequence 1
peer lifecycle chaincode commit -o "$ORDERER" --tls --cafile "$ORDERER_CA" \
  --channelID "$CHANNEL" --name truspend --version 1.0 --sequence 1 \
  --peerAddresses "$PEER1" --tlsRootCertFiles "$PEER1_CA"   # repeat for each org's peer
peer lifecycle chaincode querycommitted --channelID "$CHANNEL" --name truspend
```

No `--init-required`: the contract has no `Init` step.

### Option B: Chaincode-as-a-Service (CCaaS)

The peer must have the `ccaas` external builder configured. It is bundled with Fabric 2.4+ peer images.

1. Build the image: `docker build -t truspend-ccaas:1.0 network/chaincode/truspend-go`
2. Package the connection details:

   ```bash
   cat > connection.json <<'EOF'
   { "address": "truspend-ccaas:9999", "dial_timeout": "10s", "tls_required": true,
     "client_auth_required": false, "root_cert": "<PEM of the CA that signed the chaincode server cert>" }
   EOF
   echo '{"type":"ccaas","label":"truspend_1.0"}' > metadata.json
   tar cfz code.tar.gz connection.json
   tar cfz truspend-ccaas.tar.gz metadata.json code.tar.gz
   peer lifecycle chaincode install truspend-ccaas.tar.gz
   ```

3. Run the container with the package ID and TLS material:

   ```bash
   docker run -d --name truspend-ccaas \
     -e CHAINCODE_ID="$CC_PACKAGE_ID" -e CHAINCODE_SERVER_ADDRESS=0.0.0.0:9999 \
     -e CHAINCODE_TLS_KEY=/tls/server.key -e CHAINCODE_TLS_CERT=/tls/server.crt \
     -e CHAINCODE_CLIENT_CA_CERT=/tls/peer-client-ca.crt \
     -v "$PWD/tls:/tls:ro" truspend-ccaas:1.0
   ```

   TLS is enabled by default. `CHAINCODE_TLS_DISABLED=true` is for local development only (and needs `"tls_required": false`). If you set `CHAINCODE_CLIENT_CA_CERT`, set `client_auth_required`, `client_key` and `client_cert` in `connection.json`.

4. Approve and commit as in option A.

### Example invocation (synthetic data)

```bash
peer chaincode invoke -o "$ORDERER" --tls --cafile "$ORDERER_CA" -C "$CHANNEL" -n truspend \
  -c '{"function":"UpdateGrantStatus","Args":["{\"grantId\":\"GRANT-TEST0001\",\"status\":\"SUSPENDED\",\"reason\":\"Sponsor review\"}"]}'
peer chaincode query -C "$CHANNEL" -n truspend -c '{"function":"GetGrant","Args":["GRANT-TEST0001"]}'
```
