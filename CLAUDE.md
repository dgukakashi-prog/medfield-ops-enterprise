# Zyara · زيارة — notes for Claude

Medical promotion field management. A bilingual (English / Arabic RTL) web app for a pharma field team: members visit doctors, supervisors coach teams, and the admin runs setup and finance. Hosted on GitHub Pages from `main`; backend is Supabase (Asia/Damascus time).

This repo is public. Never commit secrets, emails, user ids or passwords here.

## Standing rules from the owner
- Never see, ask for or handle passwords. Temporary passwords are shown only to the admin, inside the app.
- Never send real notifications or announcements while testing. DB tests run in a transaction that always rolls back, with throwaway `zz` fixtures.
- When the owner says "don't do anything" or "just answer", answer only. No edits, no deploys.
- Commit and push are part of the normal deploy flow; no need to ask each time.
- Keep the app phone-friendly. Every new text needs its Arabic translation.
- Leave as they are unless the owner says otherwise: "visits on meeting day" logic, one-word doctor names, "جراحة" vs "جراحة عامة" kept separate.
- Postponed until the owner says go: moving the Supabase region, splitting `index.html` with Vite.
- Offers in old competitor or brochure files are outdated. Don't use them.
- Distributor list conversions are delivered as one combined xlsx with one sheet per distributor.

## How the code is laid out
- Everything is in `index.html`: CSS, markup and one big inline `<script>`. Too big to read whole, so search with grep and edit by exact-match anchors. Check each anchor appears exactly once.
- `const`/`let` declared later in the script cause load-time errors (TDZ) if used earlier at startup.
- Translation: English text is the key. Arabic goes in `I18N_AR` (lowercase keys) and `I18N_RX` (anchored regexes, `$1` substitution). Use `tools/arlib.py` → `add_ar(s, pairs, rx)`. Check a key isn't already there first. A MutationObserver translates text on screen; `T()` translates in code.
- Shared helpers: `openDialog`, `askConfirm`, `toast`, `setButtonBusy`, `escapeHtml`, `fetchAllStage8Rows`, `loadScopeLists`/`scopeData`, `mountPeriod`/`resolvePeriod`/`readPeriod`, `buildFilterBar`, `teamCycleCached`, `swrGet`/`swrSet`/`swrClear` (saved copies per user, cleared on sign-out).
- Pages: `SUBNAV`/`SUBRENDER` for sub-pages, `PAGE_LOADERS` for loading.
- `sw.js` is the offline cache. Bump the cache name (`medfield-shell-vN`) on every release, and the matching name in `tests/service-worker.test.js`.

## Database (Supabase)
- Row-level security is on; the app reads through policies. Every write goes through SECURITY DEFINER functions with `search_path = public`, revoked from public/anon and granted to `authenticated`.
- Change functions with a migration, or patch with `pg_get_functiondef` + replace, after checking the anchor.
- Test as a user with `set_config('request.jwt.claims', …)` in the same statement. Never put a real fix inside a rolled-back test.

## Tests and checks
- `npm test` runs every `tests/*.test.js` in jsdom. All must pass before a push. Add new UI tests with `python3 tools/addtests.py <file>`. Test code there sits inside a template literal: no backslashes.
- `node tools/overflow.js $PWD/index.html` checks phone width for sideways overflow in both languages (needs playwright and Chrome).
- For UI changes, take screenshots at phone and PC widths, light and dark. Abort Supabase requests and use fake data.

## Release routine
1. Edit `index.html` (and tests). Add Arabic for new text.
2. `npm test` → all pass. Run the overflow check.
3. Bump the `sw.js` cache version if the app changed.
4. Commit and push to `main`. Watch `gh run list`: the Tests workflow and the Pages deploy. If the Pages deploy times out, re-run it.
5. Tell the owner in plain words what changed. Users may need to reopen the app once.
