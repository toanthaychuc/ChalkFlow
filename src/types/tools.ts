export type ToolType = 'pen' | 'highlighter' | 'eraser' | 'lasso' | 'hand' | 'laser' | 'text' | 'shape' | 'construct';

export type PenNibStyle = 'standard' | 'fountain';

export type StylusBarrelAction = 'eraser' | 'lasso' | 'highlighter' | 'none';

export type SelectMode = 'rect' | 'lasso';

export type BasicShapeId =
  | 'text'
  | 'line-solid'
  | 'line-dashed'
  | 'line-dashdot'
  | 'arrow-single'
  | 'arrow-double'
  | 'line-circle-start'
  | 'line-infinite'
  | 'ray'
  | 'axis-oxy'
  | 'axis-oxyz'
  | 'trig-circle'
  | 'bbt-2rows'
  | 'bbt-2rows-open'
  | 'bbt-3rows'
  | 'bbt-3rows-open'
  | 'triangle'
  | 'triangle-right'
  | 'triangle-isosceles'
  | 'triangle-equilateral'
  | 'triangle-right-angle'
  | 'triangle-altitude'
  | 'square'
  | 'rect'
  | 'parallelogram'
  | 'diamond'
  | 'trapezoid'
  | 'regular-polygon'
  | 'circle'
  | 'arc-circle'
  | 'semicircle'
  | 'sector'
  | 'ellipse'
  | 'hyperbola'
  | 'parabola'
  | 'annulus'
  | 'pill'
  | 'pentagon'
  | 'hexagon'
  | 'heptagon'
  | 'octagon'
  | 'nonagon'
  | 'star'
  | 'solid-pyramid-parallelogram'
  | 'solid-pyramid-parallelogram-perp'
  | 'solid-pyramid-quad'
  | 'solid-pyramid-trapezoid'
  | 'solid-pyramid-tri'
  | 'solid-pyramid-tri-perp'
  | 'solid-cuboid'
  | 'solid-cube'
  | 'solid-prism-tri'
  | 'solid-cone'
  | 'solid-cylinder'
  | 'solid-sphere'
  | 'solid-octahedron'
  | 'solid-prism-oblique'
  | 'solid-parallelepiped'
  | 'solid-frustum-pyramid'
  | 'solid-frustum-cone'
  | 'solid-frustum-cylinder'
  | 'solid-wedge-1'
  | 'solid-wedge-2'
  | 'solid-spherical-cap'
  | 'solid-plane';

export type ConstructionToolId =
  // Vẽ
  | 'move-point'
  | 'point'
  | 'segment-2pt'
  | 'line-2pt'
  | 'ray-2pt'
  | 'opposite-ray'
  | 'polygon-free'
  | 'circle-center-pt'
  | 'circle-center-radius'
  | 'arc-3pt'
  // Tâm tam giác
  | 'centroid'
  | 'orthocenter'
  | 'circumcenter'
  | 'incenter'
  | 'circumcircle'
  | 'incircle'
  // Dựng hình
  | 'midpoint'
  | 'divide-segment'
  | 'perp-line'
  | 'perp-segment'
  | 'parallel-line'
  | 'altitude'
  | 'median'
  | 'perp-bisector'
  | 'angle-bisector'
  | 'angle-bisector-segment'
  | 'intersection'
  | 'proj-point-plane'
  | 'intersect-line-plane'
  | 'cross-section-3pt'
  | 'geodesic-solid'
  | 'helix-solid'
  | 'cube-on-edge'
  | 'tetra-on-edge'
  | 'prism-on-base'
  | 'pyramid-on-base'
  | 'tangent-circle'
  | 'common-tangent-2circles'
  // Kí hiệu
  | 'angle-measure'
  | 'angle-mark'
  | 'right-angle-mark'
  | 'equal-segment-mark'
  | 'equal-angle-mark'
  | 'check-relation'
  // Phép biến hình
  | 'reflect-axis'
  | 'reflect-center'
  | 'proj-ortho'
  | 'proj-parallel'
  | 'translate-vec'
  | 'rotate-pt'
  | 'homothety-pt'
  | 'rigid-polygon'
  // GeoGebra classic groups
  | 'point-on-object'
  | 'point-on-line'
  | 'projection'
  | 'parallelogram-4th'
  | 'angle-double'
  | 'angle-double-tick'
  | 'integral-region'
  | 'bezier-control'
  | 'attach-detach-point'
  | 'complex-number'
  | 'extremum'
  | 'roots'
  | 'polyline-pts'
  | 'vector-2pt'
  | 'vector-from-pt'
  | 'polar-diameter'
  | 'best-fit-line'
  | 'locus'
  | 'regular-polygon'
  | 'vector-polygon'
  | 'compass'
  | 'semicircle'
  | 'circumcircle-arc'
  | 'sector-center-2pt'
  | 'sector-3pt'
  | 'ellipse'
  | 'hyperbola'
  | 'parabola'
  | 'conic-5pt'
  | 'measure-area'
  | 'slope'
  | 'create-list'
  | 'function-inspector'
  | 'reflect-circle'
  | 'insert-image-geo'
  | 'insert-button-geo'
  | 'insert-input-box'
  | 'pan-view'
  // Số và thanh trượt
  | 'slider-var'
  | 'measure-length'
  | 'measure-angle'
  | 'fixed-segment'
  | 'fixed-angle'
  | 'expr-number'
  | 'text-with-number'
  | 'toggle-visibility';

