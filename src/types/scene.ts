export type ElementId = string;

export interface Point {
  x: number;
  y: number;
}

export interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number; // 0..1
  t?: number;
}

export type ElementType =
  | 'stroke'
  | 'geometry'
  | 'image'
  | 'latex'
  | 'variation-table'
  | 'function-graph'
  | 'curtain'
  | 'frame';

export interface BaseElement {
  id: ElementId;
  type: ElementType;
  zIndex: number;
  bbox: BBox;
  groupId?: string;
  locked?: boolean;
}

export interface StrokeElement extends BaseElement {
  type: 'stroke';
  tool: 'pen' | 'highlighter';
  points: StrokePoint[];
  color: string;
  size: number;
  opacity: number;
  dashed: boolean;
  pressureEnabled: boolean;
  pressureSensitivity?: number; // 0.35 .. 1.0
  penStyle?: 'standard' | 'fountain';
  fountainContrast?: number; // 0.2 .. 1.0
  straightened?: boolean;
}

export interface GeometryVertex {
  id: string;
  x: number;
  y: number;
  label?: string;
  labelOffset?: { dx: number; dy: number };
  hideDot?: boolean;
  color?: string;
}

export interface GeometryEdge {
  from: string;
  to: string;
  color?: string;
  dashed?: boolean;
  dashPattern?: 'solid' | 'dashed' | 'dash-dot';
  arrowEnd?: boolean;
  arrowStart?: boolean;
  circleStart?: boolean;
}

export type Solid3DPointDef =
  | {
      id: string;
      kind: 'edge-ratio';
      a: string;
      b: string;
      t: number;
      label?: string;
      color?: string;
    }
  | {
      id: string;
      kind: 'centroid';
      vertexIds: string[];
      label?: string;
      color?: string;
    }
  | {
      id: string;
      kind: 'line-plane';
      p: string;
      q: string;
      a: string;
      b: string;
      c: string;
      label?: string;
      color?: string;
    }
  | {
      id: string;
      kind: 'line-line';
      a: string;
      b: string;
      c: string;
      d: string;
      label?: string;
      color?: string;
    };

export interface Solid3DEdgeDef {
  id: string;
  from: string;
  to: string;
  color?: string;
  dashMode?: 'auto' | 'solid' | 'dashed';
}

export interface Solid3DFaceDef {
  id: string;
  vertexIds: string[];
  fillColor?: string;
}

export type Solid3DLineDef =
  | {
      id: string;
      kind: 'parallel';
      throughId: string;
      lineA: string;
      lineB: string;
      color?: string;
      dashMode?: 'auto' | 'solid' | 'dashed';
    }
  | {
      id: string;
      kind: 'perp';
      throughId: string;
      lineA: string;
      lineB: string;
      extend?: boolean;
      color?: string;
      dashMode?: 'auto' | 'solid' | 'dashed';
    }
  | {
      id: string;
      kind: 'bisector';
      throughId: string;
      lineA: string;
      lineB: string;
      extend?: boolean;
      color?: string;
      dashMode?: 'auto' | 'solid' | 'dashed';
    };

export interface Solid3DMetadata {
  modelId: string;
  topic: 'parallel' | 'perpendicular';
  cx: number;
  cy: number;
  scale: number;
  yaw: number;
  pitch: number;
  showLabels: boolean;
  autoHiddenDashed: boolean;
  swapLabels?: boolean;
  attachedPoints?: Solid3DPointDef[];
  attachedEdges?: Solid3DEdgeDef[];
  attachedFaces?: Solid3DFaceDef[];
  attachedLines?: Solid3DLineDef[];
}

export interface GeometryArc {
  centerId: string;
  rx: number;
  ry: number;
  rotation: number;
  startAngle: number;
  endAngle: number;
  dashed?: boolean;
}

export type GeoVertexRef = { elementId: ElementId; vertexId: string };

export type GeoPointRef =
  | { kind: 'vertex'; elementId: ElementId; vertexId: string }
  | { kind: 'edge-t'; elementId: ElementId; fromId: string; toId: string; t: number }
  | { kind: 'arc-theta'; elementId: ElementId; arcIndex: number; theta: number }
  | { kind: 'line-inter'; refs: [GeoVertexRef, GeoVertexRef, GeoVertexRef, GeoVertexRef] }
  | {
      kind: 'line-arc-inter';
      lineA: GeoVertexRef;
      lineB: GeoVertexRef;
      arcElementId: ElementId;
      arcIndex: number;
      branch: 0 | 1;
    }
  | { kind: 'fixed'; x: number; y: number };

