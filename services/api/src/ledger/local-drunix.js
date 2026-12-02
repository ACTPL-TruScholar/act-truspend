import { isUtf8 } from 'node:buffer';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { hashRecord, sha256Hex } from '../lib/canonical.js';
import { signBytes, toPublicJwk, verifyBytes } from '../lib/keys.js';
import { logger } from '../lib/logger.js';
import { invokeChaincode, queryChaincode, replayLegacyActivation } from './chaincode.js';

const GENESIS_PREV_HASH = '0'.repeat(64);

function iterate(items) {
  let index = 0;
  return Promise.resolve({
    next: async () => (index < items.length ? { value: items[index++], done: false } : { done: true }),
    close: async () => undefined,
  });
}

/**
 * Fabric-like stub for one transaction: reads see committed state only (no read-your-writes),
 * writes are staged until the block is committed, and history is newest first.
 */
class TxStub {
  writes = new Map();
  event = null;
  state;
  history;
  txId;
  time;

  constructor(state, history, txId, time) {
    this.state = state;
    this.history = history;
    this.txId = txId;
    this.time = time;
  }

  async getState(key) {
    return this.state.get(key) ?? Buffer.alloc(0);
  }

  async putState(key, value) {
    if (value.length === 0) throw new Error('putState with an empty value');
    // DRUNIX's SQL state database stores values as UTF-8 text; a NUL byte would fail the block.
    const bytes = Buffer.from(value);
    if (bytes.includes(0) || !isUtf8(bytes)) throw new Error('DRUNIX state values must be UTF-8 text without NUL bytes');
    this.writes.set(key, bytes);
  }

  createCompositeKey(objectType, attributes) {
    return `\u0000${objectType}\u0000${attributes.map((a) => `${a}\u0000`).join('')}`;
  }

  splitCompositeKey(key) {
    const parts = key.split('\u0000');
    return { objectType: parts[1] ?? '', attributes: parts.slice(2, -1) };
  }

  getStateByPartialCompositeKey(objectType, attributes) {
    const prefix = this.createCompositeKey(objectType, attributes);
    const keys = [...this.state.keys()].filter((k) => k.startsWith(prefix)).sort();
    return iterate(keys.map((key) => ({ key, value: this.state.get(key) })));
  }

  getHistoryForKey(key) {
    return iterate([...(this.history.get(key) ?? [])]);
  }

  getTxID() {
    return this.txId;
  }

  getDateTimestamp() {
    return new Date(this.time.getTime());
  }

  setEvent(_name, payload) {
    this.event = JSON.parse(Buffer.from(payload).toString('utf8'));
  }
}

/**
 * Local stand-in for a DRUNIX network: an append-only, hash-chained block file with one
 * endorsed transaction per block. Every transaction runs through the real `truspend` JavaScript
 * chaincode, and world state is rebuilt by replaying the chain on start-up.
 */
export class LocalDrunixLedger {
  mode = 'local';
  networkName = 'DRUNIX local simulator';

  filePath;
  endorserKey;
  endorserPublicKey;
  identity;
  clock;

  blocks = [];
  state = new Map();
  history = new Map();
  queue = Promise.resolve();

  constructor(options) {
    this.filePath = options.filePath;
    this.endorserKey = options.endorserKey;
    this.endorserPublicKey = toPublicJwk(options.endorserKey);
    this.identity = options.identity;
    this.clock = options.clock ?? (() => new Date());
  }

  /** Opens the ledger and replays any existing block file into world state. */
  static async open(options) {
    const ledger = new LocalDrunixLedger(options);
    await ledger.load();
    return ledger;
  }

  async submit(fn, input) {
    const run = this.queue.catch(() => undefined).then(() => this.commitTransaction(fn, input));
    this.queue = run;
    return run;
  }

  async query(fn, arg) {
    const stub = new TxStub(this.state, this.history, '', this.clock());
    return await queryChaincode(fn, stub, this.identity, arg);
  }

