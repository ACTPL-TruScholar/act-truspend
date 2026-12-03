<img src="../docs/assets/truspend-mark.svg" alt="TruSpend" width="44">

# DRUNIX development network

A local DRUNIX network for TruSpend, built from NPCI's official DRUNIX release ([github.com/npci/drunix](https://github.com/npci/drunix)) and laid out like its test network (`drunix-network/test-network`). DRUNIX is an enterprise fork of Hyperledger Fabric 2.5. It needs only Docker: the DRUNIX tools (`configtxgen`, `osnadmin`, the `peer` CLI) run in a container, and generated files are owned by your user.

```bash
npm run network:up       # first run: clone DRUNIX, build its tools image, create crypto material, start nodes, create the channel
npm run network:deploy   # deploy the JavaScript chaincode (network/chaincode/truspend)
npm run dev:drunix       # AI-Powered Risk Intelligence + API (LEDGER_MODE=fabric) + web, on http://localhost:5173
```

The npm scripts call `truspend-network/network.sh`; you can also run it directly from that folder (`./network.sh up`).

The first `up` takes a few minutes, because it builds the tools image from source. Later runs reuse it. The network uses about 1.2 GB of Docker memory, most of it for the two YugabyteDB instances.

## Layout

This folder follows the official repository's `drunix-network/` layout: the network setup sits next to the chaincode, as `test-network/` sits next to `asset-transfer-basic/`.

```
network/
├── drunix/              # official DRUNIX source (npci/drunix), cloned at a pinned commit by network.sh; gitignored
├── chaincode/
│   ├── truspend/        # JavaScript chaincode: deployed to DRUNIX and run by the API's local simulator
│   └── truspend-go/     # Go implementation of the same contract (alternative, not deployed)
└── truspend-network/    # TruSpend's DRUNIX network, like drunix-network/test-network
    ├── network.sh       # up | deploy | smoke | status | stop | down
    ├── compose/         # orderer, CAs, LP/CP/VS, YugabyteDB, KeyDB; chaincode containers
    ├── configtx/        # channel definition (configtxgen)
    ├── scripts/         # ca-enroll.sh: identities and ABAC attributes, run inside the CA containers
    └── images/          # DRUNIX peer + CCaaS builder Dockerfile
```

No path is tied to one machine. Like the official `network.sh`, the script first moves into its own folder and builds every path from `${PWD}`, so it works wherever the repository is cloned and from any directory. Compose files use paths relative to themselves. `drunix-api.env` stores paths relative to the repository root.

`network.sh` generates these into `truspend-network/` (all gitignored): `organizations/` (crypto material), `channel-artifacts/`, `packages/`, `.secrets/` and `drunix-api.env`.

## What DRUNIX changes

Compared with Hyperledger Fabric, DRUNIX splits each peer into separate parts that scale independently. See `drunix/docs/drunix-arch.md` for the full description.

| Component | Image | Role |
|---|---|---|
| Lite Peer (LP) | `npcioss/drunix-peer` with `CORE_PEER_LITEPEER_ENABLED=true` | Runs the chaincode and signs endorsements. It keeps no ledger, and it forwards commit-status requests to its committing peer. |
| Committing Peer (CP) | `npcioss/drunix-peer` | Receives blocks from the orderer, has them validated by the Validation Service, runs the MVCC check, and commits blocks to the ledger and state database. |
| Validation Service (VS) | `npcioss/drunix-vscc` | Stateless. Checks endorsement policies and signatures for the CP. |
| State database | YugabyteDB (SQL) | One per organisation, shared by its LP, CP and VS, in place of LevelDB or CouchDB |
| Transient store | KeyDB | One per organisation, shared by its LP, CP and VS |

## Topology

