#!/usr/bin/env bash
# Runs the migration + security tests on a throwaway local Postgres. Must not run as root.
# Usage: PGBIN=/usr/lib/postgresql/16/bin supabase/tests/run_local.sh
set -euo pipefail
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}; HERE=$(cd "$(dirname "$0")/.." && pwd)
D=$(mktemp -d); trap '$PGBIN/pg_ctl -D $D/data stop -m immediate >/dev/null 2>&1 || true; rm -rf $D' EXIT
$PGBIN/initdb -D $D/data -A trust >/dev/null
$PGBIN/pg_ctl -D $D/data -o "-p 54330 -k $D" -l $D/log start >/dev/null
P="$PGBIN/psql -h $D -p 54330 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c 'create database t'
$P -d t -f $HERE/tests/stub_auth.sql
$P -d t -f $HERE/migrations/0001_core.sql
$P -d t -f $HERE/tests/rls_test.sql 2>&1 | grep -E "FAIL|ERROR|PASS|ALL CHECKS" | sed 's/^psql:[^ ]* //'
