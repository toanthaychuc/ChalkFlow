import React, { useState } from 'react';
import { Bookmark, Check } from 'lucide-react';
import { BACKGROUND_PRESETS, type GeometryElement } from '../types/scene';
import type { BasicShapeId } from '../types/tools';
import { useAppStore } from '../store/useAppStore';
import { getFpsTimingFunction } from '../core/utils/fpsMotion';
import { useTargetFps } from './AnimatedSlidePopover';
import {
  GEOMETRY_LINES,
  GEOMETRY_PLANE_SHAPES,
  GEOMETRY_SOLID_SHAPES,
  GEOMETRY_VARIATION_FRAMES,
  type BasicShapeMeta,
} from '../tools/math-shapes/BasicShapes';
import { Space3DLibraryTab } from './Space3DLibraryTab';

interface MathStampsPopoverProps {
  onInsertStamp?: (stampId: string) => void;
  onInsertSolid3D?: (el: GeometryElement) => void;
}

export const MathStampsPopover: React.FC<MathStampsPopoverProps> = ({
  onInsertSolid3D,
}) => {
  const {
    background,
    setOpenPopover,
    activeTool,
    activeBasicShape,
    setActiveBasicShape,
    setActiveTool,
    shapeShowVertexDots,
    setShapeShowVertexDots,
    shapeGridSnap,
    setShapeGridSnap,
    shapeShowNewPointLabels,
    setShapeShowNewPointLabels,
    shapePromptPointLabel,
    setShapePromptPointLabel,
    shapeAutoHiddenDashed,
    setShapeAutoHiddenDashed,
    regularPolygonSides,
    setRegularPolygonSides,
    setSnippetsDrawerOpen,
  } = useAppStore();
  const targetFps = useTargetFps();
  const [tab, setTab] = useState<'plane' | 'solid' | 'space3d'>('plane');
  const [tabAnim, setTabAnim] = useState<{ dir: 'left' | 'right'; nonce: number }>({
    dir: 'right',
    nonce: 0,
  });

  const tabOrder: ('plane' | 'solid' | 'space3d')[] = ['plane', 'solid', 'space3d'];
  const activeTabIndex = Math.max(0, tabOrder.indexOf(tab));

  const handleSelectTab = (nextTab: 'plane' | 'solid' | 'space3d') => {
    if (nextTab === tab) return;
    const prevIdx = tabOrder.indexOf(tab);
    const nextIdx = tabOrder.indexOf(nextTab);
    setTabAnim((prev) => ({
      dir: nextIdx >= prevIdx ? 'right' : 'left',
      nonce: prev.nonce + 1,
    }));
    setTab(nextTab);
  };

  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const handleSelectBasicShape = (id: BasicShapeId) => {
    if (id === 'text') {
      setActiveTool('text');
      setOpenPopover('none');
      return;
    }
    setActiveBasicShape(id);
    setOpenPopover('none');
  };

  const renderShapeRow = (item: BasicShapeMeta) => {
    const isSelected = activeTool === 'shape' && activeBasicShape === item.id;
    return (
      <div
        key={item.id}
        className={`flex items-center justify-between gap-1 rounded-xl px-2 py-1 transition ${
          isSelected
            ? 'bg-rose-500/15 text-rose-500 ring-1 ring-rose-400/40'
            : 'hover:bg-current/10'
        }`}
      >
        <button
          type="button"
          onClick={() => handleSelectBasicShape(item.id)}
          className="flex min-h-[28px] flex-1 items-center gap-2 text-left text-xs font-medium"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center">
            <BasicShapeIcon id={item.id} size={18} />
          </span>
          <span className="leading-tight">{item.label}</span>
        </button>

        {item.id === 'regular-polygon' ? (
          <input
            type="number"
            min={3}
            max={12}
            value={regularPolygonSides}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setRegularPolygonSides(Number(e.target.value))}
            title="Số cạnh đa giác đều (3–12)"
            className="w-12 rounded-lg border border-current/20 bg-current/5 px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums outline-none focus:border-[#9f1239]"
          />
        ) : item.shortcut ? (
          <span className="shrink-0 text-[11px] font-medium opacity-55">{item.shortcut}</span>
        ) : null}
      </div>
    );
  };

  const renderToggleRow = (label: string, checked: boolean, onToggle: () => void) => (
    <button
      type="button"
      onClick={onToggle}
      className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium transition ${
        checked
          ? 'bg-rose-500/15 text-rose-500 ring-1 ring-rose-400/30'
          : 'opacity-75 hover:bg-current/10 hover:opacity-100'
      }`}
    >
      <Check size={14} className={`mt-0.5 shrink-0 ${checked ? 'opacity-100' : 'opacity-25'}`} />
      <span className="leading-snug">{label}</span>
    </button>
  );

  const planeSplit = Math.ceil(GEOMETRY_PLANE_SHAPES.length / 2);
  const planeCol1 = GEOMETRY_PLANE_SHAPES.slice(0, planeSplit);
  const planeCol2 = GEOMETRY_PLANE_SHAPES.slice(planeSplit);
  const solidChunk = Math.ceil(GEOMETRY_SOLID_SHAPES.length / 3);
  const solidCol1 = GEOMETRY_SOLID_SHAPES.slice(0, solidChunk);
  const solidCol2 = GEOMETRY_SOLID_SHAPES.slice(solidChunk, solidChunk * 2);
  const solidCol3 = GEOMETRY_SOLID_SHAPES.slice(solidChunk * 2);

  return (
    <div
      data-chalkflow-ui="true"
      style={{ contain: 'layout style' }}
      className={`max-h-[82vh] w-[800px] max-w-[96vw] overflow-y-auto rounded-2xl border p-3.5 shadow-xl ${panelClass}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Tabs with GPU sliding indicator pill */}
      <div className="relative mb-3 grid grid-cols-3 rounded-xl bg-current/5 p-1">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-lg bg-[#6b1420] shadow"
          style={{
            width: 'calc((100% - 8px) / 3)',
            transform: `translate3d(${activeTabIndex * 100}%, 0, 0)`,
            transition: `transform 240ms ${getFpsTimingFunction(240, 'enter', targetFps)}`,
            willChange: 'transform',
          }}
        />
        <button
          type="button"
          onClick={() => handleSelectTab('plane')}
          className={`relative z-10 min-h-[36px] rounded-lg px-2 text-xs font-semibold transition-colors duration-200 ${
            tab === 'plane' ? 'text-white' : 'opacity-75 hover:opacity-100'
          }`}
        >
          Hình học phẳng
        </button>
        <button
          type="button"
          onClick={() => handleSelectTab('solid')}
          className={`relative z-10 min-h-[36px] rounded-lg px-2 text-xs font-semibold transition-colors duration-200 ${
            tab === 'solid' ? 'text-white' : 'opacity-75 hover:opacity-100'
          }`}
        >
          Hình không gian
        </button>
        <button
          type="button"
          onClick={() => handleSelectTab('space3d')}
          className={`relative z-10 min-h-[36px] rounded-lg px-2 text-xs font-semibold transition-colors duration-200 ${
            tab === 'space3d' ? 'text-white' : 'opacity-75 hover:opacity-100'
          }`}
        >
          Mô hình 3D xoay
        </button>
      </div>

      <div
        key={`stamps-tab-${tabAnim.nonce}`}
        style={
          tabAnim.nonce > 0
            ? {
                animation: `${
                  tabAnim.dir === 'right' ? 'popoverTabEnterRight' : 'popoverTabEnterLeft'
                } 220ms var(--cf-tab-ease) both`,
                willChange: 'transform, opacity',
              }
            : undefined
        }
      >
      {tab === 'plane' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Column 1: Tùy chọn hình vẽ + Đường */}
          <div className="space-y-2.5 sm:border-r sm:border-current/10 sm:pr-2.5">
            <div>
              <div className="mb-1 border-b border-rose-400/35 pb-0.5 text-xs font-semibold text-rose-400">
                Hình vẽ
              </div>
              <div className="space-y-1">
                {renderToggleRow(
                  'Hiện chấm tròn ở các điểm của hình',
                  shapeShowVertexDots,
                  () => setShapeShowVertexDots(!shapeShowVertexDots)
                )}
                {renderToggleRow('Bắt điểm lưới', shapeGridSnap, () =>
                  setShapeGridSnap(!shapeGridSnap)
                )}
                {renderToggleRow('Hiển thị tên điểm mới', shapeShowNewPointLabels, () =>
                  setShapeShowNewPointLabels(!shapeShowNewPointLabels)
                )}
                {renderToggleRow('Đặt tên cho điểm mới', shapePromptPointLabel, () =>
                  setShapePromptPointLabel(!shapePromptPointLabel)
                )}
              </div>
            </div>

            <div>
              <div className="mb-1 border-b border-rose-400/35 pb-0.5 text-xs font-semibold text-rose-400">
                Hệ trục tọa độ
              </div>
              <div className="space-y-0.5">{GEOMETRY_LINES.map(renderShapeRow)}</div>
            </div>

            <div>
              <div className="mb-1 border-b border-rose-400/35 pb-0.5 text-xs font-semibold text-rose-400">
                Khung bảng biến thiên
              </div>
              <div className="space-y-0.5">{GEOMETRY_VARIATION_FRAMES.map(renderShapeRow)}</div>
            </div>
          </div>

          {/* Column 2: Hình phẳng (part 1) */}
          <div className="space-y-1 sm:border-r sm:border-current/10 sm:pr-2.5">
            <div className="mb-1 border-b border-rose-400/35 pb-0.5 text-xs font-semibold text-rose-400">
              Hình phẳng
            </div>
            <div className="space-y-0.5">{planeCol1.map(renderShapeRow)}</div>
          </div>

          {/* Column 3: Hình phẳng (part 2) */}
          <div className="space-y-0.5 pt-5">{planeCol2.map(renderShapeRow)}</div>
        </div>
      ) : tab === 'solid' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Column 1: Tùy chọn nét khuất + Hình mẫu + Hình không gian (part 1) */}
          <div className="space-y-2.5 sm:border-r sm:border-current/10 sm:pr-2.5">
            <div>
              <div className="mb-1 border-b border-rose-400/35 pb-0.5 text-xs font-semibold text-rose-400">
                Tùy chọn khối 3D
              </div>
              <div className="space-y-1">
                {renderToggleRow('Nét khuất tự động', shapeAutoHiddenDashed, () =>
                  setShapeAutoHiddenDashed(!shapeAutoHiddenDashed)
                )}
                {renderToggleRow(
                  'Hiện chấm tròn ở các điểm của hình',
                  shapeShowVertexDots,
                  () => setShapeShowVertexDots(!shapeShowVertexDots)
                )}
                {renderToggleRow('Hiển thị tên điểm mới', shapeShowNewPointLabels, () =>
                  setShapeShowNewPointLabels(!shapeShowNewPointLabels)
                )}
                {renderToggleRow('Đặt tên cho điểm mới', shapePromptPointLabel, () =>
                  setShapePromptPointLabel(!shapePromptPointLabel)
                )}
              </div>
            </div>

            <div>
              <div className="mb-1 border-b border-rose-400/35 pb-0.5 text-xs font-semibold text-rose-400">
                Hình không gian
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpenPopover('none');
                  setSnippetsDrawerOpen(true);
                }}
                className="mb-1 flex min-h-[30px] w-full items-center gap-2 rounded-xl px-2 py-1 text-left text-xs font-semibold text-rose-400 transition hover:bg-rose-500/10"
              >
                <Bookmark size={15} />
                <span>Hình mẫu của tôi...</span>
              </button>
              <div className="space-y-0.5">{solidCol1.map(renderShapeRow)}</div>
            </div>
          </div>

          {/* Column 2: Hình không gian (part 2) */}
          <div className="space-y-0.5 sm:border-r sm:border-current/10 sm:pr-2.5">
            {solidCol2.map(renderShapeRow)}
          </div>

          {/* Column 3: Hình không gian (part 3) */}
          <div className="space-y-0.5">{solidCol3.map(renderShapeRow)}</div>
        </div>
      ) : (
        <Space3DLibraryTab
          onInsertSolid3D={(el) => onInsertSolid3D?.(el)}
          onClosePopover={() => setOpenPopover('none')}
        />
      )}
      </div>
    </div>
  );
};