| Component | Container | Host port | Organisation |
|---|---|---|---|
| Ordering service (Raft) | `orderer.drunix.local` | 7050, admin 7053 | OrdererMSP |
| TruSpend Lite Peer | `peer0.truspend.drunix.local` | 7051 | TruSpendMSP |
| TruSpend Committing Peer | `peer1.truspend.drunix.local` | 7061 | TruSpendMSP |
| TruSpend Validation Service | `vs0.truspend.drunix.local` | not exposed | TruSpendMSP |
| TruSpend state DB and KeyDB | `statedb.truspend.drunix.local`, `keydb.truspend.drunix.local` | not exposed | TruSpendMSP |
| DIT Lite Peer | `peer0.dit.drunix.local` | 9051 | InstitutionMSP |
| DIT Committing Peer | `peer1.dit.drunix.local` | 9061 | InstitutionMSP |
| DIT Validation Service | `vs0.dit.drunix.local` | not exposed | InstitutionMSP |
| DIT state DB and KeyDB | `statedb.dit.drunix.local`, `keydb.dit.drunix.local` | not exposed | InstitutionMSP |
| Certificate authorities | `ca_truspend`, `ca_dit`, `ca_orderer` | 7054, 8054, 9054 | one per organisation |
| Chaincode (as a service) | `peer0truspend_truspend_ccaas`, `peer0dit_truspend_ccaas` | not exposed | serves the Lite Peers |

The network has these properties:
- **Channel:** `truspend-channel`.
- **Anchor peers:** the committing peers, as in the official test network.
- **Endorsement:** every transaction and the chaincode definition need both organisations (`MAJORITY Endorsement`).
- **Security:**
  - TLS is on everywhere.
  - Host ports are bound to `127.0.0.1` only.
  - YugabyteDB and KeyDB require generated passwords.
- **Storage:** ledger data lives in Docker volumes `drunix_*`.

### How a TruSpend transaction flows

1. **Endorse.** The API sends the proposal to the TruSpend Lite Peer (Fabric Gateway, `localhost:7051`). The Gateway collects endorsements from both organisations' Lite Peers. They run the chaincode, reading state from their organisation's YugabyteDB.
2. **Order.** The orderer puts the transaction in a block.
3. **Validate and commit.** Each committing peer receives the block and sends its transactions to its Validation Service to check the endorsement policy. It then runs the MVCC check and commits the block to its ledger and YugabyteDB.
4. **Commit status.** The Lite Peer forwards the API's commit-status request to its committing peer.

`./network.sh smoke` checks the roles:
- Each Lite Peer has the chaincode installed and stays at block height 1 (the genesis block only).
- Each committing peer has no chaincode installed.
- Both committing peers are at the same block height.

## Identities

| Identity | Organisation | Certificate attributes | Used by |
|---|---|---|---|
| `truspend-api` | TruSpendMSP | `truspend.role=operator` | The TruSpend API (Fabric Gateway) |
| `sponsor-auditor` | TruSpendMSP | `truspend.role=auditor` | Read-only queries |
| `dit-grants-office` | InstitutionMSP | `truspend.role=institution`, `truspend.institutionId=INST-DIT` | Institution-side calls |
| `Admin@…` | each org | none | Channel and lifecycle administration (chaincode calls are refused) |

Enrolment secrets are random and used once. The CA bootstrap, YugabyteDB and KeyDB passwords are generated into `truspend-network/.secrets/network.env` (mode 0600, gitignored).

## Commands

Run from `network/truspend-network`.

| Command | What it does |
|---|---|
| `./network.sh up` | First run: clone DRUNIX into `network/drunix` (pinned commit), build the images, create everything. Later runs: start the containers again, keeping ledger data. |
| `./network.sh deploy` | Build the chaincode image, then package it, install it on the Lite Peers, approve and commit it (through the committing peers), write `drunix-api.env` and run the smoke test. Re-run it after chaincode changes. |
| `./network.sh smoke` | Query as `truspend-api` (expects `[]`), then as `Admin` (expects `ACCESS_DENIED`); check the Lite Peer and committing peer roles and ledger replication |
| `./network.sh status` | Containers and the committed chaincode |
| `./network.sh stop` | Stop the containers, keeping ledger data |
| `./network.sh down` | Remove containers, volumes, crypto material, packages and secrets. The DRUNIX checkout and images are kept. |

