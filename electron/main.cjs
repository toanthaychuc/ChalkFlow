'use strict';

const { app, BrowserWindow, screen, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { startLocalServer } = require('./localServer.cjs');

// High-FPS GPU flags for Wacom / 120Hz+ monitors on Windows
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

let mainWindow = null;
let localServerHandle = null;

function resolveAppPaths() {
  const isPackaged = app.isPackaged;
  const distDir = isPackaged
    ? path.join(app.getAppPath(), 'dist')
    : path.join(__dirname, '..', 'dist');
  const texSupportDir = isPackaged
    ? path.join(process.resourcesPath, 'tex')
    : path.join(__dirname, '..', 'scripts', 'tex');
  const iconCandidates = [
    path.join(process.resourcesPath || '', 'icon.ico'),
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(__dirname, '..', 'build', 'icon.png'),
  ];
  const iconPath = iconCandidates.find((p) => p && fs.existsSync(p));
  return { distDir, texSupportDir, iconPath };
}

function isOAuthPopupUrl(url) {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname.endsWith('google.com') ||
      parsed.hostname.endsWith('googleusercontent.com') ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function isCalculatorPopupUrl(url) {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === 'bitex-calculator-beta.netlify.app' ||
      parsed.hostname === 'fx880btgplus.netlify.app' ||
      parsed.hostname === 'vinacalapp.pages.dev'
    );
  } catch {
    return false;
  }
}

function parsePopupFeatureSize(features) {
  const widthMatch = /(?:^|,)\s*width\s*=\s*(\d+)/i.exec(features || '');
  const heightMatch = /(?:^|,)\s*height\s*=\s*(\d+)/i.exec(features || '');
  const width = widthMatch ? Number(widthMatch[1]) : 360;
  const height = heightMatch ? Number(heightMatch[1]) : 660;
  return {
    width: Math.max(296, Math.min(600, Math.round(width))),
    height: Math.max(360, Math.min(1200, Math.round(height))),
  };
}

function computeDockedCalcBounds(hostWindow, desiredWidth, desiredHeight) {
  const cb = hostWindow.getContentBounds();
  const w = Math.max(296, Math.min(Math.round(cb.width * 0.55), desiredWidth));
  const maxAvailH = Math.max(360, cb.height - 92);
  const h = Math.max(360, Math.min(cb.height - 48, desiredHeight || maxAvailH));
  const topOffset = Math.max(48, cb.height - h);
  return {
    x: Math.round(cb.x + cb.width - w),
    y: Math.round(cb.y + topOffset),
    width: Math.round(w),
    height: Math.round(cb.height - topOffset),
  };
}

function getCalculatorHostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function getCalcBoundsStorePath() {
  return path.join(app.getPath('userData'), 'calculator-popup-bounds.json');
}

function clampBoundsToWorkArea(raw) {
  if (
    !raw ||
    !Number.isFinite(raw.x) ||
    !Number.isFinite(raw.y) ||
    !Number.isFinite(raw.width) ||
    !Number.isFinite(raw.height)
  ) {
    return null;
  }
  const width = Math.max(296, Math.min(1400, Math.round(raw.width)));
  const height = Math.max(420, Math.min(1400, Math.round(raw.height)));
  const candidate = { x: Math.round(raw.x), y: Math.round(raw.y), width, height };
  try {
    const wa = screen.getDisplayMatching(candidate).workArea;
    const clampedW = Math.min(width, wa.width);
    const clampedH = Math.min(height, wa.height);
    const x = Math.max(wa.x, Math.min(wa.x + wa.width - clampedW, candidate.x));
    const y = Math.max(wa.y, Math.min(wa.y + wa.height - clampedH, candidate.y));
    return { x: Math.round(x), y: Math.round(y), width: Math.round(clampedW), height: Math.round(clampedH) };
  } catch {
    return candidate;
  }
}

function loadSavedCalcBounds(hostname) {
  if (!hostname) return null;
  try {
    const filePath = getCalcBoundsStorePath();
    if (!fs.existsSync(filePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return clampBoundsToWorkArea(parsed?.[hostname]);
  } catch {
    return null;
  }
}

function saveCalcBounds(hostname, bounds) {
  if (!hostname) return;
  const normalized = clampBoundsToWorkArea(bounds);
  if (!normalized) return;
  try {
    const filePath = getCalcBoundsStorePath();
    let existing = {};
    if (fs.existsSync(filePath)) {
      try {
        existing = JSON.parse(fs.readFileSync(filePath, 'utf8')) || {};
      } catch {
        existing = {};
      }
    }
    existing[hostname] = normalized;
    fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), 'utf8');
  } catch {
    // Ignore disk write errors
  }
}

