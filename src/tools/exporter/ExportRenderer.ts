import {
  BACKGROUND_PRESETS,
  resolveLatexCssFont,
  type BackgroundConfig,
  type BBox,
  type BoardElement,
  type ImageFilterMode,
  type LatexElement,
} from '../../types/scene';
import {
  renderGeometryElement,
  renderStrokeElement,
  sortElementsByRenderBand,
} from '../../core/canvas-engine/ElementRenderer';
import { bboxesIntersect } from '../../core/utils/bbox';
import { renderCalloutFrameElement } from '../callout-frame/calloutFrameRenderer';
import { renderCurtainElement } from '../curtain-mask/CurtainController';
import { renderFunctionGraphElement } from '../function-plotter/renderer';
import { createFilteredImageBitmap } from '../image-processor/ImageFilterEngine';
import { renderVariationTableElement } from '../variation-table/renderer';
import { parseLatexQuestions } from '../latex-editor/latexProblemParser';
import {
  DEFAULT_TEXT_FRAME_ACCENT,
  hexToRgba,
  resolveFramedTextColor,
} from '../latex-editor/textFrameStyles';

/**
 * Converts light chalk/pastel colors into high-contrast dark ink colors
 * when exporting in "Print Light Mode" (nền trắng chữ đen).
 */
export function mapColorForPrintLightMode(color: string): string {
  const rgb = parseHexRgb(color);
  if (!rgb) return '#0f172a';
  const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;

  // Already dark enough for white paper
  if (lum < 0.45) return color;

  const maxC = Math.max(rgb.r, rgb.g, rgb.b);
  const minC = Math.min(rgb.r, rgb.g, rgb.b);
  const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;

  // Neutral white / chalk ivory -> deep slate black
  if (sat < 0.18) {
    return '#0f172a';
  }

  // Darken vivid pastel chalk (yellow, cyan, green, pink, purple) while keeping hue
  const factor = 0.48;
  const dr = Math.round(rgb.r * factor);
  const dg = Math.round(rgb.g * factor);
  const db = Math.round(rgb.b * factor);
  return `rgb(${dr}, ${dg}, ${db})`;
}

