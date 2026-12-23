-- Makes an empty PostgreSQL look enough like Supabase for the restore test. Never run this on Supabase.
do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role','supabase_admin','supabase_auth_admin','postgres'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I', r); end if;
  end loop; end $$;
create schema auth; create schema extensions; create schema storage; create schema cron;
create extension pg_trgm schema extensions; create extension pgcrypto schema extensions; create extension "uuid-ossp" schema extensions;
create table auth.sessions (id uuid primary key);
create function auth.uid() returns uuid language sql stable as 'select null::uuid';
create function auth.jwt() returns jsonb language sql stable as 'select null::jsonb';
create function auth.role() returns text language sql stable as 'select null::text';
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid, bucket_id text, name text, owner uuid, owner_id text, metadata jsonb);
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
create function storage.filename(name text) returns text language sql as $$ select name $$;
create function storage.extension(name text) returns text language sql as $$ select name $$;
create function cron.schedule(a text, b text, c text) returns bigint language sql as 'select 1::bigint';
create publication supabase_realtime;
