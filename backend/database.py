"""Database configuration: PostgreSQL with .env, SQLite for local demo/testing."""
import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import URL, create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env", interpolate=False)

database_url = os.getenv("DATABASE_URL")
if not database_url and os.getenv("DB_NAME"):
    database_url = URL.create(
        "postgresql+psycopg",
        username=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASSWORD"),
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME", "volthub"),
    )
if not database_url:
    database_url = "sqlite:///" + (HERE / "volthub-demo.db").as_posix()

engine = create_engine(
    database_url,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False}
    if str(database_url).startswith("sqlite")
    else {},
)
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as db:
        yield db