export async function renderBoardRegionToCanvas(params: {
  elements: BoardElement[];
  background: BackgroundConfig;
  region: BBox;
  scale: number;
  printLightMode: boolean;
  loadAssetBlob: (assetId: string) => Promise<Blob | null>;
}): Promise<HTMLCanvasElement> {
  const { elements, background, region, scale, printLightMode, loadAssetBlob } = params;
  const width = Math.max(1, region.maxX - region.minX);
  const height = Math.max(1, region.maxY - region.minY);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(scale, scale);

  // 1. Background fill
  ctx.fillStyle = printLightMode ? '#ffffff' : background.color;
  ctx.fillRect(0, 0, width, height);

  ctx.translate(-region.minX, -region.minY);

  // 2. Subtle grid if enabled
  if (background.gridType !== 'none') {
    const presetInfo = BACKGROUND_PRESETS[background.preset];
    const gridColor = printLightMode ? '#94a3b8' : (presetInfo?.gridColor ?? '#ffffff');
    const spacing = Math.max(12, background.gridSpacing);
    ctx.save();
    ctx.strokeStyle = gridColor;
    ctx.fillStyle = gridColor;
    ctx.globalAlpha = printLightMode ? Math.min(0.2, background.gridOpacity) : background.gridOpacity;
    ctx.lineWidth = 1;

    const startX = Math.floor(region.minX / spacing) * spacing;
    const startY = Math.floor(region.minY / spacing) * spacing;

    if (background.gridType === 'ruled') {
      ctx.beginPath();
      for (let y = startY; y <= region.maxY; y += spacing) {
        ctx.moveTo(region.minX, y);
        ctx.lineTo(region.maxX, y);
      }
      ctx.stroke();
    } else if (background.gridType === 'square') {
      ctx.beginPath();
      for (let x = startX; x <= region.maxX; x += spacing) {
        ctx.moveTo(x, region.minY);
        ctx.lineTo(x, region.maxY);
      }
      for (let y = startY; y <= region.maxY; y += spacing) {
        ctx.moveTo(region.minX, y);
        ctx.lineTo(region.maxX, y);
      }
      ctx.stroke();
    } else if (background.gridType === 'dot') {
      ctx.beginPath();
      for (let x = startX; x <= region.maxX; x += spacing) {
        for (let y = startY; y <= region.maxY; y += spacing) {
          ctx.moveTo(x + 1.2, y);
          ctx.arc(x, y, 1.2, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Elements inside region (underlay images -> highlighters -> foreground ink/math)
  const isDarkBg = printLightMode ? false : (BACKGROUND_PRESETS[background.preset]?.isDark ?? true);
  const ordered = sortElementsByRenderBand(elements);

  for (const el of ordered) {
    if (!bboxesIntersect(el.bbox, region)) continue;

    switch (el.type) {
      case 'stroke': {
        const mapped = printLightMode
          ? { ...el, color: mapColorForPrintLightMode(el.color) }
          : el;
        renderStrokeElement(ctx, mapped, isDarkBg);
        break;
      }
      case 'geometry': {
        const mapped = printLightMode
          ? {
              ...el,
              color: mapColorForPrintLightMode(el.color),
              fillColor: el.fillColor ? mapColorForPrintLightMode(el.fillColor) : undefined,
            }
          : el;
        renderGeometryElement(ctx, mapped);
        break;
      }
      case 'variation-table': {
        if (el.compiledSvg) {
          await renderCompiledSvgToCanvas(
            ctx,
            {
              id: el.id,
              type: 'latex',
              zIndex: el.zIndex,
              content: '',
              x: el.x,
              y: el.y,
              fontSize: 16,
              color: el.color,
              width: el.width,
              height: el.height,
              compiledSvg: el.compiledSvg,
              bbox: el.bbox,
            },
            false,
            scale
          );
        } else {
          const mapped = printLightMode
            ? { ...el, color: mapColorForPrintLightMode(el.color) }
            : el;
          renderVariationTableElement(ctx, mapped);
        }
        break;
      }
      case 'function-graph': {
        const mapped = printLightMode
          ? {
              ...el,
              axisColor: mapColorForPrintLightMode(el.axisColor),
              data: {
                ...el.data,
                functions: el.data.functions.map((f) => ({
                  ...f,
                  color: mapColorForPrintLightMode(f.color),
                })),
              },
            }
          : el;
        renderFunctionGraphElement(ctx, mapped, {
          paperGridType: background.gridType,
          paperGridSpacing: Math.max(12, background.gridSpacing),
        });
        break;
      }
      case 'image': {
        const effectiveMode: ImageFilterMode =
          printLightMode && el.filterMode === 'smart-invert'
            ? 'transparent-white'
            : el.filterMode;
        let bmp: ImageBitmap | HTMLCanvasElement | null = null;
        if (el.pdfSource) {
          const pdfBlob = await loadAssetBlob(el.pdfSource.pdfAssetId);
          if (!pdfBlob) break;
          const { renderPdfSourceToBitmap } = await import('../pdf-snipper/pdfLoader');
          const targetMaxPx = Math.min(6144, Math.ceil(Math.max(el.width, el.height) * scale * 1.25));
          bmp = await renderPdfSourceToBitmap(pdfBlob, el.pdfSource, targetMaxPx, effectiveMode);
        } else {
          const blob = await loadAssetBlob(el.assetId);
          if (!blob) break;
          bmp = await createFilteredImageBitmap(blob, effectiveMode);
        }
        if (!bmp) break;
        ctx.save();
        if (el.rotation !== 0) {
          const cx = el.x + el.width / 2;
          const cy = el.y + el.height / 2;
          ctx.translate(cx, cy);
          ctx.rotate(el.rotation);
          ctx.drawImage(bmp, -el.width / 2, -el.height / 2, el.width, el.height);
        } else {
          ctx.drawImage(bmp, el.x, el.y, el.width, el.height);
        }
        ctx.restore();
        if ('close' in bmp && typeof bmp.close === 'function') {
          bmp.close();
        }
        break;
      }
      case 'latex': {
        if (el.renderMode === 'tikz' && el.compiledSvg) {
          await renderCompiledSvgToCanvas(
            ctx,
            el,
            printLightMode ? true : el.tikzTransparentBg === false,
            scale
          );
        } else {
          const color = printLightMode ? mapColorForPrintLightMode(el.color) : el.color;
          renderLatexFallbackToCanvas(ctx, el, color);
        }
        break;
      }
      case 'curtain': {
        if (!printLightMode) {
          renderCurtainElement(ctx, el);
        }
        break;
      }
      case 'frame': {
        const mapped = printLightMode
          ? { ...el, color: mapColorForPrintLightMode(el.color) }
          : el;
        renderCalloutFrameElement(ctx, mapped, isDarkBg);
        break;
      }
    }
  }

  ctx.restore();
  return canvas;
}

export async function renderCompiledSvgToCanvas(
  ctx: CanvasRenderingContext2D,
  el: LatexElement,
  withWhiteBg = false,
  renderScale = 1
): Promise<void> {
  if (!el.compiledSvg) return;
  const targetPxW = Math.max(1, Math.round(el.width * Math.max(1, renderScale)));
  const targetPxH = Math.max(1, Math.round(el.height * Math.max(1, renderScale)));
  let svgStr = el.compiledSvg.replace(/<svg([^>]*)>/i, (_match, attrs: string) => {
    const hasViewBox = /\bviewBox=/i.test(attrs);
    const wMatch = attrs.match(/\bwidth=["']([\d.]+)(?:px|pt)?["']/i);
    const hMatch = attrs.match(/\bheight=["']([\d.]+)(?:px|pt)?["']/i);
    let nextAttrs = attrs
      .replace(/\swidth=["'][^"']*["']/gi, '')
      .replace(/\sheight=["'][^"']*["']/gi, '');
    if (!/\bxmlns=/i.test(nextAttrs)) {
      nextAttrs = ` xmlns="http://www.w3.org/2000/svg"${nextAttrs}`;
    }
    if (!hasViewBox && wMatch && hMatch) {
      nextAttrs += ` viewBox="0 0 ${wMatch[1]} ${hMatch[1]}"`;
    }
    return `<svg${nextAttrs} width="${targetPxW}" height="${targetPxH}">`;
  });
  if (!svgStr.includes('xmlns=')) {
    svgStr = svgStr.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    ctx.save();
    if (withWhiteBg) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(el.x, el.y, el.width, el.height);
    }
    ctx.drawImage(img, el.x, el.y, el.width, el.height);
    ctx.restore();
  } catch {
    // Skip failed SVG rasterization gracefully
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function renderLatexFallbackToCanvas(
  ctx: CanvasRenderingContext2D,
  el: LatexElement,
  color: string
): void {
  const sourceText =
    el.renderMode === 'problem' && el.problemConfig
      ? parseLatexQuestions(el.content)
          .map((q, i) => {
            const title =
              i === 0 ? el.problemConfig?.title || 'Câu 1' : `Câu ${i + 1}`;
            const opts = q.choices.map((c) => `${c.label}. ${c.text}`).join('   ');
            return [
              `${title}. ${q.stem}`,
              opts,
              el.problemConfig?.showAnswer && q.shortAnswer ? `Đáp số: ${q.shortAnswer}` : '',
              el.problemConfig?.showSolution && q.solution ? `Lời giải: ${q.solution}` : '',
            ]
              .filter(Boolean)
              .join('\n');
          })
          .join('\n\n')
      : el.content;
  const frameStyle = el.renderMode === 'latex' || el.renderMode === undefined ? el.textFrameStyle : undefined;
  const hasFrame = Boolean(frameStyle && frameStyle !== 'none');
  const readable = formatLatexToReadableUnicode(sourceText);
  ctx.save();

  if (hasFrame && frameStyle) {
    const accent = el.textFrameAccent || DEFAULT_TEXT_FRAME_ACCENT;
    const x = el.x;
    const y = el.y;
    const w = Math.max(60, el.width);
    const h = Math.max(24, el.height);

    ctx.save();
    if (frameStyle === 'shadow-card') {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
    }

    ctx.beginPath();
    if (frameStyle === 'left-bar') {
      ctx.roundRect(x, y, w, h, [0, 8, 8, 0]);
    } else if (frameStyle === 'shadow-card') {
      ctx.roundRect(x, y, w, h, 8);
    } else {
      ctx.roundRect(x, y, w, h, 10);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    if (frameStyle === 'left-bar' || frameStyle === 'title-on-border') {
      ctx.save();
      ctx.beginPath();
      if (frameStyle === 'left-bar') {
        ctx.roundRect(x, y, w, h, [0, 8, 8, 0]);
      } else {
        ctx.roundRect(x, y, w, h, 10);
      }
      ctx.fillStyle = hexToRgba(accent, 0.07);
      ctx.fill();
      ctx.restore();
    }

    if (frameStyle === 'left-bar') {
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, 4, h);
    } else if (frameStyle === 'dashed-border') {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = hexToRgba(accent, 0.45);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.stroke();
      ctx.restore();
    } else if (frameStyle === 'shadow-card') {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(x, y, w, 3);
    } else {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.stroke();
      if (frameStyle === 'header-bar') {
        ctx.fillStyle = accent;
        ctx.fillRect(x, y, w, 5);
      }
    }
  }

  ctx.fillStyle = resolveFramedTextColor(color, frameStyle);
  ctx.font = `${hasFrame ? '600 ' : ''}${el.fontSize}px ${resolveLatexCssFont(el.fontFamily)}`;
  ctx.textBaseline = 'top';

  const padX = hasFrame ? 16 : 8;
  const padY = hasFrame ? 10 : 4;
  const boxW = Math.max(60, el.width);
  const maxW = hasFrame ? Math.max(60, el.width - padX * 2) : Math.max(180, el.width + 24);
  const align = el.textAlign ?? 'left';
  ctx.textAlign = align;
  const lineH = el.fontSize * 1.45;
  const paragraphs = readable.split('\n');
  const cursorX =
    align === 'center'
      ? el.x + boxW / 2
      : align === 'right'
        ? el.x + boxW - padX
        : el.x + padX;
  let cursorY = el.y + padY;

  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, cursorX, cursorY);
        cursorY += lineH;
        line = w;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, cursorX, cursorY);
      cursorY += lineH;
    }
  }
  ctx.restore();
}

export function formatLatexToReadableUnicode(raw: string): string {
  let s = raw
    .replace(/\$\$/g, '')
    .replace(/\$/g, '')
    .replace(/\\\[|\\\]|\\\(|\\\)/g, '');
  s = s
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^}]*)\}/g, '√($1)')
    .replace(/\\vec\{([^}]*)\}/g, '$1⃗')
    .replace(/\\widehat\{([^}]*)\}/g, '∠$1')
    .replace(/\\infty/g, '∞')
    .replace(/\\int/g, '∫')
    .replace(/\\sum/g, '∑')
    .replace(/\\lim/g, 'lim')
    .replace(/\\to/g, '→')
    .replace(/\\Rightarrow/g, '⇒')
    .replace(/\\Leftrightarrow/g, '⇔')
    .replace(/\\le/g, '≤')
    .replace(/\\ge/g, '≥')
    .replace(/\\ne/g, '≠')
    .replace(/\\pm/g, '±')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\pi/g, 'π')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\,/g, ' ')
    .replace(/\\begin\{cases\}/g, '{ ')
    .replace(/\\end\{cases\}/g, ' }')
    .replace(/\\\\/g, '; ')
    .replace(/[{}]/g, '');
  return s;
}

function parseHexRgb(color: string): { r: number; g: number; b: number } | null {
  const hex = color.trim().replace('#', '');
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return {
      r: parseInt(hex[0] + hex[0], 16),
      g: parseInt(hex[1] + hex[1], 16),
      b: parseInt(hex[2] + hex[2], 16),
    };
  }
  return null;
}
