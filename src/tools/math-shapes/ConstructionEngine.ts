import { evaluate } from 'mathjs';
import type {
  BoardElement,
  GeometryArc,
  GeometryEdge,
  GeometryElement,
  GeometryVertex,
  LatexElement,
  Point,
} from '../../types/scene';
import type { ConstructionToolId } from '../../types/tools';
import { generateId, recomputeElementBBox } from '../../core/utils/bbox';
import { compileFunctionExpression } from '../function-plotter/evaluator';
import { buildBasicShapeGeometry, countLabelableVertices } from './BasicShapes';

export interface ConstructionToolMeta {
  id: ConstructionToolId;
  label: string;
  shortcut?: string;
  requiredPoints: number;
  variablePolygon?: boolean;
  openPolyline?: boolean;
  stepPrompts: string[];
  paramLabel?: string;
  paramDefault?: string;
}

export const CONSTRUCTION_GEOGEBRA_EXTRA: ConstructionToolMeta[] = [
  {
    id: 'point-on-object',
    label: 'Điểm thuộc đối tượng',
    requiredPoints: 1,
    stepPrompts: ['Chọn cạnh, đường tròn hoặc đồ thị để đặt điểm gắn lên đối tượng'],
  },
  {
    id: 'attach-detach-point',
    label: 'Dán/hủy dán điểm',
    requiredPoints: 1,
    stepPrompts: ['Bấm vào điểm gần đối tượng để dán hoặc tách điểm tự do'],
  },
  {
    id: 'complex-number',
    label: 'Số phức',
    requiredPoints: 1,
    stepPrompts: ['Bấm vị trí đặt điểm biểu diễn số phức z = a + bi'],
  },
  {
    id: 'extremum',
    label: 'Extremum',
    requiredPoints: 1,
    stepPrompts: ['Bấm vào đồ thị hàm số (hoặc vị trí cực trị) để đánh dấu điểm cực trị'],
  },
  {
    id: 'roots',
    label: 'Roots',
    requiredPoints: 1,
    stepPrompts: ['Bấm vào đồ thị hàm số (hoặc trục hoành) để đánh dấu nghiệm'],
  },
  {
    id: 'polyline-pts',
    label: 'Đa giác điểm',
    requiredPoints: 2,
    variablePolygon: true,
    openPolyline: true,
    stepPrompts: ['Bấm nối các đỉnh đường gấp khúc (chạm lại điểm đầu/cuối để kết thúc)'],
  },
  {
    id: 'vector-2pt',
    label: 'Véc tơ qua 2 điểm',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm đầu A (1/2)', 'Chọn điểm cuối B (2/2)'],
  },
  {
    id: 'vector-from-pt',
    label: 'Chọn véc tơ từ điểm',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm gốc P (1/3)', 'Vectơ mẫu: điểm đầu A (2/3)', 'Vectơ mẫu: điểm cuối B (3/3)'],
  },
  {
    id: 'polar-diameter',
    label: 'Đường đối cực hoặc đường kính kéo dài',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cực P (1/3)', 'Chọn tâm đường tròn O (2/3)', 'Chọn điểm trên đường tròn (3/3)'],
  },
  {
    id: 'best-fit-line',
    label: 'Đường thẳng hồi quy',
    requiredPoints: 3,
    variablePolygon: true,
    openPolyline: true,
    stepPrompts: ['Bấm các điểm mẫu dữ liệu (chạm lại điểm đầu/cuối để vẽ đường hồi quy)'],
  },
  {
    id: 'locus',
    label: 'Quỹ tích',
    requiredPoints: 3,
    variablePolygon: true,
    openPolyline: true,
    stepPrompts: ['Chọn các điểm quỹ tích (chạm lại điểm đầu/cuối để dựng đường cong mượt)'],
  },
  {
    id: 'regular-polygon',
    label: 'Đa giác đều',
    requiredPoints: 2,
    stepPrompts: ['Chọn đỉnh 1 của cạnh đáy (1/2)', 'Chọn đỉnh 2 của cạnh đáy (2/2)'],
    paramLabel: 'Số đỉnh của đa giác đều',
    paramDefault: '5',
  },
  {
    id: 'vector-polygon',
    label: 'Đa giác véc tơ',
    requiredPoints: 3,
    variablePolygon: true,
    stepPrompts: ['Bấm các đỉnh đa giác véc tơ (chạm lại đỉnh đầu để khép kín)'],
  },
  {
    id: 'compass',
    label: 'Compa',
    requiredPoints: 3,
    stepPrompts: ['Bán kính: chọn điểm A (1/3)', 'Bán kính: chọn điểm B (2/3)', 'Chọn tâm đường tròn O (3/3)'],
  },
  {
    id: 'semicircle',
    label: 'Hình bán nguyệt qua 2 điểm',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm đầu A (1/2)', 'Chọn điểm cuối B (2/2)'],
  },
  {
    id: 'circumcircle-arc',
    label: 'Cung tròn khi biết tâm và 2 điểm trên cung tròn',
    requiredPoints: 3,
    stepPrompts: ['Chọn tâm O (1/3)', 'Chọn điểm đầu cung A (2/3)', 'Chọn điểm hướng cung B (3/3)'],
  },
  {
    id: 'sector-center-2pt',
    label: 'Hình quạt khi biết tâm và qua 2 điểm trên hình quạt',
    requiredPoints: 3,
    stepPrompts: ['Chọn tâm O (1/3)', 'Chọn điểm đầu A (2/3)', 'Chọn điểm thứ hai B (3/3)'],
  },
  {
    id: 'sector-3pt',
    label: 'Hình quạt đi qua 3 điểm',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm đầu A (1/3)', 'Chọn điểm giữa B (2/3)', 'Chọn điểm cuối C (3/3)'],
  },
  {
    id: 'ellipse',
    label: 'Elíp',
    requiredPoints: 3,
    stepPrompts: ['Chọn tiêu điểm 1 (1/3)', 'Chọn tiêu điểm 2 (2/3)', 'Chọn điểm nằm trên Elíp (3/3)'],
  },
  {
    id: 'hyperbola',
    label: 'Hypebôn',
    requiredPoints: 3,
    stepPrompts: ['Chọn tiêu điểm 1 (1/3)', 'Chọn tiêu điểm 2 (2/3)', 'Chọn điểm nằm trên Hypebôn (3/3)'],
  },
  {
    id: 'parabola',
    label: 'Parabôn',
    requiredPoints: 3,
    stepPrompts: ['Chọn tiêu điểm F (1/3)', 'Đường chuẩn: điểm 1 (2/3)', 'Đường chuẩn: điểm 2 (3/3)'],
  },
  {
    id: 'conic-5pt',
    label: 'Đường côníc qua 5 điểm',
    requiredPoints: 5,
    stepPrompts: [
      'Chọn điểm 1/5',
      'Chọn điểm 2/5',
      'Chọn điểm 3/5',
      'Chọn điểm 4/5',
      'Chọn điểm 5/5',
    ],
  },
  {
    id: 'measure-area',
    label: 'Diện tích',
    requiredPoints: 3,
    variablePolygon: true,
    stepPrompts: ['Bấm các đỉnh vùng đa giác cần tính diện tích (chạm đỉnh đầu để khép kín)'],
  },
  {
    id: 'slope',
    label: 'Hệ số góc',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm 1 trên đường thẳng (1/2)', 'Chọn điểm 2 trên đường thẳng (2/2)'],
  },
  {
    id: 'create-list',
    label: 'Tạo danh sách',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm 1 (1/2)', 'Chọn điểm 2 (2/2)'],
  },
  {
    id: 'function-inspector',
    label: 'Hàm kiểm tra',
    requiredPoints: 1,
    stepPrompts: ['Bấm vào đồ thị hoặc tọa độ bất kỳ để kiểm tra giá trị'],
  },
  {
    id: 'reflect-circle',
    label: 'Đối xứng điểm qua đường tròn',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm P cần nghịch đảo (1/3)', 'Chọn tâm O (2/3)', 'Chọn điểm trên đường tròn (3/3)'],
  },
  {
    id: 'insert-image-geo',
    label: 'Chèn ảnh',
    requiredPoints: 0,
    stepPrompts: ['Chọn tệp ảnh từ máy tính để chèn lên bảng'],
  },
  {
    id: 'insert-button-geo',
    label: 'Chèn nút',
    requiredPoints: 1,
    stepPrompts: ['Bấm vị trí đặt nút nhấn tương tác'],
    paramLabel: 'Nhãn nút hiển thị',
    paramDefault: 'OK',
  },
  {
    id: 'insert-input-box',
    label: 'Chèn hộp nhập dữ liệu',
    requiredPoints: 1,
    stepPrompts: ['Bấm vị trí đặt hộp nhập giá trị'],
    paramLabel: 'Biểu thức hộp nhập (vd: a = 1)',
    paramDefault: 'a = 1',
  },
  {
    id: 'pan-view',
    label: 'Di chuyển vùng làm việc',
    requiredPoints: 0,
    stepPrompts: ['Kéo trực tiếp để di chuyển vùng làm việc của bảng'],
  },
];

export const CONSTRUCTION_SIGNATURES: ConstructionToolMeta[] = [
  {
    id: 'angle-measure',
    label: 'Góc',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cạnh 1 (1/3)', 'Chọn đỉnh góc (2/3)', 'Chọn điểm cạnh 2 (3/3)'],
  },
  {
    id: 'angle-mark',
    label: 'Góc đơn',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cạnh 1 (1/3)', 'Chọn đỉnh góc (2/3)', 'Chọn điểm cạnh 2 (3/3)'],
  },
  {
    id: 'right-angle-mark',
    label: 'Góc vuông',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cạnh 1 (1/3)', 'Chọn đỉnh góc vuông (2/3)', 'Chọn điểm cạnh 2 (3/3)'],
  },
  {
    id: 'equal-segment-mark',
    label: 'Kí hiệu đoạn thẳng bằng nhau',
    requiredPoints: 2,
    stepPrompts: ['Chọn đầu mút 1 của đoạn (1/2)', 'Chọn đầu mút 2 của đoạn (2/2)'],
    paramLabel: 'Số vạch kí hiệu (1, 2 hoặc 3)',
    paramDefault: '1',
  },
  {
    id: 'equal-angle-mark',
    label: 'Góc đơn gạch',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cạnh 1 (1/3)', 'Chọn đỉnh góc (2/3)', 'Chọn điểm cạnh 2 (3/3)'],
  },
  {
    id: 'check-relation',
    label: 'Quan hệ giữa 2 đối tượng',
    requiredPoints: 4,
    stepPrompts: [
      'Đoạn 1 — Chọn điểm A (1/4)',
      'Đoạn 1 — Chọn điểm B (2/4)',
      'Đoạn 2 — Chọn điểm C (3/4)',
      'Đoạn 2 — Chọn điểm D (4/4)',
    ],
  },
];

export const CONSTRUCTION_TRANSFORMS: ConstructionToolMeta[] = [
  {
    id: 'reflect-axis',
    label: 'Đối xứng qua đường thẳng',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cần lấy đối xứng (1/3)', 'Chọn điểm 1 của trục (2/3)', 'Chọn điểm 2 của trục (3/3)'],
  },
  {
    id: 'reflect-center',
    label: 'Đối xứng qua điểm',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm cần lấy đối xứng (1/2)', 'Chọn tâm đối xứng (2/2)'],
  },
  {
    id: 'proj-ortho',
    label: 'Phép chiếu vuông góc',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cần chiếu (1/3)', 'Chọn điểm 1 đường thẳng (2/3)', 'Chọn điểm 2 đường thẳng (3/3)'],
  },
  {
    id: 'proj-parallel',
    label: 'Phép chiếu song song',
    requiredPoints: 5,
    stepPrompts: [
      'Chọn điểm P cần chiếu (1/5)',
      'Đường thẳng nhận chiếu: điểm A (2/5)',
      'Đường thẳng nhận chiếu: điểm B (3/5)',
      'Phương chiếu: điểm C (4/5)',
      'Phương chiếu: điểm D (5/5)',
    ],
  },
  {
    id: 'translate-vec',
    label: 'Phép tịnh tiến',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm gốc P (1/3)', 'Vectơ tịnh tiến: điểm đầu (2/3)', 'Vectơ tịnh tiến: điểm cuối (3/3)'],
  },
  {
    id: 'rotate-pt',
    label: 'Quay đối tượng quanh 1 điểm theo 1 góc cho trước',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm P cần quay (1/2)', 'Chọn tâm quay O (2/2)'],
    paramLabel: 'Góc quay (độ, ngược chiều kim đồng hồ)',
    paramDefault: '60',
  },
  {
    id: 'homothety-pt',
    label: 'Phép vị tự',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm P cần vị tự (1/2)', 'Chọn tâm vị tự O (2/2)'],
    paramLabel: 'Tỉ số vị tự k (hỗ trợ phân số, vd: 2, 1/2, -0.5)',
    paramDefault: '2',
  },
  {
    id: 'rigid-polygon',
    label: 'Đa giác cứng',
    requiredPoints: 3,
    variablePolygon: true,
    stepPrompts: ['Bấm các đỉnh đa giác (nhấp đúp hoặc chạm đỉnh đầu để khép kín)'],
  },
];

