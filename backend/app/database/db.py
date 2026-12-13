"""SQLite database management for JanVoice sessions, turns, and grievances."""

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Generator, Optional

from app.config import settings


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def init_db(db_path: Optional[str] = None) -> None:
    """Initialize SQLite tables if they do not exist."""
    if settings.database_backend.lower() == "firestore":
        from app.database.firestore_db import init_db as init_firestore

        init_firestore()
        return
    path = Path(db_path or settings.database_path)
    path.parent.mkdir(parents=True, exist_ok=True)

    with sqlite3.connect(str(path)) as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS civic_intake (
                ticket_id TEXT PRIMARY KEY,
                owner_uid TEXT NOT NULL,
                transcript TEXT NOT NULL,
                formal_text TEXT NOT NULL,
                category TEXT NOT NULL,
                urgency TEXT NOT NULL,
                latitude REAL,
                longitude REAL,
                state TEXT,
                district TEXT,
                authority TEXT NOT NULL,
                official_channel TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS civic_portal_jobs (
                job_id TEXT PRIMARY KEY,
                ticket_id TEXT NOT NULL,
                owner_uid TEXT NOT NULL,
                url TEXT NOT NULL,
                status TEXT NOT NULL,
                title TEXT,
                error TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                session_id TEXT PRIMARY KEY,
                language TEXT NOT NULL,
                state TEXT NOT NULL,
                draft_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS conversation_turns (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                role TEXT NOT NULL,
                message TEXT NOT NULL,
                state TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS grievances (
                reference_id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                language TEXT NOT NULL,
                complaint TEXT NOT NULL,
                category TEXT NOT NULL,
                state TEXT NOT NULL,
                district TEXT NOT NULL,
                village TEXT NOT NULL,
                citizen_name TEXT,
                pension_id TEXT,
                department TEXT,
                contact_number TEXT,
                official_service_id TEXT,
                official_portal_reference TEXT,
                official_status TEXT,
                official_next_step TEXT,
                official_updated_at TEXT,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
        # Additive migration for databases created by earlier local JanVoice runs.
        # Existing grievance records remain readable and are never reclassified as filed.
        columns = {row[1] for row in conn.execute("PRAGMA table_info(grievances);").fetchall()}
        migrations = {
            "pension_id": "TEXT",
            "official_service_id": "TEXT",
            "official_portal_reference": "TEXT",
            "official_status": "TEXT",
            "official_next_step": "TEXT",
            "official_updated_at": "TEXT",
        }
        for name, sql_type in migrations.items():
            if name not in columns:
                conn.execute(f"ALTER TABLE grievances ADD COLUMN {name} {sql_type};")
        conn.commit()


@contextmanager
def get_db_connection(db_path: Optional[str] = None) -> Generator[sqlite3.Connection, None, None]:
    """Yield a SQLite connection with row_factory enabled."""
    path = db_path or settings.database_path
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def check_db_health(db_path: Optional[str] = None) -> bool:
    """Verify SQLite database is reachable."""
    if settings.database_backend.lower() == "firestore":
        from app.database.firestore_db import check_db_health as firestore_health

        return firestore_health()
    try:
        with get_db_connection(db_path) as conn:
            conn.execute("SELECT 1;").fetchone()
        return True
    except sqlite3.Error:
        return False


def save_session(
    session_id: str,
    language: str,
    state: str,
    draft: Dict[str, Any],
    db_path: Optional[str] = None,
) -> None:
    """Insert or update a conversation session."""
    if settings.database_backend.lower() == "firestore":
        from app.database.firestore_db import save_session as save_firestore_session

        save_firestore_session(session_id, language, state, draft)
        return
    now = _utc_now_iso()
    draft_json = json.dumps(draft, ensure_ascii=False)
    with get_db_connection(db_path) as conn:
        existing = conn.execute(
            "SELECT session_id FROM sessions WHERE session_id = ?;",
            (session_id,),
        ).fetchone()
        if existing:
            conn.execute(
                """
                UPDATE sessions
                SET language = ?, state = ?, draft_json = ?, updated_at = ?
                WHERE session_id = ?;
                """,
                (language, state, draft_json, now, session_id),
            )
        else:
            conn.execute(
                """
                INSERT INTO sessions (session_id, language, state, draft_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?);
                """,
                (session_id, language, state, draft_json, now, now),
            )
        conn.commit()


def get_session(session_id: str, db_path: Optional[str] = None) -> Optional[Dict[str, Any]]:
    if settings.database_backend.lower() == "firestore":
        from app.database.firestore_db import get_session as get_firestore_session

        return get_firestore_session(session_id)
    """Retrieve a conversation session by ID."""
    with get_db_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM sessions WHERE session_id = ?;",
            (session_id,),
        ).fetchone()
        if not row:
            return None
        return {
            "session_id": row["session_id"],
            "language": row["language"],
            "state": row["state"],
            "draft": json.loads(row["draft_json"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }


def delete_session(session_id: str, db_path: Optional[str] = None) -> bool:
    if settings.database_backend.lower() == "firestore":
        from app.database.firestore_db import delete_session as delete_firestore_session

        return delete_firestore_session(session_id)
    """Delete a session, its conversation history, and its grievance record."""
    with get_db_connection(db_path) as conn:
        found = conn.execute("SELECT 1 FROM sessions WHERE session_id = ?", (session_id,)).fetchone()
        if not found:
            return False
        conn.execute("DELETE FROM grievances WHERE session_id = ?", (session_id,))
        conn.execute("DELETE FROM conversation_turns WHERE session_id = ?", (session_id,))
        conn.execute("DELETE FROM sessions WHERE session_id = ?", (session_id,))
        conn.commit()
        return True


def add_conversation_turn(
    session_id: str,
    role: str,
    message: str,
    state: str,
    db_path: Optional[str] = None,
) -> None:
    if settings.database_backend.lower() == "firestore":
        from app.database.firestore_db import add_conversation_turn as add_firestore_turn

        add_firestore_turn(session_id, role, message, state)
        return
    """Record a single conversation turn."""
    now = _utc_now_iso()
    with get_db_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO conversation_turns (session_id, role, message, state, created_at)
            VALUES (?, ?, ?, ?, ?);
            """,
            (session_id, role, message, state, now),
        )
        conn.commit()


def insert_grievance(grievance: Dict[str, Any], db_path: Optional[str] = None) -> Dict[str, Any]:
    """Persist a citizen-confirmed JanVoice record."""
    if settings.database_backend.lower() == "firestore":
        from app.database.firestore_db import insert_grievance as insert_firestore_grievance

        return insert_firestore_grievance(grievance)
    now = _utc_now_iso()
    record = {
        "reference_id": grievance["reference_id"],
        "session_id": grievance["session_id"],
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
        "status": "SAVED_IN_JANVOICE",
        "created_at": now,
    }
    with get_db_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO grievances (
                reference_id, session_id, language, complaint, category,
                state, district, village, citizen_name, department,
                contact_number, status, created_at, pension_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (
                record["reference_id"],
                record["session_id"],
                record["language"],
                record["complaint"],
                record["category"],
                record["state"],
                record["district"],
                record["village"],
                record["citizen_name"],
                record["department"],
                record["contact_number"],
                record["status"],
                record["created_at"],
                record["pension_id"],
            ),
        )
        conn.commit()
    return record


def get_grievance_by_reference(
    reference_id: str, db_path: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    """Fetch a confirmed grievance by its JanVoice reference ID."""
    if settings.database_backend.lower() == "firestore":
        from app.database.firestore_db import get_grievance_by_reference as get_firestore_grievance

        return get_firestore_grievance(reference_id)
    with get_db_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM grievances WHERE reference_id = ?;",
            (reference_id.strip().upper(),),
        ).fetchone()
        return dict(row) if row else None


def update_official_tracking(
    reference_id: str,
    session_id: str,
    service_id: str,
    portal_reference: str,
    status: str,
    next_step: Optional[str] = None,
    db_path: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Store tracking details the citizen copied from an official portal receipt."""
    if settings.database_backend.lower() == "firestore":
        from app.database.firestore_db import update_official_tracking as update_firestore_tracking

        return update_firestore_tracking(
            reference_id, session_id, service_id, portal_reference, status, next_step
        )
    now = _utc_now_iso()
    with get_db_connection(db_path) as conn:
        owned = conn.execute(
            "SELECT 1 FROM grievances WHERE reference_id = ? AND session_id = ?;",
            (reference_id.strip().upper(), session_id),
        ).fetchone()
        if not owned:
            return None
        conn.execute(
            """UPDATE grievances SET official_service_id = ?, official_portal_reference = ?,
               official_status = ?, official_next_step = ?, official_updated_at = ?
               WHERE reference_id = ? AND session_id = ?;""",
            (service_id, portal_reference.strip(), status, next_step, now,
             reference_id.strip().upper(), session_id),
        )
        conn.commit()
        row = conn.execute(
            "SELECT * FROM grievances WHERE reference_id = ?;",
            (reference_id.strip().upper(),),
        ).fetchone()
        return dict(row) if row else None
