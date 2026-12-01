#!/usr/bin/env bash
# 在本機暫時開一個 PostgreSQL，套用 migration 並跑權限測試。
# 用法：bash supabase/tests/run-local.sh   （需要 PostgreSQL 15+ 的 initdb/pg_ctl）
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(dirname "$(command -v initdb || echo /usr/lib/postgresql/16/bin/initdb)")}"
DATA="$(mktemp -d)"
PORT="${PORT:-54329}"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then
  id oartest >/dev/null 2>&1 || useradd -M oartest
  chown -R oartest "$DATA"
  RUN_AS=(runuser -u oartest --)
fi
"${RUN_AS[@]}" "$PGBIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
"${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp" -l "$DATA/log" start >/dev/null
trap '"${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$DATA" stop -m immediate >/dev/null; rm -rf "$DATA"' EXIT
PSQL=(psql -h /tmp -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q -o /dev/null)
"${PSQL[@]}" -c "create database oar"
"${PSQL[@]}" -d oar -f "$ROOT/supabase/tests/local-bootstrap.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do "${PSQL[@]}" -d oar -f "$f"; done
"${PSQL[@]}" -d oar -f "$ROOT/supabase/tests/rls.test.sql"
echo "✅ 所有資料庫權限測試通過"
