// Cloudflare Pages Function: /dl/7Save-Share-1.0.apk
//
// 1.1 replaced 1.0 on 15 Dec 2026 and the 1.0 file is gone from the repo, but the
// edge had the old binary cached for four hours, and the 1.0 link was already
// handed out. Answering from a function (dynamic, never cached) sends that link
// straight to the current build instead of a 404 or a stale download.

export async function onRequest() {
  return new Response(null, {
    status: 302,
    headers: {
      location: "/dl/7Save-Share-1.1.apk",
      "cache-control": "no-store",
    },
  });
}
