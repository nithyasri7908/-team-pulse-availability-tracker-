import os
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = str(BASE_DIR / "team_pulse.db")

SAMPLE_MEMBERS = [
    ("Maya Lin", "Project Manager", 1),
    ("Ethan Brooks", "Frontend Developer", 1),
    ("Priya Nair", "Backend Developer", 0),
    ("Lucas Meyer", "UI/UX Designer", 1),
    ("Sofia Alvarez", "Database Engineer", 1),
    ("Noah Kim", "QA Tester", 0),
    ("Liam Patel", "Python Developer", 1),
    ("Hannah Chen", "Software Engineer", 0),
]


def get_database_path() -> str:
    """Return the configured SQLite database path from environment or default."""
    return os.environ.get("DATABASE_PATH", DEFAULT_DB_PATH)


def get_connection() -> sqlite3.Connection:
    """Create a configured SQLite connection with Row factory and timeout."""
    db_path = get_database_path()
    db_parent = Path(db_path).resolve().parent
    db_parent.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(db_path, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    """Initialize the members table and seed sample data once if empty."""
    conn = get_connection()
    try:
        with conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS members (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    role TEXT NOT NULL,
                    available BOOLEAN NOT NULL DEFAULT 0
                );
                """
            )
            row = conn.execute("SELECT COUNT(*) AS count FROM members;").fetchone()
            existing_count = row["count"] if row else 0
            if existing_count == 0:
                conn.executemany(
                    "INSERT INTO members (name, role, available) VALUES (?, ?, ?);",
                    SAMPLE_MEMBERS,
                )
    finally:
        conn.close()


def _serialize_member(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": int(row["id"]),
        "name": str(row["name"]),
        "role": str(row["role"]),
        "available": bool(row["available"]),
    }


def get_all_members() -> List[Dict[str, Any]]:
    """Fetch all team members ordered by id."""
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT id, name, role, available FROM members ORDER BY id ASC;"
        ).fetchall()
        return [_serialize_member(row) for row in rows]
    finally:
        conn.close()


def get_member_by_id(member_id: int) -> Optional[Dict[str, Any]]:
    """Fetch a single member by id, returning None if not found."""
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT id, name, role, available FROM members WHERE id = ?;",
            (member_id,),
        ).fetchone()
        return _serialize_member(row) if row is not None else None
    finally:
        conn.close()


def update_member_availability(
    member_id: int, available: bool
) -> Optional[Dict[str, Any]]:
    """Persist availability update for a member and return the updated record."""
    conn = get_connection()
    try:
        with conn:
            cursor = conn.execute(
                "UPDATE members SET available = ? WHERE id = ?;",
                (1 if available else 0, member_id),
            )
            if cursor.rowcount == 0:
                return None

        row = conn.execute(
            "SELECT id, name, role, available FROM members WHERE id = ?;",
            (member_id,),
        ).fetchone()
        return _serialize_member(row) if row is not None else None
    finally:
        conn.close()
