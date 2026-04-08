const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopBridge", {
  loadState: () => ipcRenderer.invoke("budget:load-state"),
  saveState: (state) => ipcRenderer.invoke("budget:save-state", state)
});