  async listEvents(filter = {}) {
    const out = [];
    for (let i = this.blocks.length - 1; i >= 0 && out.length < (filter.limit ?? 500); i--) {
      const event = toEvent(this.blocks[i]);
      if (filter.grantId && event.grantId !== filter.grantId) continue;
      if (filter.txnRef && event.txnRef !== filter.txnRef) continue;
      if (filter.eventType && event.eventType !== filter.eventType) continue;
      out.push(event);
    }
    return structuredClone(out);
  }

  async listBlocks(limit = 50) {
    return this.blocks
      .slice(-limit)
      .reverse()
      .map((b) => ({
        blockNumber: b.blockNumber,
        timestamp: b.timestamp,
        hash: b.hash,
        prevHash: b.prevHash,
        dataHash: b.dataHash,
        txId: b.tx.txId,
        fn: b.tx.fn,
        eventType: b.tx.event.eventType,
        endorsedBy: b.tx.endorsement.mspId,
      }));
  }

  /**
   * Re-reads the block file from disk and checks every hash link and endorsement signature,
   * so edits made to the file while the service is running are detected.
   */
  async verifyIntegrity() {
    const checkedAt = new Date().toISOString();
    const lines =
      this.filePath && fs.existsSync(this.filePath)
        ? fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean)
        : this.filePath
          ? []
          : this.blocks.map((b) => JSON.stringify(b));

