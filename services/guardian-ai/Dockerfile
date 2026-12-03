# AI-Powered Risk Intelligence service (prototype). Build from services/guardian-ai:
#   docker build -t truspend/guardian-ai .
#   docker run --rm -p 8001:8001 truspend/guardian-ai
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    GUARDIAN_HOST=0.0.0.0 \
    GUARDIAN_PORT=8001

WORKDIR /srv/guardian-ai

RUN groupadd --system guardian \
 && useradd --system --gid guardian --no-create-home --shell /usr/sbin/nologin guardian

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY app ./app
COPY training ./training

# Train the deterministic model at build time; the artefact stays root-owned (read-only for the app user).
RUN python -m training.train

USER guardian
EXPOSE 8001

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:%s/health' % os.environ.get('GUARDIAN_PORT', '8001'), timeout=2)" || exit 1

CMD ["sh", "-c", "exec uvicorn app.main:app --host \"$GUARDIAN_HOST\" --port \"$GUARDIAN_PORT\" --no-access-log"]
