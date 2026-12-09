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
import nodemailer from "npm:nodemailer@6.10.1";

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
  wallet?: { amount?: unknown; balance?: unknown };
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
  } else if (event.reason === "wallet_approved") {
    title = "تم شحن محفظتك";
    body = `تم إضافة ${money(row.wallet?.amount)} لرصيد محفظتك، رصيدك الحالي ${Number.isFinite(Number(row.wallet?.balance)) ? Math.round(Number(row.wallet?.balance)) : 0} ج.م`;
    return { title, body, url: base + "account", tag: event.id ?? undefined, ref: undefined };
  } else {
    title = "تحديث طلبك";
    body = [ref, STATUS_AR[order.status ?? ""] ?? order.status ?? ""].filter(Boolean).join(" — ");
  }

  return { title, body, url, tag: event.id ?? undefined, ref: ref || undefined };
}

const SMTP_USER = "es12233566@gmail.com";

function walletMailHtml(amount: number, balance: number): string {
  return `<div dir="rtl" style="background:#0b0b0d;padding:24px;font-family:Tahoma,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto;background:#15130f;border:1px solid #6b5a22;border-radius:14px;padding:24px;color:#f4efe4;text-align:right">
<div style="font-size:20px;font-weight:bold;color:#ffd34a;margin-bottom:12px">7 Store</div>
<div style="font-size:17px;font-weight:bold;margin-bottom:10px">تم شحن محفظتك</div>
<p style="font-size:15px;line-height:1.8;margin:0 0 6px">تم إضافة <b style="color:#ffd34a">${amount} جنيه</b> لرصيد محفظتك.</p>
<p style="font-size:15px;line-height:1.8;margin:0 0 18px">رصيدك الحالي: <b style="color:#ffd34a">${balance} جنيه</b></p>
<a href="https://7store.dpdns.org/account" style="display:inline-block;background:#ffd34a;color:#191307;text-decoration:none;font-weight:bold;padding:10px 20px;border-radius:10px">افتح حسابي</a>
<p style="font-size:12px;color:#8a8272;margin:18px 0 0">لو مش انت اللي طلبت الشحن، تواصل معانا على الموقع.</p>
</div></div>`;
}

async function sendWalletMails(): Promise<{ sent: number; failed: number }> {
  let rows: Array<{ id: string; email: string; amount: unknown; balance: unknown }> = [];
  try { rows = (await rpc("claim_wallet_mail", { p_limit: 10 })) ?? []; } catch { return { sent: 0, failed: 0 }; }
  if (!rows.length) return { sent: 0, failed: 0 };
  const tr = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user: SMTP_USER, pass: Deno.env.get("SMTP_PASSWORD") }, connectionTimeout: 12000, socketTimeout: 15000 });
  let sent = 0, failed = 0;
  try {
    for (const r of rows) {
      const amount = Math.round(Number(r.amount)); const balance = Math.round(Number(r.balance));
      try {
        await tr.sendMail({ from: `7 Store <${SMTP_USER}>`, to: r.email, subject: "تم شحن محفظتك - 7 Store",
          text: `7 Store: تم إضافة ${amount} جنيه لرصيد محفظتك، رصيدك الحالي ${balance} جنيه.\nhttps://7store.dpdns.org/account`,
          html: walletMailHtml(amount, balance) });
        sent++; await rpc("finish_wallet_mail", { p_id: r.id, p_status: "sent" }).catch(() => {});
      } catch { failed++; await rpc("finish_wallet_mail", { p_id: r.id, p_status: "failed" }).catch(() => {}); }
    }
  } finally { tr.close(); }
  return { sent, failed };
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

  const mail = await sendWalletMails().catch(() => ({ sent: 0, failed: 0 }));
  return json({ ok: true, claimed: rows.length, sent, skipped, failed, mail });
});
