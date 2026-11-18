'use strict';

/** Error codes from docs/drunix-ledger.md. Clients parse the "<CODE>: <message>" prefix. */
const ERROR_CODES = Object.freeze([
    'INVALID_ARGUMENT',
    'ACCESS_DENIED',
    'ALREADY_EXISTS',
    'NOT_FOUND',
    'INVALID_STATE',
    'GRANT_EXPIRED',
    'INSUFFICIENT_BALANCE',
    'ISSUER_NOT_TRUSTED',
]);

class LedgerError extends Error {
    /**
     * @param {string} code one of ERROR_CODES
     * @param {string} detail human-readable explanation (no personal data)
     */
    constructor(code, detail) {
        super(`${code}: ${detail}`);
        this.name = 'LedgerError';
        this.code = code;
        this.detail = detail;
    }
}

module.exports = { ERROR_CODES, LedgerError };
