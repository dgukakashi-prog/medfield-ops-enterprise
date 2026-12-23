# Medfield Ops Enterprise

Static web app (GitHub Pages) + Supabase, built with [Vite](https://vite.dev).

- `index.html`: page shell and markup. `src/css/app.css`: styles. `src/js/NN-*.js`: the app script, split by feature and joined in order.
- `npm run dev`: local server with live reload. `npm run build`: production build in `dist/`.
- Every push to `main` runs **Deploy to GitHub Pages** (Actions): it tests, builds and publishes `dist/`.
  One-time setting: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Tests (automatic)
Every push runs `npm test` (GitHub → Actions → Tests). Locally: `npm ci && npm test`.
The suite runs on the source and again on the minified build.

## Nightly encrypted backup + keep-alive (one-time setup)
Every night `.github/workflows/backup-and-keepalive.yml` pings Supabase, copies the whole database, encrypts the copy
(AES-256), **opens it again and rebuilds the database from it as a test**, and keeps it for 30 days under Actions → the run → Artifacts.
The run is red when no good backup was made. Zyara's setup checklist also says so when the last good one is older than 3 days.
The repository is public, so anyone can download the encrypted file; without the passphrase it is unreadable.

Add these under **Settings → Secrets and variables → Actions → New repository secret**. Never send them to anyone:

1. `SUPABASE_DB_URL`: Supabase dashboard → **Connect** → *Session pooler* connection string, with `[YOUR-PASSWORD]` replaced
   by the database password (looks like `postgresql://postgres.<ref>:<password>@aws-...pooler.supabase.com:5432/postgres`).
   Use the pooler: GitHub cannot reach the direct host. Special characters in the password must be URL-encoded (`@` is `%40`).
2. `BACKUP_PASSPHRASE`: at least 20 characters. **Store it in your password manager.** Without it no backup can ever be opened.
3. `SUPABASE_SERVICE_KEY` (for the uploaded files: price lists, employee files, doctor's notes, photos): Supabase dashboard →
   **Settings → API Keys** → a secret key. Without it the database is still backed up, with a warning that the files are not.

Then **Actions → Backup and keep-alive → Run workflow** makes the first one.

### Restore
```
gpg --decrypt zyara-backup-YYYY-MM-DD.tar.gz.gpg | tar xz     # asks for the passphrase; makes the folder data/
# In a NEW, EMPTY Supabase project with the extensions pg_trgm, pg_cron and pg_net switched on, in this order:
psql "<connection string of the new project>" -f data/1-auth.sql -f data/2-public.sql -f data/3-extras.sql
```
The files are in `data/files/<store>/`; upload them to the stores of the same name. The four functions in Supabase (Edge Functions),
their secrets and the keys in the Vault are not in the copy and are set up again by hand.

### Good to know
- GitHub pauses scheduled workflows in a public repository after 60 days without any commit. Pushing any change
  (or pressing **Run workflow** after re-enabling it in the Actions tab) restarts them.
- Never put the database password or the service-role key in this repository; only in GitHub Secrets.
