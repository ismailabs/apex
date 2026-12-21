'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('apexUpdates', {
  check: () => ipcRenderer.invoke('update:check'),
  install: version => ipcRenderer.invoke('update:install',version)
});
contextBridge.exposeInMainWorld('apexLogin', {
  google: challenge => ipcRenderer.invoke('google:start', challenge),
  cancel: () => ipcRenderer.send('google:cancel')
});
