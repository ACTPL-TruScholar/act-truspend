'use strict';

/**
 * TruSpend ledger logic (docs/drunix-ledger.md), independent of the Fabric runtime.
 *
 * It works against any object that offers the subset of the fabric-shim ChaincodeStub used here:
 * getState, putState, createCompositeKey, splitCompositeKey, getStateByPartialCompositeKey,
 * getHistoryForKey, getTxID, getDateTimestamp and setEvent. On DRUNIX that is the real stub
 * (via lib/contract.js); the TruSpend API's local ledger simulator passes an in-memory stub, so
 * both run exactly this code.
 *
 * `caller` is { role, institutionId } taken from the client certificate attributes
 * truspend.role and truspend.institutionId.
 */

const { LedgerError } = require('./errors');
const { validators: v, parseInput, checkArg } = require('./validation');

const ROLES = ['operator', 'institution', 'auditor'];
const DECISION_INDEX = 'decision~grant';
// Index entries carry no data, but DRUNIX's SQL state database stores values as UTF-8 text, so the
// usual single NUL byte would fail the block on the committing peer.
const INDEX_ENTRY = Buffer.from('{}');

const EVENT_FOR_FN = Object.freeze({
    RegisterIssuer: 'IssuerRegistered',
    RevokeIssuer: 'IssuerRevoked',
    CreateGrant: 'GrantCreated',
    UpdateConsentPolicy: 'ConsentPolicyUpdated',
    ActivateGrant: 'GrantActivated',
    RecordDecision: 'TransactionDecided',
    RecordReview: 'TransactionReviewed',
    RecordUtilisation: 'UtilisationRecorded',
    UpdateGrantStatus: 'GrantStatusChanged',
});
const WRITE_FUNCTIONS = Object.freeze(Object.keys(EVENT_FOR_FN));
const QUERY_FUNCTIONS = Object.freeze(['GetIssuer', 'GetGrant', 'GetDecision', 'ListDecisionsByGrant', 'GetGrantHistory']);

const STATUS_TRANSITIONS = Object.freeze({
    ACTIVE: ['SUSPENDED', 'CLOSED', 'EXPIRED'],
    SUSPENDED: ['ACTIVE', 'CLOSED', 'EXPIRED'],
    PENDING_ELIGIBILITY: ['CLOSED', 'EXPIRED'],
});

const SPECS = {
    RegisterIssuer: { did: v.did, name: v.text, publicKeyJwk: v.publicKeyJwk, bbsPublicKeyMultibase: v.bbsPublicKey },
    RevokeIssuer: { did: v.did, reason: v.text },
    CreateGrant: {
        grantId: v.id,
        programRef: v.id,
        institutionId: v.id,
        beneficiaryRef: v.hash,
        amountPaise: v.paise,
        currency: v.currency,
        validFrom: v.timestamp,
        validUntil: v.timestamp,
        consentPolicyHash: v.hash,
    },
    UpdateConsentPolicy: { grantId: v.id, consentVersion: v.consentVersion, consentPolicyHash: v.hash },
    ActivateGrant: { grantId: v.id, presentationHash: v.hash, issuerDid: v.did, termsHash: v.hash, identityCheck: v.identityCheck },
    RecordDecision: {
        txnRef: v.id,
        grantId: v.id,
        amountPaise: v.paise,
        category: v.category,
        merchantId: v.id,
        decision: v.oneOf(['APPROVED', 'FLAGGED', 'APPROVAL_REQUIRED', 'REJECTED']),
        riskScore: v.riskScore,
        reasonCodes: v.reasonCodes,
        decisionHash: v.hash,
    },
    RecordReview: { txnRef: v.id, outcome: v.oneOf(['APPROVED', 'REJECTED']), reviewerRef: v.reviewerRef, noteHash: v.hash },
    RecordUtilisation: { txnRef: v.id, paymentRefHash: v.hash },
    UpdateGrantStatus: { grantId: v.id, status: v.oneOf(['ACTIVE', 'SUSPENDED', 'CLOSED', 'EXPIRED']), reason: v.text },
};

// ---- State helpers ----

const issuerKey = (did) => `ISSUER~${did}`;
const grantKey = (grantId) => `GRANT~${grantId}`;
const decisionKey = (txnRef) => `DECISION~${txnRef}`;

