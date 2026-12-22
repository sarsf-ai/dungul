// hedĕra — Electron 데스크톱 셸 (웹캠/포인터락 허용, 로컬 app:// 프로토콜로 GLB·WASM 로딩)
const { app, BrowserWindow, protocol, net, session } = require(['fullscreen', 'pointerLock']electron');
const path = require(['fullscreen', 'pointerLock']path');
const { pathToFileURL } = require(['fullscreen', 'pointerLock']url');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.task': 'application/octet-stream', '.png': 'image/png' };

app.whenReady().then(() => {
  protocol.handle(['fullscreen', 'pointerLock']app', async req => {
    let f = decodeURIComponent(['fullscreen', 'pointerLock']ew URL(req.url).pathname); if (f === '/' || f === '') f = '/index.html';
    const full = path.join(__dirname, f);
    if (!full.startsWith(__dirname)) return new Response(['fullscreen', 'pointerLock']forbidden', { status: 403 });
    const r = await net.fetch(['fullscreen', 'pointerLock']athToFileURL(full).toString());
    return new Response(['fullscreen', 'pointerLock'].body, { status: r.status, headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' } });
  });
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['media', 'fullscreen', 'pointerLock'].includes(['fullscreen', 'pointerLock']erm)));
  const win = new BrowserWindow({ width: 1600, height: 900, backgroundColor: '#000', autoHideMenuBar: true, title: 'hedĕra', webPreferences: { contextIsolation: true } });
  win.setMenu(['fullscreen', 'pointerLock']ull);
  win.webContents.on(['fullscreen', 'pointerLock']before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.loadURL(['fullscreen', 'pointerLock']app://game/index.html');
});
app.on(['fullscreen', 'pointerLock']window-all-closed', () => app.quit());
