// 7 Store wa-webhook: receives WhatsApp Cloud API webhooks and completes reverse phone verification.
// GET  = Meta's subscription handshake (hub.verify_token must equal secret WA_VERIFY_TOKEN).
// POST = inbound messages. The body must carry a valid X-Hub-Signature-256 (HMAC-SHA256 with the app secret WA_APP_SECRET).
// For every inbound text it calls wa_receive(from, text): the sender number and the process code must both match.
// Sends nothing back. Inert until the secrets exist and Meta points at this URL.
const SB = Deno.env.get("SUPABASE_URL") ?? "";
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const APP_SECRET = Deno.env.get("WA_APP_SECRET") ?? "";
const VERIFY_TOKEN = Deno.env.get("WA_VERIFY_TOKEN") ?? "";

function hex(buf: ArrayBuffer) { return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
function same(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

async function sign(body: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(APP_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(body)));
}

async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (req.method === "GET") {
    if (VERIFY_TOKEN && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === VERIFY_TOKEN) {
      return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
    }
    return new Response("forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("method", { status: 405 });
  if (!APP_SECRET) return new Response("not configured", { status: 503 });
  const raw = await req.text();
  const sig = (req.headers.get("x-hub-signature-256") ?? "").replace("sha256=", "");
  if (!sig || !same(sig, await sign(raw))) return new Response("bad signature", { status: 401 });
  let payload: any;
  try { payload = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
  let seen = 0, matched = 0;
  for (const e of payload?.entry ?? []) for (const c of e?.changes ?? []) for (const m of c?.value?.messages ?? []) {
    if (m?.type !== "text" || !m?.from || !m?.text?.body) continue;
    seen++;
    const r = await fetch(`${SB}/rest/v1/rpc/wa_receive`, { method: "POST",
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_from: String(m.from), p_text: String(m.text.body) }) });
    if (r.ok && (await r.json())?.ok) matched++;
  }
  return new Response(JSON.stringify({ ok: true, seen, matched }), { status: 200, headers: { "content-type": "application/json" } });
}

Deno.serve(async (req) => {
  try { return await handle(req); }
  catch (e) { return new Response(JSON.stringify({ ok: false, error: String(e).slice(0, 160) }), { status: 500 }); }
});