/** JSON with keys sorted recursively, so every endorsing peer writes identical bytes. */
function stableStringify(value) {
    const sort = (x) => {
        if (Array.isArray(x)) return x.map(sort);
        if (x !== null && typeof x === 'object') {
            return Object.keys(x)
                .sort()
                .reduce((out, k) => ((out[k] = sort(x[k])), out), {});
        }
        return x;
    };
    return JSON.stringify(sort(value));
}

async function readJson(stub, key) {
    const bytes = await stub.getState(key);
    if (!bytes || bytes.length === 0) return null;
    return JSON.parse(Buffer.from(bytes).toString('utf8'));
}

async function writeJson(stub, key, value) {
    await stub.putState(key, Buffer.from(stableStringify(value)));
}

async function loadGrant(stub, grantId) {
    const grant = await readJson(stub, grantKey(grantId));
    if (!grant) throw new LedgerError('NOT_FOUND', `grant ${grantId} not found`);
    return grant;
}

async function loadDecision(stub, txnRef) {
    const decision = await readJson(stub, decisionKey(txnRef));
    if (!decision) throw new LedgerError('NOT_FOUND', `decision ${txnRef} not found`);
    return decision;
}

/** Drains a fabric-shim iterator ({ value, done } from next()) and always closes it. */
async function drain(iteratorPromise, map) {
    const iterator = await iteratorPromise;
    const out = [];
    try {
        for (;;) {
            const res = await iterator.next();
            if (res.value) out.push(map(res.value));
            if (res.done) break;
        }
    } finally {
        await iterator.close();
    }
    return out;
}

/** Ledger time (transaction timestamp, identical on every endorser), truncated to milliseconds. */
const ledgerTime = (stub) => stub.getDateTimestamp().toISOString();
const ms = (iso) => Date.parse(iso);

function protoTimeToIso(ts) {
    if (!ts) return null;
    if (typeof ts.toDate === 'function') return ts.toDate().toISOString();
    const seconds = Number(String(ts.seconds ?? 0));
    const nanos = Number(ts.nanos ?? 0);
    return new Date(seconds * 1000 + Math.floor(nanos / 1e6)).toISOString();
}

// ---- Access control ----

function callerRole(caller) {
    const role = caller && caller.role;
    if (!ROLES.includes(role)) throw new LedgerError('ACCESS_DENIED', 'caller has no recognised truspend.role attribute');
    return role;
}

function requireRole(caller, fn, allowed) {
    const role = callerRole(caller);
    if (!allowed.includes(role)) throw new LedgerError('ACCESS_DENIED', `role ${role} may not call ${fn}`);
    return role;
}

function requireOwnInstitution(caller, institutionId) {
    if (caller.role === 'institution' && caller.institutionId !== institutionId) {
        throw new LedgerError('ACCESS_DENIED', 'institution callers may only act on their own grants');
    }
}

/** Checks applied before any approved spend: active, inside the validity window, enough balance. */
function assertSpendable(grant, amountPaise, now, checkStart) {
    if (grant.status !== 'ACTIVE') throw new LedgerError('INVALID_STATE', `grant ${grant.grantId} is ${grant.status}`);
    if (ms(now) >= ms(grant.validUntil)) throw new LedgerError('GRANT_EXPIRED', `grant ${grant.grantId} expired at ${grant.validUntil}`);
    if (checkStart && ms(now) < ms(grant.validFrom)) {
        throw new LedgerError('GRANT_EXPIRED', `grant ${grant.grantId} is not valid until ${grant.validFrom}`);
    }
    const available = grant.amountPaise - grant.utilisedPaise;
    if (amountPaise > available) {
        throw new LedgerError('INSUFFICIENT_BALANCE', `amount ${amountPaise} exceeds available balance ${available}`);
    }
}

// ---- Write functions ----

/**
 * Sets a PENDING_ELIGIBILITY grant ACTIVE. `input.identityCheck` (Aadhaar OVSE outcome) is present for
 * every activation since it became required, and absent only when replaying older blocks.
 */
