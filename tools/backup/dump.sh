#!/usr/bin/env bash
# Writes a full copy of the Zyara database into a folder. Usage: DB_URL=... dump.sh <folder>
#   schema-auth.sql  shape of the sign-in tables (only used by the restore test)
#   1-auth.sql       sign-in accounts        2-public.sql  everything in the app
#   3-extras.sql     file stores with their rules, and the scheduled jobs
# The log of this repository is public: print totals only, never rows or names.
set -euo pipefail
out=$1; mkdir -p "$out"
pg_dump "$DB_URL" --no-owner --no-privileges --schema-only --table=auth.users --table=auth.identities --file="$out/schema-auth.sql"
# Our own triggers on the sign-in tables call functions of the app, so they are put back last (3-extras.sql).
sed -i -e '/^CREATE TRIGGER /d' "$out/schema-auth.sql"
pg_dump "$DB_URL" --no-owner --no-privileges --data-only --table=auth.users --table=auth.identities --file="$out/1-auth.sql"
# Rights are kept on purpose: they are part of the security. Password confirmations belong to live sign-ins, so their rows stay out.
pg_dump "$DB_URL" --no-owner --schema=public --exclude-table-data=public.identity_confirmations --file="$out/2-public.sql"
sed -i -e 's/^CREATE SCHEMA public;$/CREATE SCHEMA IF NOT EXISTS public;/' -e '/^ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin /d' "$out/2-public.sql"
psql "$DB_URL" -v ON_ERROR_STOP=1 -XAtq > "$out/3-extras.sql" <<'SQL'
select format('insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values(%L,%L,%L,%L,%L) on conflict (id) do nothing;', id, name, public, file_size_limit, allowed_mime_types) from storage.buckets order by id;
select format('create policy %I on storage.objects as %s for %s to %s%s%s;', policyname, permissive, cmd, array_to_string(roles, ','), ' using (' || qual || ')', ' with check (' || with_check || ')') from pg_policies where schemaname = 'storage' and tablename = 'objects' order by policyname;
select pg_get_triggerdef(oid) || ';' from pg_trigger where not tgisinternal and tgrelid in ('auth.users'::regclass, 'auth.identities'::regclass) order by tgname;
select format('alter publication supabase_realtime add table %I.%I;', schemaname, tablename) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' order by tablename;
select format('select cron.schedule(%L,%L,%L);', jobname, schedule, command) from cron.job where active order by jobname;
SQL
for f in 1-auth.sql 2-public.sql; do grep -q 'PostgreSQL database dump complete' "$out/$f" || { echo "::error::The copy is not complete."; exit 1; }; done
