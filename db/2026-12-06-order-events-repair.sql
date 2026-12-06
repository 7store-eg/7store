-- 7 Store — repair of order 7S-261206-1029 (events/updated_at copied from 7S-261206-1028)
-- Project: 7store (sqwwcgvtpbmhsksyrtol)
--
-- Cause: not the site. 7S-261206-1029 was never created by create_proven_order.
-- It was a hand-made test row, cloned from 7S-261206-1028 with
--   create temp table t as select * from orders_base where ref='7S-261206-1028';
--   update t set id=gen_random_uuid(), idem=gen_random_uuid(), ref='7S-261206-1029',
--                 created_at=now(), player_id='5123456789', phone='01027003721', status='pending';
--   insert into orders_base select * from t;
-- The clone carried 1028's events array and updated_at, and skipped public.order_seq,
-- so the next real order would have collided on ref 7S-261206-1029.
--
-- Verified afterwards: create_order_internal builds events from now() on insert and
-- create_proven_order appends its own event with now(); two back-to-back orders through
-- create_proven_order each kept their own single creation event and their own updated_at.
--
-- After this file: 1029 has one "order created" event at its own created_at and
-- updated_at = created_at. The row itself is still a test order; delete it once the
-- test is done (see the commented statement at the end).

begin;

update orders_base
   set events = jsonb_build_array(jsonb_build_object('status', 'pending', 'at', created_at, 'note', 'تم إنشاء الطلب')),
       updated_at = created_at
 where ref = '7S-261206-1029'
   and created_at > updated_at;

-- make sure the ref sequence is ahead of every existing ref so no future order collides
select setval('public.order_seq',
              greatest((select last_value from public.order_seq),
                       coalesce((select max(substring(ref from '([0-9]+)$')::bigint) from orders_base), 0)));

commit;

-- Delete the test order when it is no longer needed:
-- delete from public.orders_base where ref = '7S-261206-1029';
