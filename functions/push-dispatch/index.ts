// 7 Store push dispatch.
// Claims queued Web Push deliveries and sends them. Runs from pg_cron once a
// minute with the shared x-dispatch-secret header.
//
// It replaces the push half of notification-dispatch, which only accepted
// subscriptions registered on the old surge.sh and github.io hosts, so every
// subscription made on the live domain (7store.dpdns.org) was skipped.
//
// Email and Telegram stay on notification-dispatch. claim_notifications no
// longer hands out channel='push' rows, so the two never fight over one row.

import webpush from "npm:web-push@3.6.7";

const SB = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SECRET = Deno.env.get("DISPATCH_SECRET") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = "https://7store.dpdns.org/";

// Every host the store has ever been served from, so an old phone that
// subscribed before the move keeps working.
const ALLOWED_SCOPES = new Set([
  "https://7store.dpdns.org/",
  "https://7store.dpdns.org/7store/",
  "https://7store-eg.github.io/7store/",
  "https://7store.surge.sh/",
]);

const STATUS_AR: Record<string, string> = {
  pending: "قيد المراجعة",
  paid: "تم تأكيد الدفع",
  processing: "جاري الشحن",
  done: "تم الشحن",
  cancelled: "ملغي",
};

const HEADERS = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

async function rpc(name: string, body: Record<string, unknown>) {
  const res = await fetch(`${SB}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify(body ?? {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${name} ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

async function rest(path: string) {
  const res = await fetch(`${SB}/rest/v1/${path}`, { headers: HEADERS });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

function baseOf(scope: string): string {
  try {
    const u = new URL(scope);
    // The live domain serves from the root even though the database images and
    // the worker still carry the old /7store/ prefix.
    if (u.hostname === "7store.dpdns.org") return u.origin + "/";
    return u.origin + u.pathname;
  } catch {
    return "https://7store.dpdns.org/";
  }
}

function money(value: unknown): string {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "";
  return `${Math.round(n)} ج.م`;
}

type Row = {
  delivery?: { id: string; subscription_id?: string };
  event?: { id?: string; kind?: string; reason?: string; detail?: string };
  subscription?: { site_scope?: string } & Record<string, unknown>;
  order?: { ref?: string; game?: string; package?: string; amount?: unknown; method?: string; status?: string };
  wallet?: { amount?: unknown };
};

function payload(row: Row) {
  const event = row.event ?? {};
  const order = row.order ?? {};
  const scope = row.subscription?.site_scope ?? "";
  const base = baseOf(scope);
  const isAdmin = event.kind === "admin";
  const url = base + (isAdmin ? "admin/orders" : "orders");
  const ref = order.ref ?? "";
  let title = "7 Store";
  let body = "";

  if (isAdmin) {
    if (event.reason === "new_order") {
      title = "طلب جديد";
      body = [ref, order.game, order.package, money(order.amount), order.method].filter(Boolean).join(" — ");
    } else if (event.reason === "payment_proof") {
      title = "إثبات تحويل جديد";
      body = [ref, order.game, money(order.amount)].filter(Boolean).join(" — ");
    } else if (event.reason === "wallet_topup") {
      title = "شحن محفظة جديد";
      body = money(row.wallet?.amount) || "شحن محفظة جديد";
    } else {
      title = "تغيير حالة طلب";
      body = [ref, String(event.detail ?? "").replace(">", " ← ")].filter(Boolean).join(" — ");
    }
  } else {
    title = "تحديث طلبك";
    body = [ref, STATUS_AR[order.status ?? ""] ?? order.status ?? ""].filter(Boolean).join(" — ");
  }

  return { title, body, url, tag: event.id ?? undefined, ref: ref || undefined };
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (!SECRET || req.headers.get("x-dispatch-secret") !== SECRET) {
    return json({ error: "unauthorized" }, 401);
  }

  let publicKey = "";
  try {
    const cfg = await rest("push_config?select=public_key&limit=1");
    publicKey = cfg?.[0]?.public_key ?? "";
  } catch (err) {
    return json({ error: "config", detail: String(err) }, 500);
  }
  if (!publicKey || !VAPID_PRIVATE) return json({ error: "vapid_missing" }, 500);
  webpush.setVapidDetails(VAPID_SUBJECT, publicKey, VAPID_PRIVATE);

  let rows: Row[] = [];
  try {
    rows = (await rpc("claim_push_deliveries", { p_limit: 15 })) ?? [];
  } catch (err) {
    return json({ error: "claim", detail: String(err) }, 500);
  }

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of rows) {
    const deliveryId = row.delivery?.id;
    if (!deliveryId) continue;
    const finish = (status: string) => rpc("finish_push_delivery", { p_id: deliveryId, p_status: status });

    const scope = row.subscription?.site_scope ?? "";
    if (!row.subscription || !ALLOWED_SCOPES.has(scope)) {
      skipped += 1;
      await finish("skipped").catch(() => {});
      continue;
    }

    try {
      await webpush.sendNotification(row.subscription as never, JSON.stringify(payload(row)));
      sent += 1;
      await finish("sent").catch(() => {});
    } catch (err) {
      const code = Number((err as { statusCode?: number })?.statusCode ?? 0);
      if (code === 404 || code === 410) {
        skipped += 1;
        await rpc("drop_push_subscription", { p_id: row.delivery?.subscription_id ?? null }).catch(() => {});
        await finish("skipped").catch(() => {});
      } else {
        failed += 1;
        await finish("failed").catch(() => {});
      }
    }
  }

  return json({ ok: true, claimed: rows.length, sent, skipped, failed });
});
