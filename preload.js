// 게임 화면(설정)과 데스크톱 셸 사이의 통로
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hederaApp', {
  getMode: () => ipcRenderer.invoke('getMode'),
  setMode: m => ipcRenderer.invoke('setMode', m),
  onMode: f => ipcRenderer.on('mode', (e, m) => f(m)),
  quit: () => ipcRenderer.send('quit'),
});
