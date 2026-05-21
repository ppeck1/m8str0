'use strict';

// ─── M8str0 Electron main process ───────────────────────────────────────────
// CommonJS (.cjs) so it works regardless of package.json "type":"module".
// Electron provides 'electron' natively — no node_modules needed in the ASAR.

const { app, BrowserWindow, session } = require('electron');
const path = require('path');

// ── Flags: enable WebRTC for webcam / microphone ────────────────────────────
app.commandLine.appendSwitch('enable-features', 'WebRTC,WebAssembly');
// Allow media-device enumeration without requiring a secure origin
app.commandLine.appendSwitch('unsafely-treat-insecure-origin-as-secure', 'file://');

// ── Create main window ───────────────────────────────────────────────────────
function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      // Required for file:// protocol to load cross-origin WASM / workers
      webSecurity: false,
    },
    title: 'M8str0',
    backgroundColor: '#0a0a0f',
    // Show window only after it has painted to avoid white flash
    show: false,
  });

  // Grant camera + microphone on request (user still sees OS permission dialog)
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback) => {
      const allowed = [
        'media',
        'mediaKeySystem',
        'camera',
        'microphone',
        'audioCapture',
        'videoCapture',
        'getUserMedia',
      ];
      callback(allowed.includes(permission));
    }
  );

  win.once('ready-to-show', () => win.show());

  // In production: load Vite-built index.html from inside the ASAR.
  // __dirname == .../app.asar/electron/  →  ../dist/index.html is correct.
  win.loadFile(path.join(__dirname, '../dist/index.html'));
}

// ── App lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    // macOS: re-open window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
