"""Shared fixtures.

The session trains a fresh model into a temporary directory through the same
startup path the service uses when the artefact is missing, so tests never
depend on (or modify) the committed artefact.
"""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.model import GuardianModel


@pytest.fixture(scope="session")
def model_path(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return tmp_path_factory.mktemp("model") / "guardian_iforest.joblib"


@pytest.fixture(scope="session")
def client(model_path: Path) -> Iterator[TestClient]:
    patch = pytest.MonkeyPatch()
    patch.setenv("GUARDIAN_MODEL_PATH", str(model_path))
    from app.main import app

    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        patch.undo()


@pytest.fixture(scope="session")
def model(client: TestClient) -> GuardianModel:
    return client.app.state.model
