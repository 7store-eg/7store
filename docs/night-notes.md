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

## Release (do not run until the owner says go)

`bash tools/release.sh <build-id>` restores the real pages, repoints them at the live bundles,
adds the lazy helper, stamps one build and restores the stylesheet. Then:
`db/2026-12-13-maintenance-off.sql` for order permissions, and the phone gate flag if the
verify screen is in.
