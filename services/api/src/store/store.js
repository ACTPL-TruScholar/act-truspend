import mongoose from 'mongoose';
import { CASE_INSENSITIVE } from '../db/models/common.js';
import { defineModels, SCHEMAS } from '../db/models/index.js';

export { CASE_INSENSITIVE };

/** Internal fields that callers never see. */
const HIDDEN = { _id: 0, _rev: 0 };
const MAX_UPDATE_ATTEMPTS = 10;

/**
 * Off-chain store on MongoDB (database `TruSpend` by default). Services address collections by
 * name ('grants', 'students', …) and get plain objects back, keyed by each record's string `id`.
 * Every write goes through the Mongoose models in src/db/models, so it is validated first.
 */
export class Store {
  connection;
  models;

  constructor(connection, models) {
    this.connection = connection;
    this.models = models;
  }

  /** Connects and builds the indexes. `uri` e.g. mongodb://localhost:27017, `dbName` e.g. TruSpend. */
  static async connect({ uri, dbName, maxPoolSize = 10 }) {
    // A small pool: every connection costs the server a thread and file descriptors.
    const connection = mongoose.createConnection(uri, { dbName, maxPoolSize, serverSelectionTimeoutMS: 5000, autoIndex: false });
    try {
      await connection.asPromise();
    } catch (err) {
      throw new Error(`Cannot connect to MongoDB at ${redact(uri)} (database ${dbName}): ${err.message}`, { cause: err });
    }
    const models = defineModels(connection);
    // One collection at a time, so start-up does not open a connection per collection.
    for (const model of Object.values(models)) await model.createIndexes();
    return new Store(connection, models);
  }

  model(name) {
    const model = this.models[name];
    if (!model) throw new Error(`Unknown collection ${name}`);
    return model;
  }

  isConnected() {
    return this.connection.readyState === 1;
  }

  async isEmpty() {
    return (await this.models.institutions.countDocuments({}, { limit: 1 })) === 0;
  }

  async get(name, id) {
    return (await this.model(name).findOne({ id }, HIDDEN).lean()) ?? undefined;
  }

  async all(name, options = {}) {
    return this.find(name, {}, options);
  }

  /** `filter` is a MongoDB query; `sort`, e.g. { createdAt: -1 }; `collation` for case-insensitive matches. */
  async find(name, filter = {}, { sort, limit, collation } = {}) {
    let query = this.model(name).find(filter, HIDDEN);
    if (collation) query = query.collation(collation);
    if (sort) query = query.sort(sort);
    if (limit) query = query.limit(limit);
    return query.lean();
  }

  async findOne(name, filter, { collation } = {}) {
    let query = this.model(name).findOne(filter, HIDDEN);
    if (collation) query = query.collation(collation);
    return (await query.lean()) ?? undefined;
  }

  async insert(name, item) {
    const doc = await this.model(name).create({ ...item, _rev: 0 });
    return toRecord(doc);
  }

  /**
   * Read-modify-write with optimistic concurrency: `change` receives the current record and returns
   * the next one. If another writer saved the record in between, the change is re-applied to the
   * newer version, so concurrent updates are never lost.
   */
  async update(name, id, change) {
    const model = this.model(name);
    for (let attempt = 1; attempt <= MAX_UPDATE_ATTEMPTS; attempt++) {
      const current = await model.findOne({ id }).lean();
      if (!current) throw new Error(`${name}/${id} not found`);
      const { _id, _rev, ...record } = current;
      const doc = new model({ ...change(record), _id, id, _rev: _rev + 1 });
      await doc.validate();
      const result = await model.collection.replaceOne({ _id, _rev }, doc.toObject({ flattenMaps: true, depopulate: true }));
      if (result.matchedCount === 1) return toRecord(doc);
      // Someone else saved first: back off briefly (with jitter) and retry on the newer version.
      await new Promise((resolve) => setTimeout(resolve, attempt * (2 + Math.random() * 8)));
    }
    throw new Error(`${name}/${id} kept changing concurrently; update abandoned after ${MAX_UPDATE_ATTEMPTS} attempts`);
  }

  async remove(name, id) {
    await this.model(name).deleteOne({ id });
  }

  /** Deletes every record in every collection (demo reset). */
  async clear() {
    await Promise.all(Object.values(this.models).map((model) => model.deleteMany({})));
  }

  /** Drops the whole database (tests). */
  async dropDatabase() {
    await this.connection.dropDatabase();
  }

  async close() {
    await this.connection.close();
  }
}

export const COLLECTIONS = Object.keys(SCHEMAS);

function toRecord(doc) {
  const { _id, _rev, ...record } = doc.toObject({ flattenMaps: true, versionKey: false });
  return record;
}

/** Hides credentials in a connection string before it is logged. */
export function redact(uri) {
  return uri.replace(/\/\/[^@/]*@/, '//***@');
}
