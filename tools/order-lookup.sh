#!/usr/bin/env bash
# Look up an order by anything the customer gave us: order number, player id, phone,
# sender phone or name. Read-only.
#
#   bash tools/order-lookup.sh 7S-1234
#   bash tools/order-lookup.sh 5123456789
#   bash tools/order-lookup.sh 01012345678
set -euo pipefail
Q="${1:?usage: order-lookup.sh <order number | player id | phone | name>}"
export PGPASSWORD="$(cat "$HOME/.vault/supabase-7-store-db-password-79abeb/password")"
PSQL=(psql -h aws-0-eu-central-1.pooler.supabase.com -p 5432 -U postgres.sqwwcgvtpbmhsksyrtol -d postgres -X -q)

"${PSQL[@]}" -v q="$Q" <<'SQL'
\pset pager off
select o.ref,
       o.status,
       o.created_at,
       o.updated_at,
       o.game_name,
       o.package_name,
       o.price,
       o.player_id,
       o.server,
       o.phone,
       coalesce(o.customer_name, '') as customer_name,
       o.sender_phone,
       coalesce(o.payment_proof_url, '') as proof,
       coalesce(o.user_id::text, '')     as account,
       left(coalesce(o.admin_note, ''), 80) as admin_note
from public.orders_base o
where lower(o.ref) = lower(:'q')
   or o.player_id = :'q'
   or public.norm_phone(o.phone) = public.norm_phone(:'q')
   or public.norm_phone(o.sender_phone) = public.norm_phone(:'q')
   or o.customer_name ilike '%' || :'q' || '%'
order by o.created_at desc
limit 10;

select '--- wallet top-ups on this phone ---' as section;
select coalesce(t.transfer_ref, '') as ref, t.amount, t.status, t.created_at, coalesce(t.proof_url, '') as proof
from public.wallet_topups t
where public.norm_phone(t.sender_phone) = public.norm_phone(:'q')
order by t.created_at desc
limit 10;

select '--- ledger rows for the account behind that phone ---' as section;
select l.created_at, l.amount, l.kind, left(coalesce(l.reason, ''), 60) as reason
from public.wallet_ledger l
join public.profiles p on p.id = l.user_id
where public.norm_phone(p.phone) = public.norm_phone(:'q')
order by l.created_at desc
limit 10;
SQL
