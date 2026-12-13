"""Backend automated tests for JanVoice (unit + API + mocked Whisper)."""

from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.database.db import init_db
from app.agent.tools import classify_grievance
from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_janvoice.db"
    monkeypatch.setattr(settings, "database_path", str(db_file))
    init_db(str(db_file))
    with TestClient(app) as c:
        yield c


def test_health_endpoint(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["database_ready"] is True


def test_system_status_reports_missing_model_safely(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setattr(settings, "whisper_model_dir", str(tmp_path / "nonexistent_model"))
    res = client.get("/api/system/status")
    assert res.status_code == 200
    data = res.json()
    assert data["backend_ready"] is True
    assert data["speech_model"]["installed"] is False


def test_empty_audio_rejected(client: TestClient):
    res = client.post(
        "/api/speech/transcribe",
        files={"audio": ("empty.webm", b"", "audio/webm")},
        data={"language": "en"},
    )
    assert res.status_code == 400
    assert res.json()["detail"]["error_code"] == "AUDIO_EMPTY"


def test_invalid_mime_rejected(client: TestClient):
    res = client.post(
        "/api/speech/transcribe",
        files={"audio": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
        data={"language": "en"},
    )
    assert res.status_code == 415
    assert res.json()["detail"]["error_code"] == "UNSUPPORTED_AUDIO_FORMAT"


def test_mocked_whisper_transcription_success(client: TestClient):
    fake_result = {
        "transcript": "There is no drinking water in my village for three days.",
        "language": "en",
        "language_probability": 0.96,
        "duration_seconds": 3.2,
        "low_confidence": False,
    }
    with patch("app.api.routes.transcribe_audio", return_value=fake_result):
        res = client.post(
            "/api/speech/transcribe",
            files={"audio": ("sample.webm", b"0" * 512, "audio/webm")},
            data={"language": "en"},
        )
    assert res.status_code == 200
    assert res.json()["transcript"] == fake_result["transcript"]


def test_agent_full_stateful_flow_and_tracking(client: TestClient):
    # 1. Start session
    r1 = client.post("/api/agent/turn", json={"language": "en", "action": "start"})
    assert r1.status_code == 200
    sid = r1.json()["session_id"]
    assert r1.json()["state"] == "COLLECTING_COMPLAINT"

    # 2. Provide complaint (auto-classifies Drinking water)
    r2 = client.post(
        "/api/agent/turn",
        json={
            "session_id": sid,
            "language": "en",
            "action": "message",
            "user_input": "No drinking water in our village for 3 days.",
        },
    )
    assert r2.status_code == 200
    assert r2.json()["draft"]["category"] == "Drinking water"
    assert r2.json()["state"] == "COLLECTING_STATE"

    # 3. Provide state, district, village
    r3 = client.post(
        "/api/agent/turn",
        json={"session_id": sid, "language": "en", "action": "message", "user_input": "Telangana"},
    )
    assert r3.json()["state"] == "COLLECTING_DISTRICT"

    r4 = client.post(
        "/api/agent/turn",
        json={"session_id": sid, "language": "en", "action": "message", "user_input": "Nalgonda"},
    )
    assert r4.json()["state"] == "COLLECTING_VILLAGE"

    r5 = client.post(
        "/api/agent/turn",
        json={"session_id": sid, "language": "en", "action": "message", "user_input": "Chityal"},
    )
    assert r5.json()["state"] == "COLLECTING_NAME"

    r6 = client.post(
        "/api/agent/turn",
        json={"session_id": sid, "language": "en", "action": "message", "user_input": "Lakshmi Devi"},
    )
    assert r6.json()["ready_for_confirmation"] is True
    assert r6.json()["draft"]["citizen_name"] == "Lakshmi Devi"

    # 4. Correct village field
    r7 = client.post(
        "/api/agent/turn",
        json={
            "session_id": sid,
            "language": "en",
            "action": "update_field",
            "field_name": "village",
            "field_value": "Chityal Ward 2",
        },
    )
    assert r7.json()["draft"]["village"] == "Chityal Ward 2"

    # 5. Explicit confirmation
    r8 = client.post(
        "/api/agent/turn",
        json={"session_id": sid, "language": "en", "action": "confirm"},
    )
    assert r8.status_code == 200
    assert r8.json()["state"] == "SAVED"
    ref_id = r8.json()["reference_id"]
    assert ref_id.startswith("JV-")

    # 6. Track grievance by reference ID
    r9 = client.get(f"/api/grievances/{ref_id}")
    assert r9.status_code == 200
    assert r9.json()["village"] == "Chityal Ward 2"
    assert r9.json()["citizen_name"] == "Lakshmi Devi"

    packet = client.get(f"/api/grievances/{ref_id}/application-packet")
    assert packet.status_code == 200
    assert packet.json()["status"] == "SAVED_IN_JANVOICE"
    assert "does not fill or submit" in packet.json()["submission_notice"]
    assert packet.json()["services"][0]["id"] == "telangana-prajavani-general"

    status_payload = {
        "session_id": sid,
        "service_id": "telangana-prajavani-general",
        "portal_reference": "PRAJA-12345",
        "status": "SUBMITTED",
        "next_step": "Keep the portal receipt.",
    }
    wrong_owner = {**status_payload, "session_id": "not-the-owning-session"}
    denied = client.put(f"/api/grievances/{ref_id}/official-tracking", json=wrong_owner)
    assert denied.status_code == 403
    saved_status = client.put(f"/api/grievances/{ref_id}/official-tracking", json=status_payload)
    assert saved_status.status_code == 200
    assert saved_status.json()["source"] == "citizen_reported"
    assert saved_status.json()["portal_reference"] == "PRAJA-12345"
    assert client.get(f"/api/grievances/{ref_id}").json()["status"] == "SAVED_IN_JANVOICE"
    assert client.delete(f"/api/sessions/{sid}").status_code == 200
    assert client.get(f"/api/grievances/{ref_id}").status_code == 404


def test_pension_flow_collects_optional_id_and_skip_is_explicit(client: TestClient):
    start = client.post("/api/agent/turn", json={"language": "en", "action": "start"}).json()
    sid = start["session_id"]
    turn = client.post("/api/agent/turn", json={
        "session_id": sid, "language": "en", "action": "message",
        "user_input": "My old age pension payment has not arrived for 3 months.",
    }).json()
    assert turn["draft"]["category"] == "Pension or social benefit"
    for value in ["Telangana", "Nalgonda", "Chityal", "Lakshmi"]:
        turn = client.post("/api/agent/turn", json={
            "session_id": sid, "language": "en", "action": "message", "user_input": value,
        }).json()
    assert turn["state"] == "COLLECTING_PENSION_ID"
    turn = client.post("/api/agent/turn", json={
        "session_id": sid, "language": "en", "action": "message", "user_input": "skip",
    }).json()
    assert turn["ready_for_confirmation"] is True
    assert turn["draft"]["pension_id"] == ""


def test_telugu_asr_pension_spelling_variant_still_classifies():
    category, _ = classify_grievance("మూడు నెలలుగా నాకు వృద్దాప్య పెన్షం")
    assert category == "Pension or social benefit"
