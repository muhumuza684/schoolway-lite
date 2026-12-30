'use strict';
const { contextBridge, ipcRenderer } = require('electron');
// The ONLY doorway between the web page and the computer. Phase 2 adds API calls here.
contextBridge.exposeInMainWorld('schoolway', {
  safety: (why) => ipcRenderer.invoke('db:safety', String(why)),
  loadDb: async () => { const s = await ipcRenderer.invoke('db:load'); return s; },
  saveDb: (json) => ipcRenderer.invoke('db:save', json),
  version: () => ipcRenderer.invoke('app:version'),
  assetPut: (mime, bytes) => ipcRenderer.invoke('asset:put', String(mime), bytes),
  assetGet: (id) => ipcRenderer.invoke('asset:get', String(id)),
  assetList: () => ipcRenderer.invoke('asset:list'),
  assetDelete: (id) => ipcRenderer.invoke('asset:delete', String(id)),
  docPdf: (name) => ipcRenderer.invoke('doc:pdf', String(name)),
  docPrint: () => ipcRenderer.invoke('doc:print'),
  hashPin: (pin) => ipcRenderer.invoke('pin:hash', String(pin)),
  verifyPin: (stored, pin) => ipcRenderer.invoke('pin:verify', String(stored), String(pin)),
  isDesktop: true,
});
