"""Firestore persistence for authenticated, per-citizen JanVoice records."""

from datetime import datetime, timezone
from typing import Any, Dict, Optional

from app.security.auth_context import get_current_user_id


def _client():
    from app.security.firebase import get_firebase_app
    from firebase_admin import firestore

    return firestore.client(app=get_firebase_app())


def _uid() -> str:
    uid = get_current_user_id()
    if not uid:
        raise RuntimeError("A verified Firebase user is required for Firestore access")
    return uid


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def init_db() -> None:
    _client()


def check_db_health() -> bool:
    try:
        _client().collection("janvoice_meta").document("health").get()
        return True
    except Exception:
        return False


def save_session(
    session_id: str, language: str, state: str, draft: Dict[str, Any]
) -> None:
    client = _client()
    uid = _uid()
    reference = client.collection("sessions").document(session_id)
    snapshot = reference.get()
    now = _now()
    if snapshot.exists and snapshot.to_dict().get("owner_uid") != uid:
        from app.utils.errors import JanVoiceError

        raise JanVoiceError("SESSION_OWNERSHIP_MISMATCH", "This session belongs to another account.", 403)
    existing = snapshot.to_dict() if snapshot.exists else {}
    reference.set(
        {
            "owner_uid": uid,
            "language": language,
            "state": state,
            "draft": draft,
            "created_at": existing.get("created_at", now),
            "updated_at": now,
        },
        merge=True,
    )


def get_session(session_id: str) -> Optional[Dict[str, Any]]:
    snapshot = _client().collection("sessions").document(session_id).get()
    if not snapshot.exists:
        return None
    record = snapshot.to_dict()
    if record.get("owner_uid") != _uid():
        return None
    return {
        "session_id": session_id,
        "language": record["language"],
        "state": record["state"],
        "draft": record.get("draft", {}),
        "created_at": record["created_at"],
        "updated_at": record["updated_at"],
    }


def delete_session(session_id: str) -> bool:
    client = _client()
    uid = _uid()
    reference = client.collection("sessions").document(session_id)
    snapshot = reference.get()
    if not snapshot.exists or snapshot.to_dict().get("owner_uid") != uid:
        return False

    batch = client.batch()
    writes = 0
    for turn in reference.collection("conversation_turns").stream():
        batch.delete(turn.reference)
        writes += 1
        if writes == 450:
            batch.commit()
            batch = client.batch()
            writes = 0
    for grievance in client.collection("grievances").where("session_id", "==", session_id).stream():
        if grievance.to_dict().get("owner_uid") == uid:
            batch.delete(grievance.reference)
            writes += 1
            if writes == 450:
                batch.commit()
                batch = client.batch()
                writes = 0
    batch.delete(reference)
    batch.commit()
    return True


def add_conversation_turn(session_id: str, role: str, message: str, state: str) -> None:
    client = _client()
    uid = _uid()
    session_ref = client.collection("sessions").document(session_id)
    session = session_ref.get()
    if not session.exists or session.to_dict().get("owner_uid") != uid:
        from app.utils.errors import JanVoiceError

        raise JanVoiceError("SESSION_OWNERSHIP_MISMATCH", "This session belongs to another account.", 403)
    session_ref.collection("conversation_turns").add(
        {"role": role, "message": message, "state": state, "created_at": _now()}
    )


def insert_grievance(grievance: Dict[str, Any]) -> Dict[str, Any]:
    uid = _uid()
    now = _now()
    record = {
        "reference_id": grievance["reference_id"],
        "session_id": grievance["session_id"],
        "owner_uid": uid,
        "language": grievance["language"],
        "complaint": grievance["complaint"],
        "category": grievance["category"],
        "state": grievance["state"],
        "district": grievance["district"],
        "village": grievance["village"],
        "citizen_name": grievance.get("citizen_name"),
        "pension_id": grievance.get("pension_id"),
        "department": grievance.get("department"),
        "contact_number": grievance.get("contact_number"),
        "official_service_id": None,
        "official_portal_reference": None,
        "official_status": None,
        "official_next_step": None,
        "official_updated_at": None,
        "status": "SAVED_IN_JANVOICE",
        "created_at": now,
    }
    client = _client()
    session = client.collection("sessions").document(record["session_id"]).get()
    if not session.exists or session.to_dict().get("owner_uid") != uid:
        from app.utils.errors import JanVoiceError

        raise JanVoiceError("SESSION_OWNERSHIP_MISMATCH", "This session belongs to another account.", 403)
    client.collection("grievances").document(record["reference_id"]).set(record)
    return {key: value for key, value in record.items() if key != "owner_uid"}


def get_grievance_by_reference(reference_id: str) -> Optional[Dict[str, Any]]:
    snapshot = _client().collection("grievances").document(reference_id.strip().upper()).get()
    if not snapshot.exists:
        return None
    record = snapshot.to_dict()
    if record.get("owner_uid") != _uid():
        return None
    return {key: value for key, value in record.items() if key != "owner_uid"}


def update_official_tracking(
    reference_id: str,
    session_id: str,
    service_id: str,
    portal_reference: str,
    status: str,
    next_step: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    reference = _client().collection("grievances").document(reference_id.strip().upper())
    snapshot = reference.get()
    if not snapshot.exists:
        return None
    record = snapshot.to_dict()
    if record.get("owner_uid") != _uid() or record.get("session_id") != session_id:
        return None
    record.update(
        {
            "official_service_id": service_id,
            "official_portal_reference": portal_reference.strip(),
            "official_status": status,
            "official_next_step": next_step,
            "official_updated_at": _now(),
        }
    )
    reference.set(record)
    return {key: value for key, value in record.items() if key != "owner_uid"}
