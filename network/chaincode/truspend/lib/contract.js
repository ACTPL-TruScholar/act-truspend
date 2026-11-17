'use strict';

const { Contract } = require('fabric-contract-api');
const core = require('./core');

/** ABAC identity from the caller's Fabric CA certificate attributes. */
function callerOf(ctx) {
    return {
        role: ctx.clientIdentity.getAttributeValue('truspend.role'),
        institutionId: ctx.clientIdentity.getAttributeValue('truspend.institutionId'),
    };
}

// Results are returned as JSON strings, which contract-api passes through unchanged.
const write = async (ctx, fn, input) => JSON.stringify(await core.invoke(fn, ctx.stub, callerOf(ctx), input));
const read = async (ctx, fn, arg) => JSON.stringify(await core.query(fn, ctx.stub, callerOf(ctx), arg));

/**
 * The `truspend` contract for DRUNIX. Each transaction delegates to lib/core.js, which holds the
 * rules from docs/drunix-ledger.md. Write functions take one JSON string; queries take a plain string.
 */
class TruSpendContract extends Contract {
    constructor() {
        super('truspend');
    }

    async unknownTransaction(ctx) {
        const { fcn } = ctx.stub.getFunctionAndParameters();
        throw new core.LedgerError('INVALID_ARGUMENT', `unknown function ${fcn}`);
    }

    // ---- Write functions ----

    async RegisterIssuer(ctx, input) {
        return write(ctx, 'RegisterIssuer', input);
    }

    async RevokeIssuer(ctx, input) {
        return write(ctx, 'RevokeIssuer', input);
    }

    async CreateGrant(ctx, input) {
        return write(ctx, 'CreateGrant', input);
    }

    async UpdateConsentPolicy(ctx, input) {
        return write(ctx, 'UpdateConsentPolicy', input);
    }

    async ActivateGrant(ctx, input) {
        return write(ctx, 'ActivateGrant', input);
    }

    async RecordDecision(ctx, input) {
        return write(ctx, 'RecordDecision', input);
    }

    async RecordReview(ctx, input) {
        return write(ctx, 'RecordReview', input);
    }

    async RecordUtilisation(ctx, input) {
        return write(ctx, 'RecordUtilisation', input);
    }

    async UpdateGrantStatus(ctx, input) {
        return write(ctx, 'UpdateGrantStatus', input);
    }

    // ---- Queries ----

    async GetIssuer(ctx, did) {
        return read(ctx, 'GetIssuer', did);
    }

    async GetGrant(ctx, grantId) {
        return read(ctx, 'GetGrant', grantId);
    }

    async GetDecision(ctx, txnRef) {
        return read(ctx, 'GetDecision', txnRef);
    }

    async ListDecisionsByGrant(ctx, grantId) {
        return read(ctx, 'ListDecisionsByGrant', grantId);
    }

    async GetGrantHistory(ctx, grantId) {
        return read(ctx, 'GetGrantHistory', grantId);
    }
}

module.exports = TruSpendContract;
