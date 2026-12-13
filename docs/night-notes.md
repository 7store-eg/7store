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

## Release (do not run until the owner says go)

`bash tools/release.sh <build-id>` restores the real pages, repoints them at the live bundles,
adds the lazy helper, stamps one build and restores the stylesheet. Then:
`db/2026-12-13-maintenance-off.sql` for order permissions, and the phone gate flag if the
verify screen is in.
