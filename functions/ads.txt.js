// Cloudflare Pages Function: GET /ads.txt
//
// The repository carries ads.txt with the AdSense line, but the deployed copy kept
// answering with the old placeholder text ("# 7 Store - no authorised sellers yet")
// even after several releases, while every other changed file went live. Serving it
// from a function makes the answer explicit and independent of that static file.
//
// AdSense expects exactly this line and nothing else.

const LINE = "google.com, pub-7267453517345503, DIRECT, f08c47fec0942fa0\n";

export async function onRequestGet() {
  return new Response(LINE, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=300, must-revalidate",
    },
  });
}

export async function onRequestHead() {
  return new Response(null, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=300, must-revalidate",
    },
  });
}
