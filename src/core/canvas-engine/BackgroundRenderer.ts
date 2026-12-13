import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  BACKGROUND_PRESETS,
  resolvePageBackground,
  type BackgroundConfig,
  type BoardSpaceMode,
} from '../../types/scene';
import type { Camera } from '../viewport/Camera';

const OUTER_MARGIN_COLORS: Record<string, string> = {
  blackboard: '#070709',
  greenboard: '#0b1f18',
  whiteboard: '#e2e8f0',
  cream: '#e5dfd3',
};

export function renderBackgroundLayer(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  background: BackgroundConfig,
  spaceMode: BoardSpaceMode,
  dprX: number,
  dprY = dprX
): void {
  const width = camera.viewportWidth;
  const height = camera.viewportHeight;
  const scalePxX = camera.zoom * dprX;
  const scalePxY = camera.zoom * dprY;
  const pxLineW = Math.max(1, Math.round(dprY));
  const halfPxOffsetX = pxLineW % 2 === 1 ? 0.5 : 0;
  const halfPxOffsetY = pxLineW % 2 === 1 ? 0.5 : 0;
  const snapWorldX = (wx: number): number =>
    camera.x + (Math.round((wx - camera.x) * scalePxX) + halfPxOffsetX) / scalePxX;
  const snapWorldY = (wy: number): number =>
    camera.y + (Math.round((wy - camera.y) * scalePxY) + halfPxOffsetY) / scalePxY;

  ctx.save();
  ctx.setTransform(dprX, 0, 0, dprY, 0, 0);

  const presetInfo = BACKGROUND_PRESETS[background.preset];
  const gridColor = presetInfo?.gridColor ?? '#ffffff';
  const isDark = presetInfo?.isDark ?? true;
  const showA4Framing = background.showA4Guides;

  // 1. Base viewport fill: outer margin color when A4 framing is shown, otherwise full board color
  ctx.fillStyle = showA4Framing
    ? OUTER_MARGIN_COLORS[background.preset] ?? (isDark ? '#070709' : '#e2e8f0')
    : background.color;
  ctx.fillRect(0, 0, width, height);

  // 2. Transform into world coordinates
  ctx.translate(-camera.x * camera.zoom, -camera.y * camera.zoom);
  ctx.scale(camera.zoom, camera.zoom);

  const visible = camera.getVisibleWorldBBox(64);
  const spacing = Math.max(12, background.gridSpacing);

  // 2a. If A4 framing is enabled, draw subtle diagonal hatch in outer margin + crisp A4 paper column
  if (showA4Framing) {
    const firstPage = Math.max(0, Math.floor(visible.minY / A4_PAGE_HEIGHT));
    const lastPage = Math.max(firstPage, Math.ceil(visible.maxY / A4_PAGE_HEIGHT));
    const sheetTop = 0;
    const sheetBottom = (lastPage + 1) * A4_PAGE_HEIGHT;

    // Subtle diagonal hatch across the outer margin (step scales out cleanly at low zoom for 60fps zoom)
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.055)';
    ctx.lineWidth = 1 / camera.zoom;
    const hatchStep = camera.zoom < 0.7 ? Math.round(28 / Math.max(0.35, camera.zoom)) : 28;
    const span = visible.maxY - visible.minY;
    const startH = Math.floor((visible.minX - span) / hatchStep) * hatchStep;
    const endH = Math.ceil((visible.maxX + span) / hatchStep) * hatchStep;
    ctx.beginPath();
    for (let x = startH; x <= endH; x += hatchStep) {
      ctx.moveTo(x, visible.minY);
      ctx.lineTo(x + span, visible.maxY);
    }
    ctx.stroke();
    ctx.restore();

    // Fast zero-blur layered drop frame behind A4 sheet column (avoids expensive per-frame shadowBlur stall)
    const padOuter = 6 / camera.zoom;
    const padInner = 2.5 / camera.zoom;
    ctx.fillStyle = isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.05)';
    ctx.fillRect(-padOuter, sheetTop, A4_PAGE_WIDTH + padOuter * 2, sheetBottom - sheetTop);
    ctx.fillStyle = isDark ? 'rgba(0,0,0,0.42)' : 'rgba(15,23,42,0.09)';
    ctx.fillRect(-padInner, sheetTop, A4_PAGE_WIDTH + padInner * 2, sheetBottom - sheetTop);
    ctx.fillStyle = background.color;
    ctx.fillRect(0, sheetTop, A4_PAGE_WIDTH, sheetBottom - sheetTop);

    // Fill custom per-page paper overrides cleanly on top of base sheet column
    if (background.pageOverrides) {
      for (let p = firstPage; p <= lastPage; p++) {
        const pageBg = resolvePageBackground(background, p);
        if (pageBg.color !== background.color) {
          ctx.fillStyle = pageBg.color;
          ctx.fillRect(0, p * A4_PAGE_HEIGHT, A4_PAGE_WIDTH, A4_PAGE_HEIGHT);
        }
      }
    }
  }

  // 3. Grid lines (clipped per A4 page when A4 framing is active so each page can use its own grid style)
  if (camera.zoom >= 0.3) {
    if (showA4Framing) {
      const firstPage = Math.max(0, Math.floor(visible.minY / A4_PAGE_HEIGHT));
      const lastPage = Math.max(firstPage, Math.ceil(visible.maxY / A4_PAGE_HEIGHT));
      for (let p = firstPage; p <= lastPage; p++) {
        const pageBg = resolvePageBackground(background, p);
        if (pageBg.gridType === 'none') continue;
        const pagePreset = BACKGROUND_PRESETS[pageBg.preset];
        const pageGridColor = pagePreset?.gridColor ?? gridColor;
        const pTop = p * A4_PAGE_HEIGHT;
        const pBottom = (p + 1) * A4_PAGE_HEIGHT;

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, pTop, A4_PAGE_WIDTH, A4_PAGE_HEIGHT);
        ctx.clip();

        ctx.strokeStyle = pageGridColor;
        ctx.fillStyle = pageGridColor;
        ctx.globalAlpha = pageBg.gridOpacity;
        ctx.lineWidth = pxLineW / scalePxY;

        const gMinX = Math.max(0, visible.minX);
        const gMaxX = Math.min(A4_PAGE_WIDTH, visible.maxX);
        const gMinY = Math.max(pTop, visible.minY);
        const gMaxY = Math.min(pBottom, visible.maxY);

        const startX = Math.floor(gMinX / spacing) * spacing;
        const endX = Math.ceil(gMaxX / spacing) * spacing;
        const startY = Math.floor(gMinY / spacing) * spacing;
        const endY = Math.ceil(gMaxY / spacing) * spacing;

        if (pageBg.gridType === 'ruled') {
          ctx.beginPath();
          for (let y = startY; y <= endY; y += spacing) {
            const sy = snapWorldY(y);
            ctx.moveTo(gMinX, sy);
            ctx.lineTo(gMaxX, sy);
          }
          ctx.stroke();
        } else if (pageBg.gridType === 'square') {
          ctx.beginPath();
          for (let x = startX; x <= endX; x += spacing) {
            const sx = snapWorldX(x);
            ctx.moveTo(sx, gMinY);
            ctx.lineTo(sx, gMaxY);
          }
          for (let y = startY; y <= endY; y += spacing) {
            const sy = snapWorldY(y);
            ctx.moveTo(gMinX, sy);
            ctx.lineTo(gMaxX, sy);
          }
          ctx.stroke();
        } else if (pageBg.gridType === 'dot') {
          const dotRadius = Math.max(0.8, 1.35 / Math.sqrt(camera.zoom));
          const step = camera.zoom < 0.45 ? spacing * 2 : spacing;
          const sx = Math.floor(gMinX / step) * step;
          const sy = Math.floor(gMinY / step) * step;
          ctx.beginPath();
          for (let x = sx; x <= endX; x += step) {
            for (let y = sy; y <= endY; y += step) {
              ctx.moveTo(x + dotRadius, y);
              ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
            }
          }
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (background.gridType !== 'none') {
      ctx.save();
      ctx.strokeStyle = gridColor;
      ctx.fillStyle = gridColor;
      ctx.globalAlpha = background.gridOpacity;
      ctx.lineWidth = pxLineW / scalePxY;

      const gMinX = visible.minX;
      const gMaxX = visible.maxX;
      const gMinY = visible.minY;
      const gMaxY = visible.maxY;

      const startX = Math.floor(gMinX / spacing) * spacing;
      const endX = Math.ceil(gMaxX / spacing) * spacing;
      const startY = Math.floor(gMinY / spacing) * spacing;
      const endY = Math.ceil(gMaxY / spacing) * spacing;

      if (background.gridType === 'ruled') {
        ctx.beginPath();
        for (let y = startY; y <= endY; y += spacing) {
          const sy = snapWorldY(y);
          ctx.moveTo(gMinX, sy);
          ctx.lineTo(gMaxX, sy);
        }
        ctx.stroke();
      } else if (background.gridType === 'square') {
        ctx.beginPath();
        for (let x = startX; x <= endX; x += spacing) {
          const sx = snapWorldX(x);
          ctx.moveTo(sx, gMinY);
          ctx.lineTo(sx, gMaxY);
        }
        for (let y = startY; y <= endY; y += spacing) {
          const sy = snapWorldY(y);
          ctx.moveTo(gMinX, sy);
          ctx.lineTo(gMaxX, sy);
        }
        ctx.stroke();
      } else if (background.gridType === 'dot') {
        const dotRadius = Math.max(0.8, 1.35 / Math.sqrt(camera.zoom));
        const step = camera.zoom < 0.45 ? spacing * 2 : spacing;
        const sx = Math.floor(gMinX / step) * step;
        const sy = Math.floor(gMinY / step) * step;
        ctx.beginPath();
        for (let x = sx; x <= endX; x += step) {
          for (let y = sy; y <= endY; y += step) {
            ctx.moveTo(x + dotRadius, y);
            ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 4. Crisp A4 page borders, page break dividers & margin labels
  if (showA4Framing && (spaceMode === 'a4-vertical' || background.showA4Guides)) {
    ctx.save();
    const firstPage = Math.max(0, Math.floor(visible.minY / A4_PAGE_HEIGHT));
    const lastPage = Math.max(firstPage, Math.ceil(visible.maxY / A4_PAGE_HEIGHT));
    const guideMinY = Math.max(0, firstPage * A4_PAGE_HEIGHT);
    const guideMaxY = (lastPage + 1) * A4_PAGE_HEIGHT;

    // Outer border of the A4 printable sheet
    ctx.strokeStyle = isDark ? 'rgba(56,189,248,0.35)' : 'rgba(15,23,42,0.28)';
    ctx.lineWidth = pxLineW / scalePxX;
    const leftEdgeX = snapWorldX(0);
    const rightEdgeX = snapWorldX(A4_PAGE_WIDTH);
    ctx.beginPath();
    ctx.moveTo(leftEdgeX, guideMinY);
    ctx.lineTo(leftEdgeX, guideMaxY);
    ctx.moveTo(rightEdgeX, guideMinY);
    ctx.lineTo(rightEdgeX, guideMaxY);
    ctx.stroke();

    // Dashed horizontal A4 page break dividers
    ctx.strokeStyle = isDark ? 'rgba(56,189,248,0.38)' : 'rgba(2,132,199,0.38)';
    ctx.lineWidth = pxLineW / scalePxY;
    ctx.setLineDash([8 / camera.zoom, 6 / camera.zoom]);
    ctx.beginPath();
    for (let p = firstPage; p <= lastPage + 1; p++) {
      const y = snapWorldY(p * A4_PAGE_HEIGHT);
      ctx.moveTo(0, y);
      ctx.lineTo(A4_PAGE_WIDTH, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Page number pills inside top-left of each A4 page + subtle outer-margin hint
    const fontSize = 11.5 / camera.zoom;
    ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = 'middle';

    for (let p = firstPage; p <= lastPage; p++) {
      const pageIsDark =
        BACKGROUND_PRESETS[resolvePageBackground(background, p).preset]?.isDark ?? isDark;
      const topY = p * A4_PAGE_HEIGHT;
      const badgeText = `#${p + 1}`;
      const textW = ctx.measureText(badgeText).width + 12 / camera.zoom;
      const badgeH = 20 / camera.zoom;
      const bx = 8 / camera.zoom;
      const by = topY + 8 / camera.zoom;

      ctx.fillStyle = pageIsDark ? 'rgba(56,189,248,0.14)' : 'rgba(2,132,199,0.1)';
      ctx.beginPath();
      ctx.roundRect(bx, by, textW, badgeH, 5 / camera.zoom);
      ctx.fill();

      ctx.fillStyle = pageIsDark ? 'rgba(125,211,252,0.85)' : 'rgba(3,105,161,0.85)';
      ctx.fillText(badgeText, bx + 6 / camera.zoom, by + badgeH / 2);
    }

    ctx.restore();
  }

  ctx.restore();
}
