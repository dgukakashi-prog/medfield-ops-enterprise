# Zyara · زيارة — notes for Claude

Medical promotion field management. A bilingual (English / Arabic RTL) web app for a pharma field team: members visit doctors, supervisors coach teams, and the admin runs setup and finance. Built with Vite and published to GitHub Pages by the Deploy workflow on every push to `main`; backend is Supabase (Asia/Damascus time).

This repo is public. Never commit secrets, emails, user ids or passwords here.

## Standing rules from the owner
- Never see, ask for or handle passwords. Temporary passwords are shown only to the admin, inside the app.
- Never send real notifications or announcements while testing. DB tests run in a transaction that always rolls back, with throwaway `zz` fixtures.
- When the owner says "don't do anything" or "just answer", answer only. No edits, no deploys.
- Commit and push are part of the normal deploy flow; no need to ask each time.
- Keep the app phone-friendly. Every new text needs its Arabic translation.
- Leave as they are unless the owner says otherwise: "visits on meeting day" logic, one-word doctor names.
- Postponed until the owner says go: moving the Supabase region.
- Offers in old competitor or brochure files are outdated. Don't use them.
- Distributor list conversions are delivered as one combined xlsx with one sheet per distributor.

## How the code is laid out
- `index.html` is the page shell: head and all the markup, with two placeholders, `<!-- zyara:styles -->` and `<!-- zyara:app -->`.
- `src/css/app.css` holds all the styles.
- `src/js/NN-*.js` hold the app script, split by feature. They are joined in file-name order into ONE classic script, not ES modules. Every top-level function and `const` is still global, and inline `onclick` handlers still work. Don't add `import`/`export`. The language tables and `add_ar` markers are in `src/js/18-language.js`; start-up is in `21-startup.js`. A new part needs a two-digit prefix that puts it in the right place in the order.
- `tools/assemble.js` joins shell + CSS + JS into the single-file page (`npm run assemble` → `build/index.full.html`). `vite.config.mjs` does the same for the dev server and the build.
- Files are still big, so search with grep (`grep -rn … index.html src/`) and edit by exact-match anchors. Check each anchor appears exactly once across the file you patch.
- `const`/`let` declared later in the joined script cause load-time errors (TDZ) if used earlier at startup. "Later" now includes later-numbered parts.
- Translation: English text is the key. Arabic goes in `I18N_AR` (lowercase keys) and `I18N_RX` (anchored regexes, `$1` substitution). Use `tools/arlib.py` → `add_ar(s, pairs, rx)`. Check a key isn't already there first. A MutationObserver translates text on screen; `T()` translates in code.
- Shared helpers: `openDialog`, `askConfirm`, `toast`, `setButtonBusy`, `escapeHtml`, `fetchAllStage8Rows`, `loadScopeLists`/`scopeData`, `mountPeriod`/`resolvePeriod`/`readPeriod`, `buildFilterBar`, `teamCycleCached`, `swrGet`/`swrSet`/`swrClear` (saved copies per user, cleared on sign-out).
- Pages: `SUBNAV`/`SUBRENDER` for sub-pages, `PAGE_LOADERS` for loading. A sub-page that fetches its own data also goes in `SUB_LOADERS` so it loads on hover/touch (Finance is left out on purpose).
- Offers: each distributor's offer is the text after ` | ` in `distributor_availability.source_line`; `offerDeals` reads it and `beatsNormal` marks an offer exceptional when its bonus/quantity beats `sample_products.normal_offer`. Offers are written quantity+bonus (10+5). The administrator's edits (`admin_set_product_offers`, `edited_at`) last until that distributor's next upload. The old `exceptional_offers` tables and functions are no longer used by the app.
- Finance (`05-finance.js`, admin only): tabs This month / Payroll / Expenses / People / Setup. A new month takes each person's fixed pay from the pay file (`fin_pay` by month, then the job title's default; `finFixed` in JS and `_fin_fixed` in SQL must stay the same rule), never from last month's lines. Columns with `is_recurring` are fixed pay; the rest start empty. Expenses copy only when `repeats`. `pay_mode` (handout, direct, self) decides the steps (`finStepsFor` and `fin_set_status`). Everything in `finNotices` is a suggestion; nothing is deducted without a press. An ignored one is stored in `fin_lines.decided` with the fact it was about, so it returns only if the fact changes. `fin_periods.seen` holds what was known at review; anything later is offered in the next month (`finLateFacts`).
- Sign-in: people stay signed in; 7 days without use signs the device out (`zy.last.<id>` on the device, `purge_idle_sessions` daily on the server). Signing out is always `scope:"local"`. Finance and sensitive account actions need `confirmPassword(...)`; a short separate sign-in calls `confirm_identity`, and the database checks `identity_confirmed()` / `finance_open()` (40 minutes, extended by `identity_keep`). A new finance table or function must use `finance_open()`, not `is_platform_admin()`.
- Overview teams (`renderTeamToday`, `openTtMember`): teams start collapsed ("N active today", "! N without a plan"); a supervisor with one team sees it open. A row shows today's status and the plan's areas (`team_today_status` → `planned`, `places`, `flagged`, `plan_reminded`); tapping it opens `overview_member_day` (plan by area, numbers, last report). `overview_send_note`: the admin notes the supervisor (no-plan or a note) or the member (supervisor gets a copy); supervisors remind their own members to plan. One-way, no replies; Zyara sends nothing on its own. Product search sits at the bottom for staff, at the top for members.
- Meeting minutes (`20-meeting-minutes.js`, Team schedule → "Meeting minutes"): only the team's own supervisor (never the admin or members; `_minutes_guard`). `minutes_page` gives notes, objective, this meeting's points, open points from earlier meetings (`carried`, plus those done since the last minutes) and history. A point with @mentions (members of that team, or the supervisor as "@me") creates one task (`tasks`/`task_assignees`), due before the next meeting unless a date is picked; the trigger `_sync_meeting_point` ticks the point when everyone on the task is done, and ticking/unticking in the minutes updates the task. Deleting a point cancels its task. `send_meeting_task_reminders` (cron 14:00 UTC) sends one reminder the day before the team's meeting. The team objective (`team_objectives`, `set_team_objective`, `my_team_objective`) shows in `#objCard` at the top of Overview for members and supervisors.
- Samples: members see and collect only products with office stock above zero. `member_samples_in_stock` returns the ids, never quantities (`inventoryData.inStock`); staff still see every product.
- Doctor specialties (since 2026-12-21): one specialty per doctor, from the fixed list in `doctor_specialties` (26, set by the owner; "جراحة" was merged into "جراحة عامة" at the owner's request). Triggers on `doctors` and `doctor_edit_requests` (`_norm_specialty`) refuse names not on the list and turn old spellings in `doctor_specialty_aliases` into the list's name. The forms use a select (`specOptions`, `loadSpecialties`); the admin adds a specialty with `admin_add_specialty` (Doctors → Classes). No "also practises" and no old text kept, by the owner's choice.
- Overview product search: `pq…` functions next to `renderTalkingPoints`; it reuses `tpCard` with `facts:true`, and `tpFinds`/`tpByRank` are shared with Product info.
- Questions on pending requests: put `rqSlot(kind,id)` in a pending request's row and it fills itself (notes, Ask/Reply). A new request type also needs a branch in the database functions `_rq_ctx` (who decides) and `_rq_notes` (notes), and a label in `RQ_LABEL`.
- Visit targets (since 2026-12-22): `member_targets` holds a member's weekly target when it isn't the usual 60; a field day is a fifth of it, rounded up. In SQL always use `_weekly_target(member)` / `_daily_target(member)`, never 60 or 12. The admin sets it in People & accounts ("Visit target" button, `admin_set_member_target`).
- Fixing visits: while a report is open its visits can be corrected (samples too) or deleted, at any time; after submitting, only corrected within 10 minutes. `member_correct_visit(p_samples)` and `member_delete_visit` move samples through `_visit_samples_set` (`distribution_correction` lines in the ledger). Several samples per visit: `vsPicked` + the form, joined by `collectVisitSamples()`; queued offline visits hold `samples` (older ones `sample`; read them with `queuedSamples`).
- "Record visit" on a planned doctor: `recordPlannedVisit` sets `pendingPick`, and `applyPendingPick` fills the form once the day's report has loaded.
- Requests to decide: days off, attendance, late entries and late reports are all on the Days off & requests page (`loadDayOffPage`); staff notifications about them open it.
- Overview cards: `loadAlertsCard` (member/supervisor with neither push nor Telegram; "Not now" hides it 7 days) and `loadSetupCard` (admin, `admin_setup_status`, lines in `SETUP_ITEMS`; "Not needed" hides a line on that device). Neither sends anything. `dashboard_attention.reports_unsent` lists older open reports that have visits.
- Report viewer: "Reviewed, next report" (`openNextReview`) goes through the unreviewed reports of the last 60 days.
- Late reports: a report sent after the deadline needs a reason (`member_submit_daily_report` raises hint `late_reason`; the app asks and sends `p_late_reason`). `daily_reports.late_review` is pending/approved/rejected; an approved late-entry request counts as approved. The supervisor decides with `supervisor_decide_late_report` (viewer or Visits approvals list). `_report_days` states: `after_waiting`, `after_ok`, `after_deadline`. Payroll counts waiting + not accepted, never accepted.
- Back button (`20-back-button.js`): every page or sub-tab is a browser history entry `{zy:n,page,sub}`, recorded after a click. Entry 0 is the guard that shows "Press back again to exit". Back first closes an open dialog, the report viewer, bell, account menu or phone menu. A new pop-up panel that isn't a `<dialog>` needs a line in `BACK_LAYERS`. Never call `history.pushState` elsewhere.
- `sw.js` is the offline cache. Bump the cache name (`medfield-shell-vN`) on every release, and the matching name in `tests/service-worker.test.js`. The build adds the hashed CSS/JS files to its offline list and a build id to the cache name in `dist/sw.js`.

## Database (Supabase)
- Row-level security is on; the app reads through policies. Every write goes through SECURITY DEFINER functions with `search_path = public`, revoked from public/anon and granted to `authenticated`.
- Change functions with a migration, or patch with `pg_get_functiondef` + replace, after checking the anchor.
- Test as a user with `set_config('request.jwt.claims', …)` in the same statement. Never put a real fix inside a rolled-back test.
- After changing database functions or permissions, run `tools/db-role-audit.sql` (once as 'member', once as 'supervisor'; instructions at the top). It is rolled back and sends nothing. Every function it lists must be checked by reading its code.
- `ops_backup` holds only `import_vp` (the product price-list import). The old dated safety copies were deleted on 2026-12-14.

## Tests and checks
- `npm run dev` serves the app from the parts with live reload. `npm run build` writes `dist/`, which is what gets published: the shell, `assets/app-<hash>.css`, `assets/app-<hash>.js` (minified, top-level names kept) and the static files.
- `npm test` runs every `tests/*.test.js` in jsdom twice: on the page assembled from the source, then on the Vite build with its minified code put back inline. It also checks `dist/`. All must pass before a push. `npm test -- --source-only` skips the build pass while editing. Tests read the page from `build/index.full.html`, never from `index.html`. Add new UI tests with `python3 tools/addtests.py <file>`. Test code there sits inside a template literal: no backslashes.
- `npm run build && node tools/overflow.js $PWD/dist/index.html` checks phone width for sideways overflow in both languages (needs playwright and Chrome).
- For UI changes, take screenshots at phone and PC widths, light and dark. Abort Supabase requests and use fake data.

## Release routine
1. Edit `index.html` (markup), `src/css/app.css` or `src/js/*.js` (and tests). Add Arabic for new text.
2. `npm test` → all pass. Run the overflow check.
3. Bump the `sw.js` cache version if the app changed.
4. Commit and push to `main`. Watch `gh run list`: the Tests workflow and the "Deploy to GitHub Pages" workflow (it tests, builds and publishes `dist/`). If the deploy times out, re-run it.
5. Tell the owner in plain words what changed. Users may need to reopen the app once.

## Overview shortcuts
- `#scBar` on the Overview (right after the team objective): members get My plan, Request a gift (label: own gift requests still waiting), My tasks (open/overdue from `dashboard_attention`), Collect samples (inventory › My samples, scrolls to the collection form); supervisors get Requests to decide, Team today, Meeting minutes, Reporting; the admin gets none. Code: `SC`, `renderShortcuts(d)` (called from `loadAttention` with `dashboard_attention` data), `loadScPlan` (plan_week, today's doctors), `tt.scLabel` from `renderTeamToday`.
- Android icon shortcuts in `manifest.webmanifest` open `./?go=plan|gift|tasks|collect`; `renderShortcuts` runs the matching shortcut once and removes `?go` from the address.

