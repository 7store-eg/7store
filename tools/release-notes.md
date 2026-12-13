# release.sh — things that bite

`tools/release.sh <build>` starts with `git checkout 943abbaa -- . ':!db' ':!tools'`,
so **every tracked file outside `db/` and `tools/` is reset to that commit**.

Consequences:

* Any edit to a file that already existed at 943abbaa (`s7support.js`,
  `s7gate.js`, the pages, `_headers`, …) is **thrown away** if you make it
  before running the release. The commit afterwards then records the reverted
  version, and the change silently never ships.
* New files (anything that did not exist at 943abbaa: `s7adminstop.js`,
  `s7suppliernav.js`, `admin/supplier/index.html`, `s7design.css`, …) survive,
  because a path checkout does not delete files the commit never had.
* Files under `tools/` survive, so `release.sh` itself and these notes can be
  edited safely.

So: put a new admin/behaviour helper in its **own new file** and inject it from
`tools/release.sh` (that is how `s7suppliernav.js` and `s7adminstop.js` are
wired), instead of editing an older helper.

Also: `release.sh` prunes the previous build's hashed files, so run
`bash tools/preview-repoint.sh <build>` right after every release push, or the
admin preview pages point at files that no longer exist.
