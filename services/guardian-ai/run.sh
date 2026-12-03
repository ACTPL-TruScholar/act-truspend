#!/usr/bin/env bash
# Start AI-Powered Risk Intelligence. Config via env: GUARDIAN_HOST (default 127.0.0.1),
# GUARDIAN_PORT (default 8001), GUARDIAN_MODEL_PATH (default models/guardian_iforest.joblib).
set -euo pipefail
cd "$(dirname "$0")"
PYTHON="${PYTHON:-.venv/bin/python}"
exec "$PYTHON" -m uvicorn app.main:app \
  --host "${GUARDIAN_HOST:-127.0.0.1}" \
  --port "${GUARDIAN_PORT:-8001}" \
  --no-access-log
