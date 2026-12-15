// Cloudflare Pages Function: /g/bigo-live-voucher and anything under it.
//
// The game was soft-deleted (hidden, not removed) on 15 Dec 2026 after its
// packages left the supplier catalogue. The page file is gone from the repo,
// but the edge kept serving the old cached copy of the directory URL, so a
// function answers here instead: functions are dynamic and never come from
// that cache. Temporary redirect on purpose - the game can come back.

export async function onRequest() {
  return new Response(null, {
    status: 302,
    headers: {
      location: "/",
      "cache-control": "no-store",
    },
  });
}
