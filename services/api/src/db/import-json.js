// One-off migration: loads an old JSON off-chain store (offchain.json) into MongoDB.
// Every record is validated by its model. The target database must be empty.
//
//   npm run db:import -- .data-drunix/offchain.json   (target: MONGODB_DB, default by LEDGER_MODE)
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../config.js';
import { COLLECTIONS, redact, Store } from '../store/store.js';

const file = process.argv[2];
if (!file) {
  process.stderr.write('Usage: npm run db:import -- <path/to/offchain.json>\n');
  process.exit(1);
}

const config = loadConfig();
const source = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
const store = await Store.connect(config.mongo);
try {
  if (!(await store.isEmpty())) {
    throw new Error(`Database ${config.mongo.dbName} already has data; import only into an empty database`);
  }
  for (const name of COLLECTIONS) {
    const records = source[name] ?? [];
    for (const record of records) await store.insert(name, record);
    if (records.length) process.stdout.write(`${name}: ${records.length}\n`);
  }
  process.stdout.write(`Imported ${file} into ${redact(config.mongo.uri)} database ${config.mongo.dbName}\n`);
} finally {
  await store.close();
}