async function activateGrant(stub, input) {
    const grant = await loadGrant(stub, input.grantId);
    if (grant.status !== 'PENDING_ELIGIBILITY') throw new LedgerError('INVALID_STATE', `grant ${grant.grantId} is ${grant.status}`);
    const issuer = await readJson(stub, issuerKey(input.issuerDid));
    if (!issuer || issuer.status !== 'ACTIVE') {
        throw new LedgerError('ISSUER_NOT_TRUSTED', `issuer ${input.issuerDid} is not an active registered issuer`);
    }
    const now = ledgerTime(stub);
    if (ms(now) >= ms(grant.validUntil)) throw new LedgerError('GRANT_EXPIRED', `grant ${grant.grantId} expired at ${grant.validUntil}`);
    const updated = {
        ...grant,
        status: 'ACTIVE',
        eligibility: {
            presentationHash: input.presentationHash,
            issuerDid: input.issuerDid,
            ...(input.identityCheck ? { identityCheck: input.identityCheck } : {}),
            verifiedAt: now,
        },
        studentConsent: { termsHash: input.termsHash, acceptedAt: now },
        updatedAt: now,
    };
    await writeJson(stub, grantKey(grant.grantId), updated);
    return updated;
}

const handlers = {
    async RegisterIssuer(stub, caller, raw) {
        const role = requireRole(caller, 'RegisterIssuer', ['operator']);
        const input = parseInput(raw, SPECS.RegisterIssuer);
        const existing = await readJson(stub, issuerKey(input.did));
        if (existing && existing.status === 'ACTIVE') throw new LedgerError('ALREADY_EXISTS', `issuer ${input.did} is already registered`);
        const now = ledgerTime(stub);
        const issuer = {
            docType: 'issuer',
            did: input.did,
            name: input.name,
            publicKeyJwk: input.publicKeyJwk,
            // Verifies the issuer's BBS+ (bbs-2023) credentials; null if it issues none.
            bbsPublicKeyMultibase: input.bbsPublicKeyMultibase,
            status: 'ACTIVE',
            registeredBy: role,
            registeredAt: now,
            updatedAt: now,
        };
        await writeJson(stub, issuerKey(input.did), issuer);
        return issuer;
    },

    async RevokeIssuer(stub, caller, raw) {
        requireRole(caller, 'RevokeIssuer', ['operator']);
        const input = parseInput(raw, SPECS.RevokeIssuer);
        const issuer = await readJson(stub, issuerKey(input.did));
        if (!issuer) throw new LedgerError('NOT_FOUND', `issuer ${input.did} not found`);
        if (issuer.status !== 'ACTIVE') throw new LedgerError('INVALID_STATE', `issuer ${input.did} is ${issuer.status}`);
        const updated = { ...issuer, status: 'REVOKED', updatedAt: ledgerTime(stub) };
        await writeJson(stub, issuerKey(input.did), updated);
        return updated;
    },

    async CreateGrant(stub, caller, raw) {
        const role = requireRole(caller, 'CreateGrant', ['operator', 'institution']);
        const input = parseInput(raw, SPECS.CreateGrant);
        requireOwnInstitution(caller, input.institutionId);
        if (ms(input.validUntil) <= ms(input.validFrom)) throw new LedgerError('INVALID_ARGUMENT', 'validUntil must be after validFrom');
        if (await readJson(stub, grantKey(input.grantId))) throw new LedgerError('ALREADY_EXISTS', `grant ${input.grantId} already exists`);
        const now = ledgerTime(stub);
        const grant = {
            docType: 'grant',
            grantId: input.grantId,
            programRef: input.programRef,
            institutionId: input.institutionId,
            beneficiaryRef: input.beneficiaryRef,
            amountPaise: input.amountPaise,
            currency: 'INR',
            validFrom: input.validFrom,
            validUntil: input.validUntil,
            status: 'PENDING_ELIGIBILITY',
            consentVersion: 1,
            consentPolicyHash: input.consentPolicyHash,
            eligibility: null,
            studentConsent: null,
            utilisedPaise: 0,
            createdBy: role,
            createdAt: now,
            updatedAt: now,
        };
        await writeJson(stub, grantKey(input.grantId), grant);
        return grant;
    },

    async UpdateConsentPolicy(stub, caller, raw) {
        requireRole(caller, 'UpdateConsentPolicy', ['operator', 'institution']);
        const input = parseInput(raw, SPECS.UpdateConsentPolicy);
        const grant = await loadGrant(stub, input.grantId);
        requireOwnInstitution(caller, grant.institutionId);
        if (grant.status === 'CLOSED' || grant.status === 'EXPIRED') {
            throw new LedgerError('INVALID_STATE', `grant ${grant.grantId} is ${grant.status}`);
        }
        if (input.consentVersion !== grant.consentVersion + 1) {
            throw new LedgerError('INVALID_STATE', `consentVersion must be ${grant.consentVersion + 1}`);
        }
        const updated = { ...grant, consentVersion: input.consentVersion, consentPolicyHash: input.consentPolicyHash, updatedAt: ledgerTime(stub) };
        await writeJson(stub, grantKey(grant.grantId), updated);
        return updated;
    },

    async ActivateGrant(stub, caller, raw) {
        requireRole(caller, 'ActivateGrant', ['operator']);
        return activateGrant(stub, parseInput(raw, SPECS.ActivateGrant));
    },

    async RecordDecision(stub, caller, raw) {
        requireRole(caller, 'RecordDecision', ['operator']);
        const input = parseInput(raw, SPECS.RecordDecision);
        const grant = await loadGrant(stub, input.grantId);
        if (await readJson(stub, decisionKey(input.txnRef))) throw new LedgerError('ALREADY_EXISTS', `decision ${input.txnRef} already exists`);
        const now = ledgerTime(stub);
        if (input.decision === 'APPROVED') assertSpendable(grant, input.amountPaise, now, true);
        const decision = {
            docType: 'decision',
            txnRef: input.txnRef,
            grantId: input.grantId,
            amountPaise: input.amountPaise,
            category: input.category,
            merchantId: input.merchantId,
            decision: input.decision,
            riskScore: input.riskScore,
            reasonCodes: input.reasonCodes,
            decisionHash: input.decisionHash,
            decidedAt: now,
            review: null,
            utilisation: null,
        };
        await writeJson(stub, decisionKey(input.txnRef), decision);
        await stub.putState(stub.createCompositeKey(DECISION_INDEX, [input.grantId, input.txnRef]), INDEX_ENTRY);
        return decision;
    },

    async RecordReview(stub, caller, raw) {
        requireRole(caller, 'RecordReview', ['operator', 'institution']);
        const input = parseInput(raw, SPECS.RecordReview);
        const decision = await loadDecision(stub, input.txnRef);
        const grant = await loadGrant(stub, decision.grantId);
        requireOwnInstitution(caller, grant.institutionId);
        if ((decision.decision !== 'FLAGGED' && decision.decision !== 'APPROVAL_REQUIRED') || decision.review !== null) {
            throw new LedgerError('INVALID_STATE', `decision ${decision.txnRef} is not awaiting review`);
        }
        const now = ledgerTime(stub);
        if (input.outcome === 'APPROVED') assertSpendable(grant, decision.amountPaise, now, true);
        const updated = {
            ...decision,
            review: { outcome: input.outcome, reviewerRef: input.reviewerRef, noteHash: input.noteHash, reviewedAt: now },
        };
        await writeJson(stub, decisionKey(decision.txnRef), updated);
        return updated;
    },

    async RecordUtilisation(stub, caller, raw) {
        requireRole(caller, 'RecordUtilisation', ['operator']);
        const input = parseInput(raw, SPECS.RecordUtilisation);
        const decision = await loadDecision(stub, input.txnRef);
        const approved = decision.decision === 'APPROVED' || (decision.review !== null && decision.review.outcome === 'APPROVED');
        if (!approved) throw new LedgerError('INVALID_STATE', `decision ${decision.txnRef} is not approved`);
        if (decision.utilisation !== null) throw new LedgerError('ALREADY_EXISTS', `utilisation for ${decision.txnRef} already recorded`);
        const grant = await loadGrant(stub, decision.grantId);
        const now = ledgerTime(stub);
        assertSpendable(grant, decision.amountPaise, now, false);
        const updatedGrant = { ...grant, utilisedPaise: grant.utilisedPaise + decision.amountPaise, updatedAt: now };
        const updatedDecision = {
            ...decision,
            utilisation: {
                paymentRefHash: input.paymentRefHash,
                amountPaise: decision.amountPaise,
                balanceAfterPaise: updatedGrant.amountPaise - updatedGrant.utilisedPaise,
                recordedAt: now,
            },
        };
        await writeJson(stub, grantKey(grant.grantId), updatedGrant);
        await writeJson(stub, decisionKey(decision.txnRef), updatedDecision);
        return { decision: updatedDecision, grant: updatedGrant };
    },

    async UpdateGrantStatus(stub, caller, raw) {
        requireRole(caller, 'UpdateGrantStatus', ['operator', 'institution']);
        const input = parseInput(raw, SPECS.UpdateGrantStatus);
        const grant = await loadGrant(stub, input.grantId);
        requireOwnInstitution(caller, grant.institutionId);
        const allowed = STATUS_TRANSITIONS[grant.status] || [];
        if (!allowed.includes(input.status)) {
            throw new LedgerError('INVALID_STATE', `cannot change grant status from ${grant.status} to ${input.status}`);
        }
        const now = ledgerTime(stub);
        if (input.status === 'EXPIRED' && ms(now) < ms(grant.validUntil)) {
            throw new LedgerError('INVALID_STATE', `grant ${grant.grantId} is valid until ${grant.validUntil}`);
        }
        if (grant.status === 'SUSPENDED' && input.status === 'ACTIVE' && ms(now) >= ms(grant.validUntil)) {
            throw new LedgerError('GRANT_EXPIRED', `grant ${grant.grantId} expired at ${grant.validUntil}`);
        }
        const updated = { ...grant, status: input.status, updatedAt: now };
        await writeJson(stub, grantKey(grant.grantId), updated);
        return updated;
    },
};

