# Night notes — 13 Dec 2026

Working state for whoever picks this up (me, on the next wake). Times are Cairo.

## Closed tonight

- **Two admins, structurally.** `admins` holds one email (es12233566@gmail.com), `admin_phones`
  holds one number (01027003721 → same email). `profiles.role='admin'` is exactly two rows.
  A trigger refuses any other profile becoming admin, and the two admin tables refuse a second row.
  `admin_set_user_role`, `admin_add_email/phone`, `admin_remove_email/phone` all raise now.
  `is_admin()` requires `admin_set_ok()`, which is false unless the set is exactly those two.
  SQL: `db/2026-12-13-two-admins-structural.sql`.
- **Admin panel closed.** `settings.admin_lock.locked = true`, OTP sessions cleared, the admin
  RPCs and wallet RPCs have no `authenticated` grant. `is_admin()` returns false for the admin's
  own claims. SQL: `db/2026-12-13-lock-again.sql`.
- **Preview bypass off.** `preview_pages` (94 real pages) still holds the pages but no role can
  read it; the loader and the sign-in box are off the maintenance page.
- **Order phone gate installed but switched off.** Trigger on `orders_base` refuses an order from
  a signed-in account whose `phone_verified` is false. Flag: `settings.orders_require_phone_verified`
  (`on: false`). Off because 10 of 14 accounts are still unverified, so turning it on without a
  "verify your number" screen would stop real customers ordering. SQL:
  `db/2026-12-13-order-phone-gate.sql`.
- **Maintenance page** rewritten in his voice with a follow-us strip (Facebook, TikTok, Telegram,
  WhatsApp). Build 20261213-0348.

## Speed — measured, not guessed

Harness: headless Chrome, 390x844, 1.6 Mbps / 150 ms RTT / 4x CPU, release pages from
`bdcf5f2b^` with gzip on.

| | before (no gzip, old assets) | release build (gzip) |
|---|---|---|
| first paint | 1.94 s | 1.02 s |
| largest paint | 1.94 s | 1.60 s |
| load | 4.57 s | 1.84 s |
| requests | 77 | 80 |
| transferred | 1.12 MB | 555 KB |
| JS | 780 KB raw | 227 KB |

Live brotli sizes: entry 121 KB, supabase chunk 67 KB, css 15 KB. So the bundle is not the problem.
What is left: 50 cover images fetched eagerly (each ~1.5 s on a weak line, all of them in the
first load) and four Supabase calls (games, packages, two settings reads) at 0.3–1.4 s each, which
the app already fires in parallel. `s7lazy.js` marks offscreen pictures lazy; it is injected by
`tools/release.sh`. Trimming the four Cairo weights to two would save another ~48 KB of fonts.

## Sign-in

Google and Facebook are already wired in the app and both OAuth clients are live in Supabase:
- google → client 617082427468-peu22tl8nmbkop8tjlopsuuvv96qeh9v.apps.googleusercontent.com
- facebook → client 2119453338693810
The login page already shows both buttons and the adapter calls `signInWithOAuth` for real.
Open item: what the app does for an OAuth account that has no phone yet. It must land on a
"confirm your number" screen, and the wallet/order rules already refuse unverified accounts.

## Found and closed after the first pass

- **A customer could rewrite their own profile row.** profiles_self_update allows updating any column of your own row, and the row carries phone_verified. The table grant for authenticated was missing, so the PATCH was refused at grant level, but the policy alone would have let anyone confirm their own number. A guard trigger now refuses changes to role, phone_verified and blocked from anything but a privileged role, and a new number always comes back unconfirmed. SQL: db/2026-12-13-profile-self-update-guard.sql.
- **A Google/Facebook account had no way to add a phone.** The confirmation flow needs a number on the profile first. New RPC set_my_phone (format check, one account per number, never confirms) plus s7verifyboot.js, which asks for the number once and then hands over to the ready-made s7verify.js code screen. Tested on a throwaway row: saves the number, leaves phone_verified false, refuses a number that belongs to another account; the row was put back afterwards. SQL: db/2026-12-13-set-my-phone.sql.
- Both helpers load on /login and /account via tools/release.sh.

## Still open

- Turn orders_require_phone_verified on once the verify screen is live for real customers.
- Sweep remainder: every anon-callable RPC not yet reviewed (support_submit and friends), and the admin pages behind the lock.
- The owner word before anything opens.


## The maintenance switch (built tonight, not yet used by the owner)

- `public.admin_maintenance_set(p_on, p_note)` flips `settings.maintenance`, needs `is_admin()`,
  and writes `admin_logs` with the admin, the phone, the address and the time.
  `admin_maintenance_log()` returns the flips. `maintenance_state()` is public and tiny.
