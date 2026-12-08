// 7 Store verify-dispatch: sends phone-verification codes queued in phone_verifications.
// Channels: email (Gmail SMTP, same account as the order alerts), telegram (existing bot),
// whatsapp (Meta Cloud API, authentication template). Called by request_phone_verification
// with the shared x-dispatch-secret. Does nothing unless a row is queued, which needs verification_config.enabled.
//
// Secrets used: DISPATCH_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SMTP_PASSWORD, TELEGRAM_BOT_TOKEN.
// WhatsApp (not set yet): WA_ACCESS_TOKEN (system user token), and wa_phone_number_id in verification_config.
import nodemailer from "npm:nodemailer@6.10.1";

const SB = Deno.env.get("SUPABASE_URL") ?? "";
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SECRET = Deno.env.get("DISPATCH_SECRET") ?? "";
const ADMIN_MAIL = "es12233566@gmail.com"; // SMTP account, same as notification-dispatch
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

async function rpc(name: string, body: unknown) {
  const r = await fetch(`${SB}/rest/v1/rpc/${name}`, { method: "POST", headers: H, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

const TEXT_AR = (c: string) => `7 Store: كود تأكيد رقمك ${c}. صالح 10 دقايق. لو مش انت اللي طلبته تجاهل الرسالة.`;

async function sendEmail(to: string, code: string) {
  const tr = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user: ADMIN_MAIL, pass: Deno.env.get("SMTP_PASSWORD") }, connectionTimeout: 12000, socketTimeout: 15000 });
  try {
    await tr.sendMail({ from: `7 Store <${ADMIN_MAIL}>`, to, subject: `كود التأكيد ${code} - 7 Store`, text: TEXT_AR(code) });
  } finally { tr.close(); }
}

async function sendTelegram(chat: string, code: string) {
  const tok = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
  if (!tok) throw new Error("no telegram token");
  const r = await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: "POST",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: Number(chat), text: TEXT_AR(code) }) });
  if (!r.ok) throw new Error(`telegram ${r.status}`);
}

async function sendWhatsApp(to: string, code: string, cfg: Record<string, string>) {
  const tok = Deno.env.get("WA_ACCESS_TOKEN") ?? "";
  if (!tok || !cfg.wa_phone_number_id) throw new Error("whatsapp not configured");
  // Authentication templates take the code as body param {{1}} and as the copy-code button param.
  const r = await fetch(`https://graph.facebook.com/v21.0/${cfg.wa_phone_number_id}/messages`, { method: "POST",
    headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "template", template: {
      name: cfg.wa_template || "signup_code", language: { code: cfg.wa_lang || "ar" },
      components: [
        { type: "body", parameters: [{ type: "text", text: code }] },
        { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
      ] } }) });
  if (!r.ok) throw new Error(`whatsapp ${r.status} ${(await r.text()).slice(0, 120)}`);
}

Deno.serve(async (req) => {
  if (!SECRET || req.headers.get("x-dispatch-secret") !== SECRET) return new Response("forbidden", { status: 403 });
  const cr = await fetch(`${SB}/rest/v1/verification_config?id=eq.1&select=*`, { headers: H });
  const cfg = (await cr.json())[0] ?? {};
  const rows = (await rpc("claim_verification_sends", { p_limit: 10 })) as Array<Record<string, string>>;
  let sent = 0, failed = 0;
  for (const v of rows) {
    try {
      if (v.channel === "email") await sendEmail(v.destination, v.code);
      else if (v.channel === "telegram") await sendTelegram(v.destination, v.code);
      else if (v.channel === "whatsapp") await sendWhatsApp(v.destination, v.code, cfg);
      else throw new Error("bad channel");
      await rpc("finish_verification_send", { p_id: v.id, p_ok: true }); sent++;
    } catch (e) {
      await rpc("finish_verification_send", { p_id: v.id, p_ok: false, p_error: String(e).slice(0, 250) }); failed++;
    }
  }
  return new Response(JSON.stringify({ ok: true, claimed: rows.length, sent, failed }), { headers: { "content-type": "application/json" } });
});
