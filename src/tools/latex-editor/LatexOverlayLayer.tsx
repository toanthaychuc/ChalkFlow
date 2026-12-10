import React, { memo, useMemo } from 'react';
import {
  BACKGROUND_PRESETS,
  resolveLatexCssFont,
  type LatexElement,
  type VariationTableElement,
} from '../../types/scene';
import { useAppStore } from '../../store/useAppStore';
import { renderMixedLatexToHtml } from './latexRenderer';
import { renderProblemCardToHtml } from './latexProblemParser';
import {
  DEFAULT_TEXT_FRAME_ACCENT,
  getTextBoxFrameCss,
  resolveFramedTextColor,
} from './textFrameStyles';

export type OverlayBoardElement = LatexElement | VariationTableElement;

interface LatexOverlayLayerProps {
  elements: OverlayBoardElement[];
  transformRef: React.RefObject<HTMLDivElement | null>;
}

function makeStretchableSvg(svg: string): string {
  return svg.replace(/<svg([^>]*)>/i, (_m, attrs: string) => {
    const cleaned = attrs
      .replace(/\swidth="[^"]*"/gi, '')
      .replace(/\sheight="[^"]*"/gi, '');
    return `<svg${cleaned} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style="display:block;width:100%;height:100%;">`;
  });
}

const VariationSvgItem = memo<{ el: VariationTableElement; isDarkBg: boolean }>(({ el, isDarkBg }) => {
  const html = useMemo(() => (el.compiledSvg ? makeStretchableSvg(el.compiledSvg) : ''), [el.compiledSvg]);
  if (!html) return null;
  return (
    <div
      className="pointer-events-none absolute select-none"
      style={{
        left: `${el.x}px`,
        top: `${el.y}px`,
        width: `${el.width}px`,
        height: `${el.height}px`,
        filter: isDarkBg ? 'invert(1) hue-rotate(180deg)' : undefined,
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

const LatexOverlayItem = memo<{ el: LatexElement; isDarkBg: boolean }>(({ el, isDarkBg }) => {
  const { kind, html } = useMemo(() => {
    if (el.renderMode === 'tikz' && el.compiledSvg) {
      return {
        kind: 'tikz' as const,
        html: makeStretchableSvg(el.compiledSvg),
      };
    }
    if (el.renderMode === 'problem' && el.problemConfig) {
      return {
        kind: 'problem' as const,
        html: renderProblemCardToHtml(el.content, el.problemConfig, {
          isDarkCanvas: isDarkBg,
        }),
      };
    }
    return {
      kind: 'latex' as const,
      html: renderMixedLatexToHtml(el.content),
    };
  }, [el.content, el.renderMode, el.problemConfig, el.compiledSvg, isDarkBg]);

  if (kind === 'tikz') {
    const invertFilter =
      isDarkBg &&
      (el.tikzTransparentBg ?? true) &&
      (el.tikzInvertOnDark ?? true)
        ? 'invert(1) hue-rotate(180deg)'
        : undefined;
    return (
      <div
        className="pointer-events-none absolute select-none"
        style={{
          left: `${el.x}px`,
          top: `${el.y}px`,
          width: `${el.width}px`,
          height: `${el.height}px`,
          padding: el.tikzTransparentBg === false ? '6px' : undefined,
          backgroundColor:
            el.tikzTransparentBg === false ? '#ffffff' : undefined,
          borderRadius: el.tikzTransparentBg === false ? '8px' : undefined,
          filter: invertFilter,
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  if (kind === 'problem') {
    return (
      <div
        className="pointer-events-none absolute select-none leading-relaxed"
        style={{
          left: `${el.x}px`,
          top: `${el.y}px`,
          width: `${el.width}px`,
          fontSize: `${el.fontSize}px`,
          fontFamily: resolveLatexCssFont(el.fontFamily),
          color: el.color,
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  const frameStyle = el.textFrameStyle ?? 'none';
  const hasFrame = frameStyle !== 'none';
  const frameCss = hasFrame
    ? getTextBoxFrameCss(frameStyle, el.textFrameAccent || DEFAULT_TEXT_FRAME_ACCENT)
    : undefined;
  const resolvedColor = resolveFramedTextColor(el.color, frameStyle);

  if (el.renderMode === 'latex' || hasFrame) {
    return (
      <div
        className="pointer-events-none absolute select-none whitespace-pre-wrap leading-relaxed"
        style={{
          left: `${el.x}px`,
          top: `${el.y}px`,
          width: `${Math.max(60, el.width)}px`,
          minHeight: `${Math.max(24, el.height)}px`,
          padding: '4px 8px',
          ...frameCss,
          boxSizing: 'border-box',
          overflowWrap: 'break-word',
          fontSize: `${el.fontSize}px`,
          fontFamily: resolveLatexCssFont(el.fontFamily),
          fontWeight: hasFrame ? 600 : undefined,
          textAlign: el.textAlign ?? 'left',
          color: resolvedColor,
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <div
      className="pointer-events-none absolute select-none whitespace-pre-wrap leading-relaxed"
      style={{
        left: `${el.x}px`,
        top: `${el.y}px`,
        width: 'max-content',
        maxWidth: `${Math.max(el.width + 24, 720)}px`,
        fontSize: `${el.fontSize}px`,
        fontFamily: resolveLatexCssFont(el.fontFamily),
        textAlign: el.textAlign ?? 'left',
        color: el.color,
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

export const LatexOverlayLayer: React.FC<LatexOverlayLayerProps> = ({
  elements,
  transformRef,
}) => {
  const background = useAppStore((s) => s.background);
  const isDarkBg = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        ref={transformRef}
        className="pointer-events-none absolute left-0 top-0 origin-top-left"
      >
        {elements.map((el) =>
          el.type === 'variation-table' ? (
            <VariationSvgItem key={el.id} el={el} isDarkBg={isDarkBg} />
          ) : (
            <LatexOverlayItem key={el.id} el={el} isDarkBg={isDarkBg} />
          )
        )}
      </div>
    </div>
  );
};
