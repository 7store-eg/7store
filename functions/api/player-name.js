// Cloudflare Pages Function: GET /api/player-name?game=<slug>&uid=<player id>&region=EG
//
// Same-origin proxy for the RechargeGames documented player check:
//   GET https://api.rechargegames.games/v1/region-check?game=..&uid=..&region=..
// (documented at https://api.rechargegame.games/docs.md section 2: keyless, 20 checks/min per IP,
//  no CORS headers, so the browser cannot call it directly).
//
// Response contract for the site (always JSON, never throws):
//   {ok:true,  status:"found",       name:"<in-game name>"}
//   {ok:true,  status:"not_found"}
//   {ok:true,  status:"unsupported"}          game not covered upstream
//   {ok:false, reason:"busy"}   429           upstream or local budget exhausted
//   {ok:false, reason:"timeout"} 504
//   {ok:false, reason:"upstream"} 502
//   {ok:false, reason:"bad_request"} 400
//
// The client treats every ok:false as "cannot confirm now" and never blocks the order.

const UPSTREAM = "https://api.rechargegame.games/v1/region-check";

// Games confirmed to answer upstream. Verified live 2026-12-07: free-fire returns
// EXISTS + nickname. Everything else tried (pubg-mobile, pubgm, pubg-mobile-global,
// call-of-duty-mobile, 8-ball-pool, ludo-club, blood-strike, brawl-stars, yalla-ludo,
// cod-mobile, free-fire-max) returned UNSUPPORTED. Extend this list only after a live
// check, and keep s7lookup.js LIVE_GAMES in sync.
const SUPPORTED = new Set(["free-fire"]);

const TTL_MS = 10 * 60 * 1000; // cache one player id for 10 minutes
const BUDGET = 15;             // upstream calls per minute per instance (upstream allows 20/min/IP)
const MAX_CACHE = 500;
const TIMEOUT_MS = 4000;

const ALLOWED_ORIGINS = new Set([
  "https://7store.dpdns.org",
  "https://7store-eg.github.io",
  "https://7store.surge.sh"
]);

const cache = new Map();
let windowStart = 0;
let used = 0;

function cors(origin) {
  // never let a browser keep an answer: a cached failure hid the fix for a
  // full minute, and a renamed account would keep showing the old name.
  // Repeated checks are already cheap because of the in-memory cache below.
  const h = { "cache-control": "no-store" };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    h["access-control-allow-origin"] = origin;
    h["vary"] = "Origin";
  }
  return h;
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status: status,
    headers: Object.assign(
      { "content-type": "application/json; charset=utf-8" },
      cors(origin)
    )
  });
}

export async function onRequestOptions({ request }) {
  const origin = request.headers.get("Origin") || "";
  const h = cors(origin);
  h["access-control-allow-methods"] = "GET, OPTIONS";
  h["access-control-allow-headers"] = "accept";
  h["access-control-max-age"] = "86400";
  return new Response(null, { status: 204, headers: h });
}

export async function onRequestGet({ request }) {
  const origin = request.headers.get("Origin") || "";
  const url = new URL(request.url);
  const game = (url.searchParams.get("game") || "").trim().toLowerCase();
  const uid = (url.searchParams.get("uid") || "").replace(/\D/g, "");
  const region = (url.searchParams.get("region") || "EG").toUpperCase().slice(0, 2);

  if (!/^[a-z0-9-]{2,40}$/.test(game) || !/^\d{5,15}$/.test(uid) || !/^[A-Z]{2}$/.test(region)) {
    return json({ ok: false, reason: "bad_request" }, 400, origin);
  }

  if (!SUPPORTED.has(game)) {
    return json({ ok: true, status: "unsupported" }, 200, origin);
  }

  const key = game + "|" + uid + "|" + region;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < TTL_MS) {
    return json(hit.body, 200, origin);
  }

  const now = Date.now();
  if (now - windowStart > 60000) {
    windowStart = now;
    used = 0;
  }
  if (used >= BUDGET) {
    return json({ ok: false, reason: "busy" }, 429, origin);
  }
  used++;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let body;
  try {
    const r = await fetch(
      UPSTREAM +
        "?game=" + encodeURIComponent(game) +
        "&uid=" + uid +
        "&region=" + region,
      {
        headers: {
          accept: "application/json",
          "user-agent": "7store-player-name/1.0 (+https://7store.dpdns.org)"
        },
        signal: ctrl.signal,
        cf: { cacheTtl: 0 }
      }
    );
    if (r.status === 429) return json({ ok: false, reason: "busy" }, 429, origin);
    if (!r.ok) return json({ ok: false, reason: "upstream" }, 502, origin);

    const j = await r.json().catch(() => null);
    const st = String((j && j.status) || "");
    const name = j && j.nickname ? String(j.nickname).replace(/\s+/g, " ").trim().slice(0, 40) : "";

    // EXISTS is the EG-registered case. WRONG_REGION / NO_LOCK also carry the
    // account's nickname: the UID exists, it is just registered in another region
    // (or the region check is off). The customer still needs to see the name, so
    // those count as found and the region travels with it.
    if (name && (st === "EXISTS" || st === "WRONG_REGION" || st === "NO_LOCK"))
      body = { ok: true, status: "found", name: name, region: String((j && j.region) || "") };
    else if (st === "UID_NOT_FOUND") body = { ok: true, status: "not_found" };
    else if (st === "UNSUPPORTED") body = { ok: true, status: "unsupported" };
    else body = { ok: false, reason: "upstream" };
  } catch (e) {
    const timedOut = e && (e.name === "AbortError" || e.name === "TimeoutError");
    return json({ ok: false, reason: timedOut ? "timeout" : "upstream" }, timedOut ? 504 : 502, origin);
  } finally {
    clearTimeout(timer);
  }

  if (body.ok && body.status !== "unsupported") {
    if (cache.size > MAX_CACHE) cache.clear();
    cache.set(key, { t: Date.now(), body: body });
  }
  return json(body, 200, origin);
}
