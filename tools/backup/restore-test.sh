#!/usr/bin/env bash
# Restores a backup folder into an EMPTY throwaway database and compares every table with the backup.
# Usage: TEST_URL=... restore-test.sh <folder>   (never point TEST_URL at the real database)
set -euo pipefail
dir=$1; here=$(cd "$(dirname "$0")" && pwd)
case "$TEST_URL" in *supabase*) echo "::error::The restore test must not run on Supabase."; exit 1 ;; esac
# Only the first line of an error is shown: the details could contain people's data and this log is public.
run() { local log; log=$(mktemp); if ! psql "$TEST_URL" -v ON_ERROR_STOP=1 -Xq -f "$1" > /dev/null 2> "$log"; then echo "::error::Restoring $(basename "$1") failed: $(grep -m1 -o 'ERROR: .*' "$log" | sed 's/"[^"]*"/"…"/g' | cut -c1-120)"; exit 1; fi; }
run "$here/prepare.sql"
grep -v '^CREATE SCHEMA auth;$' "$dir/schema-auth.sql" > /tmp/zy-schema-auth.sql; run /tmp/zy-schema-auth.sql
run "$dir/1-auth.sql"
run "$dir/2-public.sql"
run "$dir/3-extras.sql"
# Rows written in the backup file, table by table, against the rows that really came back.
cat "$dir/1-auth.sql" "$dir/2-public.sql" | awk '/^COPY .* FROM stdin;$/ {t=$2; n=0; on=1; next} on && /^\\\.$/ {print t "\t" n; on=0; next} on {n++}' | sort > /tmp/zy-want.tsv
: > /tmp/zy-got.tsv
while IFS=$'\t' read -r t _; do printf '%s\t%s\n' "$t" "$(psql "$TEST_URL" -XAtqc "select count(*) from $t")" >> /tmp/zy-got.tsv; done < /tmp/zy-want.tsv
cmp -s /tmp/zy-want.tsv /tmp/zy-got.tsv || { echo "::error::The restored rows do not match the backup."; exit 1; }
tables=$(grep -c '^public\.' /tmp/zy-want.tsv || true); rows=$(awk -F'\t' '{s+=$2} END {print s+0}' /tmp/zy-want.tsv); people=$(awk -F'\t' '$1=="public.profiles" {print $2}' /tmp/zy-want.tsv)
funcs=$(psql "$TEST_URL" -XAtqc "select count(*) from pg_proc where pronamespace = 'public'::regnamespace")
open=$(psql "$TEST_URL" -XAtqc "select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity")
[ "${people:-0}" -gt 0 ] || { echo "::error::The backup holds no people."; exit 1; }
[ "$open" -eq 0 ] || { echo "::error::Row protection did not come back on every table."; exit 1; }
echo "Restore test passed: $tables tables, $rows rows, $funcs functions."
printf 'tables=%s\nrows=%s\n' "$tables" "$rows" > "$dir/../restore-result"
