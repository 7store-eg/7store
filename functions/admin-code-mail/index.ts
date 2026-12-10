// 7 Store admin-code-mail: emails the admin panel login code (generated in the database)
// together with a one-tap login link, over the same Gmail SMTP account the store already uses.
//
// Called by public.admin_request_email_code() through pg_net with the shared x-dispatch-secret.
// Body: { code: "123456", email: "es12233566@gmail.com" }
//
// Secrets used: DISPATCH_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SMTP_PASSWORD.
import nodemailer from "npm:nodemailer@6.10.1";

const SB = Deno.env.get("SUPABASE_URL") ?? "";
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SECRET = Deno.env.get("DISPATCH_SECRET") ?? "";
const SMTP_USER = "es12233566@gmail.com";
const PANEL = "https://7store.dpdns.org/admin/";

async function loginLink(code: string, email: string): Promise<string> {
  // A real magic link, but landing on the panel with the code already in the URL so one tap
  // both signs in and passes the code gate.
  try {
    const r = await fetch(`${SB}/auth/v1/admin/generate_link`, {
      method: "POST",
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "magiclink",
        email,
        // top-level and nested: older GoTrue reads the top-level field, newer reads options
        redirect_to: `${PANEL}?c=${code}`,
        options: { redirect_to: `${PANEL}?c=${code}` },
      }),
    });
    if (!r.ok) return `${PANEL}?c=${code}`;
    const j = await r.json();
    const link = j?.action_link ?? j?.properties?.action_link ?? "";
    return link || `${PANEL}?c=${code}`;
  } catch (_e) {
    return `${PANEL}?c=${code}`;
  }
}

Deno.serve(async (req) => {
  if (!SECRET || req.headers.get("x-dispatch-secret") !== SECRET) {
    return new Response("forbidden", { status: 403 });
  }
  let body: { code?: string; email?: string; dry_run?: boolean };
  try {
    body = await req.json();
  } catch (_e) {
    return new Response("bad json", { status: 400 });
  }
  const code = String(body.code ?? "").trim();
  const email = String(body.email ?? "").trim();
  if (!/^\d{6}$/.test(code) || !email.includes("@")) {
    return new Response("bad request", { status: 400 });
  }

  const link = await loginLink(code, email);

  if (body.dry_run === true) {
    return new Response(JSON.stringify({ ok: true, dry_run: true, link }), {
      headers: { "content-type": "application/json" },
    });
  }

  const text =
    `7 Store — كود دخول لوحة التحكم\n\n` +
    `كودك: ${code}\n\n` +
    `أو اضغط على اللينك ده وادخل على طول: ${link}\n\n` +
    `الكود واللينك صالحين 10 دقايق ولمرة واحدة بس.\n` +
    `لو مش أنت اللي طلبتهم، متعملش حاجة. ولو حاسس إن حد تاني بيحاول يدخل على حسابك، غيّر الباسورد حالًا.\n\n` +
    `الرسالة دي بتتبعت تلقائيًا من 7 Store (7store.dpdns.org). للتواصل: store@7store.dpdns.org`;

  const html =
    `<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;direction:rtl;text-align:right;color:#0b1b33">` +
    `<h2 style="margin:0 0 12px">7 Store — كود دخول لوحة التحكم</h2>` +
    `<p style="margin:0 0 8px">كودك:</p>` +
    `<p style="font-size:30px;font-weight:800;letter-spacing:8px;margin:0 0 16px">${code}</p>` +
    `<p style="margin:0 0 16px"><a href="${link}" style="background:#0b1b33;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;display:inline-block">ادخل على لوحة التحكم</a></p>` +
    `<p style="margin:0 0 8px;color:#5a6b85;font-size:13px">الكود واللينك صالحين 10 دقايق ولمرة واحدة بس.</p>` +
    `<p style="margin:0;color:#5a6b85;font-size:13px">لو مش أنت اللي طلبتهم، متعملش حاجة. الرسالة دي بتتبعت تلقائيًا من 7 Store (7store.dpdns.org).</p>` +
    `</div>`;

  const started = Date.now();
  const tr = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: SMTP_USER, pass: Deno.env.get("SMTP_PASSWORD") },
    connectionTimeout: 12000,
    socketTimeout: 15000,
  });
  try {
    const info = await tr.sendMail({
      from: `7 Store <${SMTP_USER}>`,
      to: email,
      subject: "7 Store — كود دخول لوحة التحكم",
      text,
      html,
    });
    return new Response(
      JSON.stringify({
        ok: true,
        ms: Date.now() - started,
        messageId: info?.messageId ?? "",
        accepted: info?.accepted ?? [],
        link_kind: link.startsWith(`${PANEL}?c=`) ? "panel" : "magiclink",
      }),
      { headers: { "content-type": "application/json" } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ ok: false, ms: Date.now() - started, error: String(e).slice(0, 300) }),
      { status: 502, headers: { "content-type": "application/json" } },
    );
  } finally {
    tr.close();
  }
});
