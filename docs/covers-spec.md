# Cover and package art: files, fields, and what the cards should read

All art is real product art taken from the matching Codashop Egypt page, re-encoded as WebP at 128px on the long edge, quality tuned to stay under 20 KB per file. Nothing is drawn or invented.

## Files

| What | Path | Count |
| --- | --- | --- |
| Product cover, one per product | `/7store/assets/covers/<game-slug>.webp` | 34 |
| Package art, one per package | `/7store/assets/covers/pkg/<game-slug>/<hash>.webp` | 197 files serving 245 packages |

`<game-slug>` is the `games.slug` value. `<hash>` is a 10-character content hash, so packages that share the same source image share one file instead of duplicating bytes. Do not assume one file per package.

## Database fields

| Field | Level | Value |
| --- | --- | --- |
| `games.image` | per product | `/7store/assets/covers/<game-slug>.webp` |
| `packages_base.image` | per package | `/7store/assets/covers/pkg/<game-slug>/<hash>.webp` |

`packages_base.image` is a new `text` column, nullable. `NULL` means Codashop shows no art for that package (42 packages, e.g. all Arena Breakout Bonds tiers). Render nothing there.

The public view `packages` now exposes the same `image` column, so a page that already selects from `packages` only needs `image` added to its select list. `anon` can read it.

## What the renderers should read

1. Home product card: `game.image`. Already works (`.gold-game` renders `img.gg-img` when `game.image` is set).
2. Product page banner: `game.image`. Already works.
3. Package card: `package.image`, read from `packages_base.image` on the row already loaded for the page. If the value is null or empty, render no image at all.

The package card should stop using the hardcoded per-package image map in the bundle and stop falling back to the gold coin icon. A missing image must leave the card without art, never with a stand-in.

## Weight

Median product page adds about 30 KB of package art; the largest (Mafia42, 13 packages) adds 77 KB. Every individual file is under 20 KB.
