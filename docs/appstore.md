# /apps — the owner's private app store

Written 2026-12-15 with the build. Read this before touching `apps/` or `tools/release.sh`.

## What it is

Two static pages and a small database API. He uploads a build once, then sends one
link per build to whoever needs it.

- `/apps/manage/` — his page. Opens only with the key in the URL fragment
  (`#k=<64 hex>`). Lists every build with icon, name, version, size and date, and
  gives each one a copy-link button, a QR code and a delete button. The upload form
  is on the same page.
- `/apps/a/?v=<slug>` — the page a share link opens. One build, its name, version,
  size, a download button and Arabic install notes. No list, no links to anything
  else, `noindex`, and `/apps` is disallowed in `robots.txt` and absent from the
  sitemap.

## Where the pieces live

- **Pages** are plain files in `apps/` (no build step, relative paths only). They work
  at `/apps/` on the domain and at `/7store/apps/` on GitHub Pages. Never write the
  literal `/7store/` in them: the Cloudflare Pages build rewrites that string
  everywhere (see `live-build-transform.md`).
- **Database**: tables `appstore_config`, `appstore_apps`, `appstore_versions`,
  `appstore_upload_tickets`, `appstore_delete_tickets`, plus the RPCs
  `appstore_list`, `appstore_upload_start`, `appstore_upload_commit`,
  `appstore_delete`, `appstore_rotate_key`, `appstore_set_label`, `appstore_share`.
  Applied from `db/2026-12-15-appstore*.sql` in that order. Only the sha256 of the
  key is stored.
- **Files**: Supabase Storage bucket `apps`, public for download, no list policy.
  A build sits at `<ticket>/<file name>` where the ticket is 24 random hex
  characters, so a path cannot be guessed from the list.

## How a write is authorised

The anon key is public (it is in `apps/config.js`, same key the storefront ships), so
writes are never granted to it directly:

1. `appstore_upload_start(key, …)` checks the key and mints a one-shot ticket row.
2. The browser uploads straight to storage. The bucket's INSERT policy only accepts a
   path whose first segment is an unused, unexpired ticket (`appstore_upload_allowed`).
3. `appstore_upload_commit(key, ticket, size)` marks the ticket used, inserts the
   version row and hands back the share slug.

Delete works the same way in reverse: the RPC removes the row and mints a delete
ticket, and the storage DELETE policy accepts only paths with a live delete ticket
(`appstore_delete_allowed`). A SELECT policy scoped to delete tickets is required
too, because a Postgres DELETE needs to read the row first.

Do not add a plain INSERT policy to the `apps` bucket, and do not grant `anon` any
table privilege. Everything goes through the RPCs.

## One build per app, per platform

`appstore_upload_commit` deletes every other version of the same app **and the same
platform** before it inserts the new one, so a stale share slug stops resolving the
moment a new build lands and the old file path is handed back as a delete ticket
(the page removes the bytes). Per platform, not per app name: he keeps a phone build
and a Windows build of the same project under one app name, and replacing by name
alone would delete the other one. The app row keeps its icon; a blank label inherits
the previous version's label.

The page confirms the replace twice: an inline warning while he types an existing app
name, and a modal before the upload starts.

## The Android app

`eg.store7.appstore` (label «مخزن التطبيقات», 41 KB) is a WebView on
`/apps/manage/` with the owner key baked into `MainActivity.START_URL`, built from
`/tmp/apk` with build-tools 34 + platform 34 + JDK 17 (aapt2, javac, d8, zipalign,
apksigner). It hands each download to Android's DownloadManager and remembers the
URL it last loaded with `#k=`, so regenerating the key only needs the new key pasted
once inside the app.

The APK contains his key: it must never be sent to anyone else.

Signing key: keystore archived in `app_build_artifacts` as `appstore-keystore.jks`
(alias `appstore`), password in the vault entry «متجر التطبيقات — مفتاح توقيع APK».
A later rebuild needs that password through `tools vault write-file`, which asks the
owner to allow sandbox use.

## Things that bite

- `tools/release.sh` skips `apps/` when it rewrites pages. If a future release script
  forgets that, the store helpers (`s7mirror`, `s7gate`, `s7lazy`) get injected into
  the private page and the share page and break both.
- `app.css` and the page scripts are served with a 4 hour cache, and the `_headers`
  rules do not cover `/apps/`. After any change to a CSS or JS file, bump the `?v=`
  on its tag in both pages, or phones keep running the old copy for hours.
- `platform` is the file type (`phone` / `pc`) and picks the install notes; `label`
  is the free text the owner and the person downloading read (presets «نسخة تليفون»,
  «نسخة كمبيوتر»، «نسخة تليفون بربط الكمبيوتر»). Renaming a build is
  `appstore_set_label`, never a re-upload.
- App names are often Latin. `.vname` and `#appName` carry `dir="auto"`, otherwise
  "7 Save Share" renders as "Save Share 7" inside the Arabic page.
- Download URLs carry `?v=<upload time>`. Without it the Supabase CDN keeps serving a
  deleted build for up to an hour.
- The key lives in the URL fragment on purpose: fragments are never sent to a server
  and never appear in Cloudflare logs. A lost key cannot be recovered, only replaced
  from a page that still has one.
- Storage is the store's own Supabase project: 1 GB free for both, and the free
  plan caps a single object at **50 MB** no matter what the bucket says. Anything
  bigger (the two 91 MB Electron installers) has to stay on its GitHub release.
