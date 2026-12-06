const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('campusPulseDesktop', Object.freeze({
  platform: process.platform
}));