export type GeoConstraint =
  | {
      kind: 'point-on-edge';
      vertexId: string;
      targetElementId: ElementId;
      fromId: string;
      toId: string;
      t: number;
    }
  | {
      kind: 'point-on-arc';
      vertexId: string;
      targetElementId: ElementId;
      arcIndex: number;
      theta: number;
    }
  | {
      kind: 'follow-vertex';
      vertexId: string;
      targetElementId: ElementId;
      targetVertexId: string;
    }
  | {
      kind: 'midpoint';
      vertexId: string;
      a: GeoVertexRef;
      b: GeoVertexRef;
    }
  | {
      kind: 'line-line-intersection';
      vertexId: string;
      refs: [GeoVertexRef, GeoVertexRef, GeoVertexRef, GeoVertexRef];
    }
  | {
      kind: 'line-arc-intersection';
      vertexId: string;
      lineA: GeoVertexRef;
      lineB: GeoVertexRef;
      arcElementId: ElementId;
      arcIndex: number;
      branch: 0 | 1;
    }
  | {
      kind: 'parallel-line';
      vStartId: string;
      vThroughId: string;
      vEndId: string;
      through?: GeoVertexRef;
      lineA: GeoVertexRef;
      lineB: GeoVertexRef;
    }
  | {
      kind: 'perp-line';
      vPId: string;
      vHId: string;
      vEndId?: string;
      extend: boolean;
      markIds?: [string, string, string];
      through?: GeoVertexRef;
      fallbackP: Point;
      lineA: GeoVertexRef;
      lineB: GeoVertexRef;
    }
  | {
      kind: 'angle-bisector';
      vVertexId: string;
      vTipId: string;
      segmentOnly?: boolean;
      a: GeoVertexRef;
      b: GeoVertexRef;
      c: GeoVertexRef;
    }
  | {
      kind: 'median';
      vAId: string;
      vMId: string;
      a: GeoVertexRef;
      b: GeoVertexRef;
      c: GeoVertexRef;
    }
  | {
      kind: 'perp-bisector';
      vTopId: string;
      vMidId: string;
      vBotId: string;
      markIds?: [string, string, string];
      a: GeoVertexRef;
      b: GeoVertexRef;
    }
  | {
      kind: 'reconstruct';
      toolId: string;
      paramValue?: string;
      inputRefs: GeoPointRef[];
      lastInputs?: Point[];
      outputIndex?: number;
    };

export interface GeometryElement extends BaseElement {
  type: 'geometry';
  kind: 'polygon' | 'polyline' | 'ellipse' | 'arc' | 'stamp';
  stampType?: string;
  vertices: GeometryVertex[];
  edges: GeometryEdge[];
  arcs?: GeometryArc[];
  color: string;
  strokeWidth: number;
  fillColor?: string;
  filledRegions?: { vertexIds: string[]; fillColor: string }[];
  cornerRadius?: number;
  showVertexDots?: boolean;
  solid3d?: Solid3DMetadata;
  constraints?: GeoConstraint[];
}

export type ImageFilterMode = 'original' | 'transparent-white' | 'smart-invert';

export interface PdfSourceRef {
  pdfAssetId: string;
  pageNumber: number;
  cropNorm?: { x: number; y: number; w: number; h: number };
}

export interface ImageElement extends BaseElement {
  type: 'image';
  assetId: string;
  /** Original PDF source reference so zoomed canvas rendering & PDF export retain 100% vector PDF detail */
  pdfSource?: PdfSourceRef;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  filterMode: ImageFilterMode;
}

export type LatexFontFamily =
  | 'sans'
  | 'serif'
  | 'patrick'
  | 'pangolin'
  | 'itim'
  | 'charm'
  | 'dancing';

export const LATEX_FONT_OPTIONS: {
  id: LatexFontFamily;
  label: string;
  cssFamily: string;
}[] = [
  { id: 'sans', label: 'Inter', cssFamily: "'Inter', system-ui, sans-serif" },
  { id: 'serif', label: 'STIX Toán', cssFamily: "'STIX Two Text', 'Times New Roman', serif" },
  { id: 'patrick', label: 'Patrick Hand', cssFamily: "'Patrick Hand', cursive, sans-serif" },
  { id: 'itim', label: 'Itim', cssFamily: "'Itim', cursive, sans-serif" },
  { id: 'pangolin', label: 'Pangolin', cssFamily: "'Pangolin', cursive, sans-serif" },
  { id: 'charm', label: 'Charm', cssFamily: "'Charm', cursive, serif" },
  { id: 'dancing', label: 'Dancing Script', cssFamily: "'Dancing Script', cursive, serif" },
];

export function resolveLatexCssFont(fontFamily?: LatexFontFamily): string {
  return (
    LATEX_FONT_OPTIONS.find((f) => f.id === fontFamily)?.cssFamily ??
    "'Inter', system-ui, sans-serif"
  );
}

export type LatexFrameStyle =
  | 'header-bar'
  | 'title-on-border'
  | 'left-bar'
  | 'dashed-border'
  | 'shadow-card'
  | 'exam-clean';

export type TextBoxFrameStyle =
  | 'none'
  | 'header-bar'
  | 'title-on-border'
  | 'left-bar'
  | 'dashed-border'
  | 'shadow-card';

export interface LatexProblemConfig {
  title: string;
  accentColor: string;
  frameStyle: LatexFrameStyle;
  showAnswer: boolean;
  showSolution: boolean;
  fullWidth: boolean;
  prettyPrint: boolean;
  templateKind?: 'tn' | 'ds' | 'tln' | 'tl';
  tikzSvgs?: Record<string, string>;
}