- While the switch is on, a trigger on `orders_base` refuses any order from a non-admin with a
  plain Arabic message, so closing the store does not depend on the pages being right.
- The page side is `s7gate.js`: every page asks the switch and, when it is on, sends the visitor
  to `/maintenance/`. It skips `/admin` and `/maintenance` so the switch is always reachable.
  It redirects rather than rewriting the document, because `document.write` from a deferred
  script is ignored by Chrome; the redirect is the version that actually worked in the test.
- The page itself is `/admin/maintenance/`: current state, one button, a confirm before opening,
  a reason box, and the last flips with who and when. Linked from the admin sidebar by
  `s7support.js`. SQL: `db/2026-12-13-maintenance-switch.sql`.
- `tools/release.sh` puts `s7gate.js` in every page head and the verify helpers on /login and
  /account.

## The notice page

- Two clips: the teaser loops muted at the top, the first apology sits under it and plays on tap.
  Posters are frames at 1.5 s so the logo and the opening line show before playback.
- No emoji anywhere on the page; the chips and the sound button use inline SVG.
- The features strip and the quiet line sit under the clips.

## The owner's timing

- Nothing opens before 12:00 noon, and only when he says open.


## Release rehearsal (done, 03:55)

`tools/release.sh` was run end to end in a fresh clone against build `20261213-0500` and passed:
89 pages stamped, 25 helpers hashed, 94 pages repointed, images versioned, stylesheet restored,
`node --check` clean on both bundles, `sw.js`, the gate, the lazy helper and the verify helper.

Two bugs it caught and that are now fixed in the script:
- the stylesheet name was hardcoded, so stamp-build tried to read a file that no longer existed;
  the script now writes the stylesheet under the target build id before stamping.
- `build.json` had to name an entry that exists, otherwise rotate() bails out and the pages keep
  pointing at deleted bundles.

Checked in the rehearsal output: `/index.html` carries `s7gate.<build>.js` in the head and
`s7lazy.<build>.js` before `</body>`, `/login/index.html` carries `s7verify` and `s7verifyboot`,
and `assets/` holds exactly one build.


## Sweep results, so the morning summary can be precise

Reads with the public key, checked one table at a time after the fixes:
`orders_base`, `profiles`, `wallet_ledger`, `wallet_topups`, `order_invoices`, `preview_pages`,
`login_events`, `incident_evidence` → permission denied. `admin_logs` → 0 rows (RLS).
`settings` → only `main`, `ads`, `redeem`, `wallet`. `games` and `packages` stay public by design.

Edge functions, probed without a secret: `admin-code-mail` 403, `verify-dispatch` 403,
`push-dispatch` 401, `wa-webhook` 503 (inert until Meta's secrets exist, and it checks the
Meta signature), `api` and `ai-chat` are not deployed (404).

RPC surface: every anon-executable function was read. `set_order_status` and the invoice and
proof functions check the caller; `tg_notify_admin` was open to anyone and is now revoked;
`log_login` accepted a fake success from an anonymous caller and now cannot.

## Release (do not run until the owner says go)

`bash tools/release.sh <build-id>` restores the real pages, repoints them at the live bundles,
adds the lazy helper, stamps one build and restores the stylesheet. Then:
`db/2026-12-13-maintenance-off.sql` for order permissions, and the phone gate flag if the
verify screen is in.

## Morning state (07:50, 13 Dec)

- Preview pages were pointing at build `20261213-0428`, whose files the next build pruned, so an
  admin would have got a blank page. Repointed all 95 rows to `20261213-0740`; every one of the
  29 files they reference answers 200. `tools/preview-repoint.sh <build>` does this in one step and
  must run after every release push.
- Verified the preview by signing in as the admin on the live site: the storefront renders, the
  product page shows both steps, 35 of 39 packages carry the value line (the other 4 are bundles
  with no UC amount, correctly skipped), and the order modal runs 1 Player ID, 2 Order review,
  3 Payment, 4 Done. No order was placed.
- The admin panel is refused server-side (403 on `admin_otp_state` and the wallet RPCs). While
  locked, `/admin/` shows "بنراجع جلسة الدخول…" instead of a "closed" card. Check that the panel
  renders once `db/2026-12-13-open-store.sql` runs; if it still spins, the cause is the boot, not
  the lock.
- Open/close are one script each: `db/2026-12-13-open-store.sql` and `db/2026-12-13-close-store.sql`.
  The open script was validated in a rolled-back transaction.
- Opening still needs: `S7_DESIGN=1 bash tools/release.sh <build>`, push, `tools/preview-repoint.sh <build>`,
  then the open script. The gate keeps the store down until the maintenance flag flips.
