import type { CalloutFrameElement, CalloutFrameStyle } from '../../types/scene';

export interface CalloutPresetItem {
  id: string;
  label: string;
  title: string;
  color: string;
  style: CalloutFrameStyle;
}

export const CALLOUT_STYLE_OPTIONS: { id: CalloutFrameStyle; label: string }[] = [
  { id: 'header-bar', label: 'Thanh tiêu đề' },
  { id: 'title-on-border', label: 'Tiêu đề trên viền' },
  { id: 'left-bar', label: 'Vạch bên trái' },
  { id: 'dashed-border', label: 'Viền nét đứt' },
  { id: 'shadow-card', label: 'Thẻ đổ bóng' },
  { id: 'corner-tag', label: 'Nhãn góc' },
];

export const CALLOUT_PRESETS: CalloutPresetItem[] = [
  { id: 'attention', label: 'Chú ý', title: 'Chú ý', color: '#ea580c', style: 'header-bar' },
  { id: 'notice', label: 'Lưu ý', title: 'Lưu ý', color: '#650f12', style: 'title-on-border' },
  { id: 'note', label: 'Note', title: 'Note', color: '#1d4ed8', style: 'left-bar' },
  {
    id: 'method',
    label: 'Phương pháp giải',
    title: 'Phương pháp giải',
    color: '#15803d',
    style: 'shadow-card',
  },
  {
    id: 'formula',
    label: 'Công thức cần nhớ',
    title: 'Công thức cần nhớ',
    color: '#6d28d9',
    style: 'dashed-border',
  },
  {
    id: 'theorem',
    label: 'Định lý / Tính chất',
    title: 'Định lý',
    color: '#334155',
    style: 'corner-tag',
  },
  { id: 'example', label: 'Ví dụ', title: 'Ví dụ', color: '#0f766e', style: 'header-bar' },
  { id: 'blank', label: 'Chỉ khung trống', title: '', color: '#650f12', style: 'dashed-border' },
];

