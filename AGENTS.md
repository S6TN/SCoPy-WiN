# AGENTS.md

## What this repo is

**Tangerine for Windows** — a Windows adaptation of
`https://tangerineformac.com/`. Two deliverables:

1. **The website** — a static marketing site served from the repo root
   (`index.html`, `tools/`, `press/`, `privacy/`). No build step, no package
   manager, no tests. Plain HTML/CSS/JS.
2. **The Windows app** — an Electron desktop shell in `desktop/`. It bundles the
   same site, adds a startup screen and an update chip, and ships as NSIS + MSI
   installers built by GitHub Actions.

`README.md` is the user-facing guide (install, update, release). This file is for
agents working on the code.

## Layout

### Website (repo root)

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

### Desktop app (`desktop/`)

- `src/main.cjs` — main process. Creates the splash + main windows, builds the
  menu, starts the loopback server, and drives `electron-updater`.
- `src/preload.cjs` — context bridge plus the injected update chip. **Everything
  is inlined here on purpose**: the window keeps `sandbox: true`, and a sandboxed
  preload cannot `require` local files.
- `src/server.mjs` — loopback static server for `desktop/site/`. Exists because
  the site uses absolute paths (`/assets/style.css`), which need a real origin.
- `src/splash.html`, `src/splash.css`, `src/splash-preload.cjs` — startup screen.
- `scripts/sync-site.mjs` — copies the site from the repo root into
  `desktop/site/` (gitignored). Runs before every start and build.
- `build/icon.ico`, `build/icon.png` — derived from `press/tangerine-app-icon.png`.

The shared site files are never edited for the app. App-only UI lives in
`desktop/src/`.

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
- App UI reuses the site's design tokens (`--orange: #f35b28`, `--ink: #282b29`,
  `--muted: #828782`, `--line: #e9ece8`, DM Sans). Do not invent new colours.
- Keep the desktop window sandboxed (`contextIsolation: true`,
  `nodeIntegration: false`). If the preload needs more code, inline it — do not
  switch to an unsandboxed preload to gain `require`.
- The app never edits the shared site files; it injects app-only UI at runtime.

## Windows installer facts (learned the hard way)

- `electron-updater` supports **only the NSIS target** on Windows. There is no
  MSI updater. So: `.exe` (NSIS) = auto-update path, `.msi` = manual/enterprise
  deployment. Do not promise MSI auto-updates.
- `app-update.yml` is embedded in the packaged app and needs explicit
  `publish.owner` / `publish.repo`. Without them it contains only
  `updaterCacheDirName` and every update check fails. `desktop/package.json` sets
  them.
- The MSI target needs the WiX toolset, which needs .NET. Building MSI on Linux
  requires Wine **plus wine-mono**; without mono, `candle.exe` exits 255. Building
  on `windows-latest` (as CI does) needs none of this.
- Wine refuses a prefix it does not own (e.g. `/tmp`). Use `$HOME/...` and run
  under `xvfb-run`, because WiX wants a display.
- **The repo must be public for auto-update to work.** `electron-updater`
  downloads Release assets anonymously; a private repo returns 404 and every
  installed app shows "Update check failed". Never embed a token in the app to
  work around this — that ships a credential to every user. Keep this in mind
  when changing repo visibility.

## Verifying changes

### Website

Serve the repo (`python3 -m http.server 12000`) and check:

1. Every local `src`/`href` resolves (no 404s).
2. `document.documentElement.scrollHeight` and section bounding boxes match the
   original site.
3. The drag + Shift/Ctrl/Alt demo opens the correct wheel with the expected
   petal count for each file-type tab.
4. No console errors and no broken images.

### Desktop app

`desktop/` has no test runner. Verify by driving the real app headlessly:

```bash
cd desktop && npm run sync-site
xvfb-run -a npx electron <script> --no-sandbox
```

A useful check launches `src/main.cjs`, then asserts on the main window:

- `document.title` is the landing title and `h1` matches.
- Every image has `naturalWidth > 0` (no broken images).
- `.tng-update` exists and `window.tangerine` is an object (preload mounted).
- Sending `update:state` for each status renders the right chip text, and only
  the `ready` state shows the "Restart now" button.

Also confirm the loopback server routes: `/`, `/tools`, `/press`, `/privacy`,
`/assets/*`, `/fonts/*`, `/sounds/*`, `/videos/*`, `/icons/*` all return 200, and
`/../../etc/passwd` returns 404.