export const CONSTRUCTION_NUMBERS: ConstructionToolMeta[] = [
  {
    id: 'slider-var',
    label: 'Thanh trượt',
    requiredPoints: 1,
    stepPrompts: ['Bấm vị trí đặt thanh trượt tham số'],
    paramLabel: 'Tên và giá trị tham số (vd: a = 2.5)',
    paramDefault: 'a = 1.0',
  },
  {
    id: 'measure-length',
    label: 'Khoảng cách',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm đầu A (1/2)', 'Chọn điểm cuối B (2/2)'],
  },
  {
    id: 'measure-angle',
    label: 'Tách số đo góc',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cạnh 1 (1/3)', 'Chọn đỉnh góc (2/3)', 'Chọn điểm cạnh 2 (3/3)'],
  },
  {
    id: 'fixed-segment',
    label: 'Đoạn thẳng với độ dài cố định',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm gốc A (1/2)', 'Chọn hướng tia AB (2/2)'],
    paramLabel: 'Độ dài đoạn (px, vd: 160)',
    paramDefault: '160',
  },
  {
    id: 'fixed-angle',
    label: 'Góc với độ lớn cho trước',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm cạnh 1 (1/2)', 'Chọn đỉnh góc B (2/2)'],
    paramLabel: 'Số đo góc (độ)',
    paramDefault: '45',
  },
  {
    id: 'expr-number',
    label: 'Số từ biểu thức',
    requiredPoints: 1,
    stepPrompts: ['Bấm vị trí đặt kết quả biểu thức'],
    paramLabel: 'Biểu thức Toán (vd: sqrt(2) + 3^2)',
    paramDefault: 'sqrt(2) + 1',
  },
  {
    id: 'text-with-number',
    label: 'Chèn chữ',
    requiredPoints: 1,
    stepPrompts: ['Bấm vị trí đặt nhãn chữ'],
    paramLabel: 'Nội dung chữ / công thức (vd: $S = a^2$)',
    paramDefault: 'Diện tích $S = 12\\text{ cm}^2$',
  },
  {
    id: 'toggle-visibility',
    label: 'Hộp chọn để hiện / ẩn đối tượng',
    requiredPoints: 1,
    stepPrompts: ['Bấm vị trí đặt ô ẩn / hiện (Màn che bước giải)'],
  },
];

export const CONSTRUCTION_DRAW: ConstructionToolMeta[] = [
  {
    id: 'move-point',
    label: 'Chọn / Kéo di chuyển',
    shortcut: 'U',
    requiredPoints: 0,
    stepPrompts: ['Kéo trực tiếp các điểm hoặc kéo hình trên bảng để di chuyển'],
  },
  {
    id: 'point',
    label: 'Chấm điểm tự do',
    requiredPoints: 1,
    stepPrompts: ['Bấm vào vị trí bất kỳ (hoặc bắt dính trên hình) để tạo điểm'],
  },
  {
    id: 'segment-2pt',
    label: 'Đoạn thẳng',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm đầu (1/2)', 'Chọn điểm cuối (2/2)'],
  },
  {
    id: 'line-2pt',
    label: 'Đường thẳng',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm 1 (1/2)', 'Chọn điểm 2 (2/2)'],
  },
  {
    id: 'ray-2pt',
    label: 'Tia',
    requiredPoints: 2,
    stepPrompts: ['Chọn gốc tia (1/2)', 'Chọn điểm định hướng (2/2)'],
  },
  {
    id: 'opposite-ray',
    label: 'Tia đối',
    requiredPoints: 2,
    stepPrompts: ['Chọn gốc tia O (1/2)', 'Chọn hướng tia gốc OA (2/2)'],
  },
  {
    id: 'polygon-free',
    label: 'Đa giác / Tam giác',
    requiredPoints: 3,
    variablePolygon: true,
    stepPrompts: ['Bấm các đỉnh đa giác (chạm lại đỉnh đầu hoặc nhấp đúp để khép kín)'],
  },
  {
    id: 'circle-center-pt',
    label: 'Đường tròn',
    requiredPoints: 2,
    stepPrompts: ['Chọn tâm O (1/2)', 'Chọn điểm trên đường tròn (2/2)'],
  },
  {
    id: 'circle-center-radius',
    label: 'Đường tròn khi biết tâm và bán kính',
    requiredPoints: 1,
    stepPrompts: ['Chọn tâm O của đường tròn'],
    paramLabel: 'Bán kính R (px)',
    paramDefault: '110',
  },
  {
    id: 'arc-3pt',
    label: 'Cung tròn qua 3 điểm',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm đầu A (1/3)', 'Chọn điểm giữa B (2/3)', 'Chọn điểm cuối C (3/3)'],
  },
];

export const CONSTRUCTION_TRIANGLE_CENTERS: ConstructionToolMeta[] = [
  {
    id: 'centroid',
    label: 'Trọng tâm',
    requiredPoints: 3,
    stepPrompts: ['Chọn đỉnh A (1/3)', 'Chọn đỉnh B (2/3)', 'Chọn đỉnh C (3/3)'],
  },
  {
    id: 'orthocenter',
    label: 'Trực tâm',
    requiredPoints: 3,
    stepPrompts: ['Chọn đỉnh A (1/3)', 'Chọn đỉnh B (2/3)', 'Chọn đỉnh C (3/3)'],
  },
  {
    id: 'circumcenter',
    label: 'Tâm đường tròn ngoại tiếp',
    requiredPoints: 3,
    stepPrompts: ['Chọn đỉnh A (1/3)', 'Chọn đỉnh B (2/3)', 'Chọn đỉnh C (3/3)'],
  },
  {
    id: 'incenter',
    label: 'Tâm đường tròn nội tiếp',
    requiredPoints: 3,
    stepPrompts: ['Chọn đỉnh A (1/3)', 'Chọn đỉnh B (2/3)', 'Chọn đỉnh C (3/3)'],
  },
  {
    id: 'circumcircle',
    label: 'Đường tròn qua 3 điểm',
    requiredPoints: 3,
    stepPrompts: ['Chọn đỉnh A (1/3)', 'Chọn đỉnh B (2/3)', 'Chọn đỉnh C (3/3)'],
  },
  {
    id: 'incircle',
    label: 'Đường tròn nội tiếp (tiếp xúc 3 cạnh)',
    requiredPoints: 3,
    stepPrompts: ['Chọn đỉnh A (1/3)', 'Chọn đỉnh B (2/3)', 'Chọn đỉnh C (3/3)'],
  },
];

export const CONSTRUCTION_GEOMETRY: ConstructionToolMeta[] = [
  {
    id: 'midpoint',
    label: 'Trung điểm hoặc tâm',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm A (1/2)', 'Chọn điểm B (2/2)'],
  },
  {
    id: 'divide-segment',
    label: 'Chia đoạn thẳng thành n phần bằng nhau',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm đầu A (1/2)', 'Chọn điểm cuối B (2/2)'],
    paramLabel: 'Số phần bằng nhau n',
    paramDefault: '3',
  },
  {
    id: 'perp-line',
    label: 'Đường vuông góc',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm P đi qua (1/3)', 'Chọn điểm A trên đường thẳng (2/3)', 'Chọn điểm B trên đường thẳng (3/3)'],
  },
  {
    id: 'perp-segment',
    label: 'Đoạn vuông góc',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm P (1/3)', 'Chọn đầu mút A đoạn thẳng (2/3)', 'Chọn đầu mút B đoạn thẳng (3/3)'],
  },
  {
    id: 'parallel-line',
    label: 'Đường song song',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm P đi qua (1/3)', 'Chọn điểm A đường thẳng gốc (2/3)', 'Chọn điểm B đường thẳng gốc (3/3)'],
  },
  {
    id: 'altitude',
    label: 'Đường cao (chân đường vuông góc)',
    requiredPoints: 3,
    stepPrompts: ['Chọn đỉnh A (1/3)', 'Chọn đầu mút cạnh đáy B (2/3)', 'Chọn đầu mút cạnh đáy C (3/3)'],
  },
  {
    id: 'median',
    label: 'Đường trung tuyến',
    requiredPoints: 3,
    stepPrompts: ['Chọn đỉnh A (1/3)', 'Chọn đầu mút cạnh đáy B (2/3)', 'Chọn đầu mút cạnh đáy C (3/3)'],
  },
  {
    id: 'perp-bisector',
    label: 'Đường trung trực',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm A (1/2)', 'Chọn điểm B (2/2)'],
  },
  {
    id: 'angle-bisector',
    label: 'Đường phân giác',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cạnh 1 (1/3)', 'Chọn đỉnh góc (2/3)', 'Chọn điểm cạnh 2 (3/3)'],
  },
  {
    id: 'angle-bisector-segment',
    label: 'Đoạn phân giác',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cạnh 1 (1/3)', 'Chọn đỉnh góc (2/3)', 'Chọn điểm cạnh 2 (3/3)'],
  },
  {
    id: 'intersection',
    label: 'Giao điểm của 2 đối tượng',
    requiredPoints: 4,
    stepPrompts: ['Đường 1: điểm A (1/4)', 'Đường 1: điểm B (2/4)', 'Đường 2: điểm C (3/4)', 'Đường 2: điểm D (4/4)'],
  },
  {
    id: 'proj-point-plane',
    label: 'Hình chiếu của điểm lên mặt phẳng',
    requiredPoints: 4,
    stepPrompts: ['Chọn điểm S cần chiếu (1/4)', 'Mặt phẳng: điểm A (2/4)', 'Mặt phẳng: điểm B (3/4)', 'Mặt phẳng: điểm C (4/4)'],
  },
  {
    id: 'intersect-line-plane',
    label: 'Giao điểm của đường thẳng và mặt phẳng',
    requiredPoints: 5,
    stepPrompts: [
      'Đường thẳng: điểm P (1/5)',
      'Đường thẳng: điểm Q (2/5)',
      'Mặt phẳng: điểm A (3/5)',
      'Mặt phẳng: điểm B (4/5)',
      'Mặt phẳng: điểm C (5/5)',
    ],
  },
  {
    id: 'cross-section-3pt',
    label: 'Thiết diện qua 3 điểm',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm 1 thiết diện (1/3)', 'Chọn điểm 2 thiết diện (2/3)', 'Chọn điểm 3 thiết diện (3/3)'],
  },
  {
    id: 'geodesic-solid',
    label: 'Đường ngắn nhất trên mặt khối',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm xuất phát A (1/3)', 'Chọn điểm gập cạnh M (2/3)', 'Chọn điểm đích B (3/3)'],
  },
  {
    id: 'helix-solid',
    label: 'Dây quấn n vòng quanh khối',
    requiredPoints: 2,
    stepPrompts: ['Chọn đáy trục (1/2)', 'Chọn đỉnh trục (2/2)'],
    paramLabel: 'Số vòng quấn n',
    paramDefault: '3',
  },
  {
    id: 'cube-on-edge',
    label: 'Lập phương trên cạnh',
    requiredPoints: 2,
    stepPrompts: ['Chọn đầu mút cạnh đáy A (1/2)', 'Chọn đầu mút cạnh đáy B (2/2)'],
  },
  {
    id: 'tetra-on-edge',
    label: 'Tứ diện đều trên cạnh',
    requiredPoints: 2,
    stepPrompts: ['Chọn đầu mút cạnh đáy A (1/2)', 'Chọn đầu mút cạnh đáy B (2/2)'],
  },
  {
    id: 'prism-on-base',
    label: 'Lăng trụ đứng trên đáy',
    requiredPoints: 3,
    stepPrompts: ['Đáy: chọn điểm A (1/3)', 'Đáy: chọn điểm B (2/3)', 'Đáy: chọn điểm C (3/3)'],
    paramLabel: 'Chiều cao lăng trụ (px)',
    paramDefault: '160',
  },
  {
    id: 'pyramid-on-base',
    label: 'Hình chóp trên đáy',
    requiredPoints: 4,
    stepPrompts: ['Chọn đỉnh chóp S (1/4)', 'Đáy: điểm A (2/4)', 'Đáy: điểm B (3/4)', 'Đáy: điểm C (4/4)'],
  },
  {
    id: 'tangent-circle',
    label: 'Các tiếp tuyến',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm P ngoài đường tròn (1/3)', 'Chọn tâm O (2/3)', 'Chọn điểm trên đường tròn (3/3)'],
  },
  {
    id: 'common-tangent-2circles',
    label: 'Tiếp tuyến chung hai đường tròn',
    requiredPoints: 4,
    stepPrompts: [
      'Đường tròn 1: tâm O1 (1/4)',
      'Đường tròn 1: điểm trên (O1) (2/4)',
      'Đường tròn 2: tâm O2 (3/4)',
      'Đường tròn 2: điểm trên (O2) (4/4)',
    ],
  },
];

export const CONSTRUCTION_EXAMBANK: ConstructionToolMeta[] = [
  {
    id: 'point-on-line',
    label: 'Điểm thuộc đường',
    requiredPoints: 2,
    stepPrompts: ['Chọn điểm đầu A của đường/đoạn (1/2)', 'Chọn điểm cuối B của đường/đoạn (2/2)'],
    paramLabel: 'Tỉ lệ k (P = A + k·AB; vd: 0.5, -0.5, 1.5)',
    paramDefault: '0.5',
  },
  {
    id: 'projection',
    label: 'Hình chiếu vuông góc',
    requiredPoints: 3,
    stepPrompts: [
      'Chọn điểm P cần chiếu (1/3)',
      'Đường thẳng chiếu: điểm A (2/3)',
      'Đường thẳng chiếu: điểm B (3/3)',
    ],
  },
  {
    id: 'parallelogram-4th',
    label: 'Điểm t4 của hbh',
    requiredPoints: 3,
    stepPrompts: [
      'Chọn đỉnh A (1/3)',
      'Chọn đỉnh B (2/3)',
      'Chọn đỉnh C để dựng đỉnh D thứ 4 (3/3)',
    ],
  },
  {
    id: 'angle-double',
    label: 'Góc đôi',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cạnh 1 (1/3)', 'Chọn đỉnh góc (2/3)', 'Chọn điểm cạnh 2 (3/3)'],
  },
  {
    id: 'angle-double-tick',
    label: 'Góc đôi gạch',
    requiredPoints: 3,
    stepPrompts: ['Chọn điểm cạnh 1 (1/3)', 'Chọn đỉnh góc (2/3)', 'Chọn điểm cạnh 2 (3/3)'],
  },
  {
    id: 'integral-region',
    label: 'Tô miền tích phân',
    requiredPoints: 2,
    stepPrompts: ['Chọn cận trái [a] trên đồ thị / bảng (1/2)', 'Chọn cận phải [b] (2/2)'],
  },
  {
    id: 'bezier-control',
    label: 'Vẽ bằng control',
    requiredPoints: 2,
    variablePolygon: true,
    openPolyline: true,
    stepPrompts: [
      'Bấm từng điểm qua đường cong (chạm điểm cuối / nhấp đúp để xong, chạm điểm đầu ≥3 điểm để khép kín)',
    ],
  },
];

