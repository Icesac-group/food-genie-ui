# FoodGenie favicon / app icons

Source: designer logo pack received Jan 2, 2027
(`Logo_PNG_S-20270102T195814Z-1-001.zip`, 8 transparent PNGs:
stacked Mainlogo 255x241 and Wordmark 273x49, in cream, black,
orange `#FF7C36`, and white).

## Choice

The full stacked "Food Genie" logo is unreadable at 16px browser-tab
size, and the wordmark is worse. Small icons therefore use the
sparkle-o cropped from `Mainlogo orange.png` (x 52-108, y 29-85) on
cream `#FFF8EF` - it stays bold and recognisable at 16/32px. Large
icons (Apple touch, manifest 192/512) use the full stacked
`Mainlogo white.png` on brand orange `#FF7C36`, padded inside the
maskable safe zone.

## Served routes

- `/favicon.ico` - multi-size ICO (16/32/48), sparkle-o
- `/icon.svg` - sparkle-o (embedded PNG; designer pixels, not a redraw)
- `/icons/icon-32.png` - sparkle-o PNG
- `/apple-icon` - 180x180 full stacked logo
- `/icons/icon-192.png`, `/icons/icon-512.png` - full stacked logo
- `/manifest.webmanifest` - name, theme `#FF7C36`, icons above

## Why generated from embedded base64

The GitHub connector used to open these PRs pushes UTF-8 text only,
so binary `.ico`/`.png` files cannot be committed through it. The
designer pixels are embedded as base64 in `lib/favicon-assets.ts`
and rendered at runtime (`lib/favicon-render.tsx`), the same pattern
the previous `apple-icon.tsx` used. If binary assets are committed
directly later, replace the routes with static files in `public/`
and `app/` and delete the embedded constants.

Middleware: the matcher excludes `favicon.ico`, `icon.svg`,
`apple-icon`, `manifest.webmanifest`, and `icons/` so icons serve on
both the waitlist and main hosts during prelaunch. PR #57 (branded
404, merged before this branch) also passes file-like paths through
in `lib/prelaunch.ts`; this change only adds `icons/` to the matcher.