`npm run dev:drunix` reads `truspend-network/drunix-api.env`. It keeps its off-chain records in the MongoDB database `TruSpend`, and its keys in `services/api/.data-drunix`, separate from local mode. After `./network.sh down`, drop that database and delete that folder too, so the off-chain records do not refer to a ledger that no longer exists:

```bash
mongosh mongodb://localhost:27017/TruSpend --eval 'db.dropDatabase()'
rm -rf services/api/.data-drunix
```

### Images

| Image | Source |
|---|---|
| `npcioss/drunix-orderer`, `npcioss/drunix-peer`, `npcioss/drunix-vscc` (1.0.0) | Published by NPCI on Docker Hub |
| `npcioss/drunix-tools:1.0.0` | Built locally from `drunix/images/tools/Dockerfile`. NPCI does not publish it. |
| `truspend/drunix-peer:1.0.0` | `npcioss/drunix-peer` plus the chaincode-as-a-service builder, built from `drunix/ccaas_builder` (`truspend-network/images/drunix-peer.Dockerfile`). The published peer image leaves the builder out, although its `core.yaml` expects it. |
| `yugabytedb/yugabyte:2025.2.0.0-b131`, `eqalpha/keydb` | The versions the official test network uses |

## Differences from the official test network

| Official test network | Here | Why |
|---|---|---|
| `cryptogen` | Fabric CA, with ABAC attributes on client certificates | The chaincode authorises callers by certificate attributes |
| Peers mount the Docker socket to build chaincode | Chaincode as a service (CCaaS) | No Docker socket inside containers; works with Docker 29 (the official script needs Docker 28 or earlier) |
| Default YugabyteDB credentials, empty KeyDB password, database and KeyDB ports published | Generated passwords; nothing published but the peers, orderer and CAs | Secure defaults |
| SQL connection pools of 50 | 20 open, 5 idle | Fits a laptop's Docker memory |

## Troubleshooting

- **"Docker is not reachable":** start Docker. If you use Docker Desktop but it is stopped, either start it or switch to the system engine with `docker context use default`.
- **Chaincode errors:** run `docker logs peer0truspend_truspend_ccaas`, then the Lite Peer logs (`docker logs peer0.truspend.drunix.local`).
- **A committing peer exited:** check `docker logs peer1.truspend.drunix.local` for a `panic`. If it failed to write a block to YugabyteDB, the block stays in the ledger and the peer fails again on restart. Fix the cause, then recreate the network with `down` and `up`.
- **State values must be UTF-8 text:** YugabyteDB rejects a NUL byte or invalid UTF-8 in any value that chaincode writes, and the committing peer then fails the block. See [docs/drunix-ledger.md](../docs/drunix-ledger.md).
- **Ports in use:** stop the other service, or change the host ports in `truspend-network/compose/compose-drunix.yaml` and `FABRIC_PEER_ENDPOINT` in `drunix-api.env`.
- **Keepalive warnings:** `too_many_pings` warnings mean the gRPC keepalive settings do not match. The orderer and peers accept pings every 25 s (`*_KEEPALIVE_*MININTERVAL`), which is more often than clients send them (60 s), so these warnings should not appear.

## Moving to a hosted DRUNIX network

This network is for development. To use a hosted DRUNIX channel:

1. Ask the network operator for these:
   - a channel;
   - client identities carrying the `truspend.role` attributes;
   - a Lite Peer endpoint and its TLS CA certificate.
2. Deploy `network/chaincode/truspend` there, either packaged as a node chaincode or as CCaaS with its Dockerfile.
3. Fill in the `FABRIC_*` values in `services/api/.env` and set `LEDGER_MODE=fabric`.

Any deployment to a shared network should go through change management and security review.
