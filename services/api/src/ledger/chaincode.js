import { createRequire } from 'node:module';
import { LedgerError } from './types.js';

const require = createRequire(import.meta.url);
const core = require('@truspend/chaincode/lib/core.js');

const callerOf = (identity) => ({ role: identity.role, institutionId: identity.institutionId ?? null });

/** Chaincode errors carry "<CODE>: <detail>"; surface them as the API's LedgerError. */
function toLedgerError(err) {
  const e = err;
  return typeof e?.code === 'string' && typeof e.detail === 'string' ? new LedgerError(e.code, e.detail) : err;
}

export async function invokeChaincode(fn, stub, identity, input) {
  try {
    return await core.invoke(fn, stub, callerOf(identity), input);
  } catch (err) {
    throw toLedgerError(err);
  }
}

/** Replays an ActivateGrant block from before the Aadhaar check was required (simulator start-up only). */
export async function replayLegacyActivation(stub, identity, input) {
  try {
    return await core.replayLegacyActivation(stub, callerOf(identity), input);
  } catch (err) {
    throw toLedgerError(err);
  }
}

export async function queryChaincode(fn, stub, identity, arg) {
  try {
    return await core.query(fn, stub, callerOf(identity), arg);
  } catch (err) {
    throw toLedgerError(err);
  }
}
