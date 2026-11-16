# Tangerine for Windows

The zero-click offline file converter. This repo contains two things:

1. **The website** — a static landing site served from the repo root
   (`index.html`, `tools/`, `press/`, `privacy/`).
2. **The Windows app** — an Electron shell in `desktop/` that ships the same
   interface as a real desktop application, with an installer and GitHub-based
   auto-updates.

The app is built and released automatically by GitHub Actions. Every `v*` tag
builds an installer, attaches it to a GitHub Release, and the running app picks
the update up on next launch.

---

## Run it on Windows

You do not need Node.js. Pick one of the installers from the
[Releases page](https://github.com/S6TN/SCoPy-WiN/releases).

| File | Use it when | Notes |
| --- | --- | --- |
| `Tangerine-Setup-<version>-x64.exe` | Normal install | **Recommended.** Per-user, no admin prompt. **Supports auto-update.** |
| `Tangerine-Setup-<version>-x64.msi` | Managed or scripted deployment | Installs via Group Policy, Intune, or `msiexec`. No in-app auto-update. |

### Install from the EXE

1. Download `Tangerine-Setup-<version>-x64.exe`.
2. Double-click it. SmartScreen may warn about an unsigned app — choose
   **More info** → **Run anyway**.
3. Pick an install folder, then finish. Tangerine appears on the Start menu and
   the desktop.
4. Launch it. A short startup screen appears, then the app opens.

Because the EXE target is NSIS, the app updates itself: on launch it checks the
latest GitHub Release, downloads a new version in the background, and shows a
"Restart now" chip in the corner when it is ready.

### Install from the MSI

Double-click the `.msi`, or deploy it silently:

```bat
msiexec /i Tangerine-Setup-1.0.0-x64.msi /qn
```

To remove it:

```bat
msiexec /x Tangerine-Setup-1.0.0-x64.msi /qn
```

The MSI is built with the WiX toolset. It does not use the in-app updater —
update it by deploying the newer MSI. This is the target to use when your
machine is managed and you want updates to come from your own tooling.

---

## How updates work

```
git tag v1.0.1  ──push──▶  GitHub Actions (windows-latest)
                              │
                              ├─ npm ci
                              ├─ npm run sync-site        # copy the site into the app
                              ├─ electron-builder --win   # build .exe + .msi
                              └─ publish to GitHub Release
                                        │
                                        ▼
                       running app checks latest.yml on launch
                                        │
                                        ▼
                        downloads → "Restart now" chip → relaunch
```

The app reads `latest.yml` from the newest Release. `electron-updater` only
supports the NSIS (`.exe`) target for Windows, so the MSI is deliberately a
manual/enterprise deployment path.

### The repo must be public for auto-update to work

Auto-update downloads Release assets **anonymously**, with no credentials. If
this repository is private, those requests return `404` and every installed app
shows "Update check failed".

Make the repository public (Settings → General → Danger Zone → Change
visibility) before relying on auto-update. The alternative — embedding a GitHub
token in the app — would ship a credential to every user, so do not do that.

Installing still works while the repo is private: you just have to be signed in
to GitHub and download the installer from the Releases page by hand.

### Cut a release

```bash
# 1. Bump the version in desktop/package.json
# 2. Commit it
git commit -am "Release v1.0.1"
# 3. Tag and push — this is what triggers the build
git tag v1.0.1
git push origin main --tags
```

Watch it under the repo's **Actions** tab. When it finishes, the Release holds
the `.exe`, the `.msi`, and `latest.yml`. Installed apps see the new version on
their next launch.

To build without releasing, run the workflow manually
(**Actions → Release Windows app → Run workflow**). It uploads the installers
as workflow artifacts instead of creating a Release.

---

## Develop

Requires Node.js 20 or newer.

```bash
cd desktop
npm install
npm start          # syncs the site, then launches the app
```

`npm start` runs `scripts/sync-site.mjs` first, which copies the site from the
repo root into `desktop/site/`. That copy is what the packaged app serves from a
loopback HTTP server, so the site keeps its absolute paths (`/assets/style.css`).

The shared site files are never edited for the app. The startup screen lives in
`desktop/src/splash.html`, and the update chip is injected by
`desktop/src/preload.cjs`.

### Build installers locally

```bash
cd desktop
npm run dist           # .exe + .msi into desktop/release/
npm run dist:publish   # same, then upload to a GitHub Release
```

Building Windows installers on Linux or macOS needs Wine. On Windows it works
directly.

### Project layout

```
desktop/
  package.json          # app metadata, electron-builder config
  build/icon.ico        # installer + app icon (from the site's app icon)
  build/icon.png        # window icon
  scripts/sync-site.mjs # repo root -> desktop/site
  src/main.cjs          # main process: windows, menu, auto-update
  src/preload.cjs       # context bridge + update chip
  src/server.mjs        # loopback static server for the bundled site
  src/splash.html       # startup screen
  src/splash.css
  src/splash-preload.cjs
```

---

## Website only

The site is plain static files. Serve the repo root and open it:

```bash
python3 -m http.server 12000
```

See [AGENTS.md](AGENTS.md) for the Mac→Windows mapping rules used to keep the
site consistent with the original.
