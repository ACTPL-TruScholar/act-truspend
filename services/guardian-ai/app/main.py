"""AI-Powered Risk Intelligence FastAPI service.

Run:  uvicorn app.main:app --host 127.0.0.1 --port 8001   (or ./run.sh, or python -m app.main)

Environment:
  GUARDIAN_HOST        bind address for ``python -m app.main`` / run.sh (default 127.0.0.1)
  GUARDIAN_PORT        port for ``python -m app.main`` / run.sh (default 8001)
  GUARDIAN_MODEL_PATH  joblib artefact (default models/guardian_iforest.joblib); trained on
                       startup if missing. Must be a trusted file (joblib = pickle).
  GUARDIAN_LOG_LEVEL   log level for the guardian_ai logger (default INFO)

Logging: only txn_ref, risk_score, risk_level and latency are logged per request.
Request bodies are never logged.
"""

from __future__ import annotations

import logging
import os
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Request

from . import SERVICE_VERSION
from .model import DEFAULT_MODEL_PATH, GuardianModel, load_or_train
from .schemas import SPEC_EXAMPLE_REQUEST, AssessRequest, AssessResponse, HealthResponse
from .scoring import assess

log = logging.getLogger("guardian_ai")


def _configure_logging() -> None:
    if not log.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s"))
        log.addHandler(handler)
        log.propagate = False
    log.setLevel(os.environ.get("GUARDIAN_LOG_LEVEL", "INFO").upper())


def model_path_from_env() -> Path:
    return Path(os.environ.get("GUARDIAN_MODEL_PATH") or DEFAULT_MODEL_PATH)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    _configure_logging()
    path = model_path_from_env()
    model = load_or_train(path)
    assess(AssessRequest.model_validate(SPEC_EXAMPLE_REQUEST), model)  # warm-up
    app.state.model = model
    log.info("model loaded: %s (trained_at=%s)", model.version, model.trained_at)
    yield


app = FastAPI(
    title="TruSpend AI-Powered Risk Intelligence",
    version=SERVICE_VERSION,
    description=(
        "Transaction-level risk scoring for TruSpend purpose-bound grants. Scores and explains; "
        "the TruSpend API makes the decision. Contract: docs/guardian-ai.md."
    ),
    lifespan=lifespan,
)


def _model(request: Request) -> GuardianModel:
    return request.app.state.model


@app.post("/v1/assess", response_model=AssessResponse)
def assess_transaction(body: AssessRequest, request: Request) -> AssessResponse:
    started = time.perf_counter()
    response = assess(body, _model(request))
    log.info(
        "assessed txn_ref=%s risk_score=%d risk_level=%s latency_ms=%.1f",
        response.txn_ref,
        response.risk_score,
        response.risk_level.value,
        (time.perf_counter() - started) * 1000.0,
    )
    return response


@app.get("/health", response_model=HealthResponse)
def health(request: Request) -> HealthResponse:
    model = _model(request)
    return HealthResponse(
        status="ok",
        model_version=model.version,
        trained_at=model.trained_at,
        training_samples=model.training_samples,
    )


@app.get("/v1/model")
def model_card(request: Request) -> dict[str, Any]:
    return _model(request).card


def main() -> None:  # pragma: no cover - thin CLI wrapper
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=os.environ.get("GUARDIAN_HOST", "127.0.0.1"),
        port=int(os.environ.get("GUARDIAN_PORT", "8001")),
        access_log=False,
    )


if __name__ == "__main__":  # pragma: no cover
    main()
