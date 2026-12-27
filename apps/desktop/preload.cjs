const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bulang', {
  isDesktop: true,
  platform: process.platform,
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  checkUpdate: (owner, repo) => ipcRenderer.invoke('update:check', owner, repo),
  downloadUpdate: (url, fileName) => ipcRenderer.invoke('update:download', url, fileName),
  installUpdate: (filePath) => ipcRenderer.invoke('update:install', filePath),
  onUpdateProgress: (cb) => {
    const listener = (_event, payload) => cb(payload);
    ipcRenderer.on('update:progress', listener);
    return () => ipcRenderer.removeListener('update:progress', listener);
  },
});