export const BasicShapeIcon: React.FC<{
  id: BasicShapeId;
  active?: boolean;
  size?: number;
}> = ({ id, active = false, size = 20 }) => {
  if (id === 'text') {
    return <span className="font-serif text-lg font-semibold leading-none">T</span>;
  }

  const strokeCls = active ? 'stroke-white' : 'stroke-current';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      className={`fill-none ${strokeCls}`}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Lines */}
      {id === 'line-solid' && (
        <>
          <line x1="6" y1="22" x2="22" y2="6" />
          <circle cx="6" cy="22" r="1.4" className="fill-current" />
          <circle cx="22" cy="6" r="1.4" className="fill-current" />
        </>
      )}
      {id === 'line-dashed' && <line x1="6" y1="22" x2="22" y2="6" strokeDasharray="3.5 3.5" />}
      {id === 'line-dashdot' && <line x1="6" y1="22" x2="22" y2="6" strokeDasharray="5 2.5 1 2.5" />}
      {id === 'arrow-single' && (
        <>
          <line x1="6" y1="22" x2="21" y2="7" />
          <polyline points="15,7 21,7 21,13" />
        </>
      )}
      {id === 'arrow-double' && (
        <>
          <line x1="7" y1="21" x2="21" y2="7" />
          <polyline points="7,15 7,21 13,21" />
          <polyline points="15,7 21,7 21,13" />
        </>
      )}
      {id === 'line-infinite' && (
        <>
          <line x1="4" y1="24" x2="24" y2="4" />
          <circle cx="10" cy="18" r="1.3" className="fill-current" />
          <circle cx="18" cy="10" r="1.3" className="fill-current" />
        </>
      )}
      {id === 'ray' && (
        <>
          <line x1="6" y1="22" x2="23" y2="5" />
          <circle cx="6" cy="22" r="1.5" className="fill-current" />
          <circle cx="16" cy="12" r="1.3" className="fill-current" />
        </>
      )}
      {id === 'line-circle-start' && (
        <>
          <line x1="12" y1="16" x2="22" y2="6" />
          <circle cx="9.5" cy="18.5" r="3.6" />
        </>
      )}
      {id === 'axis-oxy' && (
        <>
          <line x1="4" y1="15" x2="24" y2="15" />
          <polyline points="20.5,12 24,15 20.5,18" />
          <line x1="13" y1="24" x2="13" y2="4" />
          <polyline points="10,7.5 13,4 16,7.5" />
        </>
      )}
      {id === 'axis-oxyz' && (
        <>
          <line x1="12" y1="16" x2="12" y2="4" />
          <polyline points="9.5,7 12,4 14.5,7" />
          <line x1="12" y1="16" x2="24" y2="16" />
          <polyline points="21,13.5 24,16 21,18.5" />
          <line x1="12" y1="16" x2="5" y2="23" />
          <polyline points="5,19.5 5,23 8.5,23" />
        </>
      )}
      {id === 'trig-circle' && (
        <>
          <circle cx="13.5" cy="14.5" r="6.2" />
          <line x1="3.5" y1="14.5" x2="24" y2="14.5" />
          <polyline points="21,12 24,14.5 21,17" />
          <line x1="13.5" y1="24" x2="13.5" y2="4" />
          <polyline points="11,7 13.5,4 16,7" />
        </>
      )}
      {id === 'bbt-2rows' && (
        <>
          <rect x="4" y="6" width="20" height="16" rx="1" />
          <line x1="9.5" y1="6" x2="9.5" y2="22" />
          <line x1="4" y1="13" x2="24" y2="13" />
        </>
      )}
      {id === 'bbt-2rows-open' && (
        <>
          <line x1="9.5" y1="6" x2="9.5" y2="22" />
          <line x1="4" y1="13" x2="24" y2="13" />
        </>
      )}
      {id === 'bbt-3rows' && (
        <>
          <rect x="4" y="4.5" width="20" height="19" rx="1" />
          <line x1="9.5" y1="4.5" x2="9.5" y2="23.5" />
          <line x1="4" y1="9.5" x2="24" y2="9.5" />
          <line x1="4" y1="14.5" x2="24" y2="14.5" />
        </>
      )}
      {id === 'bbt-3rows-open' && (
        <>
          <line x1="9.5" y1="4.5" x2="9.5" y2="23.5" />
          <line x1="4" y1="9.5" x2="24" y2="9.5" />
          <line x1="4" y1="14.5" x2="24" y2="14.5" />
        </>
      )}

      {/* 2D Plane Shapes */}
      {id === 'triangle' && <polygon points="11,6 23,22 5,22" />}
      {id === 'triangle-right-angle' && (
        <>
          <polygon points="7,6 22,22 7,22" />
          <polyline points="7,17 12,17 12,22" />
        </>
      )}
      {(id === 'triangle-isosceles' || id === 'triangle-equilateral') && (
        <polygon points="14,5 22.5,22 5.5,22" />
      )}
      {id === 'triangle-altitude' && (
        <>
          <polygon points="12,6 23,22 5,22" />
          <line x1="12" y1="6" x2="12" y2="22" strokeDasharray="2.5 2" />
          <polyline points="12,18 15.5,18 15.5,22" />
        </>
      )}
      {id === 'triangle-right' && <polygon points="7,6 22,14 7,22" />}
      {(id === 'square' || id === 'rect') && (
        <rect
          x={id === 'rect' ? 4.5 : 6.5}
          y={id === 'rect' ? 8 : 6.5}
          width={id === 'rect' ? 19 : 15}
          height={id === 'rect' ? 12 : 15}
        />
      )}
      {id === 'pill' && <rect x="5" y="9" width="18" height="10" rx="5" />}
      {id === 'parallelogram' && <polygon points="9,8 23,8 19,20 5,20" />}
      {id === 'diamond' && <polygon points="14,5 23,14 14,23 5,14" />}
      {id === 'trapezoid' && <polygon points="9,8 19,8 23,20 5,20" />}
      {(id === 'regular-polygon' || id === 'pentagon') && (
        <polygon points={polyPoints(14, 14.5, 8.5, 5, -Math.PI / 2)} />
      )}
      {id === 'hexagon' && <polygon points={polyPoints(14, 14, 8.5, 6, 0)} />}
      {id === 'heptagon' && <polygon points={polyPoints(14, 14.5, 8.5, 7, -Math.PI / 2)} />}
      {id === 'octagon' && <polygon points={polyPoints(14, 14, 8.5, 8, Math.PI / 8)} />}
      {id === 'nonagon' && <polygon points={polyPoints(14, 14, 8.5, 9, -Math.PI / 2)} />}
      {id === 'star' && <polygon points={starSvgPoints(14, 14.5, 9)} />}
      {id === 'circle' && (
        <>
          <circle cx="14" cy="14" r="8" />
          <circle cx="14" cy="14" r="1.2" className="fill-current" />
        </>
      )}
      {id === 'arc-circle' && <path d="M 6 19 A 10 10 0 0 1 22 19" />}
      {id === 'semicircle' && <path d="M 5 18 A 9 9 0 0 1 23 18 Z" />}
      {id === 'sector' && <path d="M 14 21 L 7 10 A 10 10 0 0 1 21 10 Z" />}
      {id === 'ellipse' && <ellipse cx="14" cy="14" rx="9" ry="5.5" />}
      {id === 'hyperbola' && (
        <>
          <path d="M 6 6 Q 12 14 6 22" />
          <path d="M 22 6 Q 16 14 22 22" />
        </>
      )}
      {id === 'parabola' && <path d="M 6 7 Q 14 26 22 7" />}
      {id === 'annulus' && (
        <>
          <circle cx="14" cy="14" r="9" />
          <circle cx="14" cy="14" r="4.5" />
        </>
      )}

      {/* 3D Solid Icons */}
      {(id === 'solid-pyramid-parallelogram' ||
        id === 'solid-pyramid-parallelogram-perp' ||
        id === 'solid-pyramid-quad' ||
        id === 'solid-pyramid-trapezoid') && (
        <>
          <polygon points="14,5 5,22 19,22 24,16" />
          <line x1="14" y1="5" x2="19" y2="22" />
          <line x1="14" y1="5" x2="10" y2="16" strokeDasharray="2.5 2" />
          <line x1="5" y1="22" x2="10" y2="16" strokeDasharray="2.5 2" />
          <line x1="10" y1="16" x2="24" y2="16" strokeDasharray="2.5 2" />
        </>
      )}
      {(id === 'solid-pyramid-tri' || id === 'solid-pyramid-tri-perp') && (
        <>
          <polygon points="14,5 5,20 14,24 23,20" />
          <line x1="14" y1="5" x2="14" y2="24" />
          <line x1="5" y1="20" x2="23" y2="20" strokeDasharray="2.5 2" />
        </>
      )}
      {(id === 'solid-cuboid' ||
        id === 'solid-cube' ||
        id === 'solid-parallelepiped' ||
        id === 'solid-frustum-pyramid') && (
        <>
          <rect x="6" y="10" width="12" height="12" />
          <polyline points="6,10 11,5 23,5 18,10" />
          <polyline points="23,5 23,17 18,22" />
        </>
      )}
      {(id === 'solid-prism-tri' || id === 'solid-prism-oblique') && (
        <>
          <polygon points="7,8 14,12 21,8" />
          <line x1="7" y1="8" x2="7" y2="21" />
          <line x1="14" y1="12" x2="14" y2="24" />
          <line x1="21" y1="8" x2="21" y2="21" />
          <polyline points="7,21 14,24 21,21" />
        </>
      )}
      {(id === 'solid-cone' || id === 'solid-frustum-cone') && (
        <>
          <ellipse cx="14" cy="21" rx="8.5" ry="3.2" />
          <line x1={id === 'solid-frustum-cone' ? 10 : 14} y1="6" x2="5.5" y2="21" />
          <line x1={id === 'solid-frustum-cone' ? 18 : 14} y1="6" x2="22.5" y2="21" />
          {id === 'solid-frustum-cone' && <ellipse cx="14" cy="6" rx="4" ry="1.8" />}
        </>
      )}
      {(id === 'solid-cylinder' || id === 'solid-frustum-cylinder') && (
        <>
          <ellipse cx="14" cy="7.5" rx="7.5" ry="3" />
          <ellipse cx="14" cy="20.5" rx="7.5" ry="3" />
          <line x1="6.5" y1="7.5" x2="6.5" y2="20.5" />
          <line x1="21.5" y1="7.5" x2="21.5" y2="20.5" />
        </>
      )}
      {(id === 'solid-sphere' || id === 'solid-spherical-cap') && (
        <>
          <circle cx="14" cy="14" r="8.5" />
          <ellipse cx="14" cy="14" rx="8.5" ry="3" />
        </>
      )}
      {id === 'solid-octahedron' && (
        <>
          <polygon points="14,4 5,14 14,24 23,14" />
          <polyline points="5,14 14,17 23,14" />
          <line x1="14" y1="4" x2="14" y2="24" />
        </>
      )}
      {(id === 'solid-wedge-1' || id === 'solid-wedge-2') && (
        <>
          <polygon points="8,7 22,7 19,21 5,21" />
          <polyline points="22,7 24,16 19,21" />
        </>
      )}
      {id === 'solid-plane' && <polygon points="9,8 23,8 19,20 5,20" />}
    </svg>
  );
};

function polyPoints(cx: number, cy: number, r: number, sides: number, startAngle: number): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = startAngle + (i * Math.PI * 2) / sides;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

function starSvgPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.42;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return pts.join(' ');
}

export { ConstructionMiniIcon } from './GeoGebraMiniIcon';
