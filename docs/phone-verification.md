# Phone / email code verification (built Dec 8 2026, OFF, not wired into signup)

Parts: `db/2026-12-08-phone-verification.sql` (tables, config, functions), `functions/verify-dispatch/index.ts` (deployed, verify_jwt false, shared x-dispatch-secret), `s7verify.js` (code step UI, loaded by no page).

Switch: `verification_config` row 1. `enabled=false` makes `request_phone_verification` return `disabled`.
- `channels`: any of email, telegram, whatsapp.
- `link_orders_on_verify`: when true, a telegram or whatsapp code (which proves the phone) attaches orders with `user_id is null` whose phone or sender_phone matches. An email code proves the mailbox, not the number, so it never links orders and never sets `profiles.phone_verified`.
- Limits: 1 request per 60 s per user, 5 per hour per user, 8 per hour per number, 5 wrong tries per code, 10 min expiry. Codes stored hashed; the plain code lives in `send_code` only until sent.

Channels: email = Gmail SMTP (SMTP_PASSWORD, same account as order alerts, about 500 mails a day cap). telegram = existing bot, number must be in `tg_bindings`. whatsapp = Cloud API template; needs secret `WA_ACCESS_TOKEN`, `verification_config.wa_phone_number_id`, an approved authentication template named in `wa_template`, and the sender number moved to the API. Not set up.

Go-live steps: set enabled and channels; load s7verify.js on login/account; call `s7Verify.mount(box, {onDone})` after signup or sign-in; optionally require it.
