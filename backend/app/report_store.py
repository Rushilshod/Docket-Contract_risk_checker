"""SQLite report/chat persistence with TTL cleanup."""
import json
import sqlite3
import uuid
from pathlib import Path
from threading import Lock

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "docket.db"
_lock = Lock()


def _connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with _lock, _connect() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS reports (
            report_id TEXT PRIMARY KEY,
            jurisdiction TEXT NOT NULL,
            domain TEXT NOT NULL,
            report_json TEXT NOT NULL,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            report_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS lawyers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            firm TEXT,
            jurisdictions TEXT,
            practice_areas TEXT,
            languages TEXT,
            enrolment_number TEXT,
            city TEXT,
            email TEXT,
            phone TEXT,
            fee_note TEXT,
            modes TEXT,
            bio TEXT,
            verified_status TEXT DEFAULT 'unverified',
            verified_at TEXT,
            active INTEGER DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS availability_slots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            lawyer_id INTEGER NOT NULL,
            start_at TEXT NOT NULL,
            end_at TEXT NOT NULL,
            available INTEGER DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            lawyer_id INTEGER NOT NULL,
            slot_id INTEGER,
            client_name TEXT,
            client_email TEXT,
            report_id TEXT,
            share_scope TEXT,
            message TEXT,
            status TEXT DEFAULT 'requested',
            created_at TEXT NOT NULL
        );
        """)


def save_report(report: dict, ttl_hours: int = 72) -> str:
    init_db()
    report_id = "RPT-" + uuid.uuid4().hex[:12].upper()
    from datetime import datetime, timedelta, timezone
    now = datetime.now(timezone.utc)
    with _lock, _connect() as conn:
        conn.execute(
            "INSERT INTO reports(report_id,jurisdiction,domain,report_json,created_at,expires_at) VALUES(?,?,?,?,?,?)",
            (report_id, report["jurisdiction"], report["domain"], json.dumps(report), now.isoformat(), (now + timedelta(hours=ttl_hours)).isoformat()),
        )
    return report_id


def get_report(report_id: str) -> dict | None:
    init_db()
    with _lock, _connect() as conn:
        row = conn.execute("SELECT report_json FROM reports WHERE report_id=?", (report_id,)).fetchone()
    return json.loads(row["report_json"]) if row else None


def add_chat_message(report_id: str, role: str, content: str):
    init_db()
    from datetime import datetime, timezone
    with _lock, _connect() as conn:
        conn.execute("INSERT INTO chat_messages(report_id,role,content,created_at) VALUES(?,?,?,?)",
                     (report_id, role, content, datetime.now(timezone.utc).isoformat()))
