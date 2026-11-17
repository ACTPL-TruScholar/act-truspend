import { loadConfig } from '../config.js';
import { createContext, resetDemo } from '../context.js';

// Resets local demo data: `npm run seed` (stop the API first).
const config = loadConfig();
const ctx = await createContext(config, { seed: false });
await resetDemo(ctx);
await ctx.close();
process.stdout.write(`Demo data reset in MongoDB database ${config.mongo.dbName}\n`);
