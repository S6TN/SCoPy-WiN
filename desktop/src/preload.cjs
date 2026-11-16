// Preload for the main window. Runs in an isolated world with the sandbox
// enabled, so everything it needs is inlined (a sandboxed preload cannot
// require local files).
const { contextBridge, ipcRenderer } = require("electron");

const bridge = {
  getInfo: () => ipcRenderer.invoke("app:info"),
  checkForUpdates: () => ipcRenderer.invoke("app:check-updates"),
  openExternal: (url) => ipcRenderer.invoke("app:open-external", url),
  quitAndInstall: () => ipcRenderer.invoke("app:quit-and-install"),
  onUpdateState: (handler) => {
    const listener = (_event, state) => handler(state);
    ipcRenderer.on("update:state", listener);
    return () => ipcRenderer.removeListener("update:state", listener);
  },
};

contextBridge.exposeInMainWorld("tangerine", bridge);

/* ------------------------------------------------------------------ */
/* Update chip                                                         */
/* Injected here so the shared site files stay identical to the site.  */
/* ------------------------------------------------------------------ */

const UPDATE_CSS = `
.tng-update {
  position: fixed; right: 18px; bottom: 18px; z-index: 2147483000;
  display: flex; align-items: center; gap: 12px;
  max-width: min(360px, calc(100vw - 36px));
  padding: 12px 14px; border: 1px solid #e9ece8; border-radius: 14px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 18px 44px rgba(40, 43, 41, 0.16), 0 2px 6px rgba(40, 43, 41, 0.06);
  color: #282b29; font-family: "DM Sans", "Segoe UI", system-ui, sans-serif;
  font-size: 13px; line-height: 1.35; opacity: 0; transform: translateY(10px);
  transition: opacity 260ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}
.tng-update.is-visible { opacity: 1; transform: none; pointer-events: auto; }
.tng-update__spinner {
  width: 16px; height: 16px; flex: 0 0 auto; border-radius: 50%;
  border: 2px solid #e9ece8; border-top-color: #f35b28;
  animation: tng-spin 800ms linear infinite;
}
.tng-update__dot { width: 10px; height: 10px; flex: 0 0 auto; border-radius: 50%; background: #f35b28; }
@keyframes tng-spin { to { transform: rotate(360deg); } }
.tng-update__body { min-width: 0; }
.tng-update__title { font-weight: 600; }
.tng-update__meta { color: #828782; font-size: 12px; margin-top: 2px; }
.tng-update__bar { margin-top: 8px; height: 4px; border-radius: 999px; background: #e9ece8; overflow: hidden; }
.tng-update__bar > span {
  display: block; height: 100%; width: 0; border-radius: inherit;
  background: linear-gradient(90deg, #f35b28, #ff8a5c); transition: width 240ms ease;
}
.tng-update__action {
  flex: 0 0 auto; border: 0; border-radius: 999px; padding: 8px 14px;
  background: #f35b28; color: #fff; font: inherit; font-weight: 600; cursor: pointer;
}
.tng-update__action:hover { background: #e04f1f; }
.tng-update__action:focus-visible { outline: 2px solid #282b29; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .tng-update { transition: none; }
  .tng-update__spinner { animation: none; }
}
`;

function mountUpdateUI() {
  const root = document.createElement("div");
  root.className = "tng-update";
  root.setAttribute("role", "status");
  root.setAttribute("aria-live", "polite");
  root.innerHTML =
    '<span class="tng-update__icon" aria-hidden="true"></span>' +
    '<div class="tng-update__body">' +
    '<div class="tng-update__title"></div>' +
    '<div class="tng-update__meta"></div>' +
    '<div class="tng-update__bar" hidden><span></span></div>' +
    "</div>" +
    '<button type="button" class="tng-update__action" hidden></button>';
  document.body.appendChild(root);

  const style = document.createElement("style");
  style.textContent = UPDATE_CSS;
  document.head.appendChild(style);

  const icon = root.querySelector(".tng-update__icon");
  const title = root.querySelector(".tng-update__title");
  const meta = root.querySelector(".tng-update__meta");
  const bar = root.querySelector(".tng-update__bar");
  const barFill = bar.querySelector("span");
  const action = root.querySelector(".tng-update__action");
  let hideTimer = null;

  const show = () => {
    clearTimeout(hideTimer);
    root.classList.add("is-visible");
  };
  const hideAfter = (ms) => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => root.classList.remove("is-visible"), ms);
  };

  const render = (state) => {
    const { status, version, message } = state ?? {};
    icon.className = "tng-update__icon";
    action.hidden = true;
    bar.hidden = true;

    switch (status) {
      case "checking":
        icon.classList.add("tng-update__spinner");
        title.textContent = "Checking for updates…";
        meta.textContent = "";
        show();
        break;
      case "available":
        icon.classList.add("tng-update__dot");
        title.textContent = "Tangerine " + version + " is available";
        meta.textContent = "Downloading in the background…";
        show();
        break;
      case "downloading":
        icon.classList.add("tng-update__dot");
        title.textContent = "Downloading update…";
        meta.textContent = message ? message + " complete" : "";
        bar.hidden = false;
        barFill.style.width = message || "0%";
        show();
        break;
      case "ready":
        icon.classList.add("tng-update__dot");
        title.textContent = "Tangerine " + version + " is ready";
        meta.textContent = "Restart to finish installing.";
        action.hidden = false;
        action.textContent = "Restart now";
        action.onclick = () => bridge.quitAndInstall();
        show();
        break;
      case "current":
        icon.classList.add("tng-update__dot");
        title.textContent = "You're up to date";
        meta.textContent = "Tangerine " + version;
        show();
        hideAfter(3200);
        break;
      case "error":
        title.textContent = "Update check failed";
        meta.textContent = "You can keep using Tangerine.";
        show();
        hideAfter(4200);
        break;
      default:
        root.classList.remove("is-visible");
    }
  };

  bridge.onUpdateState(render);
  bridge.getInfo().then((info) => {
    if (info?.update?.status && info.update.status !== "idle") render(info.update);
  });
}

window.addEventListener("DOMContentLoaded", () => {
  try {
    mountUpdateUI();
  } catch (error) {
    console.error("Tangerine: failed to mount update UI", error);
  }
});
