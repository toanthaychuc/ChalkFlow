'use strict';

/**
 * Generates build/icon.png (256x256) and multi-resolution build/icon.ico
 * (256, 128, 64, 48, 32, 16) from public/icons/icon.svg using Electron's Chromium.
 * Run with: npx electron scripts/generate-icon.cjs
 */

const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const SIZES = [256, 128, 64, 48, 32, 16];

function encodePngsToIco(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const headerSize = 6 + count * 16;
  const header = Buffer.alloc(headerSize);

  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(count, 4);

  let offset = headerSize;
  for (let i = 0; i < count; i++) {
    const size = sizes[i];
    const buf = pngBuffers[i];
    const entryOffset = 6 + i * 16;

    header.writeUInt8(size >= 256 ? 0 : size, entryOffset + 0); // Width
    header.writeUInt8(size >= 256 ? 0 : size, entryOffset + 1); // Height
    header.writeUInt8(0, entryOffset + 2); // Color palette
    header.writeUInt8(0, entryOffset + 3); // Reserved
    header.writeUInt16LE(1, entryOffset + 4); // Color planes
    header.writeUInt16LE(32, entryOffset + 6); // Bits per pixel
    header.writeUInt32LE(buf.length, entryOffset + 8); // Image data size
    header.writeUInt32LE(offset, entryOffset + 12); // Offset

    offset += buf.length;
  }

  return Buffer.concat([header, ...pngBuffers]);
}

app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  try {
    const rootDir = path.join(__dirname, '..');
    const svgPath = path.join(rootDir, 'public', 'icons', 'icon.svg');
    const buildDir = path.join(rootDir, 'build');
    fs.mkdirSync(buildDir, { recursive: true });

    const svgText = fs.readFileSync(svgPath, 'utf8');
    const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svgText, 'utf8').toString('base64')}`;

    const win = new BrowserWindow({
      width: 300,
      height: 300,
      show: false,
      webPreferences: {
        offscreen: true,
        contextIsolation: true,
      },
    });

    await win.loadURL('data:text/html;charset=utf-8,<html><body style="margin:0;background:transparent"></body></html>');

    const pngDataUrls = await win.webContents.executeJavaScript(`
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const sizes = ${JSON.stringify(SIZES)};
          const out = sizes.map((s) => {
            const c = document.createElement('canvas');
            c.width = s;
            c.height = s;
            const ctx = c.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, s, s);
            return c.toDataURL('image/png');
          });
          resolve(out);
        };
        img.onerror = (e) => reject(new Error('Failed to load SVG'));
        img.src = ${JSON.stringify(svgDataUrl)};
      });
    `);

    const pngBuffers = pngDataUrls.map((dataUrl) =>
      Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64')
    );

    fs.writeFileSync(path.join(buildDir, 'icon.png'), pngBuffers[0]);
    const icoBuffer = encodePngsToIco(pngBuffers, SIZES);
    fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuffer);

    console.log(`Generated build/icon.png (${pngBuffers[0].length} bytes) and build/icon.ico (${icoBuffer.length} bytes)`);
    app.exit(0);
  } catch (err) {
    console.error(err);
    app.exit(1);
  }
});