export type LaserColor = string;
export type LaserMode = 'keep' | 'fade';

export const LASER_COLOR_OPTIONS: { color: string; label: string }[] = [
  { color: '#f43f5e', label: 'Đỏ hồng Laser' },
  { color: '#ef4444', label: 'Đỏ tươi' },
  { color: '#22d3ee', label: 'Xanh Cyan' },
  { color: '#22c55e', label: 'Xanh lá' },
  { color: '#eab308', label: 'Vàng sáng' },
  { color: '#a855f7', label: 'Tím neon' },
  { color: '#f97316', label: 'Cam neon' },
];

export type EraserMode = 'stroke' | 'precision';

export interface PenSlot {
  id: number; // 1..6
  color: string;
  size: number; // px in world units
  label: string;
}

export type ToolbarDockEdge = 'top' | 'bottom' | 'left' | 'right';

export type ShortcutAction =
  | 'toolPen'
  | 'toolHighlighter'
  | 'toolEraser'
  | 'toolLasso'
  | 'toolLaser'
  | 'undo'
  | 'redo'
  | 'slot1'
  | 'slot2'
  | 'slot3'
  | 'slot4'
  | 'slot5'
  | 'slot6';

export type ShortcutMap = Record<ShortcutAction, string>;

export const DEFAULT_PEN_SLOTS: PenSlot[] = [
  { id: 1, color: '#f8fafc', size: 3.5, label: 'Trắng / Đen' },
  { id: 2, color: '#fde047', size: 3.5, label: 'Vàng' },
  { id: 3, color: '#38bdf8', size: 3.5, label: 'Xanh dương' },
  { id: 4, color: '#f87171', size: 3.5, label: 'Đỏ' },
  { id: 5, color: '#4ade80', size: 3.5, label: 'Xanh lá' },
];

export interface HighlighterColorSlot {
  id: number;
  color: string;
  label: string;
}

export const HIGHLIGHT_COLOR_OPTIONS: { color: string; label: string }[] = [
  { color: '#fde047', label: 'Dạ quang vàng' },
  { color: '#38bdf8', label: 'Dạ quang xanh dương' },
  { color: '#4ade80', label: 'Dạ quang xanh lá' },
  { color: '#f472b6', label: 'Dạ quang hồng' },
  { color: '#fb923c', label: 'Dạ quang cam' },
];

export const DEFAULT_HIGHLIGHTER_SLOTS: HighlighterColorSlot[] = HIGHLIGHT_COLOR_OPTIONS.map(
  (opt, idx) => ({
    id: idx + 1,
    color: opt.color,
    label: opt.label,
  })
);

export const DEFAULT_SHORTCUTS: ShortcutMap = {
  toolPen: 'p',
  toolHighlighter: 'h',
  toolEraser: 'e',
  toolLasso: 'l',
  toolLaser: 'z',
  undo: 'ctrl+z',
  redo: 'ctrl+y',
  slot1: '1',
  slot2: '2',
  slot3: '3',
  slot4: '4',
  slot5: '5',
  slot6: '6',
};

export type VirtualCalculatorId = 'casio-580' | 'casio-880' | 'vinacal-680';

export interface VirtualCalculatorOption {
  id: VirtualCalculatorId;
  name: string;
  description: string;
  url: string;
  iframeSupported: boolean;
}

export const DEFAULT_CALCULATOR_ID: VirtualCalculatorId = 'casio-580';

export const VIRTUAL_CALCULATORS: VirtualCalculatorOption[] = [
  {
    id: 'casio-580',
    name: 'Casio fx-580VN X',
    description: 'Nhúng trực tiếp trong popup',
    url: 'https://bitex-calculator-beta.netlify.app/',
    iframeSupported: true,
  },
  {
    id: 'casio-880',
    name: 'Casio fx-880BTG PLUS',
    description: 'Mở cửa sổ popup rời',
    url: 'https://fx880btgplus.netlify.app/',
    iframeSupported: false,
  },
  {
    id: 'vinacal-680',
    name: 'Vinacal 680EX PLUS III',
    description: 'Mở cửa sổ popup rời',
    url: 'https://vinacalapp.pages.dev/',
    iframeSupported: false,
  },
];

export function getVirtualCalculator(id: VirtualCalculatorId): VirtualCalculatorOption {
  return VIRTUAL_CALCULATORS.find((item) => item.id === id) ?? VIRTUAL_CALCULATORS[0];
}
