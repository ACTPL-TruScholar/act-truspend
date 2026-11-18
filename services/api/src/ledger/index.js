import path from 'node:path';
import { FabricLedger } from './fabric.js';
import { LocalDrunixLedger } from './local-drunix.js';

export const OPERATOR_IDENTITY = { mspId: 'TruSpendMSP', role: 'operator' };

export async function createLedger(config, keys, store, clock) {
  if (config.ledgerMode === 'fabric') return FabricLedger.connect(config.fabric, store);
  return LocalDrunixLedger.open({
    filePath: config.dataDir ? path.join(config.dataDir, 'ledger.jsonl') : null,
    endorserKey: keys.material.operatorKey,
    identity: { ...OPERATOR_IDENTITY },
    clock,
  });
}

export * from './types.js';
