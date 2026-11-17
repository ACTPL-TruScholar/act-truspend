import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createContext } from './context.js';
import { logger } from './lib/logger.js';

const EXPIRY_SWEEP_MS = 60_000;

const config = loadConfig();
const ctx = await createContext(config);
const app = createApp(ctx);

const server = app.listen(config.port, config.host, () => {
  logger.info('TruSpend API listening', {
    url: `http://${config.host}:${config.port}`,
    ledger: ctx.ledger.networkName,
    guardianAi: config.guardianUrl,
    env: config.env,
  });
  if (config.env === 'production' && config.allowDemoReset) {
    logger.warn('Demo reset is enabled: institution admins can wipe and reseed all off-chain data. Use only with synthetic data.');
  }
  if (ctx.keys.material.demoPasswordGenerated && config.env !== 'production') {
    // Shown once on the console only, so the synthetic demo accounts can be used locally.
    process.stdout.write(
      `\n  Demo accounts: admin.dit | ananya | kabir | meera | auditor\n  Demo password: ${ctx.keys.material.demoPassword}  (set DEMO_PASSWORD in services/api/.env to choose your own)\n\n`,
    );
  }
});

const sweep = setInterval(() => {
  ctx.grants.expireDue().catch((err) => logger.error('Expiry sweep failed', { error: err.message }));
}, EXPIRY_SWEEP_MS);
sweep.unref();

async function shutdown(signal) {
  logger.info('Shutting down', { signal });
  clearInterval(sweep);
  server.close();
  await ctx.close();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
