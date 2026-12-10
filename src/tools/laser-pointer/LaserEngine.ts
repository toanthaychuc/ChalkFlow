import type { LaserColor, LaserMode } from '../../types/tools';
import type { Camera } from '../../core/viewport/Camera';

export interface LaserPoint {
  x: number;
  y: number;
  t: number; // performance.now()
}

export interface LaserStroke {
  points: LaserPoint[];
  color: LaserColor;
  endedAt: number | null;
}

const LASER_FADE_DELAY_MS = 450;
const LASER_FADE_DURATION_MS = 1350;
const LASER_TOTAL_MS = LASER_FADE_DELAY_MS + LASER_FADE_DURATION_MS;

export class LaserEngine {
  public strokes: LaserStroke[] = [];
  public color: LaserColor = '#f43f5e';
  public mode: LaserMode = 'keep';
  public currentTip: { x: number; y: number } | null = null;
  private activeStroke: LaserStroke | null = null;

  public startStroke(x: number, y: number): void {
    const now = performance.now();
    const stroke: LaserStroke = {
      points: [{ x, y, t: now }],
      color: this.color,
      endedAt: null,
    };
    this.strokes.push(stroke);
    this.activeStroke = stroke;
    this.currentTip = { x, y };
    this.prune(now);
  }

  public addPoint(x: number, y: number, minStepWorld = 1.2): void {
    const now = performance.now();
    if (!this.activeStroke) {
      this.startStroke(x, y);
      return;
    }
    const pts = this.activeStroke.points;
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(x - last.x, y - last.y) >= minStepWorld) {
      // Light 1-step spatial smoothing for ultra-silky curves
      const sx = last ? last.x * 0.25 + x * 0.75 : x;
      const sy = last ? last.y * 0.25 + y * 0.75 : y;
      pts.push({ x: sx, y: sy, t: now });
    }
    this.currentTip = { x, y };
    this.prune(now);
  }

  public endStroke(): void {
    if (this.activeStroke) {
      this.activeStroke.endedAt = performance.now();
      this.activeStroke = null;
    }
    this.currentTip = null;
  }

  public clear(): void {
    this.strokes = [];
    this.activeStroke = null;
    this.currentTip = null;
  }

  public prune(now = performance.now()): boolean {
    if (this.mode === 'keep') {
      return this.activeStroke !== null || this.currentTip !== null;
    }

    this.strokes = this.strokes.filter((s) => {
      if (s.endedAt === null) return true;
      return now - s.endedAt < LASER_TOTAL_MS;
    });
    return this.strokes.length > 0 || this.currentTip !== null;
  }

  private getStrokeOpacity(stroke: LaserStroke, now: number): number {
    if (this.mode === 'keep' || stroke.endedAt === null) return 1;
    const elapsed = now - stroke.endedAt;
    if (elapsed <= LASER_FADE_DELAY_MS) return 1;
    return Math.max(0, 1 - (elapsed - LASER_FADE_DELAY_MS) / LASER_FADE_DURATION_MS);
  }

  public render(ctx: CanvasRenderingContext2D, camera: Camera): void {
    const now = performance.now();
    this.prune(now);
    if (this.strokes.length === 0 && !this.currentTip) return;

    const invZ = 1 / camera.zoom;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const stroke of this.strokes) {
      const alpha = this.getStrokeOpacity(stroke, now);
      if (alpha <= 0.01 || stroke.points.length === 0) continue;

      const pts = stroke.points;
      const traceSmoothPath = () => {
        ctx.beginPath();
        if (pts.length === 1) {
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[0].x + 0.01 * invZ, pts[0].y + 0.01 * invZ);
          return;
        }
        ctx.moveTo(pts[0].x, pts[0].y);
        if (pts.length === 2) {
          ctx.lineTo(pts[1].x, pts[1].y);
          return;
        }
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) / 2;
          const midY = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
      };

      // 1. Soft outer neon halo (no joint overlap because drawn as a single continuous path)
      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.globalAlpha = alpha * 0.28;
      ctx.shadowColor = stroke.color;
      ctx.shadowBlur = 14 * invZ;
      ctx.lineWidth = 11 * invZ;
      traceSmoothPath();
      ctx.stroke();

      // 2. Main saturated neon body
      ctx.shadowBlur = 6 * invZ;
      ctx.globalAlpha = alpha * 0.88;
      ctx.lineWidth = 6.2 * invZ;
      traceSmoothPath();
      ctx.stroke();

      // 3. Crisp bright white laser core
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha * 0.98;
      ctx.lineWidth = 2.4 * invZ;
      traceSmoothPath();
      ctx.stroke();
      ctx.restore();
    }

    if (this.currentTip) {
      ctx.save();
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 14 * invZ;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 2.8 * invZ;
      ctx.beginPath();
      ctx.arc(this.currentTip.x, this.currentTip.y, 4.8 * invZ, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}
