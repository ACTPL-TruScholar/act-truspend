'use strict';

const { isUtf8 } = require('node:buffer');

/**
 * In-memory stand-in for the fabric-shim ChaincodeStub, for unit tests.
 * Like Fabric, writes are only visible after the transaction commits (no read-your-writes),
 * key history is newest first, and composite keys use the same \u0000 layout.
 */
class FakeStub {
    constructor() {
        this.state = new Map();
        this.history = new Map();
        this.events = [];
        this.tx = null;
        this.counter = 0;
    }

    begin(date) {
        this.counter += 1;
        this.tx = { txId: `tx${String(this.counter).padStart(4, '0')}`, date, writes: new Map(), event: null };
    }

    commit() {
        const { txId, date, writes, event } = this.tx;
        for (const [key, value] of writes) {
            this.state.set(key, value);
            const entries = this.history.get(key) || [];
            entries.unshift({ txId, timestamp: { seconds: Math.floor(date.getTime() / 1000), nanos: (date.getTime() % 1000) * 1e6 }, isDelete: false, value });
            this.history.set(key, entries);
        }
        if (event) this.events.push(event);
        this.tx = null;
    }

    rollback() {
        this.tx = null;
    }

    getTxID() {
        return this.tx.txId;
    }

    getDateTimestamp() {
        return new Date(this.tx.date.getTime());
    }

    getFunctionAndParameters() {
        return { fcn: this.tx?.fcn ?? '', params: [] };
    }

    async getState(key) {
        return this.state.get(key) || Buffer.alloc(0);
    }

    async putState(key, value) {
        if (!value || value.length === 0) throw new Error('putState with an empty value deletes the key in Fabric');
        // DRUNIX's SQL state database (YugabyteDB) stores values as UTF-8 text: a NUL byte or invalid
        // UTF-8 makes the committing peer fail the whole block.
        const bytes = Buffer.from(value);
        if (bytes.includes(0) || !isUtf8(bytes)) throw new Error(`DRUNIX state values must be UTF-8 text without NUL bytes (key ${JSON.stringify(key)})`);
        this.tx.writes.set(key, bytes);
    }

    createCompositeKey(objectType, attributes) {
        return `\u0000${objectType}\u0000${attributes.map((a) => `${a}\u0000`).join('')}`;
    }

    splitCompositeKey(key) {
        const parts = key.split('\u0000');
        return { objectType: parts[1], attributes: parts.slice(2, -1) };
    }

    getStateByPartialCompositeKey(objectType, attributes) {
        const prefix = this.createCompositeKey(objectType, attributes);
        const keys = [...this.state.keys()].filter((k) => k.startsWith(prefix)).sort();
        return iterator(keys.map((key) => ({ key, value: this.state.get(key) })));
    }

    getHistoryForKey(key) {
        return iterator([...(this.history.get(key) || [])]);
    }

    setEvent(name, payload) {
        this.tx.event = { name, payload: JSON.parse(Buffer.from(payload).toString('utf8')) };
    }
}

function iterator(items) {
    let index = 0;
    let closed = false;
    const it = {
        async next() {
            if (closed) throw new Error('iterator used after close');
            return index < items.length ? { value: items[index++], done: false } : { done: true };
        },
        async close() {
            closed = true;
        },
    };
    return Promise.resolve(it);
}

module.exports = { FakeStub };