/**
 * Runs a write function and emits its chaincode event.
 * @returns {Promise<object>} the updated document(s)
 */
async function invoke(fn, stub, caller, rawInput) {
    if (!WRITE_FUNCTIONS.includes(fn)) throw new LedgerError('INVALID_ARGUMENT', `unknown function ${fn}`);
    const result = await handlers[fn](stub, caller, rawInput);
    const eventType = EVENT_FOR_FN[fn];
    const payload = { eventType, txId: stub.getTxID(), timestamp: ledgerTime(stub), data: result };
    stub.setEvent(eventType, Buffer.from(JSON.stringify(payload)));
    return result;
}

/** Runs a query function. Arguments are plain strings. */
async function query(fn, stub, caller, arg) {
    callerRole(caller);
    switch (fn) {
        case 'GetIssuer': {
            const issuer = await readJson(stub, issuerKey(checkArg(arg, v.did, 'did')));
            if (!issuer) throw new LedgerError('NOT_FOUND', `issuer ${arg} not found`);
            return issuer;
        }
        case 'GetGrant':
            return loadGrant(stub, checkArg(arg, v.id, 'grantId'));
        case 'GetDecision':
            return loadDecision(stub, checkArg(arg, v.id, 'txnRef'));
        case 'ListDecisionsByGrant': {
            checkArg(arg, v.id, 'grantId');
            const txnRefs = await drain(stub.getStateByPartialCompositeKey(DECISION_INDEX, [arg]), (kv) => stub.splitCompositeKey(kv.key).attributes[1]);
            const decisions = [];
            for (const txnRef of txnRefs.sort()) decisions.push(await loadDecision(stub, txnRef));
            return decisions;
        }
        case 'GetGrantHistory':
            checkArg(arg, v.id, 'grantId');
            return drain(stub.getHistoryForKey(grantKey(arg)), (mod) => ({
                txId: mod.txId,
                timestamp: protoTimeToIso(mod.timestamp),
                isDelete: Boolean(mod.isDelete),
                value: mod.isDelete || !mod.value || mod.value.length === 0 ? null : JSON.parse(Buffer.from(mod.value).toString('utf8')),
            }));
        default:
            throw new LedgerError('INVALID_ARGUMENT', `unknown query ${fn}`);
    }
}

/**
 * Replays an ActivateGrant block written before the Aadhaar check was required, with the rules of that
 * time. Only a ledger simulator that rebuilds world state from old blocks needs this; it is not a
 * contract function, so no client can call it on a DRUNIX network.
 */
async function replayLegacyActivation(stub, caller, raw) {
    requireRole(caller, 'ActivateGrant', ['operator']);
    const { identityCheck: _required, ...v1 } = SPECS.ActivateGrant;
    const result = await activateGrant(stub, parseInput(raw, v1));
    stub.setEvent(EVENT_FOR_FN.ActivateGrant, Buffer.from(JSON.stringify({ eventType: EVENT_FOR_FN.ActivateGrant, txId: stub.getTxID(), timestamp: ledgerTime(stub), data: result })));
    return result;
}

module.exports = { invoke, query, replayLegacyActivation, WRITE_FUNCTIONS, QUERY_FUNCTIONS, EVENT_FOR_FN, LedgerError, stableStringify };
