# Push alerts: why they are dead and how to rebuild them

Written 2026-12-07 during the login work. Read this before touching notifications.

## What exists now

- `pg_cron` job **1**, every minute, runs `net.http_post` to
  `https://sqwwcgvtpbmhsksyrtol.supabase.co/functions/v1/notification-dispatch`
  with header `x-dispatch-secret` taken from `vault.decrypted_secrets` name `7store_notification_dispatch`.
- The function is deployed as a compiled ESZIP bundle (version 3, ~1.31 MB).
  `GET /v1/projects/<ref>/functions/notification-dispatch/body` returns that binary bundle, **not** source.
  It cannot be patched as text and re-uploaded (that fails with "The module's source code could not be parsed").
- Tables: `push_events(id, order_id, user_id, kind, reason, created_at, wallet_topup_id, detail)`,
  `notification_deliveries(id, event_id, channel, destination, user_id, subscription_id, status, attempted_at, finished_at)`,
  `push_subscriptions(id, user_id, endpoint, subscription, created_at)`, `push_config(public_key)`.

## What the deployed code does (read out of the bundle)

- Email and Telegram work: real orders today show `sent` for both.
- Push is skipped. Two independent reasons, both real:
  1. `site_scope` gate: the subscription's `site_scope` must be exactly
     `https://7store.surge.sh/` or `https://7store-eg.github.io/7store/`.
     The live site is `https://7store.dpdns.org/`, so a subscription created on the live domain throws `site_scope`.
  2. Admin eligibility: for `kind = 'admin'` the subscription owner's email must be in `public.admins`.
- A 404/410 from the push service deletes the subscription and marks the delivery `skipped`.
- VAPID: `webpush.setVapidDetails('https://7store-eg.github.io/7store/', push_config.public_key, Deno.env.get('VAPID_PRIVATE_KEY'))`.
- Deep link built as `scope + 'admin/orders'` (or `admin/wallets`) for admin events, `scope + 'orders'` for customers.

## Plan A (preferred): split push out of the old function

1. New function `push-dispatch`, plain `index.ts`, deployed under a new slug so the old one keeps running:
   - reads `push_config.public_key`, sets VAPID with the same subject and `VAPID_PRIVATE_KEY`;
   - claims rows itself: `update notification_deliveries set status='sending' where id in (select id from notification_deliveries where channel='push' and status='pending' order by id limit 15 for update skip locked) returning *`, joined to `push_events` and `push_subscriptions`;
   - accepts `site_scope` in `{https://7store.dpdns.org/, https://7store-eg.github.io/7store/, https://7store.surge.sh/}`;
   - keeps the admin-eligibility rule but checks it against `public.admins` by email;
   - on 404/410 deletes the subscription, marks `skipped`; on other errors marks `failed`.
2. Change `public.claim_notifications` to exclude `channel = 'push'` so the old dispatcher stops claiming push rows.
   Email and Telegram are unaffected; if the new function dies, push is no worse than today (dead).
3. Add a cron job for the new function, same secret, every minute.
4. Deploy: `POST /v1/projects/<ref>/functions/deploy?slug=push-dispatch`, multipart with `file=@index.ts`
   and `metadata={"name":"push-dispatch","entrypoint_path":"index.ts","verify_jwt":false}`.
   Plain source deploys fine; the ESZIP problem only affects the old bundle.

## Plan B: rebuild the whole dispatcher

Only if Plan A fails. The full dispatcher also sends Gmail SMTP mail (do not change that setup) and Telegram
messages via `TELEGRAM_BOT_TOKEN` to the chat in `tg_bindings` for phone `01016311869`.
Rewriting it risks the two channels that currently work.

## How to prove it

1. Sign in to the site as an admin account (`public.admins` email) on `https://7store.dpdns.org`, open the account page,
   press the notifications button so a `push_subscriptions` row exists with `site_scope = 'https://7store.dpdns.org/'`.
2. Insert a test order in `orders_base` (status `pending`) or flip an existing one's status.
3. Expect `push_events` + `notification_deliveries(channel='push', status='sent')`.
4. Delete the test rows afterwards, in this order: `notification_deliveries` → `push_events` → the order
   (the FKs block deleting the order first).

## Done 2026-12-08

Plan A was carried out, with one addition the plan missed.

- `functions/push-dispatch/index.ts` is deployed as slug `push-dispatch` (plain source, `verify_jwt: false`).
  It reuses the project secrets `DISPATCH_SECRET`, `VAPID_PRIVATE_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.
- `db/2026-12-08-push-dispatch.sql` adds `claim_push_deliveries`, `finish_push_delivery` and
  `drop_push_subscription`, strips `channel = 'push'` out of `claim_notifications`, and schedules
  cron job `push-dispatch` every minute with the same `7store_notification_dispatch` vault secret.
- `notification-dispatch` stays as the email and Telegram sender. Retiring it would kill both.
- The plan missed the real reason nothing ever showed on a phone: `sw.js` was the retired worker with no
  `push` handler, so a delivered push had nothing to display. It now has `push` and `notificationclick`
  handlers and still keeps the cache-retirement behaviour.
- Proof: a push-only event (`kind = 'customer'`) on the live domain went `claimed 1, sent 1, failed 0`
  and the delivery row reached `sent`.
- A device only gets a live-domain subscription when it presses "تفعيل على هذا الجهاز" on
  `https://7store.dpdns.org`. Chrome refuses the permission in a headless browser, so this cannot be
  tested from the cloud browser.
