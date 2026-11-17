import { createPrivateKey } from 'node:crypto';
import fs from 'node:fs/promises';
import { newId } from '../lib/ids.js';
import { logger } from '../lib/logger.js';
import { EVENT_FOR_FN, LedgerError } from './types.js';

const ERROR_CODES = [
  'INVALID_ARGUMENT',
  'ACCESS_DENIED',
  'ALREADY_EXISTS',
  'NOT_FOUND',
  'INVALID_STATE',
  'GRANT_EXPIRED',
  'INSUFFICIENT_BALANCE',
  'ISSUER_NOT_TRUSTED',
];
const ERROR_PATTERN = new RegExp(`\\b(${ERROR_CODES.join('|')}): ([^\\n]*)`);

/** Maps chaincode "<CODE>: <message>" errors (possibly nested in gateway error details) to LedgerError. */
function toLedgerError(err) {
  if (err instanceof LedgerError) return err;
  const e = err;
  const messages = [...(e.details ?? []).map((d) => d.message ?? ''), e.message ?? ''];
  for (const message of messages) {
    const match = ERROR_PATTERN.exec(message);
    if (match) return new LedgerError(match[1], match[2]);
  }
  return new LedgerError('UNAVAILABLE', e.message ?? 'DRUNIX request failed');
}

/**
 * DRUNIX (Hyperledger Fabric-compatible) adapter using the Fabric Gateway client.
 * Submitted events are also written to an off-chain index so the audit view can list them;
 * a production deployment would populate that index from a block event listener instead.
 */
export class FabricLedger {
  mode = 'fabric';
  networkName;

  contract;
  closables;
  store;

  constructor(contract, closables, store, networkName) {
    this.contract = contract;
    this.closables = closables;
    this.store = store;
    this.networkName = networkName;
  }

  static async connect(config, store) {
    const [fabric, grpc] = await Promise.all([import('@hyperledger/fabric-gateway'), import('@grpc/grpc-js')]).catch(() => {
      throw new Error('LEDGER_MODE=fabric needs @hyperledger/fabric-gateway and @grpc/grpc-js (npm install --include=optional)');
    });
    const [tlsRootCert, credentials, keyPem] = await Promise.all([
      fs.readFile(config.tlsCertPath),
      fs.readFile(config.certPath),
      fs.readFile(config.keyPath),
    ]);
    const client = new grpc.Client(config.peerEndpoint, grpc.credentials.createSsl(tlsRootCert), {
      'grpc.ssl_target_name_override': config.peerHostAlias,
    });
    const gateway = fabric.connect({
      client,
      identity: { mspId: config.mspId, credentials },
      signer: fabric.signers.newPrivateKeySigner(createPrivateKey(keyPem)),
      hash: fabric.hash.sha256,
      evaluateOptions: () => ({ deadline: Date.now() + 5_000 }),
      endorseOptions: () => ({ deadline: Date.now() + 15_000 }),
      submitOptions: () => ({ deadline: Date.now() + 5_000 }),
      commitStatusOptions: () => ({ deadline: Date.now() + 60_000 }),
    });
    const contract = gateway.getNetwork(config.channel).getContract(config.chaincode);
    logger.info('Connected to DRUNIX', {
      peer: config.peerEndpoint,
      channel: config.channel,
      chaincode: config.chaincode,
      mspId: config.mspId,
    });
    return new FabricLedger(contract, [gateway, client], store, `DRUNIX ${config.channel}/${config.chaincode}`);
  }

  async submit(fn, input) {
    try {
      const transaction = await this.contract.newProposal(fn, { arguments: [JSON.stringify(input)] }).endorse();
      const submitted = await transaction.submit();
      const status = await submitted.getStatus();
      if (!status.successful) throw new LedgerError('UNAVAILABLE', `transaction failed validation with code ${status.code}`);
      const result = JSON.parse(Buffer.from(submitted.getResult()).toString('utf8'));
      const txId = submitted.getTransactionId();
      const blockNumber = Number(status.blockNumber);
      const timestamp = ledgerTime(result) ?? new Date().toISOString();
      await this.index(fn, input, result, txId, blockNumber, timestamp);
      return { txId, blockNumber, timestamp, eventType: EVENT_FOR_FN[fn], result };
    } catch (err) {
      throw toLedgerError(err);
    }
  }

  async query(fn, arg) {
    try {
      const bytes = await this.contract.evaluateTransaction(fn, arg);
      return JSON.parse(Buffer.from(bytes).toString('utf8'));
    } catch (err) {
      throw toLedgerError(err);
    }
  }

  async listEvents(filter = {}) {
    const query = {};
    if (filter.grantId) query.grantId = filter.grantId;
    if (filter.txnRef) query.txnRef = filter.txnRef;
    if (filter.eventType) query.eventType = filter.eventType;
    const entries = await this.store.find('ledgerIndex', query, { sort: { timestamp: -1 }, limit: filter.limit ?? 500 });
    return entries.map((e) => ({
      txId: e.txId,
      blockNumber: e.blockNumber,
      blockHash: null,
      timestamp: e.timestamp,
      fn: e.fn,
      eventType: e.eventType,
      grantId: e.grantId ?? null,
      txnRef: e.txnRef ?? null,
      args: null,
      data: e.data,
    }));
  }

  async listBlocks() {
    return null;
  }

  /**
   * Block-level integrity is enforced by DRUNIX ordering and endorsement policy. Here we re-read the
   * most recent decisions from the ledger and check they still match the hashes we indexed.
   */
  async verifyIntegrity() {
    const checkedAt = new Date().toISOString();
    const decided = await this.listEvents({ eventType: 'TransactionDecided', limit: 25 });
    for (const event of decided) {
      const onChain = await this.query('GetDecision', event.data.txnRef);
      if (onChain.decisionHash !== event.data.decisionHash) {
        return {
          mode: 'fabric',
          verified: false,
          blockCount: null,
          headHash: null,
          checkedAt,
          brokenAt: { blockNumber: event.blockNumber ?? -1, reason: `decision ${event.data.txnRef} differs from the indexed record` },
        };
      }
    }
    return {
      mode: 'fabric',
      verified: true,
      blockCount: null,
      headHash: null,
      checkedAt,
      note: `Chain integrity is enforced by DRUNIX consensus. ${decided.length} recent decision(s) re-read from the ledger matched the off-chain index.`,
    };
  }

  async close() {
    for (const c of this.closables) c.close();
  }

  /** The transaction is already committed on DRUNIX, so an indexing failure is logged, not thrown. */
  async index(fn, input, result, txId, blockNumber, timestamp) {
    const args = input;
    const data = result;
    try {
      await this.store.insert('ledgerIndex', {
        id: newId('EVT', 12),
        txId,
        blockNumber,
        timestamp,
        fn,
        eventType: EVENT_FOR_FN[fn],
        grantId: args.grantId ?? data.grantId ?? data.decision?.grantId,
        txnRef: args.txnRef,
        data: result,
      });
    } catch (err) {
      logger.error('Committed DRUNIX transaction could not be added to the event index', { txId, fn, error: err.message });
    }
  }
}

function ledgerTime(result) {
  const r = result;
  return r.review?.reviewedAt ?? r.decidedAt ?? r.grant?.updatedAt ?? r.updatedAt;
}
