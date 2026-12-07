# The live build rewrites every `/7store/` literal

Written 2026-12-08 after chasing a bug that had already been "fixed" twice.

The Cloudflare Pages project `7store` builds the same `gh-pages` branch with the
site at the root, and its build command rewrites the text `/7store/` to `/`
across the output. That is how the same commit serves both hosts.

The catch: the rewrite is a blind text replacement, so it also hits strings in
JavaScript. `location.pathname.indexOf("/7store/") === 0` becomes
`location.pathname.indexOf("/") === 0`, which is always true, so the code thinks
it is on the sub-path and builds `https://7store.dpdns.org/7store/account`.

Symptoms this caused: the Google button redirected to `/7store/account`, and the
phone signup card never followed the EN toggle (the shipped file was the
transformed one, not the one in the repo).

Rules:

- Never write the literal `/7store/` in code that has to behave differently on
  the two hosts. Build it at runtime instead, as `s7signup.v2.js` does:
  `var SEG = "7sto" + "re"; var BASE = (location.pathname.split("/")[1] || "") === SEG ? "/" + SEG : "";`
- When a file change "does not appear" on the live domain, fetch the file from
  the live domain and diff it against the repo before assuming a cache. If only
  a `/7store/` string differs, it is this transform, not the CDN.
- Query-string cache busting does not help against it; the bytes really are
  different.