export const ALL_CONSTRUCTION_TOOLS: ConstructionToolMeta[] = [
  ...CONSTRUCTION_SIGNATURES,
  ...CONSTRUCTION_TRANSFORMS,
  ...CONSTRUCTION_NUMBERS,
  ...CONSTRUCTION_DRAW,
  ...CONSTRUCTION_TRIANGLE_CENTERS,
  ...CONSTRUCTION_GEOMETRY,
  ...CONSTRUCTION_GEOGEBRA_EXTRA,
  ...CONSTRUCTION_EXAMBANK,
];

export function getConstructionToolMeta(id: ConstructionToolId): ConstructionToolMeta {
  return ALL_CONSTRUCTION_TOOLS.find((t) => t.id === id) ?? CONSTRUCTION_DRAW[0];
}

export interface ConstructionExecutionResult {
  elements: BoardElement[];
  toast?: string;
  labelCountUsed: number;
}

export function executeConstruction(params: {
  toolId: ConstructionToolId;
  points: Point[];
  paramValue?: string;
  color: string;
  strokeWidth: number;
  zIndex: number;
  showVertexDots: boolean;
  autoHiddenDashed: boolean;
  autoLabelStartIndex?: number;
  showNewPointLabels?: boolean;
  customPointLabel?: string;
  dashed?: boolean;
  existingLabeledPoints?: Point[];
  usedLabels?: Set<string>;
  existingElements?: BoardElement[];
}): ConstructionExecutionResult {
  const {
    toolId,
    points,
    paramValue,
    color,
    strokeWidth,
    zIndex,
    showVertexDots,
    autoHiddenDashed,
    autoLabelStartIndex,
    showNewPointLabels = true,
    customPointLabel,
    dashed = false,
    existingLabeledPoints,
    usedLabels,
    existingElements = [],
  } = params;

  const effectiveAutoLabelIndex = showNewPointLabels ? autoLabelStartIndex : undefined;
  const keepSpecialLabels =
    showNewPointLabels ||
    toolId === 'angle-measure' ||
    toolId === 'function-inspector' ||
    toolId === 'complex-number' ||
    toolId === 'extremum' ||
    toolId === 'roots';

  const mkGeo = (
    vertices: GeometryVertex[],
    edges: GeometryEdge[],
    arcs?: GeometryArc[],
    kind: GeometryElement['kind'] = 'stamp',
    fillColor?: string
  ): GeometryElement => {
    const sanitized = keepSpecialLabels
      ? vertices
      : vertices.map((v) => ({ ...v, label: undefined, labelOffset: undefined }));
    const labeled = applyLabels(sanitized, effectiveAutoLabelIndex, existingLabeledPoints, usedLabels);
    let finalVertices = labeled;
    if (customPointLabel !== undefined && labeled.length > 0) {
      const cleaned = customPointLabel.trim();
      const targetId =
        toolId === 'centroid'
          ? 'g'
          : toolId === 'orthocenter'
            ? 'h'
            : toolId === 'reflect-circle'
              ? 'p1'
              : labeled.length === 1
                ? labeled[0].id
                : null;
      if (targetId) {
        finalVertices = labeled.map((v) =>
          v.id === targetId
            ? {
                ...v,
                label: cleaned || undefined,
                labelOffset: cleaned ? v.labelOffset ?? { dx: 10, dy: -13 } : undefined,
              }
            : v
        );
      }
    }
    const resolvedEdges = dashed ? edges.map((e) => ({ ...e, dashed: true })) : edges;
    const resolvedArcs = dashed ? arcs?.map((a) => ({ ...a, dashed: true })) : arcs;
    const geo: GeometryElement = {
      id: generateId('geo'),
      type: 'geometry',
      kind,
      zIndex,
      vertices: finalVertices,
      edges: resolvedEdges,
      arcs: resolvedArcs,
      color,
      strokeWidth,
      fillColor,
      showVertexDots,
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    };
    geo.bbox = recomputeElementBBox(geo);
    return geo;
  };

  const mkLabel = (text: string, pt: Point, fontSize = 18): LatexElement => {
    const w = Math.max(80, text.length * (fontSize * 0.6));
    const h = Math.round(fontSize * 1.6);
    const el: LatexElement = {
      id: generateId('ltx'),
      type: 'latex',
      zIndex,
      content: text,
      x: pt.x,
      y: pt.y,
      fontSize,
      fontFamily: 'patrick',
      color,
      width: w,
      height: h,
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    };
    el.bbox = recomputeElementBBox(el);
    return el;
  };

  switch (toolId) {
    case 'point': {
      const p = points[0];
      const geo = mkGeo([{ id: 'p0', x: p.x, y: p.y }], [], undefined, 'stamp');
      geo.showVertexDots = true;
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'segment-2pt': {
      const [a, b] = points;
      const geo = mkGeo(
        [
          { id: 'v0', x: a.x, y: a.y },
          { id: 'v1', x: b.x, y: b.y },
        ],
        [{ from: 'v0', to: 'v1' }],
        undefined,
        'polyline'
      );
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'line-2pt': {
      const [a, b] = points;
      const geo = buildBasicShapeGeometry('line-infinite', a, b, color, strokeWidth, zIndex, false, dashed, {
        showVertexDots,
        autoHiddenDashed,
      });
      geo.vertices = applyLabels(geo.vertices, effectiveAutoLabelIndex, existingLabeledPoints, usedLabels);
      geo.bbox = recomputeElementBBox(geo);
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'ray-2pt': {
      const [a, b] = points;
      const geo = buildBasicShapeGeometry('ray', a, b, color, strokeWidth, zIndex, false, dashed, {
        showVertexDots,
        autoHiddenDashed,
      });
      geo.vertices = applyLabels(geo.vertices, effectiveAutoLabelIndex, existingLabeledPoints, usedLabels);
      geo.bbox = recomputeElementBBox(geo);
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'opposite-ray': {
      const [o, a] = points;
      const dx = o.x - a.x;
      const dy = o.y - a.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const ext = Math.max(90, len * 1.3);
      const b = { x: o.x + (dx / len) * ext, y: o.y + (dy / len) * ext };
      const geo = mkGeo(
        [
          { id: 'v0', x: o.x, y: o.y },
          { id: 'v1', x: b.x, y: b.y, hideDot: true },
        ],
        [{ from: 'v0', to: 'v1' }],
        undefined,
        'polyline'
      );
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'polygon-free':
    case 'rigid-polygon': {
      const verts: GeometryVertex[] = points.map((p, i) => ({ id: `v${i}`, x: p.x, y: p.y }));
      const edges: GeometryEdge[] = points.map((_, i) => ({
        from: `v${i}`,
        to: `v${(i + 1) % points.length}`,
      }));
      const geo = mkGeo(verts, edges, undefined, 'polygon');
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'circle-center-pt': {
      const [o, a] = points;
      const r = Math.max(8, Math.hypot(a.x - o.x, a.y - o.y));
      const geo = mkGeo(
        [
          { id: 'c0', x: o.x, y: o.y },
          { id: 'p0', x: a.x, y: a.y },
        ],
        [],
        [{ centerId: 'c0', rx: r, ry: r, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 }],
        'ellipse'
      );
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'circle-center-radius': {
      const o = points[0];
      const r = Math.max(10, Number(paramValue) || 110);
      const geo = mkGeo(
        [{ id: 'c0', x: o.x, y: o.y }],
        [],
        [{ centerId: 'c0', rx: r, ry: r, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 }],
        'ellipse'
      );
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'arc-3pt': {
      const [a, b, c] = points;
      const circ = circumcircleOf(a, b, c);
      if (!circ) {
        const geo = mkGeo(
          [
            { id: 'v0', x: a.x, y: a.y },
            { id: 'v1', x: c.x, y: c.y },
          ],
          [{ from: 'v0', to: 'v1' }],
          undefined,
          'polyline'
        );
        return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
      }
      const angA = Math.atan2(a.y - circ.cy, a.x - circ.cx);
      const angB = Math.atan2(b.y - circ.cy, b.x - circ.cx);
      const angC = Math.atan2(c.y - circ.cy, c.x - circ.cx);
      const { startAngle, endAngle } = orderedArcBetween(angA, angB, angC);
      const geo = mkGeo(
        [
          { id: 'c0', x: circ.cx, y: circ.cy, hideDot: true },
          { id: 'v0', x: a.x, y: a.y },
          { id: 'v1', x: b.x, y: b.y },
          { id: 'v2', x: c.x, y: c.y },
        ],
        [],
        [{ centerId: 'c0', rx: circ.r, ry: circ.r, rotation: 0, startAngle, endAngle }],
        'arc'
      );
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'midpoint': {
      const [a, b] = points;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const geo = mkGeo(
        [{ id: 'm0', x: m.x, y: m.y, label: 'M', labelOffset: { dx: 0, dy: -14 } }],
        [],
        undefined,
        'stamp'
      );
      geo.showVertexDots = true;
      return { elements: [geo], labelCountUsed: 1 };
    }

    case 'divide-segment': {
      const [a, b] = points;
      const n = Math.max(2, Math.min(12, Math.round(Number(paramValue) || 3)));
      const verts: GeometryVertex[] = [
        { id: 'v0', x: a.x, y: a.y },
        { id: 'v1', x: b.x, y: b.y },
      ];
      for (let i = 1; i < n; i++) {
        const t = i / n;
        verts.push({
          id: `d${i}`,
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
        });
      }
      const geo = mkGeo(verts, [{ from: 'v0', to: 'v1' }], undefined, 'stamp');
      geo.showVertexDots = true;
      return {
        elements: [geo],
        toast: `Đã chia đoạn thẳng thành ${n} phần bằng nhau`,
        labelCountUsed: countLabelableVertices(geo),
      };
    }

    case 'centroid': {
      const [a, b, c] = points;
      const g = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
      const mBC = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
      const geo = mkGeo(
        [
          { id: 'a', x: a.x, y: a.y },
          { id: 'm', x: mBC.x, y: mBC.y },
          { id: 'g', x: g.x, y: g.y, label: 'G', labelOffset: { dx: 12, dy: -10 } },
        ],
        [{ from: 'a', to: 'm', dashed: true }]
      );
      geo.showVertexDots = true;
      return { elements: [geo], toast: 'Đã dựng Trọng tâm G', labelCountUsed: 2 };
    }

    case 'orthocenter': {
      const [a, b, c] = points;
      const hPt = orthocenterOf(a, b, c) ?? { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
      const footA = projectPointOnLine(a, b, c);
      const geo = mkGeo(
        [
          { id: 'a', x: a.x, y: a.y },
          { id: 'fa', x: footA.x, y: footA.y },
          { id: 'h', x: hPt.x, y: hPt.y, label: 'H', labelOffset: { dx: 12, dy: -10 } },
        ],
        [{ from: 'a', to: 'fa', dashed: true }]
      );
      geo.showVertexDots = true;
      return { elements: [geo], toast: 'Đã dựng Trực tâm H', labelCountUsed: 2 };
    }

    case 'circumcenter':
    case 'circumcircle': {
      const [a, b, c] = points;
      const circ = circumcircleOf(a, b, c);
      if (!circ) return { elements: [], toast: '3 điểm thẳng hàng — không dựng được đường tròn ngoại tiếp', labelCountUsed: 0 };
      const verts: GeometryVertex[] = [{ id: 'o', x: circ.cx, y: circ.cy, label: 'O', labelOffset: { dx: 12, dy: -10 } }];
      const arcs: GeometryArc[] =
        toolId === 'circumcircle'
          ? [{ centerId: 'o', rx: circ.r, ry: circ.r, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 }]
          : [];
      const geo = mkGeo(verts, [], arcs.length ? arcs : undefined, toolId === 'circumcircle' ? 'ellipse' : 'stamp');
      geo.showVertexDots = true;
      return {
        elements: [geo],
        toast: toolId === 'circumcircle' ? 'Đã dựng đường tròn ngoại tiếp' : 'Đã dựng Tâm ngoại tiếp O',
        labelCountUsed: 1,
      };
    }

    case 'incenter':
    case 'incircle': {
      const [a, b, c] = points;
      const inc = incircleOf(a, b, c);
      if (!inc) return { elements: [], toast: '3 điểm thẳng hàng — không dựng được đường tròn nội tiếp', labelCountUsed: 0 };
      const verts: GeometryVertex[] = [{ id: 'i', x: inc.cx, y: inc.cy, label: 'I', labelOffset: { dx: 12, dy: -10 } }];
      const arcs: GeometryArc[] =
        toolId === 'incircle'
          ? [{ centerId: 'i', rx: inc.r, ry: inc.r, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 }]
          : [];
      const geo = mkGeo(verts, [], arcs.length ? arcs : undefined, toolId === 'incircle' ? 'ellipse' : 'stamp');
      geo.showVertexDots = true;
      return {
        elements: [geo],
        toast: toolId === 'incircle' ? 'Đã dựng đường tròn nội tiếp' : 'Đã dựng Tâm nội tiếp I',
        labelCountUsed: 1,
      };
    }

    case 'perp-line':
    case 'perp-segment':
    case 'altitude':
    case 'proj-ortho':
    case 'projection': {
      const [p, a, b] = points;
      const h = projectPointOnLine(p, a, b);
      const dx = h.x - p.x;
      const dy = h.y - p.y;
      const len = Math.hypot(dx, dy);
      const dirX = len > 1 ? dx / len : 0;
      const dirY = len > 1 ? dy / len : 1;
      const farP = toolId === 'perp-line' ? { x: p.x - dirX * 80, y: p.y - dirY * 80 } : p;
      const farH = toolId === 'perp-line' ? { x: h.x + dirX * 80, y: h.y + dirY * 80 } : h;
      const isProjection = toolId === 'proj-ortho' || toolId === 'projection';

      const { vertices: markV, edges: markE } = buildRightAngleMark(h, p, b);
      const geo = mkGeo(
        [
          { id: 'p0', x: farP.x, y: farP.y, hideDot: toolId === 'perp-line' },
          { id: 'h0', x: h.x, y: h.y, label: 'H', labelOffset: { dx: 10, dy: 14 } },
          ...(toolId === 'perp-line' ? [{ id: 'h1', x: farH.x, y: farH.y, hideDot: true }] : []),
          ...markV,
        ],
        [
          { from: 'p0', to: toolId === 'perp-line' ? 'h1' : 'h0', dashed: isProjection },
          ...markE,
        ]
      );
      geo.showVertexDots = showVertexDots || isProjection;
      return { elements: [geo], labelCountUsed: 1 };
    }

    case 'parallel-line': {
      const [p, a, b] = points;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / len;
      const uy = dy / len;
      const span = Math.max(120, len * 0.75);
      const p1 = { x: p.x - ux * span, y: p.y - uy * span };
      const p2 = { x: p.x + ux * span, y: p.y + uy * span };
      const geo = mkGeo(
        [
          { id: 'v0', x: p1.x, y: p1.y, hideDot: true },
          { id: 'vp', x: p.x, y: p.y },
          { id: 'v1', x: p2.x, y: p2.y, hideDot: true },
        ],
        [{ from: 'v0', to: 'v1' }],
        undefined,
        'polyline'
      );
      return { elements: [geo], labelCountUsed: 1 };
    }

    case 'median': {
      const [a, b, c] = points;
      const m = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
      const geo = mkGeo(
        [
          { id: 'a', x: a.x, y: a.y },
          { id: 'm', x: m.x, y: m.y, label: 'M', labelOffset: { dx: 0, dy: 14 } },
        ],
        [{ from: 'a', to: 'm' }]
      );
      return { elements: [geo], labelCountUsed: 1 };
    }

    case 'perp-bisector': {
      const [a, b] = points;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const span = Math.max(90, len * 0.65);
      const top = { x: m.x + nx * span, y: m.y + ny * span };
      const bot = { x: m.x - nx * span, y: m.y - ny * span };
      const { vertices: markV, edges: markE } = buildRightAngleMark(m, top, b);
      const geo = mkGeo(
        [
          { id: 't', x: top.x, y: top.y, hideDot: true },
          { id: 'm', x: m.x, y: m.y },
          { id: 'bt', x: bot.x, y: bot.y, hideDot: true },
          ...markV,
        ],
        [{ from: 't', to: 'bt' }, ...markE]
      );
      return { elements: [geo], labelCountUsed: 1 };
    }

    case 'angle-bisector':
    case 'angle-bisector-segment': {
      const [a, b, c] = points;
      const lenBA = Math.hypot(a.x - b.x, a.y - b.y);
      const lenBC = Math.hypot(c.x - b.x, c.y - b.y);
      if (toolId === 'angle-bisector-segment' && lenBA + lenBC > 1e-4) {
        const s = lenBA / (lenBA + lenBC);
        const foot = { x: a.x + (c.x - a.x) * s, y: a.y + (c.y - a.y) * s };
        const geo = mkGeo(
          [
            { id: 'b', x: b.x, y: b.y },
            { id: 't', x: foot.x, y: foot.y, label: 'D', labelOffset: { dx: 10, dy: 14 } },
          ],
          [{ from: 'b', to: 't' }],
          undefined,
          'polyline'
        );
        return { elements: [geo], labelCountUsed: 1 };
      }
      const u1 = normalize({ x: a.x - b.x, y: a.y - b.y });
      const u2 = normalize({ x: c.x - b.x, y: c.y - b.y });
      const bis = normalize({ x: u1.x + u2.x, y: u1.y + u2.y });
      const reach = Math.max(120, Math.min(lenBA, lenBC));
      const tip = { x: b.x + bis.x * reach, y: b.y + bis.y * reach };
      const geo = mkGeo(
        [
          { id: 'b', x: b.x, y: b.y },
          { id: 't', x: tip.x, y: tip.y, hideDot: true },
        ],
        [{ from: 'b', to: 't' }],
        undefined,
        'polyline'
      );
      return { elements: [geo], labelCountUsed: 1 };
    }

    case 'intersection': {
      const [a, b, c, d] = points;
      const inter = lineLineIntersection(a, b, c, d);
      if (!inter) {
        return { elements: [], toast: 'Hai đường song song hoặc trùng nhau — không có giao điểm duy nhất', labelCountUsed: 0 };
      }
      const geo = mkGeo(
        [{ id: 'i0', x: inter.x, y: inter.y, label: 'I', labelOffset: { dx: 12, dy: -12 } }],
        []
      );
      geo.showVertexDots = true;
      return { elements: [geo], toast: 'Đã đánh dấu Giao điểm I', labelCountUsed: 1 };
    }

    case 'angle-measure':
    case 'angle-mark':
    case 'angle-double':
    case 'equal-angle-mark':
    case 'angle-double-tick':
    case 'right-angle-mark':
    case 'measure-angle': {
      const [a, b, c] = points;
      if (toolId === 'right-angle-mark') {
        const { vertices: markV, edges: markE } = buildRightAngleMark(b, a, c, 16);
        const geo = mkGeo(markV, markE);
        return { elements: [geo], labelCountUsed: 0 };
      }
      const ang1 = Math.atan2(a.y - b.y, a.x - b.x);
      const ang2 = Math.atan2(c.y - b.y, c.x - b.x);
      const { startAngle, endAngle, spanDeg } = smallestArcBetween(ang1, ang2);
      const degRounded = Math.round(spanDeg * 10) / 10;

      if (toolId === 'measure-angle') {
        const midAng = (startAngle + endAngle) / 2;
        const pos = { x: b.x + Math.cos(midAng) * 34 - 16, y: b.y + Math.sin(midAng) * 34 - 12 };
        return {
          elements: [mkLabel(`$\\alpha = ${degRounded}^\\circ$`, pos, 18)],
          labelCountUsed: 0,
        };
      }

      const baseRadius = 24;
      const arcs: GeometryArc[] = [
        { centerId: 'b', rx: baseRadius, ry: baseRadius, rotation: 0, startAngle, endAngle },
      ];
      if (toolId === 'angle-double') {
        arcs.push({ centerId: 'b', rx: 30, ry: 30, rotation: 0, startAngle, endAngle });
      }
      const midAng = (startAngle + endAngle) / 2;
      const tickVerts: GeometryVertex[] = [];
      const tickEdges: GeometryEdge[] = [];
      const addAngleTick = (theta: number, idx: number) => {
        const rIn = baseRadius - 4.5;
        const rOut = baseRadius + 4.5;
        tickVerts.push(
          { id: `at${idx}a`, x: b.x + Math.cos(theta) * rIn, y: b.y + Math.sin(theta) * rIn, hideDot: true },
          { id: `at${idx}b`, x: b.x + Math.cos(theta) * rOut, y: b.y + Math.sin(theta) * rOut, hideDot: true }
        );
        tickEdges.push({ from: `at${idx}a`, to: `at${idx}b` });
      };
      if (toolId === 'equal-angle-mark') {
        addAngleTick(midAng, 0);
      } else if (toolId === 'angle-double-tick') {
        const spread = Math.min(0.14, Math.max(0.05, Math.abs(endAngle - startAngle) * 0.18));
        addAngleTick(midAng - spread, 0);
        addAngleTick(midAng + spread, 1);
      }

      const labelPos = {
        dx: Math.cos(midAng) * 40,
        dy: Math.sin(midAng) * 40,
      };
      const geo = mkGeo(
        [
          {
            id: 'b',
            x: b.x,
            y: b.y,
            hideDot: true,
            label: toolId === 'angle-measure' ? `${degRounded}°` : undefined,
            labelOffset: toolId === 'angle-measure' ? labelPos : undefined,
          },
          ...tickVerts,
        ],
        tickEdges,
        arcs,
        'arc'
      );
      return { elements: [geo], labelCountUsed: 0 };
    }

    case 'equal-segment-mark': {
      const [a, b] = points;
      const count = Math.max(1, Math.min(3, Math.round(Number(paramValue) || 1)));
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const u = normalize({ x: b.x - a.x, y: b.y - a.y });
      const n = { x: -u.y, y: u.x };
      const verts: GeometryVertex[] = [];
      const edges: GeometryEdge[] = [];
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 5;
        const cx = mid.x + u.x * offset;
        const cy = mid.y + u.y * offset;
        verts.push(
          { id: `t${i}a`, x: cx - n.x * 6, y: cy - n.y * 6, hideDot: true },
          { id: `t${i}b`, x: cx + n.x * 6, y: cy + n.y * 6, hideDot: true }
        );
        edges.push({ from: `t${i}a`, to: `t${i}b` });
      }
      const geo = mkGeo(verts, edges);
      return { elements: [geo], labelCountUsed: 0 };
    }

    case 'check-relation': {
      const [a, b, c, d] = points;
      const v1 = { x: b.x - a.x, y: b.y - a.y };
      const v2 = { x: d.x - c.x, y: d.y - c.y };
      const l1 = Math.hypot(v1.x, v1.y);
      const l2 = Math.hypot(v2.x, v2.y);
      const dot = Math.abs(v1.x * v2.x + v1.y * v2.y) / Math.max(1e-6, l1 * l2);
      const rels: string[] = [];
      if (Math.abs(l1 - l2) <= 4) rels.push('Độ dài bằng nhau');
      if (dot < 0.05) rels.push('Vuông góc (⊥)');
      else if (dot > 0.996) rels.push('Song song / Cùng phương (//)');
      const msg =
        rels.length > 0
          ? `Quan hệ: ${rels.join(' • ')}`
          : `Độ dài: ${Math.round(l1)}px & ${Math.round(l2)}px`;
      return { elements: [], toast: msg, labelCountUsed: 0 };
    }

    case 'reflect-axis': {
      const [p, a, b] = points;
      const h = projectPointOnLine(p, a, b);
      const pPrime = { x: 2 * h.x - p.x, y: 2 * h.y - p.y };
      const geo = mkGeo(
        [
          { id: 'p', x: p.x, y: p.y },
          { id: 'pp', x: pPrime.x, y: pPrime.y, label: "P'", labelOffset: { dx: 12, dy: -12 } },
        ],
        [{ from: 'p', to: 'pp', dashed: true }]
      );
      geo.showVertexDots = true;
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'reflect-center': {
      const [p, o] = points;
      const pPrime = { x: 2 * o.x - p.x, y: 2 * o.y - p.y };
      const geo = mkGeo(
        [
          { id: 'p', x: p.x, y: p.y },
          { id: 'pp', x: pPrime.x, y: pPrime.y, label: "P'", labelOffset: { dx: 12, dy: -12 } },
        ],
        [{ from: 'p', to: 'pp', dashed: true }]
      );
      geo.showVertexDots = true;
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'proj-parallel': {
      const [p, a, b, c, d] = points;
      const dirEnd = { x: p.x + (d.x - c.x), y: p.y + (d.y - c.y) };
      const proj = lineLineIntersection(p, dirEnd, a, b);
      if (!proj) return { elements: [], toast: 'Phương chiếu song song với đường nhận chiếu', labelCountUsed: 0 };
      const geo = mkGeo(
        [
          { id: 'p', x: p.x, y: p.y },
          { id: 'pp', x: proj.x, y: proj.y, label: "P'", labelOffset: { dx: 12, dy: 12 } },
        ],
        [{ from: 'p', to: 'pp', dashed: true }]
      );
      geo.showVertexDots = true;
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'translate-vec': {
      const [p, a, b] = points;
      const pPrime = { x: p.x + (b.x - a.x), y: p.y + (b.y - a.y) };
      const geo = mkGeo(
        [
          { id: 'p', x: p.x, y: p.y },
          { id: 'pp', x: pPrime.x, y: pPrime.y, label: "P'", labelOffset: { dx: 12, dy: -12 } },
        ],
        [{ from: 'p', to: 'pp', arrowEnd: true, dashed: true }]
      );
      geo.showVertexDots = true;
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'rotate-pt': {
      const [p, o] = points;
      const deg = parseMathNumber(paramValue, 60);
      const rad = -(deg * Math.PI) / 180;
      const dx = p.x - o.x;
      const dy = p.y - o.y;
      const pPrime = {
        x: o.x + dx * Math.cos(rad) - dy * Math.sin(rad),
        y: o.y + dx * Math.sin(rad) + dy * Math.cos(rad),
      };
      const geo = mkGeo(
        [
          { id: 'o', x: o.x, y: o.y },
          { id: 'p', x: p.x, y: p.y },
          { id: 'pp', x: pPrime.x, y: pPrime.y, label: "P'", labelOffset: { dx: 12, dy: -12 } },
        ],
        [
          { from: 'o', to: 'p', dashed: true },
          { from: 'o', to: 'pp', dashed: true },
        ]
      );
      geo.showVertexDots = true;
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'homothety-pt': {
      const [p, o] = points;
      const k = parseMathNumber(paramValue, 2);
      const pPrime = { x: o.x + k * (p.x - o.x), y: o.y + k * (p.y - o.y) };
      const geo = mkGeo(
        [{ id: 'pp', x: pPrime.x, y: pPrime.y, label: "P'", labelOffset: { dx: 12, dy: -12 } }],
        [],
        undefined,
        'stamp'
      );
      geo.showVertexDots = true;
      return {
        elements: [geo],
        toast: `Đã dựng ảnh vị tự tỉ số k = ${k}`,
        labelCountUsed: 1,
      };
    }

    case 'slider-var': {
      const p = points[0];
      const txt = (paramValue || 'a = 1.0').trim();
      const geo = mkGeo(
        [
          { id: 'l', x: p.x - 70, y: p.y },
          { id: 'k', x: p.x, y: p.y },
          { id: 'r', x: p.x + 70, y: p.y },
        ],
        [{ from: 'l', to: 'r' }]
      );
      geo.showVertexDots = true;
      return {
        elements: [geo, mkLabel(`$${txt}$`, { x: p.x - 36, y: p.y - 34 }, 17)],
        labelCountUsed: 0,
      };
    }

    case 'measure-length': {
      const [a, b] = points;
      const lenPx = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
      const cm = Math.round((lenPx / 50) * 10) / 10;
      const mid = { x: (a.x + b.x) / 2 - 20, y: (a.y + b.y) / 2 - 26 };
      return { elements: [mkLabel(`$d = ${cm}\\text{ cm}$`, mid, 18)], labelCountUsed: 0 };
    }

    case 'fixed-segment': {
      const [a, bDir] = points;
      const len = Math.max(12, parseMathNumber(paramValue, 160));
      const u = normalize({ x: bDir.x - a.x, y: bDir.y - a.y });
      const b = { x: a.x + u.x * len, y: a.y + u.y * len };
      const geo = mkGeo(
        [
          { id: 'v0', x: a.x, y: a.y },
          { id: 'v1', x: b.x, y: b.y },
        ],
        [{ from: 'v0', to: 'v1' }],
        undefined,
        'polyline'
      );
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'fixed-angle': {
      const [a, b] = points;
      const deg = parseMathNumber(paramValue, 45);
      const baseAng = Math.atan2(a.y - b.y, a.x - b.x);
      const len = Math.max(80, Math.hypot(a.x - b.x, a.y - b.y));
      const rad = baseAng - (deg * Math.PI) / 180;
      const c = { x: b.x + Math.cos(rad) * len, y: b.y + Math.sin(rad) * len };
      const geo = mkGeo(
        [
          { id: 'a', x: a.x, y: a.y },
          { id: 'b', x: b.x, y: b.y },
          { id: 'c', x: c.x, y: c.y },
        ],
        [
          { from: 'b', to: 'a' },
          { from: 'b', to: 'c' },
        ],
        [
          {
            centerId: 'b',
            rx: 22,
            ry: 22,
            rotation: 0,
            startAngle: Math.min(baseAng, rad),
            endAngle: Math.max(baseAng, rad),
          },
        ]
      );
      return { elements: [geo], labelCountUsed: 3 };
    }

    case 'expr-number': {
      const p = points[0];
      const expr = (paramValue || 'sqrt(2) + 1').trim();
      let valText = expr;
      try {
        const evaluated = evaluate(expr);
        const num = typeof evaluated === 'number' ? Math.round(evaluated * 1000) / 1000 : String(evaluated);
        valText = `${expr} = ${num}`;
      } catch {
        valText = expr;
      }
      return { elements: [mkLabel(`$${valText}$`, p, 20)], labelCountUsed: 0 };
    }

    case 'text-with-number': {
      const p = points[0];
      return { elements: [mkLabel(paramValue || 'Giá trị = 1', p, 20)], labelCountUsed: 0 };
    }

    case 'toggle-visibility': {
      const p = points[0];
      const geo = mkGeo(
        [
          { id: 'v0', x: p.x, y: p.y, hideDot: true },
          { id: 'v1', x: p.x + 18, y: p.y, hideDot: true },
          { id: 'v2', x: p.x + 18, y: p.y + 18, hideDot: true },
          { id: 'v3', x: p.x, y: p.y + 18, hideDot: true },
          { id: 'c0', x: p.x + 4, y: p.y + 9, hideDot: true },
          { id: 'c1', x: p.x + 8, y: p.y + 13, hideDot: true },
          { id: 'c2', x: p.x + 14, y: p.y + 5, hideDot: true },
        ],
        [
          { from: 'v0', to: 'v1' },
          { from: 'v1', to: 'v2' },
          { from: 'v2', to: 'v3' },
          { from: 'v3', to: 'v0' },
          { from: 'c0', to: 'c1' },
          { from: 'c1', to: 'c2' },
        ]
      );
      return {
        elements: [geo, mkLabel('Ẩn / Hiện', { x: p.x + 26, y: p.y - 3 }, 16)],
        labelCountUsed: 0,
      };
    }

    case 'proj-point-plane':
    case 'intersect-line-plane': {
      const s = points[0];
      const pPlane = points.slice(points.length - 3);
      const cx = (pPlane[0].x + pPlane[1].x + pPlane[2].x) / 3;
      const cy = (pPlane[0].y + pPlane[1].y + pPlane[2].y) / 3;
      const foot = toolId === 'proj-point-plane' ? { x: s.x, y: cy } : { x: cx, y: cy };
      const geo = mkGeo(
        [
          { id: 's', x: s.x, y: s.y },
          { id: 'h', x: foot.x, y: foot.y, label: toolId === 'proj-point-plane' ? 'H' : 'I', labelOffset: { dx: 12, dy: 12 } },
        ],
        [{ from: 's', to: 'h', dashed: true }]
      );
      geo.showVertexDots = true;
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'cross-section-3pt': {
      const [a, b, c] = points;
      const geo = mkGeo(
        [
          { id: 'v0', x: a.x, y: a.y },
          { id: 'v1', x: b.x, y: b.y },
          { id: 'v2', x: c.x, y: c.y },
        ],
        [
          { from: 'v0', to: 'v1' },
          { from: 'v1', to: 'v2' },
          { from: 'v2', to: 'v0', dashed: autoHiddenDashed },
        ],
        undefined,
        'polygon',
        'rgba(56, 189, 248, 0.16)'
      );
      return { elements: [geo], toast: 'Đã dựng thiết diện qua 3 điểm', labelCountUsed: 3 };
    }

    case 'geodesic-solid': {
      const [a, m, b] = points;
      const geo = mkGeo(
        [
          { id: 'a', x: a.x, y: a.y },
          { id: 'm', x: m.x, y: m.y },
          { id: 'b', x: b.x, y: b.y },
        ],
        [
          { from: 'a', to: 'm' },
          { from: 'm', to: 'b', dashed: autoHiddenDashed },
        ],
        undefined,
        'polyline'
      );
      return { elements: [geo], labelCountUsed: 3 };
    }

    case 'helix-solid': {
      const [bot, top] = points;
      const turns = Math.max(1, Math.min(8, Math.round(Number(paramValue) || 3)));
      const samples = turns * 18;
      const r = Math.max(24, Math.hypot(top.x - bot.x, top.y - bot.y) * 0.25);
      const verts: GeometryVertex[] = [];
      const edges: GeometryEdge[] = [];
      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const ang = t * turns * Math.PI * 2;
        const px = bot.x + (top.x - bot.x) * t + Math.cos(ang) * r;
        const py = bot.y + (top.y - bot.y) * t + Math.sin(ang) * r * 0.28;
        verts.push({ id: `h${i}`, x: px, y: py, hideDot: i !== 0 && i !== samples });
        if (i > 0) {
          edges.push({
            from: `h${i - 1}`,
            to: `h${i}`,
            dashed: autoHiddenDashed && Math.sin(ang) < 0,
          });
        }
      }
      const geo = mkGeo(verts, edges, undefined, 'polyline');
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'cube-on-edge': {
      const [a, b] = points;
      const side = Math.max(30, Math.hypot(b.x - a.x, b.y - a.y));
      const minX = Math.min(a.x, b.x);
      const maxY = Math.max(a.y, b.y);
      const geo = buildBasicShapeGeometry(
        'solid-cube',
        { x: minX, y: maxY - side },
        { x: minX + side, y: maxY },
        color,
        strokeWidth,
        zIndex,
        false,
        false,
        { showVertexDots, autoHiddenDashed, autoLabelStartIndex: effectiveAutoLabelIndex }
      );
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'tetra-on-edge': {
      const [a, b] = points;
      const side = Math.max(36, Math.hypot(b.x - a.x, b.y - a.y));
      const minX = Math.min(a.x, b.x);
      const maxY = Math.max(a.y, b.y);
      const geo = buildBasicShapeGeometry(
        'solid-pyramid-tri',
        { x: minX, y: maxY - side },
        { x: minX + side, y: maxY },
        color,
        strokeWidth,
        zIndex,
        false,
        false,
        { showVertexDots, autoHiddenDashed, autoLabelStartIndex: effectiveAutoLabelIndex }
      );
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'prism-on-base': {
      const [a, b, c] = points;
      const h = Math.max(40, Number(paramValue) || 160);
      const verts: GeometryVertex[] = [
        { id: 'a1', x: a.x, y: a.y - h },
        { id: 'b1', x: b.x, y: b.y - h },
        { id: 'c1', x: c.x, y: c.y - h },
        { id: 'a', x: a.x, y: a.y },
        { id: 'b', x: b.x, y: b.y },
        { id: 'c', x: c.x, y: c.y },
      ];
      const edges: GeometryEdge[] = [
        { from: 'a1', to: 'b1' },
        { from: 'b1', to: 'c1' },
        { from: 'c1', to: 'a1' },
        { from: 'a1', to: 'a' },
        { from: 'b1', to: 'b' },
        { from: 'c1', to: 'c' },
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'c', to: 'a', dashed: autoHiddenDashed },
      ];
      const geo = mkGeo(verts, edges);
      return { elements: [geo], labelCountUsed: 6 };
    }

    case 'pyramid-on-base': {
      const [s, a, b, c] = points;
      const geo = mkGeo(
        [
          { id: 's', x: s.x, y: s.y },
          { id: 'a', x: a.x, y: a.y },
          { id: 'b', x: b.x, y: b.y },
          { id: 'c', x: c.x, y: c.y },
        ],
        [
          { from: 's', to: 'a' },
          { from: 's', to: 'b' },
          { from: 's', to: 'c' },
          { from: 'a', to: 'b' },
          { from: 'b', to: 'c' },
          { from: 'a', to: 'c', dashed: autoHiddenDashed },
        ]
      );
      return { elements: [geo], labelCountUsed: 4 };
    }

    case 'tangent-circle': {
      const [p, o, rPt] = points;
      const r = Math.max(8, Math.hypot(rPt.x - o.x, rPt.y - o.y));
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      if (d <= r + 1) {
        return { elements: [], toast: 'Điểm P phải nằm ngoài đường tròn để kẻ tiếp tuyến', labelCountUsed: 0 };
      }
      const baseAng = Math.atan2(p.y - o.y, p.x - o.x);
      const offsetAng = Math.acos(r / d);
      const t1 = { x: o.x + Math.cos(baseAng + offsetAng) * r, y: o.y + Math.sin(baseAng + offsetAng) * r };
      const t2 = { x: o.x + Math.cos(baseAng - offsetAng) * r, y: o.y + Math.sin(baseAng - offsetAng) * r };
      const geo = mkGeo(
        [
          { id: 'p', x: p.x, y: p.y },
          { id: 't1', x: t1.x, y: t1.y },
          { id: 't2', x: t2.x, y: t2.y },
        ],
        [
          { from: 'p', to: 't1' },
          { from: 'p', to: 't2' },
        ]
      );
      geo.showVertexDots = true;
      return { elements: [geo], toast: 'Đã dựng 2 tiếp tuyến từ P tới đường tròn', labelCountUsed: 3 };
    }

    case 'common-tangent-2circles': {
      const [o1, r1Pt, o2, r2Pt] = points;
      const r1 = Math.max(6, Math.hypot(r1Pt.x - o1.x, r1Pt.y - o1.y));
      const r2 = Math.max(6, Math.hypot(r2Pt.x - o2.x, r2Pt.y - o2.y));
      const d = Math.hypot(o2.x - o1.x, o2.y - o1.y);
      if (d <= Math.abs(r1 - r2) + 1) {
        return { elements: [], toast: 'Hai đường tròn lồng nhau — không có tiếp tuyến chung ngoài', labelCountUsed: 0 };
      }
      const baseAng = Math.atan2(o2.y - o1.y, o2.x - o1.x);
      const alpha = Math.acos((r1 - r2) / d);
      const a1 = { x: o1.x + Math.cos(baseAng + alpha) * r1, y: o1.y + Math.sin(baseAng + alpha) * r1 };
      const b1 = { x: o2.x + Math.cos(baseAng + alpha) * r2, y: o2.y + Math.sin(baseAng + alpha) * r2 };
      const a2 = { x: o1.x + Math.cos(baseAng - alpha) * r1, y: o1.y + Math.sin(baseAng - alpha) * r1 };
      const b2 = { x: o2.x + Math.cos(baseAng - alpha) * r2, y: o2.y + Math.sin(baseAng - alpha) * r2 };
      const geo = mkGeo(
        [
          { id: 'a1', x: a1.x, y: a1.y },
          { id: 'b1', x: b1.x, y: b1.y },
          { id: 'a2', x: a2.x, y: a2.y },
          { id: 'b2', x: b2.x, y: b2.y },
        ],
        [
          { from: 'a1', to: 'b1' },
          { from: 'a2', to: 'b2' },
        ]
      );
      return { elements: [geo], toast: 'Đã dựng tiếp tuyến chung hai đường tròn', labelCountUsed: 4 };
    }

    case 'point-on-object':
    case 'attach-detach-point': {
      const click = points[0];
      const snappedPt = findNearestObjectAnchor(click, existingElements) ?? click;
      const geo = mkGeo([{ id: 'p0', x: snappedPt.x, y: snappedPt.y }], [], undefined, 'stamp');
      geo.showVertexDots = true;
      return {
        elements: [geo],
        toast:
          toolId === 'point-on-object'
            ? 'Đã gắn điểm lên đối tượng'
            : 'Đã dán/tách điểm',
        labelCountUsed: countLabelableVertices(geo),
      };
    }

    case 'complex-number': {
      const p = points[0];
      const re = Math.round((p.x / 32) * 10) / 10;
      const im = Math.round((-p.y / 32) * 10) / 10;
      const sign = im >= 0 ? '+' : '-';
      const text = `z = ${re.toFixed(1)} ${sign} ${Math.abs(im).toFixed(1)}i`;
      const geo = mkGeo(
        [{ id: 'p0', x: p.x, y: p.y, label: text, labelOffset: { dx: 10, dy: -12 } }],
        [],
        undefined,
        'stamp'
      );
      geo.showVertexDots = true;
      return { elements: [geo], toast: `Số phức ${text}`, labelCountUsed: 1 };
    }

    case 'extremum':
    case 'roots': {
      const click = points[0];
      const graph = findEnclosingFunctionGraph(click, existingElements);
      if (graph && graph.data.functions.length > 0) {
        const compiled = compileFunctionExpression(graph.data.functions[0].expression).fn;
        if (compiled) {
          const { xMin, xMax, yMin, yMax } = graph.data;
          const spanX = Math.max(1e-3, xMax - xMin);
          const spanY = Math.max(1e-3, yMax - yMin);
          const toWorld = (mx: number, my: number): Point => ({
            x: graph.x + ((mx - xMin) / spanX) * graph.width,
            y: graph.y + graph.height - ((my - yMin) / spanY) * graph.height,
          });
          const samples = 240;
          const step = spanX / samples;
          const found: { pt: Point; label: string }[] = [];
          const vals: { mx: number; my: number }[] = [];
          for (let i = 0; i <= samples; i++) {
            const mx = xMin + i * step;
            try {
              const my = Number(compiled.evaluate({ x: mx, e: Math.E, pi: Math.PI }));
              if (Number.isFinite(my)) vals.push({ mx, my });
            } catch {
              // ignore holes
            }
          }
          if (toolId === 'roots') {
            for (let i = 1; i < vals.length; i++) {
              const a = vals[i - 1];
              const b = vals[i];
              if ((a.my <= 0 && b.my >= 0) || (a.my >= 0 && b.my <= 0)) {
                if (Math.abs(a.my - b.my) < spanY * 2) {
                  const t = Math.abs(b.my - a.my) < 1e-9 ? 0.5 : -a.my / (b.my - a.my);
                  const rx = a.mx + t * (b.mx - a.mx);
                  if (yMin <= 0 && yMax >= 0) {
                    found.push({
                      pt: toWorld(rx, 0),
                      label: `(${rx.toFixed(2)}; 0)`,
                    });
                  }
                }
              }
            }
          } else {
            for (let i = 1; i < vals.length - 1; i++) {
              const prev = vals[i - 1];
              const cur = vals[i];
              const next = vals[i + 1];
              const isMax = cur.my > prev.my && cur.my > next.my;
              const isMin = cur.my < prev.my && cur.my < next.my;
              if ((isMax || isMin) && cur.my >= yMin && cur.my <= yMax) {
                found.push({
                  pt: toWorld(cur.mx, cur.my),
                  label: `(${cur.mx.toFixed(2)}; ${cur.my.toFixed(2)})`,
                });
              }
            }
          }
          if (found.length > 0) {
            const verts: GeometryVertex[] = found.slice(0, 8).map((item, idx) => ({
              id: `gf_${idx}`,
              x: item.pt.x,
              y: item.pt.y,
              label: item.label,
              labelOffset: { dx: 8, dy: -12 },
            }));
            const geo = mkGeo(verts, [], undefined, 'stamp');
            geo.showVertexDots = true;
            return {
              elements: [geo],
              toast:
                toolId === 'roots'
                  ? `Tìm thấy ${verts.length} nghiệm giao trục Ox`
                  : `Tìm thấy ${verts.length} điểm cực trị`,
              labelCountUsed: 0,
            };
          }
        }
      }
      const geo = mkGeo([{ id: 'p0', x: click.x, y: click.y }], [], undefined, 'stamp');
      geo.showVertexDots = true;
      return {
        elements: [geo],
        toast: toolId === 'roots' ? 'Đã đánh dấu nghiệm' : 'Đã đánh dấu điểm cực trị',
        labelCountUsed: countLabelableVertices(geo),
      };
    }

    case 'polyline-pts': {
      const verts: GeometryVertex[] = points.map((p, i) => ({ id: `v${i}`, x: p.x, y: p.y }));
      const edges: GeometryEdge[] = points.slice(0, -1).map((_, i) => ({
        from: `v${i}`,
        to: `v${i + 1}`,
      }));
      const geo = mkGeo(verts, edges, undefined, 'polyline');
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'vector-2pt': {
      const [a, b] = points;
      const geo = buildBasicShapeGeometry('arrow-single', a, b, color, strokeWidth, zIndex, false, dashed, {
        showVertexDots,
        autoHiddenDashed,
      });
      geo.vertices = applyLabels(geo.vertices, effectiveAutoLabelIndex, existingLabeledPoints, usedLabels);
      geo.bbox = recomputeElementBBox(geo);
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'vector-from-pt': {
      const [p, a, b] = points;
      const endPt = { x: p.x + (b.x - a.x), y: p.y + (b.y - a.y) };
      const geo = buildBasicShapeGeometry('arrow-single', p, endPt, color, strokeWidth, zIndex, false, dashed, {
        showVertexDots,
        autoHiddenDashed,
      });
      geo.vertices = applyLabels(geo.vertices, effectiveAutoLabelIndex, existingLabeledPoints, usedLabels);
      geo.bbox = recomputeElementBBox(geo);
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'polar-diameter': {
      const [p, o, rPt] = points;
      const r = Math.max(8, Math.hypot(rPt.x - o.x, rPt.y - o.y));
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      const u = d > 1 ? normalize({ x: p.x - o.x, y: p.y - o.y }) : { x: 1, y: 0 };
      const perp = { x: -u.y, y: u.x };
      const invDist = d > 1 ? (r * r) / d : 0;
      const foot = { x: o.x + u.x * invDist, y: o.y + u.y * invDist };
      const ext = Math.max(140, r * 1.6);
      const e1 = { x: foot.x - perp.x * ext, y: foot.y - perp.y * ext };
      const e2 = { x: foot.x + perp.x * ext, y: foot.y + perp.y * ext };
      const geo = mkGeo(
        [
          { id: 'd0', x: e1.x, y: e1.y, hideDot: true },
          { id: 'd1', x: e2.x, y: e2.y, hideDot: true },
        ],
        [{ from: 'd0', to: 'd1' }],
        undefined,
        'polyline'
      );
      return { elements: [geo], toast: 'Đã dựng đường đối cực / đường kính', labelCountUsed: 0 };
    }

    case 'best-fit-line': {
      const n = points.length;
      if (n < 2) return { elements: [], labelCountUsed: 0 };
      let sx = 0;
      let sy = 0;
      let minX = Infinity;
      let maxX = -Infinity;
      for (const p of points) {
        sx += p.x;
        sy += p.y;
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
      }
      const mx = sx / n;
      const my = sy / n;
      let num = 0;
      let den = 0;
      for (const p of points) {
        num += (p.x - mx) * (p.y - my);
        den += (p.x - mx) * (p.x - mx);
      }
      let pStart: Point;
      let pEnd: Point;
      if (den < 1e-4) {
        const ys = points.map((p) => p.y);
        pStart = { x: mx, y: Math.min(...ys) - 36 };
        pEnd = { x: mx, y: Math.max(...ys) + 36 };
      } else {
        const slope = num / den;
        const pad = Math.max(40, (maxX - minX) * 0.25);
        pStart = { x: minX - pad, y: my + slope * (minX - pad - mx) };
        pEnd = { x: maxX + pad, y: my + slope * (maxX + pad - mx) };
      }
      const lineGeo = mkGeo(
        [
          { id: 'r0', x: pStart.x, y: pStart.y, hideDot: true },
          { id: 'r1', x: pEnd.x, y: pEnd.y, hideDot: true },
          ...points.map((pt, i) => ({ id: `sp${i}`, x: pt.x, y: pt.y })),
        ],
        [{ from: 'r0', to: 'r1' }],
        undefined,
        'polyline'
      );
      lineGeo.showVertexDots = true;
      return { elements: [lineGeo], toast: 'Đã dựng đường thẳng hồi quy', labelCountUsed: countLabelableVertices(lineGeo) };
    }

    case 'locus': {
      if (points.length < 3) return { elements: [], labelCountUsed: 0 };
      const smoothPts = sampleSmoothSpline(points, 12);
      const verts: GeometryVertex[] = smoothPts.map((pt, idx) => ({
        id: `lc${idx}`,
        x: pt.x,
        y: pt.y,
        hideDot: idx > 0 && idx < smoothPts.length - 1,
      }));
      const edges: GeometryEdge[] = smoothPts.slice(0, -1).map((_, idx) => ({
        from: `lc${idx}`,
        to: `lc${idx + 1}`,
      }));
      const geo = mkGeo(verts, edges, undefined, 'polyline');
      return { elements: [geo], toast: 'Đã dựng đường quỹ tích', labelCountUsed: countLabelableVertices(geo) };
    }

    case 'regular-polygon': {
      const [a, b] = points;
      const sides = Math.max(3, Math.min(16, Math.round(Number(paramValue) || 5)));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const sideLen = Math.max(10, Math.hypot(dx, dy));
      const baseAng = Math.atan2(dy, dx);
      const extTurn = (Math.PI * 2) / sides;
      const pts: Point[] = [{ x: a.x, y: a.y }];
      let cx = a.x;
      let cy = a.y;
      let ang = baseAng;
      for (let i = 1; i < sides; i++) {
        cx += Math.cos(ang) * sideLen;
        cy += Math.sin(ang) * sideLen;
        pts.push({ x: cx, y: cy });
        ang -= extTurn;
      }
      const verts: GeometryVertex[] = pts.map((p, i) => ({ id: `rv${i}`, x: p.x, y: p.y }));
      const edges: GeometryEdge[] = pts.map((_, i) => ({
        from: `rv${i}`,
        to: `rv${(i + 1) % sides}`,
      }));
      const geo = mkGeo(verts, edges, undefined, 'polygon');
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'vector-polygon': {
      const verts: GeometryVertex[] = points.map((p, i) => ({ id: `vp${i}`, x: p.x, y: p.y }));
      const edges: GeometryEdge[] = points.map((_, i) => ({
        from: `vp${i}`,
        to: `vp${(i + 1) % points.length}`,
      }));
      const geo = mkGeo(verts, edges, undefined, 'polygon', color);
      return { elements: [geo], labelCountUsed: countLabelableVertices(geo) };
    }

    case 'compass': {
      const [a, b, o] = points;
      const r = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y));
      const geo = mkGeo(
        [{ id: 'c0', x: o.x, y: o.y }],
        [],
        [{ centerId: 'c0', rx: r, ry: r, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 }],
        'ellipse'
      );
      return { elements: [geo], toast: `Đường tròn compa (R = ${Math.round(r)} px)`, labelCountUsed: 1 };
    }

    case 'semicircle': {
      const [a, b] = points;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const r = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y) / 2);
      const angA = Math.atan2(a.y - mid.y, a.x - mid.x);
      const geo = mkGeo(
        [
          { id: 'c0', x: mid.x, y: mid.y, hideDot: true },
          { id: 'p0', x: a.x, y: a.y },
          { id: 'p1', x: b.x, y: b.y },
        ],
        [],
        [{ centerId: 'c0', rx: r, ry: r, rotation: 0, startAngle: angA, endAngle: angA + Math.PI }],
        'arc'
      );
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'circumcircle-arc': {
      const [o, a, b] = points;
      const r = Math.max(8, Math.hypot(a.x - o.x, a.y - o.y));
      const angA = Math.atan2(a.y - o.y, a.x - o.x);
      const angB = Math.atan2(b.y - o.y, b.x - o.x);
      const sweep = ((angB - angA + Math.PI * 2) % (Math.PI * 2)) || Math.PI / 2;
      const bOnArc = { x: o.x + Math.cos(angB) * r, y: o.y + Math.sin(angB) * r };
      const geo = mkGeo(
        [
          { id: 'c0', x: o.x, y: o.y },
          { id: 'p0', x: a.x, y: a.y },
          { id: 'p1', x: bOnArc.x, y: bOnArc.y },
        ],
        [],
        [{ centerId: 'c0', rx: r, ry: r, rotation: 0, startAngle: angA, endAngle: angA + sweep }],
        'arc'
      );
      return { elements: [geo], labelCountUsed: 3 };
    }

    case 'sector-center-2pt': {
      const [o, a, b] = points;
      const r = Math.max(8, Math.hypot(a.x - o.x, a.y - o.y));
      const angA = Math.atan2(a.y - o.y, a.x - o.x);
      const angB = Math.atan2(b.y - o.y, b.x - o.x);
      const sweep = ((angB - angA + Math.PI * 2) % (Math.PI * 2)) || Math.PI / 2;
      const bOnArc = { x: o.x + Math.cos(angB) * r, y: o.y + Math.sin(angB) * r };
      const geo = mkGeo(
        [
          { id: 'c0', x: o.x, y: o.y },
          { id: 'p0', x: a.x, y: a.y },
          { id: 'p1', x: bOnArc.x, y: bOnArc.y },
        ],
        [
          { from: 'c0', to: 'p0' },
          { from: 'c0', to: 'p1' },
        ],
        [{ centerId: 'c0', rx: r, ry: r, rotation: 0, startAngle: angA, endAngle: angA + sweep }],
        'arc'
      );
      return { elements: [geo], labelCountUsed: 3 };
    }

    case 'sector-3pt': {
      const [a, b, c] = points;
      const cc = circumcircleOf(a, b, c);
      if (!cc) return { elements: [], toast: '3 điểm thẳng hàng', labelCountUsed: 0 };
      const angA = Math.atan2(a.y - cc.cy, a.x - cc.cx);
      const angB = Math.atan2(b.y - cc.cy, b.x - cc.cx);
      const angC = Math.atan2(c.y - cc.cy, c.x - cc.cx);
      const { startAngle, endAngle } = orderedArcBetween(angA, angB, angC);
      const geo = mkGeo(
        [
          { id: 'c0', x: cc.cx, y: cc.cy, hideDot: true },
          { id: 'p0', x: a.x, y: a.y },
          { id: 'p1', x: c.x, y: c.y },
        ],
        [
          { from: 'c0', to: 'p0' },
          { from: 'c0', to: 'p1' },
        ],
        [{ centerId: 'c0', rx: cc.r, ry: cc.r, rotation: 0, startAngle, endAngle }],
        'arc'
      );
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'ellipse': {
      const [f1, f2, p] = points;
      const center = { x: (f1.x + f2.x) / 2, y: (f1.y + f2.y) / 2 };
      const cDist = Math.hypot(f2.x - f1.x, f2.y - f1.y) / 2;
      const sumDist = Math.hypot(p.x - f1.x, p.y - f1.y) + Math.hypot(p.x - f2.x, p.y - f2.y);
      const rx = Math.max(cDist + 8, sumDist / 2);
      const ry = Math.max(8, Math.sqrt(Math.max(16, rx * rx - cDist * cDist)));
      const rot = Math.atan2(f2.y - f1.y, f2.x - f1.x);
      const geo = mkGeo(
        [
          { id: 'c0', x: center.x, y: center.y, hideDot: true },
          { id: 'f1', x: f1.x, y: f1.y },
          { id: 'f2', x: f2.x, y: f2.y },
          { id: 'p0', x: p.x, y: p.y },
        ],
        [],
        [{ centerId: 'c0', rx, ry, rotation: rot, startAngle: 0, endAngle: Math.PI * 2 }],
        'ellipse'
      );
      return { elements: [geo], labelCountUsed: 3 };
    }

    case 'hyperbola': {
      const [f1, f2, p] = points;
      const center = { x: (f1.x + f2.x) / 2, y: (f1.y + f2.y) / 2 };
      const cDist = Math.max(12, Math.hypot(f2.x - f1.x, f2.y - f1.y) / 2);
      const diffDist = Math.abs(
        Math.hypot(p.x - f1.x, p.y - f1.y) - Math.hypot(p.x - f2.x, p.y - f2.y)
      );
      const a = Math.max(8, Math.min(cDist - 4, diffDist / 2 || cDist * 0.55));
      const b = Math.max(8, Math.sqrt(Math.max(16, cDist * cDist - a * a)));
      const rot = Math.atan2(f2.y - f1.y, f2.x - f1.x);
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const verts: GeometryVertex[] = [
        { id: 'f1', x: f1.x, y: f1.y },
        { id: 'f2', x: f2.x, y: f2.y },
      ];
      const edges: GeometryEdge[] = [];
      const steps = 28;
      const tMax = 1.45;
      for (const sign of [1, -1]) {
        const prefix = sign > 0 ? 'hr' : 'hl';
        for (let i = 0; i <= steps; i++) {
          const t = -tMax + ((2 * tMax) * i) / steps;
          const lx = sign * a * Math.cosh(t);
          const ly = b * Math.sinh(t);
          verts.push({
            id: `${prefix}${i}`,
            x: center.x + lx * cosR - ly * sinR,
            y: center.y + lx * sinR + ly * cosR,
            hideDot: true,
          });
          if (i > 0) edges.push({ from: `${prefix}${i - 1}`, to: `${prefix}${i}` });
        }
      }
      const geo = mkGeo(verts, edges, undefined, 'polyline');
      return { elements: [geo], labelCountUsed: 2 };
    }

    case 'parabola': {
      const [f, d1, d2] = points;
      const foot = projectPointOnLine(f, d1, d2);
      const vertex = { x: (f.x + foot.x) / 2, y: (f.y + foot.y) / 2 };
      const focalP = Math.max(12, Math.hypot(f.x - foot.x, f.y - foot.y));
      const axisDir = normalize({ x: f.x - foot.x, y: f.y - foot.y });
      const tanDir = { x: -axisDir.y, y: axisDir.x };
      const maxSpan = Math.max(120, focalP * 3.5);
      const verts: GeometryVertex[] = [{ id: 'f0', x: f.x, y: f.y }];
      const edges: GeometryEdge[] = [];
      const steps = 36;
      for (let i = 0; i <= steps; i++) {
        const s = -maxSpan + ((2 * maxSpan) * i) / steps;
        const along = (s * s) / (2 * focalP);
        verts.push({
          id: `pb${i}`,
          x: vertex.x + axisDir.x * along + tanDir.x * s,
          y: vertex.y + axisDir.y * along + tanDir.y * s,
          hideDot: true,
        });
        if (i > 0) edges.push({ from: `pb${i - 1}`, to: `pb${i}` });
      }
      const geo = mkGeo(verts, edges, undefined, 'polyline');
      return { elements: [geo], labelCountUsed: 1 };
    }

    case 'conic-5pt': {
      const cx = points.reduce((s, pt) => s + pt.x, 0) / points.length;
      const cy = points.reduce((s, pt) => s + pt.y, 0) / points.length;
      const ordered = [...points].sort(
        (u, v) => Math.atan2(u.y - cy, u.x - cx) - Math.atan2(v.y - cy, v.x - cx)
      );
      const closedLoop = sampleSmoothSpline([...ordered, ordered[0]], 10, true);
      const verts: GeometryVertex[] = [
        ...points.map((pt, i) => ({ id: `cp${i}`, x: pt.x, y: pt.y })),
        ...closedLoop.map((pt, i) => ({ id: `cl${i}`, x: pt.x, y: pt.y, hideDot: true })),
      ];
      const edges: GeometryEdge[] = closedLoop.map((_, i) => ({
        from: `cl${i}`,
        to: `cl${(i + 1) % closedLoop.length}`,
      }));
      const geo = mkGeo(verts, edges, undefined, 'polyline');
      return { elements: [geo], labelCountUsed: 5 };
    }

    case 'measure-area': {
      if (points.length < 3) return { elements: [], labelCountUsed: 0 };
      let area2 = 0;
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        area2 += a.x * b.y - b.x * a.y;
      }
      const areaUnits = Math.abs(area2) / (2 * 32 * 32);
      const cx = points.reduce((s, pt) => s + pt.x, 0) / points.length;
      const cy = points.reduce((s, pt) => s + pt.y, 0) / points.length;
      const poly = mkGeo(
        points.map((pt, i) => ({ id: `ar${i}`, x: pt.x, y: pt.y })),
        points.map((_, i) => ({ from: `ar${i}`, to: `ar${(i + 1) % points.length}` })),
        undefined,
        'polygon',
        color
      );
      const lbl = mkLabel(`S = ${areaUnits.toFixed(2)}`, { x: cx - 35, y: cy - 12 }, 17);
      return { elements: [poly, lbl], toast: `Diện tích S = ${areaUnits.toFixed(2)}`, labelCountUsed: countLabelableVertices(poly) };
    }

    case 'slope': {
      const [a, b] = points;
      const dx = b.x - a.x;
      const dy = -(b.y - a.y); // screen Y flips math Y
      const slopeVal = Math.abs(dx) < 1e-3 ? '∞' : (dy / dx).toFixed(2);
      const stepX = dx >= 0 ? Math.min(48, Math.max(24, Math.abs(dx) * 0.4)) : -Math.min(48, Math.max(24, Math.abs(dx) * 0.4));
      const stepY = Math.abs(dx) < 1e-3 ? -32 : -(dy / dx) * stepX;
      const hPt = { x: a.x + stepX, y: a.y };
      const topPt = { x: a.x + stepX, y: a.y + stepY };
      const geo = mkGeo(
        [
          { id: 'v0', x: a.x, y: a.y },
          { id: 'v1', x: b.x, y: b.y },
          { id: 'h0', x: hPt.x, y: hPt.y, hideDot: true },
          { id: 't0', x: topPt.x, y: topPt.y, hideDot: true },
        ],
        [
          { from: 'v0', to: 'v1' },
          { from: 'v0', to: 'h0', dashed: true },
          { from: 'h0', to: 't0', dashed: true },
        ],
        undefined,
        'polyline'
      );
      const lbl = mkLabel(`k = ${slopeVal}`, { x: topPt.x + 8, y: (a.y + topPt.y) / 2 - 10 }, 16);
      return { elements: [geo, lbl], labelCountUsed: 2 };
    }

    case 'create-list': {
      const [a, b] = points;
      const mid = { x: (a.x + b.x) / 2 - 40, y: (a.y + b.y) / 2 - 14 };
      const lbl = mkLabel(
        `{ (${(a.x / 32).toFixed(1)}, ${(-a.y / 32).toFixed(1)}), (${(b.x / 32).toFixed(1)}, ${(-b.y / 32).toFixed(1)}) }`,
        mid,
        16
      );
      return { elements: [lbl], labelCountUsed: 0 };
    }

    case 'function-inspector': {
      const click = points[0];
      const graph = findEnclosingFunctionGraph(click, existingElements);
      if (graph && graph.data.functions.length > 0) {
        const spanX = Math.max(1e-3, graph.data.xMax - graph.data.xMin);
        const spanY = Math.max(1e-3, graph.data.yMax - graph.data.yMin);
        const mx = graph.data.xMin + ((click.x - graph.x) / graph.width) * spanX;
        const compiled = compileFunctionExpression(graph.data.functions[0].expression).fn;
        if (compiled) {
          try {
            const my = Number(compiled.evaluate({ x: mx, e: Math.E, pi: Math.PI }));
            if (Number.isFinite(my)) {
              const wy = graph.y + graph.height - ((my - graph.data.yMin) / spanY) * graph.height;
              const geo = mkGeo(
                [
                  {
                    id: 'fi0',
                    x: click.x,
                    y: wy,
                    label: `f(${mx.toFixed(2)}) = ${my.toFixed(2)}`,
                    labelOffset: { dx: 10, dy: -14 },
                  },
                ],
                [],
                undefined,
                'stamp'
              );
              geo.showVertexDots = true;
              return { elements: [geo], toast: `f(${mx.toFixed(2)}) = ${my.toFixed(2)}`, labelCountUsed: 0 };
            }
          } catch {
            // fallback below
          }
        }
      }
      const gx = (click.x / 32).toFixed(2);
      const gy = (-click.y / 32).toFixed(2);
      const lbl = mkLabel(`(x; y) = (${gx}; ${gy})`, { x: click.x + 8, y: click.y - 12 }, 16);
      return { elements: [lbl], labelCountUsed: 0 };
    }

    case 'reflect-circle': {
      const [p, o, rPt] = points;
      const r = Math.max(8, Math.hypot(rPt.x - o.x, rPt.y - o.y));
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      if (d < 1e-3) return { elements: [], toast: 'Điểm P không được trùng tâm O', labelCountUsed: 0 };
      const k = (r * r) / (d * d);
      const inv = { x: o.x + (p.x - o.x) * k, y: o.y + (p.y - o.y) * k };
      const geo = mkGeo(
        [
          { id: 'c0', x: o.x, y: o.y },
          { id: 'p0', x: p.x, y: p.y },
          { id: 'p1', x: inv.x, y: inv.y },
        ],
        [{ from: 'p0', to: 'p1', dashed: true }],
        [{ centerId: 'c0', rx: r, ry: r, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 }],
        'stamp'
      );
      geo.showVertexDots = true;
      return { elements: [geo], toast: 'Đã dựng ảnh nghịch đảo qua đường tròn', labelCountUsed: 3 };
    }

    case 'insert-button-geo': {
      const p = points[0];
      const text = (paramValue || 'OK').trim() || 'OK';
      const lbl = mkLabel(`[ ${text} ]`, { x: p.x - 24, y: p.y - 14 }, 17);
      return { elements: [lbl], labelCountUsed: 0 };
    }

    case 'insert-input-box': {
      const p = points[0];
      const text = (paramValue || 'a = 1').trim() || 'a = 1';
      const lbl = mkLabel(`Input: [ ${text} ]`, { x: p.x - 36, y: p.y - 14 }, 16);
      return { elements: [lbl], labelCountUsed: 0 };
    }

    case 'point-on-line': {
      const [a, b] = points;
      const k = parseMathNumber(paramValue, 0.5);
      const p = { x: a.x + k * (b.x - a.x), y: a.y + k * (b.y - a.y) };
      const geo = mkGeo(
        [{ id: 'p0', x: p.x, y: p.y }],
        [],
        undefined,
        'stamp'
      );
      geo.showVertexDots = true;
      return {
        elements: [geo],
        toast: `Đã lấy điểm thuộc đường với tỉ lệ k = ${k}`,
        labelCountUsed: countLabelableVertices(geo),
      };
    }

    case 'parallelogram-4th': {
      const [a, b, c] = points;
      const d = { x: a.x + c.x - b.x, y: a.y + c.y - b.y };
      const geo = mkGeo(
        [
          { id: 'a', x: a.x, y: a.y, hideDot: true },
          { id: 'c', x: c.x, y: c.y, hideDot: true },
          { id: 'd', x: d.x, y: d.y, label: 'D', labelOffset: { dx: 12, dy: -12 } },
        ],
        [
          { from: 'a', to: 'd', dashed: true },
          { from: 'c', to: 'd', dashed: true },
        ]
      );
      geo.showVertexDots = true;
      return {
        elements: [geo],
        toast: 'Đã dựng điểm thứ 4 của hình bình hành',
        labelCountUsed: 1,
      };
    }

    case 'bezier-control': {
      if (points.length < 2) return { elements: [], labelCountUsed: 0 };
      const first = points[0];
      const last = points[points.length - 1];
      const isClosedLoop =
        points.length >= 4 && Math.hypot(last.x - first.x, last.y - first.y) <= 2;
      const ctrlPts = isClosedLoop ? [...points.slice(0, -1), first] : points;
      const smoothPts = sampleSmoothSpline(ctrlPts, 12, isClosedLoop);
      const verts: GeometryVertex[] = smoothPts.map((pt, idx) => ({
        id: `bz${idx}`,
        x: pt.x,
        y: pt.y,
        hideDot: idx % 12 !== 0 && idx !== smoothPts.length - 1,
      }));
      const edges: GeometryEdge[] = smoothPts.slice(0, -1).map((_, idx) => ({
        from: `bz${idx}`,
        to: `bz${idx + 1}`,
      }));
      const geo = mkGeo(verts, edges, undefined, isClosedLoop ? 'polygon' : 'polyline');
      return {
        elements: [geo],
        toast: isClosedLoop ? 'Đã dựng đường cong khép kín (control)' : 'Đã dựng đường cong control',
        labelCountUsed: 0,
      };
    }

    case 'integral-region': {
      const [p1, p2] = points;
      const graph =
        findEnclosingFunctionGraph(p1, existingElements) ??
        findEnclosingFunctionGraph(p2, existingElements);
      const fillHex = color.startsWith('#') && color.length === 7 ? `${color}38` : 'rgba(59,130,246,0.22)';

      if (graph && graph.data.functions.length > 0) {
        const { xMin, xMax, yMin, yMax } = graph.data;
        const spanX = Math.max(1e-3, xMax - xMin);
        const spanY = Math.max(1e-3, yMax - yMin);
        const toMathX = (wx: number) =>
          Math.max(xMin, Math.min(xMax, xMin + ((wx - graph.x) / graph.width) * spanX));
        const toWorld = (mx: number, my: number): Point => ({
          x: graph.x + ((mx - xMin) / spanX) * graph.width,
          y: graph.y + graph.height - ((Math.max(yMin, Math.min(yMax, my)) - yMin) / spanY) * graph.height,
        });

        const ax = toMathX(p1.x);
        const bx = toMathX(p2.x);
        const lo = Math.min(ax, bx);
        const hi = Math.max(ax, bx);
        if (Math.abs(hi - lo) >= 1e-4) {
          const fn1 = compileFunctionExpression(graph.data.functions[0].expression).fn;
          const fn2 =
            graph.data.functions.length >= 2
              ? compileFunctionExpression(graph.data.functions[1].expression).fn
              : null;
          if (fn1) {
            const steps = 40;
            const topPts: Point[] = [];
            const botPts: Point[] = [];
            for (let i = 0; i <= steps; i++) {
              const mx = lo + ((hi - lo) * i) / steps;
              let y1 = 0;
              let y2 = 0;
              try {
                const v1 = Number(fn1.evaluate({ x: mx, e: Math.E, pi: Math.PI }));
                y1 = Number.isFinite(v1) ? v1 : 0;
              } catch {
                y1 = 0;
              }
              if (fn2) {
                try {
                  const v2 = Number(fn2.evaluate({ x: mx, e: Math.E, pi: Math.PI }));
                  y2 = Number.isFinite(v2) ? v2 : 0;
                } catch {
                  y2 = 0;
                }
              }
              topPts.push(toWorld(mx, y1));
              botPts.push(toWorld(mx, y2));
            }
            const polyVerts: GeometryVertex[] = [
              ...topPts.map((pt, i) => ({ id: `it${i}`, x: pt.x, y: pt.y, hideDot: true })),
              ...[...botPts].reverse().map((pt, i) => ({ id: `ib${i}`, x: pt.x, y: pt.y, hideDot: true })),
            ];
            const geo = mkGeo(
              polyVerts,
              [
                { from: 'it0', to: `ib${botPts.length - 1}`, dashed: true },
                { from: `it${topPts.length - 1}`, to: 'ib0', dashed: true },
              ],
              undefined,
              'polygon',
              fillHex
            );
            geo.showVertexDots = false;
            return {
              elements: [geo],
              toast: `Đã tô miền tích phân trên [${lo.toFixed(2)}; ${hi.toFixed(2)}]`,
              labelCountUsed: 0,
            };
          }
        }
      }

      // Fallback when clicked outside a function-graph: shade trapezoid/arch strip to lower y baseline
      const left = p1.x <= p2.x ? p1 : p2;
      const right = p1.x <= p2.x ? p2 : p1;
      const baseY = Math.max(left.y, right.y) + (Math.abs(right.y - left.y) < 8 ? 60 : 0);
      const geo = mkGeo(
        [
          { id: 'ir0', x: left.x, y: left.y, hideDot: true },
          { id: 'ir1', x: right.x, y: right.y, hideDot: true },
          { id: 'ir2', x: right.x, y: baseY, hideDot: true },
          { id: 'ir3', x: left.x, y: baseY, hideDot: true },
        ],
        [
          { from: 'ir0', to: 'ir3', dashed: true },
          { from: 'ir1', to: 'ir2', dashed: true },
          { from: 'ir3', to: 'ir2' },
        ],
        undefined,
        'polygon',
        fillHex
      );
      geo.showVertexDots = false;
      return { elements: [geo], toast: 'Đã tô miền tích phân', labelCountUsed: 0 };
    }

    default:
      return { elements: [], labelCountUsed: 0 };
  }
}

function findEnclosingFunctionGraph(pt: Point, elements: BoardElement[]) {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (
      el.type === 'function-graph' &&
      pt.x >= el.x &&
      pt.x <= el.x + el.width &&
      pt.y >= el.y &&
      pt.y <= el.y + el.height
    ) {
      return el;
    }
  }
  return null;
}

function findNearestObjectAnchor(pt: Point, elements: BoardElement[], maxDist = 42): Point | null {
  let best: Point | null = null;
  let bestDist = maxDist;
  for (const el of elements) {
    if (el.type !== 'geometry') continue;
    const vMap = new Map(el.vertices.map((v) => [v.id, v]));
    for (const edge of el.edges) {
      const a = vMap.get(edge.from);
      const b = vMap.get(edge.to);
      if (!a || !b) continue;
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((pt.x - a.x) * abx + (pt.y - a.y) * aby) / lenSq));
      const proj = { x: a.x + t * abx, y: a.y + t * aby };
      const d = Math.hypot(pt.x - proj.x, pt.y - proj.y);
      if (d < bestDist) {
        bestDist = d;
        best = proj;
      }
    }
    if (el.arcs) {
      for (const arc of el.arcs) {
        const c = vMap.get(arc.centerId);
        if (!c) continue;
        const ang = Math.atan2(pt.y - c.y, pt.x - c.x);
        const proj = { x: c.x + Math.cos(ang) * arc.rx, y: c.y + Math.sin(ang) * arc.ry };
        const d = Math.hypot(pt.x - proj.x, pt.y - proj.y);
        if (d < bestDist) {
          bestDist = d;
          best = proj;
        }
      }
    }
  }
  return best;
}

function sampleSmoothSpline(pts: Point[], segSteps = 10, closed = false): Point[] {
  if (pts.length < 2) return pts;
  const out: Point[] = [];
  const count = closed ? pts.length - 1 : pts.length - 1;
  for (let i = 0; i < count; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[Math.min(pts.length - 1, i + 1)];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < segSteps; s++) {
      const t = s / segSteps;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      out.push({ x, y });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function normalize(v: Point): Point {
  const l = Math.hypot(v.x, v.y);
  return l > 1e-6 ? { x: v.x / l, y: v.y / l } : { x: 1, y: 0 };
}

function projectPointOnLine(p: Point, a: Point, b: Point): Point {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return { ...a };
  const t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq;
  return { x: a.x + t * abx, y: a.y + t * aby };
}

function lineLineIntersection(a: Point, b: Point, c: Point, d: Point): Point | null {
  const a1 = b.y - a.y;
  const b1 = a.x - b.x;
  const c1 = a1 * a.x + b1 * a.y;
  const a2 = d.y - c.y;
  const b2 = c.x - d.x;
  const c2 = a2 * c.x + b2 * c.y;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-5) return null;
  return { x: (b2 * c1 - b1 * c2) / det, y: (a1 * c2 - a2 * c1) / det };
}

function circumcircleOf(a: Point, b: Point, c: Point): { cx: number; cy: number; r: number } | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-4) return null;
  const aSq = a.x * a.x + a.y * a.y;
  const bSq = b.x * b.x + b.y * b.y;
  const cSq = c.x * c.x + c.y * c.y;
  const cx = (aSq * (b.y - c.y) + bSq * (c.y - a.y) + cSq * (a.y - b.y)) / d;
  const cy = (aSq * (c.x - b.x) + bSq * (a.x - c.x) + cSq * (b.x - a.x)) / d;
  return { cx, cy, r: Math.hypot(a.x - cx, a.y - cy) };
}

function incircleOf(a: Point, b: Point, c: Point): { cx: number; cy: number; r: number } | null {
  const sideA = Math.hypot(b.x - c.x, b.y - c.y);
  const sideB = Math.hypot(a.x - c.x, a.y - c.y);
  const sideC = Math.hypot(a.x - b.x, a.y - b.y);
  const perim = sideA + sideB + sideC;
  if (perim < 1e-3) return null;
  const area2 = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y));
  if (area2 < 1e-3) return null;
  return {
    cx: (sideA * a.x + sideB * b.x + sideC * c.x) / perim,
    cy: (sideA * a.y + sideB * b.y + sideC * c.y) / perim,
    r: area2 / perim,
  };
}

function orthocenterOf(a: Point, b: Point, c: Point): Point | null {
  const footA = projectPointOnLine(a, b, c);
  const footB = projectPointOnLine(b, a, c);
  return lineLineIntersection(a, footA, b, footB);
}

function buildRightAngleMark(
  vertex: Point,
  ray1Target: Point,
  ray2Target: Point,
  size = 13
): { vertices: GeometryVertex[]; edges: GeometryEdge[] } {
  const u1 = normalize({ x: ray1Target.x - vertex.x, y: ray1Target.y - vertex.y });
  const u2 = normalize({ x: ray2Target.x - vertex.x, y: ray2Target.y - vertex.y });
  const p1 = { x: vertex.x + u1.x * size, y: vertex.y + u1.y * size };
  const p2 = { x: vertex.x + u1.x * size + u2.x * size, y: vertex.y + u1.y * size + u2.y * size };
  const p3 = { x: vertex.x + u2.x * size, y: vertex.y + u2.y * size };
  const idBase = Math.random().toString(36).slice(2, 6);
  return {
    vertices: [
      { id: `rm0_${idBase}`, x: p1.x, y: p1.y, hideDot: true },
      { id: `rm1_${idBase}`, x: p2.x, y: p2.y, hideDot: true },
      { id: `rm2_${idBase}`, x: p3.x, y: p3.y, hideDot: true },
    ],
    edges: [
      { from: `rm0_${idBase}`, to: `rm1_${idBase}` },
      { from: `rm1_${idBase}`, to: `rm2_${idBase}` },
    ],
  };
}

function smallestArcBetween(a1: number, a2: number): {
  startAngle: number;
  endAngle: number;
  spanDeg: number;
} {
  let diff = a2 - a1;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const startAngle = diff >= 0 ? a1 : a2;
  const endAngle = diff >= 0 ? a1 + diff : a2 - diff;
  return { startAngle, endAngle, spanDeg: (Math.abs(diff) * 180) / Math.PI };
}

function orderedArcBetween(a: number, b: number, c: number): {
  startAngle: number;
  endAngle: number;
} {
  const norm = (x: number) => ((x % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const na = norm(a);
  const nb = norm(b);
  const nc = norm(c);
  const ccwAC = (nc - na + Math.PI * 2) % (Math.PI * 2);
  const ccwAB = (nb - na + Math.PI * 2) % (Math.PI * 2);
  if (ccwAB <= ccwAC) {
    return { startAngle: na, endAngle: na + ccwAC };
  }
  const ccwCA = (na - nc + Math.PI * 2) % (Math.PI * 2);
  return { startAngle: nc, endAngle: nc + ccwCA };
}

export function parseMathNumber(raw: string | undefined, fallback: number): number {
  if (raw === undefined) return fallback;
  const trimmed = raw.trim().replace(/,/g, '.');
  if (!trimmed) return fallback;
  const direct = Number(trimmed);
  if (Number.isFinite(direct)) return direct;
  try {
    const res = evaluate(trimmed);
    const num = typeof res === 'number' ? res : Number(res);
    return Number.isFinite(num) ? num : fallback;
  } catch {
    return fallback;
  }
}

export function formatPointLabel(idx: number): string {
  const letter = String.fromCharCode(65 + (idx % 26));
  const cycle = Math.floor(idx / 26);
  return cycle === 0 ? letter : `${letter}${cycle}`;
}

export function collectExistingPointMeta(elements: BoardElement[]): {
  labeledPoints: Point[];
  usedLabels: Set<string>;
} {
  const labeledPoints: Point[] = [];
  const usedLabels = new Set<string>();
  for (const el of elements) {
    if (el.type !== 'geometry') continue;
    for (const v of el.vertices) {
      if (v.label) {
        usedLabels.add(v.label);
        labeledPoints.push({ x: v.x, y: v.y });
      }
    }
  }
  return { labeledPoints, usedLabels };
}

export function applyLabels(
  vertices: GeometryVertex[],
  startIndex?: number,
  existingLabeledPoints?: Point[],
  usedLabels?: Set<string>
): GeometryVertex[] {
  if (startIndex === undefined) return vertices;
  let idx = startIndex;
  const taken = new Set(usedLabels ?? []);
  const sumX = vertices.reduce((acc, v) => acc + v.x, 0) / Math.max(1, vertices.length);
  const sumY = vertices.reduce((acc, v) => acc + v.y, 0) / Math.max(1, vertices.length);

  return vertices.map((v) => {
    if (v.hideDot || v.label) {
      if (v.label) taken.add(v.label);
      return v;
    }
    if (
      existingLabeledPoints &&
      existingLabeledPoints.some((ep) => Math.hypot(v.x - ep.x, v.y - ep.y) <= 4)
    ) {
      return v;
    }
    let letter = formatPointLabel(idx++);
    while (taken.has(letter)) {
      letter = formatPointLabel(idx++);
    }
    taken.add(letter);

    const dx =
      vertices.length === 1
        ? 10
        : v.x < sumX - 6
          ? -12
          : v.x > sumX + 6
            ? 12
            : 0;
    const dy = vertices.length === 1 ? -13 : v.y <= sumY ? -14 : 15;
    return { ...v, label: letter, labelOffset: v.labelOffset ?? { dx, dy } };
  });
}

