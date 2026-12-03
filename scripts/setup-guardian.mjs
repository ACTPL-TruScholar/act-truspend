#!/usr/bin/env node
// Creates the AI-Powered Risk Intelligence virtualenv, installs pinned dependencies and trains the model if needed.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'services', 'guardian-ai');
const win = process.platform === 'win32';
const python = path.join(dir, '.venv', win ? 'Scripts' : 'bin', win ? 'python.exe' : 'python');
const run = (cmd, args) => execFileSync(cmd, args, { cwd: dir, stdio: 'inherit' });

if (!existsSync(python)) {
  console.log('[setup] Creating Python virtualenv in services/guardian-ai/.venv');
  run(win ? 'python' : 'python3', ['-m', 'venv', '.venv']);
}
console.log('[setup] Installing AI-Powered Risk Intelligence dependencies');
run(python, ['-m', 'pip', 'install', '--quiet', '-r', 'requirements.txt']);
if (!existsSync(path.join(dir, 'models', 'guardian_iforest.joblib'))) {
  console.log('[setup] Training the AI-Powered Risk Intelligence model on synthetic data');
  run(python, ['-m', 'training.train']);
}
console.log('[setup] AI-Powered Risk Intelligence ready');