export function frameHexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(101, 15, 18, ${alpha})`;
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return `rgba(101, 15, 18, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: [number, number, number, number]
): void {
  const [tl, tr, br, bl] = radii.map((r) => Math.max(0, Math.min(r, w / 2, h / 2)));
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

export function renderCalloutFrameElement(
  ctx: CanvasRenderingContext2D,
  el: CalloutFrameElement,
  isDarkBg = false
): void {
  const { x, y, width: w, height: h } = el;
  const accent = el.color || '#650f12';
  const title = (el.title ?? '').trim();
  const hasFill = el.fillBackground !== false;
  const cardFill = hasFill
    ? isDarkBg
      ? 'rgba(15, 23, 42, 0.72)'
      : 'rgba(255, 255, 255, 0.94)'
    : 'transparent';
  const softTint = frameHexToRgba(accent, isDarkBg ? 0.16 : 0.06);
  const titleFont = '700 15px Inter, system-ui, -apple-system, sans-serif';

  ctx.save();

  switch (el.style) {
    case 'header-bar': {
      const r = 10;
      const headerH = title ? Math.min(34, Math.max(26, h * 0.28)) : 0;

      if (hasFill) {
        ctx.fillStyle = cardFill;
        traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
        ctx.fill();
      }

      if (title && headerH > 0) {
        ctx.fillStyle = accent;
        traceRoundedRect(ctx, x, y, w, headerH, [r, r, 0, 0]);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 8, y, Math.max(0, w - 16), headerH);
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.font = titleFont;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(title, x + 14, y + headerH / 2 + 0.5);
        ctx.restore();
      }

      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
      ctx.stroke();
      break;
    }

    case 'title-on-border': {
      const r = 10;
      const topOffset = title ? 11 : 0;
      const boxH = Math.max(24, h - topOffset);

      if (hasFill) {
        ctx.fillStyle = cardFill;
        traceRoundedRect(ctx, x, y + topOffset, w, boxH, [r, r, r, r]);
        ctx.fill();
      }

      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      traceRoundedRect(ctx, x, y + topOffset, w, boxH, [r, r, r, r]);
      ctx.stroke();

      if (title) {
        ctx.font = '700 13.5px Inter, system-ui, -apple-system, sans-serif';
        const textW = ctx.measureText(title).width;
        const pillW = Math.min(Math.max(48, textW + 22), Math.max(48, w - 24));
        const pillH = 24;
        const pillX = x + 14;
        const pillY = y;

        ctx.fillStyle = accent;
        traceRoundedRect(ctx, pillX, pillY, pillW, pillH, [6, 6, 6, 6]);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.rect(pillX + 6, pillY, Math.max(0, pillW - 12), pillH);
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(title, pillX + 11, pillY + pillH / 2 + 0.5);
        ctx.restore();
      }
      break;
    }

    case 'left-bar': {
      if (hasFill) {
        ctx.fillStyle = cardFill;
        traceRoundedRect(ctx, x, y, w, h, [0, 8, 8, 0]);
        ctx.fill();
      }
      ctx.fillStyle = softTint;
      traceRoundedRect(ctx, x, y, w, h, [0, 8, 8, 0]);
      ctx.fill();

      ctx.fillStyle = accent;
      ctx.fillRect(x, y, Math.min(4.5, w), h);

      if (title) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 10, y + 6, Math.max(0, w - 20), Math.min(28, h - 10));
        ctx.clip();
        ctx.fillStyle = isDarkBg ? '#f8fafc' : accent;
        ctx.font = titleFont;
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillText(title, x + 15, y + 11);
        ctx.restore();
      }
      break;
    }

    case 'dashed-border': {
      const r = 10;
      if (hasFill) {
        ctx.fillStyle = cardFill;
        traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
        ctx.fill();
      }

      ctx.save();
      ctx.strokeStyle = frameHexToRgba(accent, isDarkBg ? 0.78 : 0.65);
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
      ctx.stroke();
      ctx.restore();

      if (title) {
        ctx.font = '700 14px Inter, system-ui, -apple-system, sans-serif';
        const textW = ctx.measureText(title).width;
        const badgeW = Math.min(textW + 18, Math.max(40, w - 24));
        ctx.fillStyle = frameHexToRgba(accent, isDarkBg ? 0.25 : 0.11);
        traceRoundedRect(ctx, x + 12, y + 10, badgeW, 24, [6, 6, 6, 6]);
        ctx.fill();

        ctx.fillStyle = isDarkBg ? '#f8fafc' : accent;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(title, x + 21, y + 22.5);
      }
      break;
    }

    case 'shadow-card': {
      const r = 8;
      ctx.save();
      if (hasFill) {
        ctx.shadowColor = isDarkBg ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.14)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = cardFill;
        traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = isDarkBg ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)';
      ctx.lineWidth = 1;
      traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
      ctx.stroke();

      // Top colored accent stripe clipped cleanly to rounded top
      ctx.save();
      traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
      ctx.clip();
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, w, 3.5);
      ctx.restore();

      if (title) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 12, y + 8, Math.max(0, w - 24), 26);
        ctx.clip();
        ctx.fillStyle = isDarkBg ? '#f8fafc' : accent;
        ctx.font = titleFont;
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillText(title, x + 15, y + 12);
        ctx.restore();
      }
      break;
    }

    case 'corner-tag': {
      const r = 10;
      if (hasFill) {
        ctx.fillStyle = cardFill;
        traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
        ctx.fill();
      }

      if (title) {
        ctx.save();
        traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
        ctx.clip();
        ctx.font = '700 13.5px Inter, system-ui, -apple-system, sans-serif';
        const textW = ctx.measureText(title).width;
        const tagW = Math.min(textW + 30, Math.max(56, w - 16));
        const tagH = 26;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + tagW, y);
        ctx.lineTo(x + tagW - 10, y + tagH);
        ctx.lineTo(x, y + tagH);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(title, x + 12, y + tagH / 2 + 0.5);
        ctx.restore();
      }

      ctx.strokeStyle = frameHexToRgba(accent, 0.8);
      ctx.lineWidth = 1.6;
      traceRoundedRect(ctx, x, y, w, h, [r, r, r, r]);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

