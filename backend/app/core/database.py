from collections.abc import Generator

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Base SQLAlchemy 2.0 declarative model."""


def _normalize_database_url(url: str) -> str:
    """Normalize Postgres/Supabase URLs to use psycopg v3 and SSL when needed."""
    normalized = url.strip()
    if normalized.startswith("postgres://"):
        normalized = "postgresql+psycopg://" + normalized[len("postgres://"):]
    elif normalized.startswith("postgresql://"):
        normalized = "postgresql+psycopg://" + normalized[len("postgresql://"):]

    if ("supabase.co" in normalized or "supabase.com" in normalized) and "sslmode=" not in normalized:
        sep = "&" if "?" in normalized else "?"
        normalized = f"{normalized}{sep}sslmode=require"
    return normalized


settings = get_settings()
database_url = _normalize_database_url(settings.database_url)
is_sqlite = database_url.startswith("sqlite")

if is_sqlite:
    engine = create_engine(
        database_url,
        connect_args={"check_same_thread": False, "timeout": 30},
        pool_pre_ping=True,
    )

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.close()
else:
    engine = create_engine(
        database_url,
        pool_size=20,
        max_overflow=40,
        pool_timeout=30,
        pool_recycle=1800,
        pool_pre_ping=True,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_schema_columns() -> None:
    """Idempotently add newly introduced columns to existing SQLite/Postgres tables."""
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())

    migrations: dict[str, list[tuple[str, str]]] = {
        "users": [
            ("kyc_status", "VARCHAR(24) DEFAULT 'unverified'"),
            ("kyc_provider", "VARCHAR(32)"),
            ("kyc_country", "VARCHAR(80)"),
            ("kyc_id_type", "VARCHAR(64)"),
            ("plan_tier", "VARCHAR(32) DEFAULT 'free'"),
            ("plan_reference", "VARCHAR(128)"),
        ],
        "payments": [
            ("escrow_status", "VARCHAR(32) DEFAULT 'initialized'"),
            ("payout_channel", "VARCHAR(32)"),
            ("payout_destination", "VARCHAR(160)"),
            ("checkout_url", "TEXT"),
        ],
        "conversations": [
            ("vacancy_id", "VARCHAR"),
        ],
        "messages": [
            ("message_type", "VARCHAR(32) DEFAULT 'text'"),
            ("action_label", "VARCHAR(120)"),
        ],
        "contributor_profiles": [
            ("cover_image_url", "TEXT"),
        ],
    }

    with engine.begin() as conn:
        for table, columns in migrations.items():
            if table not in table_names:
                continue
            existing = {col["name"] for col in inspector.get_columns(table)}
            for col_name, col_ddl in columns:
                if col_name not in existing:
                    if is_sqlite:
                        conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_ddl}"))
                    else:
                        conn.execute(text(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col_name} {col_ddl}"))

        if not is_sqlite and "conversations" in table_names:
            conn.execute(text("ALTER TABLE conversations ALTER COLUMN project_id DROP NOT NULL"))

        if "users" in table_names:
            conn.execute(text("UPDATE users SET avatar_url = NULL WHERE avatar_url LIKE '%googleusercontent.com%'"))
