const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("splashBridge", {
  onStatus: (handler) => {
    ipcRenderer.on("splash:status", (_event, text) => handler(text));
  },
});
