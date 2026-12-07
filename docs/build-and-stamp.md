# Build, stamp and base

Note from the QA/build owner for whoever deploys this branch a second way. Nothing here changes the current build.

## There is no source build

The branch is the source. `assets/index-<id>.js`, `assets/store-supabase-<id>.js` and `assets/index-<id>.css` are the maintained output and must stay one matching set: the entry imports the chunk by filename, and the chunk imports the entry back and carries a preload map. Never rename or edit one without the other two.

## This branch is a `/7store/` base build

- 87 `index.html` pages, 1,980 absolute `/7store/` references across them, 87 more inside the JS assets, plus `build.json`'s `entry` and the inline build pin on every page, which fetches `/7store/build.json`.
- `sw.js` carries one `/7store/` reference (a cache key), and a service worker's scope follows the directory it is served from. Check the registration path before deploying at a root.
- `manifest.webmanifest` has no absolute paths.

## Stamping

`python3 tools/stamp-build.py <id>` does two things:

1. Rotates the three asset filenames to the new id and repoints every page. This exists so a phone with a warm cache cannot pair an old bundle with a new page.
2. Rewrites `data-s7build="<id>"` and `var B="<id>"` on every page and the `build` field in `build.json`. A page whose pin disagrees with `build.json` reloads once with `?qa=<id>`.

The script hardcodes `/7store/assets/` when it writes `build.json`'s `entry`. Passing `--entry PATH` skips the rotation and only restamps.

Rules that have already caused incidents:

- `build.json` and the page pins change in the same commit.
- Pull `--rebase` before pushing; other agents commit here concurrently. Keep their version bumps.
- The GitHub Pages CDN lags about 50 seconds, and a page opened before the deploy keeps serving old assets until it is reloaded.
- A page generated from a pinned template can silently keep an old bundle. When a change "does not apply" on one page, check that page's `assets/index-*.js` first.

## A root-base build belongs on its own branch

The APK and the existing links point at `https://7store-eg.github.io/7store/`, so this branch keeps its base and its ids. A Cloudflare Pages build at `/` should live on a separate branch with its own build ids, and the stamp script needs a base parameter (or a per-branch entry) so that branch's `build.json` and pins match it. Stamping this branch for a root-base deploy would break the APK.

## Stored paths outside the repo

These live in Supabase and all carry the `/7store/` prefix, so they return 404 on a root-base deploy unless they are rewritten or served through a compatibility path:

- `games.image`, for example `/7store/img/games/pubg-mobile.webp`
- `packages_base.image`, for example `/7store/assets/covers/pkg/<slug>/<hash>.webp`
- the `settings` row with `key='ads'`: each promo's `image` and `href`

## The ad slots

`s7ads.js?v=3` on the 60 storefront pages and `s7ads-admin.js?v=3` on the 13 admin pages. Both resolve relative paths against a hardcoded `/7store/` prefix today. When the root-base build exists they can derive the base from their own `<script src>` so one file serves both deployments; that is a small change and it does not touch the base itself.
