const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("bagciAPI", {
  getSettings: () => ipcRenderer.invoke("settings:get"),
  saveSettings: (payload) => ipcRenderer.invoke("settings:save", payload),
  testConnection: (payload) => ipcRenderer.invoke("sql:test", payload),
  loadReport: () => ipcRenderer.invoke("report:load"),
});