export function renderCalloutFramePreviewHtml(
  rawTitle: string,
  color: string,
  style: CalloutFrameStyle,
  fillBackground = true
): string {
  const accent = color || '#650f12';
  const title = rawTitle.trim() || 'Chú ý';
  const bg = fillBackground ? '#ffffff' : 'transparent';
  const soft = frameHexToRgba(accent, 0.08);
  const borderTint = frameHexToRgba(accent, 0.58);
  const placeholderLines = `
    <div style="height:6px;width:82%;border-radius:3px;background:rgba(148,163,184,0.28);margin-bottom:6px;"></div>
    <div style="height:6px;width:58%;border-radius:3px;background:rgba(148,163,184,0.22);"></div>
  `;

  switch (style) {
    case 'header-bar':
      return `<div style="border-radius:9px;border:1.5px solid ${accent};background:${bg};overflow:hidden;">
        <div style="background:${accent};color:#ffffff;padding:4px 10px;font-weight:700;font-size:12px;">${escapeHtml(title)}</div>
        <div style="padding:10px 10px 12px;">${placeholderLines}</div>
      </div>`;
    case 'title-on-border':
      return `<div style="position:relative;margin-top:8px;border-radius:9px;border:1.5px solid ${accent};background:${bg};padding:14px 10px 10px;">
        <span style="position:absolute;top:-10px;left:10px;background:${accent};color:#ffffff;padding:1px 9px;border-radius:5px;font-weight:700;font-size:11px;">${escapeHtml(title)}</span>
        ${placeholderLines}
      </div>`;
    case 'left-bar':
      return `<div style="background:${bg};border-left:4px solid ${accent};border-radius:0 8px 8px 0;overflow:hidden;">
        <div style="background:${soft};padding:8px 10px 10px;">
          <div style="color:${accent};font-weight:700;font-size:12px;margin-bottom:6px;">${escapeHtml(title)}</div>
          ${placeholderLines}
        </div>
      </div>`;
    case 'dashed-border':
      return `<div style="border:1.5px dashed ${borderTint};border-radius:9px;background:${bg};padding:8px 10px 10px;">
        <div style="display:inline-block;background:${frameHexToRgba(accent, 0.12)};color:${accent};font-weight:700;font-size:11px;padding:1px 7px;border-radius:5px;margin-bottom:6px;">${escapeHtml(title)}</div>
        ${placeholderLines}
      </div>`;
    case 'shadow-card':
      return `<div style="border-top:3px solid ${accent};border-radius:8px;background:${bg};padding:8px 10px 10px;box-shadow:0 3px 10px rgba(15,23,42,0.12);border-left:1px solid rgba(15,23,42,0.1);border-right:1px solid rgba(15,23,42,0.1);border-bottom:1px solid rgba(15,23,42,0.1);">
        <div style="color:${accent};font-weight:700;font-size:12px;margin-bottom:6px;">${escapeHtml(title)}</div>
        ${placeholderLines}
      </div>`;
    case 'corner-tag':
      return `<div style="position:relative;border:1.5px solid ${borderTint};border-radius:9px;background:${bg};overflow:hidden;padding-bottom:10px;">
        <div style="display:inline-block;background:${accent};color:#ffffff;font-weight:700;font-size:11px;padding:3px 16px 3px 10px;clip-path:polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%);">${escapeHtml(title)}</div>
        <div style="padding:8px 10px 2px;">${placeholderLines}</div>
      </div>`;
  }
}