async function createMainWindow(startUrl, iconPath) {
  mainWindow = new BrowserWindow({
    title: 'ChalkFlow — Bảng viết Dạy Toán',
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#121212',
    icon: iconPath,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    mainWindow.maximize();
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url, features }) => {
    if (isOAuthPopupUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          parent: mainWindow || undefined,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (isCalculatorPopupUrl(url)) {
      const hostname = getCalculatorHostname(url);
      const saved = loadSavedCalcBounds(hostname);
      const requested = parsePopupFeatureSize(features);
      const initialBounds = saved
        ? saved
        : mainWindow
          ? computeDockedCalcBounds(mainWindow, requested.width, requested.height)
          : { width: requested.width, height: requested.height };
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          ...initialBounds,
          minWidth: 296,
          minHeight: 420,
          frame: true,
          autoHideMenuBar: true,
          minimizable: false,
          maximizable: false,
          skipTaskbar: true,
          resizable: true,
          alwaysOnTop: true,
          parent: mainWindow || undefined,
          icon: iconPath,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-create-window', (childWindow, details) => {
    if (!isCalculatorPopupUrl(details.url) || !mainWindow) return;
    const hostname = getCalculatorHostname(details.url);
    const savedBounds = loadSavedCalcBounds(hostname);
    const requestedW =
      typeof details.options?.width === 'number' && details.options.width > 0
        ? details.options.width
        : 400;
    const requestedH =
      typeof details.options?.height === 'number' && details.options.height > 0
        ? details.options.height
        : Math.max(420, mainWindow.getContentBounds().height - 92);

    let autoSyncUntil = 0;
    let userMovedOrResized = Boolean(savedBounds);
    let saveTimer = null;

    const persistCurrentBounds = () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      if (!userMovedOrResized || childWindow.isDestroyed()) return;
      saveCalcBounds(hostname, childWindow.getBounds());
    };

    const syncDockedBounds = () => {
      if (
        userMovedOrResized ||
        !mainWindow ||
        mainWindow.isDestroyed() ||
        childWindow.isDestroyed()
      ) {
        return;
      }
      autoSyncUntil = Date.now() + 250;
      childWindow.setBounds(computeDockedCalcBounds(mainWindow, requestedW, requestedH));
    };

    const markUserAdjusted = () => {
      if (Date.now() < autoSyncUntil) return;
      userMovedOrResized = true;
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(persistCurrentBounds, 150);
    };

    childWindow.setAlwaysOnTop(true, 'floating');
    if (savedBounds) {
      autoSyncUntil = Date.now() + 250;
      childWindow.setBounds(savedBounds);
    } else {
      syncDockedBounds();
    }
    childWindow.on('move', markUserAdjusted);
    childWindow.on('resize', markUserAdjusted);
    mainWindow.on('move', syncDockedBounds);
    mainWindow.on('resize', syncDockedBounds);
    childWindow.once('close', persistCurrentBounds);
    childWindow.once('closed', () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.removeListener('move', syncDockedBounds);
        mainWindow.removeListener('resize', syncDockedBounds);
      }
    });
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    } else if (input.key === 'F12') {
      event.preventDefault();
      mainWindow.webContents.toggleDevTools();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(startUrl);
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    const devUrl = process.env.CHALKFLOW_DEV_URL;
    const { distDir, texSupportDir, iconPath } = resolveAppPaths();

    // Grant local app permissions (microphone for audio recording, clipboard, fullscreen)
    const allowedPermissions = new Set([
      'media',
      'clipboard-read',
      'clipboard-sanitized-write',
      'fullscreen',
      'notifications',
    ]);
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(allowedPermissions.has(permission));
    });

    let targetUrl = devUrl;
    if (!targetUrl) {
      localServerHandle = await startLocalServer({
        distDir,
        texSupportDir,
        preferredPort: 14173,
      });
      targetUrl = localServerHandle.url;
    }

    await createMainWindow(targetUrl, iconPath);

    app.on('activate', async () => {
      if (BrowserWindow.getAllWindows().length === 0 && targetUrl) {
        await createMainWindow(targetUrl, iconPath);
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('will-quit', () => {
    if (localServerHandle && localServerHandle.server) {
      try {
        localServerHandle.server.close();
      } catch {
        // Ignore close errors
      }
    }
  });
}
