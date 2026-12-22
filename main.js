// hedĕra — Electron 데스크톱 셸 (포인터락 허용, 로컬 app:// 프로토콜로 GLB·WASM 로딩)
const { app, BrowserWindow, protocol, net, session, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.task': 'application/octet-stream', '.png': 'image/png' };

app.whenReady().then(() => {
  protocol.handle('app', async req => {
    let f = decodeURIComponent(new URL(req.url).pathname); if (f === '/' || f === '') f = '/index.html';
    const full = path.join(__dirname, f);
    if (!full.startsWith(__dirname)) return new Response('forbidden', { status: 403 });
    const r = await net.fetch(pathToFileURL(full).toString());
    return new Response(r.body, { status: r.status, headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } });
  });
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['fullscreen', 'pointerLock'].includes(perm)));
  // 화면 방식(전체화면 창모드 / 창모드)은 기억해 두었다가 다음 실행 때 그대로 연다
  const cfgFile = path.join(app.getPath('userData'), 'screen.json');
  let mode = 'window'; try { if (JSON.parse(fs.readFileSync(cfgFile, 'utf8')).mode === 'full') mode = 'full'; } catch (e) {}
  const win = new BrowserWindow({ width: 1600, height: 900, fullscreen: mode === 'full', backgroundColor: '#000', autoHideMenuBar: true, title: 'hedĕra', icon: path.join(__dirname, 'build', 'icon.png'), webPreferences: { contextIsolation: true, preload: path.join(__dirname, 'preload.js') } });
  win.setMenu(null);
  const changed = m => { mode = m; try { fs.writeFileSync(cfgFile, JSON.stringify({ mode })); } catch (e) {} if (!win.isDestroyed()) win.webContents.send('mode', mode); };
  win.on('enter-full-screen', () => changed('full')); win.on('leave-full-screen', () => changed('window'));
  ipcMain.handle('getMode', () => (win.isFullScreen() ? 'full' : 'window'));
  ipcMain.handle('setMode', (e, m) => { win.setFullScreen(m === 'full'); });
  ipcMain.on('quit', () => app.quit());
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.loadURL('app://game/index.html');
});
app.on('window-all-closed', () => app.quit());
