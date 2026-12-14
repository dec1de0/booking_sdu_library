#!/bin/bash
# Локальный запуск без Docker: ./start.sh, остановка — Ctrl+C.
set -euo pipefail
cd "$(dirname "$0")"
PYTHON=$(command -v python3.14 || command -v python3.13 || command -v python3.12 || command -v python3.11 || command -v python3)
PG="$PWD/.local/postgres" SOCKET="$PWD/.local/socket" PG_PORT=54765
umask 077
mkdir -p .local "$SOCKET"

if [ ! -x .venv/bin/uvicorn ]; then
  "$PYTHON" -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
fi
[ -f "$PG/PG_VERSION" ] || initdb -D "$PG" -U booking --auth=trust -E UTF8 --locale=C >/dev/null
if [ ! -f .local/jwt_secret ]; then
  "$PYTHON" -c 'import secrets; print(secrets.token_hex(32))' > .local/jwt_secret
fi

if ! pg_ctl -D "$PG" status >/dev/null; then
  pg_ctl -D "$PG" -l .local/postgres.log -o "-k '$SOCKET' -h '' -p $PG_PORT" -w start >/dev/null
  trap 'pg_ctl -D "$PG" -m fast stop >/dev/null' EXIT
fi
psql -h "$SOCKET" -p $PG_PORT -U booking -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='booking'" | grep -q 1 ||
  createdb -h "$SOCKET" -p $PG_PORT -U booking booking

export JWT_SECRET="$(cat .local/jwt_secret)"
export DATABASE_URL="host='$SOCKET' port=$PG_PORT user=booking dbname=booking"
echo "Сайт: http://127.0.0.1:8000/  (остановить: Ctrl+C)"
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
