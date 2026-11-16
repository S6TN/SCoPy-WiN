# AGENTS.md

## What this repo is

A static marketing site: **Tangerine for Windows**, a Windows adaptation of
`https://tangerineformac.com/`. No build step, no package manager, no tests.
Everything is plain HTML/CSS/JS served from the repo root.

## Layout

- `index.html` — landing page. Interactive demo: drag a file from `#files`, hold
  Shift (conversions), Ctrl (file tools), or Alt (file actions) to open a radial
  wheel; drop to apply. All operations are simulated.
- `tools/` — per-tool window gallery, driven by `assets/tools.js`.
- `press/` — press kit page. `downloads/tangerine-press-kit.zip` is the archive.
- `privacy/` — privacy policy.
- `assets/home.js`, `assets/tools.js`, `assets/style.css` — the original bundles,
  prettified, with Mac→Windows edits applied.
- `robots.txt`, `sitemap.xml` — mirror the originals, rewritten to
  `tangerineforwindows.com`.

## Mac→Windows mapping used

| macOS | Windows |
| --- | --- |
| Command (Meta) | Ctrl |
| Control | Alt |
| AirDrop | Share |
| Terminal | PowerShell |
| Finder | File Explorer |
| Mac App Store | Microsoft Store |
| Mac / macOS | PC / Windows 11 |

Key model in `assets/home.js`: `{ Shift: "shiftKey", Control: "ctrlKey", Alt: "altKey" }`.
Shift → conversions, Ctrl → tools, Alt → actions.

## Conventions

- Keep page structure, copy length, and CSS geometry byte-for-byte comparable to
  the original; only swap platform terms and assets. Verify with a geometry
  diff (element bounding boxes should match exactly).
- Never reintroduce Mac terms: `Mac`, `macOS`, `Apple`, `Finder`, `AirDrop`,
  `Command`, `⌘`, `⌥`, `⌃`, `Terminal`, `App Store`, `.dmg`.
- The demo video `videos/tangerine-demo.mp4` was re-encoded with the `option`
  keycap patched to `alt`. If you touch it, re-verify with OCR that `option`
  never appears and that no macOS traffic-light window controls are visible.

## Verifying changes

Serve the repo (`python3 -m http.server 12000`) and check:

1. Every local `src`/`href` resolves (no 404s).
2. `document.documentElement.scrollHeight` and section bounding boxes match the
   original site.
3. The drag + Shift/Ctrl/Alt demo opens the correct wheel with the expected
   petal count for each file-type tab.
4. No console errors and no broken images.
