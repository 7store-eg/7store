# Phone / email code verification (built Dec 8 2026, OFF, not wired into signup)

Parts: `db/2026-12-08-phone-verification.sql` (tables, config, functions), `functions/verify-dispatch/index.ts` (deployed, verify_jwt false, shared x-dispatch-secret), `s7verify.js` (code step UI, loaded by no page).

Switch: `verification_config` row 1. `enabled=false` makes `request_phone_verification` return `disabled`.
- `channels`: any of email, telegram, whatsapp.
- `link_orders_on_verify`: when true, a telegram or whatsapp code (which proves the phone) attaches orders with `user_id is null` whose phone or sender_phone matches. An email code proves the mailbox, not the number, so it never links orders and never sets `profiles.phone_verified`.
- Limits: 1 request per 60 s per user, 5 per hour per user, 8 per hour per number, 5 wrong tries per code, 10 min expiry. Codes stored hashed; the plain code lives in `send_code` only until sent.

Channels: email = Gmail SMTP (SMTP_PASSWORD, same account as order alerts, about 500 mails a day cap). telegram = existing bot, number must be in `tg_bindings`. whatsapp = Cloud API template; needs secret `WA_ACCESS_TOKEN`, `verification_config.wa_phone_number_id`, an approved authentication template named in `wa_template`, and the sender number moved to the API. Not set up.

Go-live steps: set enabled and channels; load s7verify.js on login/account; call `s7Verify.mount(box, {onDone})` after signup or sign-in; optionally require it.

## Reverse WhatsApp proof (primary WhatsApp path, same as KAFAN)
`db/2026-12-08-wa-inbound-proof.sql` + `functions/wa-webhook/index.ts` (deployed, inert until secrets exist). Channel name `whatsapp_inbound` in `verification_config.channels`.
Flow: `start_whatsapp_proof()` makes a one-time code `7S` + 6 letters/digits (10 min), the page opens `wa.me/<wa_business_number>?text=<message with code>`, the customer sends it, Meta calls `wa-webhook`, which checks the `X-Hub-Signature-256` HMAC with `WA_APP_SECRET`, then `wa_receive(from, text)` matches the code AND the sender number to the profile phone (case-insensitive, any 20/+20/0 format). 3 wrong-sender tries kill the code. The page polls `whatsapp_proof_status()`. Success sets `profiles.phone_verified` and, if `link_orders_on_verify`, attaches orders with no user for that number.
Secrets needed: `WA_APP_SECRET` (Meta app secret), `WA_VERIFY_TOKEN` (any string, also typed into Meta's webhook form). Config: `wa_business_number` (digits, e.g. 20155xxxxxxx), channels, enabled.