    let prevHash = GENESIS_PREV_HASH;
    for (let i = 0; i < lines.length; i++) {
      let block;
      try {
        block = JSON.parse(lines[i]);
      } catch {
        return this.broken(checkedAt, i, lines.length, 'block is not valid JSON');
      }
      const problem = this.checkBlock(block, i, prevHash);
      if (problem) return this.broken(checkedAt, i, lines.length, problem);
      prevHash = block.hash;
    }
    if (lines.length < this.blocks.length) {
      return this.broken(
        checkedAt,
        lines.length,
        lines.length,
        `${this.blocks.length - lines.length} committed block(s) are missing from the ledger file`,
      );
    }
    if (lines.length > 0 && this.blocks.length > 0 && prevHash !== this.blocks[this.blocks.length - 1].hash) {
      return this.broken(checkedAt, lines.length - 1, lines.length, 'head block does not match the committed chain');
    }
    return { mode: 'local', verified: true, blockCount: lines.length, headHash: lines.length ? prevHash : null, checkedAt };
  }

  async close() {
    await this.queue.catch(() => undefined);
  }

  /** Clears the chain (demo reset only). */
  reset() {
    this.blocks = [];
    this.state.clear();
    this.history.clear();
    if (this.filePath && fs.existsSync(this.filePath)) fs.rmSync(this.filePath);
  }

  // ---- internals ----

  async commitTransaction(fn, input) {
    const previous = this.blocks[this.blocks.length - 1];
    const now = this.clock().getTime();
    const timestamp = new Date(previous ? Math.max(now, Date.parse(previous.timestamp) + 1) : now).toISOString();
    const txId = sha256Hex(randomBytes(32));
    const args = JSON.parse(JSON.stringify(input));

    const stub = new TxStub(this.state, this.history, txId, new Date(timestamp));
    const result = await invokeChaincode(fn, stub, this.identity, JSON.stringify(args));

    const core = { txId, fn, args, creator: this.identity, event: stub.event };
    const signature = signBytes(this.endorserKey, Buffer.from(hashRecord(core), 'hex')).toString('base64url');
    const tx = { ...core, endorsement: { mspId: this.identity.mspId, publicKeyJwk: this.endorserPublicKey, signature } };
    const header = { blockNumber: this.blocks.length, timestamp, prevHash: previous?.hash ?? GENESIS_PREV_HASH, dataHash: hashRecord(tx) };
    const block = { ...header, tx, hash: hashRecord(header) };

    if (this.filePath) fs.appendFileSync(this.filePath, `${JSON.stringify(block)}\n`, { mode: 0o600 });
    this.blocks.push(block);
    this.applyWrites(stub.writes, txId, timestamp);

    return { txId, blockNumber: block.blockNumber, timestamp, eventType: stub.event.eventType, result: result };
  }

  applyWrites(writes, txId, timestamp) {
    const millis = Date.parse(timestamp);
    for (const [key, value] of writes) {
      this.state.set(key, value);
      const entries = this.history.get(key) ?? [];
      entries.unshift({ txId, timestamp: { seconds: Math.floor(millis / 1000), nanos: (millis % 1000) * 1e6 }, isDelete: false, value });
      this.history.set(key, entries);
    }
  }

  checkBlock(block, expectedNumber, prevHash) {
    if (block.blockNumber !== expectedNumber) return `expected block number ${expectedNumber}, found ${block.blockNumber}`;
    if (block.prevHash !== prevHash) return 'previous-hash link is broken';
    if (hashRecord(block.tx) !== block.dataHash) return 'transaction data does not match dataHash';
    const header = { blockNumber: block.blockNumber, timestamp: block.timestamp, prevHash: block.prevHash, dataHash: block.dataHash };
    if (hashRecord(header) !== block.hash) return 'block hash does not match header';
    const { endorsement, ...core } = block.tx;
    if (endorsement.publicKeyJwk.x !== this.endorserPublicKey.x) return 'endorsement is not from the trusted operator key';
    const signed = verifyBytes(
      this.endorserPublicKey,
      Buffer.from(hashRecord(core), 'hex'),
      Buffer.from(endorsement.signature, 'base64url'),
    );
    if (!signed) return 'endorsement signature is invalid';
    return null;
  }

  broken(checkedAt, blockNumber, blockCount, reason) {
    return { mode: 'local', verified: false, blockCount, headHash: null, checkedAt, brokenAt: { blockNumber, reason } };
  }

  async load() {
    if (!this.filePath) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) return;
    const lines = fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean);
    let prevHash = GENESIS_PREV_HASH;
    for (const [i, line] of lines.entries()) {
      const block = JSON.parse(line);
      const problem = this.checkBlock(block, i, prevHash);
      if (problem) logger.warn('Local ledger integrity problem on load', { blockNumber: i, problem });
      // Replay through the chaincode so world state reflects what the chain actually records.
      const stub = new TxStub(this.state, this.history, block.tx.txId, new Date(block.timestamp));
      try {
        // Historical issuer registrations predate the nullable BBS-key field. Normalise only
        // the replay input; the original block, hashes and endorsement stay untouched.
        const args = block.tx.fn === 'RegisterIssuer' && !Object.hasOwn(block.tx.args, 'bbsPublicKeyMultibase')
          ? { ...block.tx.args, bbsPublicKeyMultibase: null } : block.tx.args;
        // Activations from before the Aadhaar (OVSE) check was required are replayed with the rules of
        // that time, so those grants stay ACTIVE and no identity check is invented for them.
        if (block.tx.fn === 'ActivateGrant' && !Object.hasOwn(args, 'identityCheck')) {
          await replayLegacyActivation(stub, block.tx.creator, JSON.stringify(args));
        } else {
          await invokeChaincode(block.tx.fn, stub, block.tx.creator, JSON.stringify(args));
        }
        this.applyWrites(stub.writes, block.tx.txId, block.timestamp);
      } catch (err) {
        logger.warn('Local ledger replay failed for block', { blockNumber: i, error: err.message });
      }
      this.blocks.push(block);
      prevHash = block.hash;
    }
    logger.info('Local DRUNIX ledger loaded', { blocks: this.blocks.length });
  }
}

function toEvent(block) {
  const args = block.tx.args;
  const data = block.tx.event.data;
  const grantId = args.grantId ?? data.grantId ?? data.decision?.grantId ?? null;
  return {
    txId: block.tx.txId,
    blockNumber: block.blockNumber,
    blockHash: block.hash,
    timestamp: block.timestamp,
    fn: block.tx.fn,
    eventType: block.tx.event.eventType,
    grantId,
    txnRef: args.txnRef ?? null,
    args: block.tx.args,
    data: block.tx.event.data,
  };
}