export type TextAlignMode = 'left' | 'center' | 'right';

export interface LatexElement extends BaseElement {
  type: 'latex';
  content: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  fontFamily?: LatexFontFamily;
  textAlign?: TextAlignMode;
  width: number;
  height: number;
  renderMode?: 'latex' | 'problem' | 'tikz';
  problemConfig?: LatexProblemConfig;
  textFrameStyle?: TextBoxFrameStyle;
  textFrameAccent?: string;
  compiledSvg?: string;
  tikzTransparentBg?: boolean;
  tikzInvertOnDark?: boolean;
  constraints?: GeoConstraint[];
}

export type VariationSign = '+' | '-' | '0' | '||' | '';

export interface VariationColumn {
  xText: string; // e.g. "-vc", "-1", "1", "+vc"
  yPrimeAtX: '0' | '||' | ''; // mark on the vertical column in y' row
  yText: string; // value at x (or two values separated by "||" for vertical asymptote)
}

export interface VariationInterval {
  sign: '+' | '-' | '';
  trend: 'up' | 'down' | 'flat';
}

export interface VariationTableData {
  kind: 'variation' | 'sign'; // 3 rows (x, y', y) or 2 rows (x, f(x))
  xLabel: string;
  yPrimeLabel: string;
  yLabel: string;
  columns: VariationColumn[];
  intervals: VariationInterval[]; // length = columns.length - 1
}

export interface VariationTableElement extends BaseElement {
  type: 'variation-table';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  data: VariationTableData;
  compiledSvg?: string;
}

export interface FunctionCurveConfig {
  id: string;
  expression: string;
  color: string;
  /** Optional plotting/domain interval [domainMin, domainMax]; defaults to viewport xMin..xMax when omitted */
  domainMin?: number;
  domainMax?: number;
}

export interface FunctionGraphData {
  functions: FunctionCurveConfig[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  showGrid: boolean;
  showLabels: boolean;
  detectAsymptotes: boolean;
}

export interface FunctionGraphElement extends BaseElement {
  type: 'function-graph';
  x: number;
  y: number;
  width: number;
  height: number;
  axisColor: string;
  data: FunctionGraphData;
}

export type CalloutFrameStyle =
  | 'header-bar'
  | 'title-on-border'
  | 'left-bar'
  | 'dashed-border'
  | 'shadow-card'
  | 'corner-tag';

export interface CalloutFrameElement extends BaseElement {
  type: 'frame';
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  color: string;
  style: CalloutFrameStyle;
  fillBackground?: boolean;
}

export interface CurtainElement extends BaseElement {
  type: 'curtain';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  label?: string;
}

export type BoardElement =
  | StrokeElement
  | GeometryElement
  | ImageElement
  | LatexElement
  | VariationTableElement
  | FunctionGraphElement
  | CurtainElement
  | CalloutFrameElement;

export type BoardSpaceMode = 'a4-vertical' | 'infinite';

export type BackgroundPresetId = 'blackboard' | 'greenboard' | 'whiteboard' | 'cream';

export type GridType = 'none' | 'ruled' | 'square' | 'dot';

export interface PagePaperOverride {
  preset: BackgroundPresetId;
  color: string;
  gridType: GridType;
}

export interface BackgroundConfig {
  preset: BackgroundPresetId;
  color: string;
  gridType: GridType;
  gridSpacing: number; // world px (e.g., 32)
  gridOpacity: number; // 0.05..0.8
  showA4Guides: boolean;
  pageOverrides?: Record<number, PagePaperOverride>;
}

export function resolvePageBackground(
  background: BackgroundConfig,
  pageIndex: number
): BackgroundConfig {
  const ov = background.pageOverrides?.[pageIndex];
  if (!ov) return background;
  return {
    ...background,
    preset: ov.preset,
    color: ov.color,
    gridType: ov.gridType,
  };
}

export interface CameraState {
  x: number; // top-left world X visible at screen (0,0)
  y: number; // top-left world Y visible at screen (0,0)
  zoom: number; // 0.25 .. 4.0
}

export const A4_PAGE_WIDTH = 794;
export const A4_PAGE_HEIGHT = 1123;

export const BACKGROUND_PRESETS: Record<
  BackgroundPresetId,
  { label: string; color: string; isDark: boolean; defaultPenColor: string; gridColor: string }
> = {
  blackboard: {
    label: 'Bảng đen',
    color: '#121212',
    isDark: true,
    defaultPenColor: '#f8fafc',
    gridColor: '#ffffff',
  },
  greenboard: {
    label: 'Bảng xanh',
    color: '#16382c',
    isDark: true,
    defaultPenColor: '#fef9c3',
    gridColor: '#ffffff',
  },
  whiteboard: {
    label: 'Bảng trắng',
    color: '#ffffff',
    isDark: false,
    defaultPenColor: '#0f172a',
    gridColor: '#334155',
  },
  cream: {
    label: 'Giấy vàng dịu',
    color: '#fdfbf7',
    isDark: false,
    defaultPenColor: '#1e293b',
    gridColor: '#78716c',
  },
};
