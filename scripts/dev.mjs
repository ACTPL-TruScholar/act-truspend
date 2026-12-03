#!/usr/bin/env node
// Starts AI-Powered Risk Intelligence, the TruSpend API and the web app together, with prefixed output.
// Usage: npm run dev   (run `npm run setup` once first)
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const drunix = process.argv.includes('--drunix');
const guardianDir = path.join(root, 'services', 'guardian-ai');
const venvPython = process.platform === 'win32' ? path.join(guardianDir, '.venv', 'Scripts', 'python.exe') : path.join(guardianDir, '.venv', 'bin', 'python');

// --drunix: point the API at the local DRUNIX network (network/truspend-network/network.sh writes drunix-api.env).
let apiEnv = {};
if (drunix) {
  const envFile = path.join(root, 'network', 'truspend-network', 'drunix-api.env');
  if (!existsSync(envFile)) {
    console.error('[dev] network/truspend-network/drunix-api.env not found. Run `npm run network:up` and `npm run network:deploy` first.');
    process.exit(1);
  }
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (!match) continue;
    // File paths in drunix-api.env are relative to the repository root, so it works on any machine.
    apiEnv[match[1]] = match[1].endsWith('_PATH') && !path.isAbsolute(match[2]) ? path.resolve(root, match[2]) : match[2];
  }
  // Keep the off-chain store for the DRUNIX ledger separate from the local simulator's.
  apiEnv.DATA_DIR = process.env.DATA_DIR ?? '.data-drunix';
}

const services = [
  existsSync(venvPython)
    ? { name: 'guardian', color: 35, cmd: venvPython, args: ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8001', '--no-access-log'], cwd: guardianDir }
    : null,
  { name: 'api', color: 36, cmd: process.execPath, args: ['--env-file-if-exists=.env', '--watch', 'src/server.js'], cwd: path.join(root, 'services', 'api'), env: apiEnv },
  { name: 'web', color: 32, cmd: process.execPath, args: [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')], cwd: path.join(root, 'apps', 'web') },
].filter(Boolean);

if (!existsSync(venvPython)) {
  console.warn('\x1b[33m[dev] AI-Powered Risk Intelligence virtualenv not found; run `npm run setup:guardian`. Payments will be routed for manual approval until it runs.\x1b[0m');
}

const children = [];
for (const s of services) {
  // Own process group per service, so watcher-spawned grandchildren are stopped with it.
  const child = spawn(s.cmd, s.args, { cwd: s.cwd, env: { ...process.env, ...(s.env ?? {}), FORCE_COLOR: '1' }, detached: process.platform !== 'win32' });
  const prefix = `\x1b[${s.color}m[${s.name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) out.write(prefix + line + '\n');
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => {
    process.stdout.write(`${prefix}exited with code ${code}\n`);
    shutdown(code ?? 1);
  });
  children.push(child);
}

console.log(`\n  TruSpend dev stack starting${drunix ? ' on the DRUNIX network' : ''}. Open http://localhost:5173\n`);

let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) {
    if (c.exitCode !== null) continue;
    try {
      if (process.platform === 'win32') c.kill('SIGTERM');
      else process.kill(-c.pid, 'SIGTERM');
    } catch {
      // already gone
    }
  }
  setTimeout(() => process.exit(code), 500);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
