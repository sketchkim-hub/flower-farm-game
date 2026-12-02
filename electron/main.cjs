// Steam(PC)용 데스크톱 앱: 빌드된 웹 게임(dist)을 app:// 주소로 띄움
// 저장(localStorage)은 사용자 폴더(userData)에 남고, Steam 자동 클라우드로 동기화할 수 있음 (steam/README.md)
const { app, BrowserWindow, protocol, net, Menu, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.setName('Flower Path Farm');
const DIST = path.join(__dirname, '..', 'dist');
const SMOKE = process.argv.includes('--smoke-test');   // CI: 게임이 뜨는지만 확인하고 끝냄

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 960, minHeight: 600,
    backgroundColor: '#bfe6ff', title: 'Flower Path Farm · 꽃길농장',
    autoHideMenuBar: true, show: !SMOKE,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false, devTools: !app.isPackaged },
  });
  Menu.setApplicationMenu(null);
  // F11 · Alt+Enter 전체 화면 (개발자 도구는 개발 중에만)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (!app.isPackaged && input.control && input.shift && input.key.toLowerCase() === 'i') win.webContents.toggleDevTools();   // 개발 중에만
  });
  // 바깥 링크(가이드·개인정보처리방침 등)는 기본 브라우저로
  win.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith('app://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); shell.openExternal(url); } });
  win.loadURL('app://farm/index.html');
  if (SMOKE) {
    let tries = 0;
    const check = async () => {
      const ok = await win.webContents.executeJavaScript('!!(window.__farm && document.getElementById("home") && !document.getElementById("home").hidden)').catch(() => false);
      if (ok) {
        console.log('SMOKE OK');
        const shot = process.argv.find((a) => a.startsWith('--shot='));
        if (shot) { const img = await win.webContents.capturePage(); require('node:fs').writeFileSync(shot.slice(7), img.toPNG()); }
        app.exit(0);
      }
      else if (++tries > 90) { console.log('SMOKE FAIL'); app.exit(1); }
      else setTimeout(check, 1000);
    };
    setTimeout(check, 2000);
  }
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(DIST, decodeURIComponent(pathname)));
    if (!file.startsWith(DIST)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString()).catch(() => new Response('not found', { status: 404 }));
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
