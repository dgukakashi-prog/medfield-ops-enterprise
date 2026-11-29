# Medfield Ops Enterprise

Static web app (GitHub Pages) + Supabase. Files at the repository root are the app:
`index.html`, `sw.js`, `manifest.webmanifest`, `icon.svg`. Upload all four together.

## Tests (automatic)
Every push runs `npm test` (GitHub → Actions → Tests). Locally: `npm install && npm test`.

## Nightly encrypted backup + keep-alive (one-time setup)
The workflow `.github/workflows/backup-and-keepalive.yml` pings Supabase and saves an **encrypted** dump
of your database every night (kept 30 days under Actions → the run → Artifacts).
The repository is public, so the dump is encrypted with AES-256 before upload; without the passphrase it is unreadable.

Add two secrets under **Settings → Secrets and variables → Actions → New repository secret**:

1. `SUPABASE_DB_URL` — Supabase dashboard → **Connect** → *Session pooler* connection string
   (looks like `postgresql://postgres.<ref>:<password>@aws-...pooler.supabase.com:5432/postgres`).
   Use the pooler, not the direct connection: GitHub runners cannot reach the IPv6-only direct host.
2. `BACKUP_PASSPHRASE` — a long random phrase. **Store it in your password manager.** Without it backups cannot be opened.

Until both exist the backup step is skipped with a warning (the keep-alive still runs).

### Restore
```
gpg --decrypt medfield-backup-YYYY-MM-DD.tar.gz.gpg | tar xz     # asks for the passphrase
psql "<connection string of an EMPTY Supabase project>" -f public.sql
```
Profile photos (Storage) are not part of the dump; they are small and members can re-upload.

### Good to know
- GitHub pauses scheduled workflows in a public repository after 60 days without any commit. Pushing any change
  (or pressing **Run workflow** after re-enabling it in the Actions tab) restarts them.
- Never put the database password or the service-role key in this repository; only in GitHub Secrets.
