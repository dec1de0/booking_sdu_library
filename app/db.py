import os
from pathlib import Path

import psycopg
from psycopg.rows import dict_row


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row)


def initialize():
    with connect() as db:
        db.execute("SELECT pg_advisory_xact_lock(314004)")
        db.execute(Path(__file__).with_name("schema.sql").read_text())


def connection():
    with connect() as db:
        yield db
