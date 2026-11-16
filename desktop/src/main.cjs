const { app, BrowserWindow, Menu, shell, dialog, ipcMain } = require("electron");
const path = require("node:path");
const { autoUpdater } = require("electron-updater");

const isDev = !app.isPackaged;
const SITE_ROOT = path.join(__dirname, "..", "site");

let mainWindow = null;
let splashWindow = null;
let siteOrigin = null;
let updateState = { status: "idle", version: null, message: null };

/* ------------------------------------------------------------------ */
/* Single instance                                                     */
/* ------------------------------------------------------------------ */

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Windows                                                             */
/* ------------------------------------------------------------------ */

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 540,
    resizable: false,
    frame: false,
    show: false,
    center: true,
    backgroundColor: "#f4f4f4",
    skipTaskbar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "splash-preload.cjs"),
    },
  });

  const query = `?v=${encodeURIComponent(app.getVersion())}`;
  splashWindow.loadFile(path.join(__dirname, "splash.html"), { search: query });
  splashWindow.once("ready-to-show", () => splashWindow.show());
  splashWindow.on("closed", () => {
    splashWindow = null;
  });
}

function sendSplashStatus(text) {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.webContents.send("splash:status", text);
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 880,
    minHeight: 620,
    show: false,
    backgroundColor: "#f4f4f4",
    title: "Tangerine",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  mainWindow.loadURL(siteOrigin + "/");

  mainWindow.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
    mainWindow.show();
    mainWindow.focus();
  });

  // Keep the app frame: send any external link to the default browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(siteOrigin)) shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(siteOrigin)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

/* ------------------------------------------------------------------ */
/* Application menu                                                    */
/* ------------------------------------------------------------------ */

function buildMenu() {
  const go = (route) => () => {
    if (mainWindow) mainWindow.loadURL(siteOrigin + route);
  };

  const template = [
    {
      label: "File",
      submenu: [
        { label: "Home", accelerator: "Alt+1", click: go("/") },
        { label: "File tools", accelerator: "Alt+2", click: go("/tools/") },
        { label: "Press kit", accelerator: "Alt+3", click: go("/press/") },
        { label: "Privacy", accelerator: "Alt+4", click: go("/privacy/") },
        { type: "separator" },
        { role: "quit", label: "Exit" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        ...(isDev ? [{ role: "toggleDevTools" }] : []),
      ],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "Check for updates…",
          click: () => checkForUpdates({ silent: false }),
        },
        {
          label: "Tangerine on the Microsoft Store",
          click: () =>
            shell.openExternal("https://apps.microsoft.com/detail/9n1tangerine"),
        },
        { type: "separator" },
        {
          label: `Version ${app.getVersion()}`,
          enabled: false,
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ------------------------------------------------------------------ */
/* Auto-update                                                         */
/* ------------------------------------------------------------------ */

function broadcast(state) {
  updateState = state;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("update:state", state);
  }
}

function checkForUpdates({ silent = true } = {}) {
  if (isDev) {
    if (!silent) {
      dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "Updates",
        message: "Update checks are disabled in development builds.",
      });
    }
    return;
  }
  broadcast({ status: "checking", version: null, message: null });
  autoUpdater.checkForUpdates().catch((error) => {
    broadcast({ status: "error", version: null, message: String(error?.message ?? error) });
  });
}

function wireUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("checking-for-update", () =>
    broadcast({ status: "checking", version: null, message: null }),
  );
  autoUpdater.on("update-available", (info) =>
    broadcast({ status: "available", version: info.version, message: null }),
  );
  autoUpdater.on("update-not-available", () =>
    broadcast({ status: "current", version: app.getVersion(), message: null }),
  );
  autoUpdater.on("download-progress", (progress) =>
    broadcast({
      status: "downloading",
      version: null,
      message: `${Math.round(progress.percent)}%`,
    }),
  );
  autoUpdater.on("update-downloaded", (info) => {
    // The chip in preload.cjs stays visible until acted on, so no modal here.
    broadcast({ status: "ready", version: info.version, message: null });
  });
  autoUpdater.on("error", (error) =>
    broadcast({ status: "error", version: null, message: String(error?.message ?? error) }),
  );
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

ipcMain.handle("app:info", () => ({
  version: app.getVersion(),
  update: updateState,
}));

ipcMain.handle("app:check-updates", () => {
  checkForUpdates({ silent: false });
  return updateState;
});

ipcMain.handle("app:quit-and-install", () => {
  if (!isDev) autoUpdater.quitAndInstall();
});

ipcMain.handle("app:open-external", (_event, url) => {
  if (typeof url === "string" && /^https?:\/\//.test(url)) shell.openExternal(url);
});

app.whenReady().then(async () => {
  createSplash();
  wireUpdater();
  buildMenu();

  sendSplashStatus("Loading the interface…");
  const { startServer } = await import("./server.mjs");
  const { origin, server } = await startServer(SITE_ROOT);
  siteOrigin = origin;
  app.on("will-quit", () => server.close());

  sendSplashStatus("Checking for updates…");
  createMainWindow();

  // Check for updates shortly after the UI is up, so startup stays snappy.
  setTimeout(() => checkForUpdates({ silent: true }), 2500);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
