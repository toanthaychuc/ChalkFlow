import type { Point } from '../../types/scene';

interface ActiveTouch {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  startTime: number;
}

export interface TouchGestureCallbacks {
  onPan: (dx: number, dy: number) => void;
  onPinchZoom: (scaleFactor: number, centerX: number, centerY: number) => void;
  onSingleTap?: (x: number, y: number) => boolean | void;
  onDoubleTap?: (x: number, y: number) => void;
  onTwoFingerTap?: () => void;
  onThreeFingerTap: () => void;
}

/**
 * Handles multi-touch gestures (1/2-finger pan, 2-finger pinch-to-zoom, 1-finger tap/double-tap, 3-finger Redo)
 * while suppressing gestures when an active Apple Pencil stroke is in progress.
 */
export class TouchGestureManager {
  private touches = new Map<number, ActiveTouch>();
  private maxTouchCountInGesture = 0;
  private maxMovementInGesture = 0;
  private gestureStartTime = 0;
  private lastCenter: Point | null = null;
  private lastDistance: number | null = null;
  private lastTapEndTime = 0;
  private lastTapPos: Point | null = null;
  private callbacks: TouchGestureCallbacks;

  constructor(callbacks: TouchGestureCallbacks) {
    this.callbacks = callbacks;
  }

  public get activeTouchCount(): number {
    return this.touches.size;
  }

  public reset(): void {
    this.touches.clear();
    this.maxTouchCountInGesture = 0;
    this.maxMovementInGesture = 0;
    this.lastCenter = null;
    this.lastDistance = null;
  }

  public handleTouchDown(pointerId: number, x: number, y: number): void {
    const now = performance.now();
    if (this.touches.size === 0) {
      this.maxTouchCountInGesture = 0;
      this.maxMovementInGesture = 0;
      this.gestureStartTime = now;
    }
    this.touches.set(pointerId, {
      id: pointerId,
      x,
      y,
      startX: x,
      startY: y,
      startTime: now,
    });
    this.maxTouchCountInGesture = Math.max(this.maxTouchCountInGesture, this.touches.size);
    if (this.maxTouchCountInGesture >= 2) {
      this.lastTapEndTime = 0;
      this.lastTapPos = null;
    }
    this.recomputeMetrics();
  }

  public handleTouchMove(pointerId: number, x: number, y: number): void {
    const existing = this.touches.get(pointerId);
    if (!existing) return;

    const prevX = existing.x;
    const prevY = existing.y;
    existing.x = x;
    existing.y = y;

    const totalMove = Math.hypot(x - existing.startX, y - existing.startY);
    if (totalMove > this.maxMovementInGesture) {
      this.maxMovementInGesture = totalMove;
    }

    if (this.touches.size === 1) {
      const dx = x - prevX;
      const dy = y - prevY;
      if (dx !== 0 || dy !== 0) {
        this.callbacks.onPan(dx, dy);
      }
      this.lastCenter = { x, y };
      this.lastDistance = null;
    } else if (this.touches.size === 2) {
      const pair = Array.from(this.touches.values());
      const center = {
        x: (pair[0].x + pair[1].x) / 2,
        y: (pair[0].y + pair[1].y) / 2,
      };
      const dist = Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y);

      if (this.lastCenter) {
        const dx = center.x - this.lastCenter.x;
        const dy = center.y - this.lastCenter.y;
        if (dx !== 0 || dy !== 0) {
          this.callbacks.onPan(dx, dy);
        }
      }

      if (this.lastDistance && this.lastDistance > 10 && dist > 10) {
        const factor = dist / this.lastDistance;
        if (Math.abs(factor - 1) > 0.002) {
          this.callbacks.onPinchZoom(factor, center.x, center.y);
        }
      }

      this.lastCenter = center;
      this.lastDistance = dist;
    }
  }

  public handleTouchUp(pointerId: number): void {
    const ended = this.touches.get(pointerId);
    this.touches.delete(pointerId);

    if (this.touches.size === 0) {
      const now = performance.now();
      const elapsed = now - this.gestureStartTime;
      const tapPt = ended ? { x: ended.x, y: ended.y } : this.lastCenter;
      if (elapsed < 300 && this.maxMovementInGesture < 16) {
        if (this.maxTouchCountInGesture === 1 && tapPt) {
          const isDoubleTap =
            this.lastTapEndTime > 0 &&
            now - this.lastTapEndTime < 340 &&
            this.lastTapPos !== null &&
            Math.hypot(tapPt.x - this.lastTapPos.x, tapPt.y - this.lastTapPos.y) < 44;
          if (isDoubleTap) {
            this.lastTapEndTime = 0;
            this.lastTapPos = null;
            this.callbacks.onDoubleTap?.(tapPt.x, tapPt.y);
          } else {
            const consumed = this.callbacks.onSingleTap?.(tapPt.x, tapPt.y);
            if (consumed) {
              this.lastTapEndTime = 0;
              this.lastTapPos = null;
            } else {
              this.lastTapEndTime = now;
              this.lastTapPos = tapPt;
            }
          }
        } else if (this.maxTouchCountInGesture === 3) {
          this.lastTapEndTime = 0;
          this.lastTapPos = null;
          this.callbacks.onThreeFingerTap();
        }
      } else {
        this.lastTapEndTime = 0;
        this.lastTapPos = null;
      }
      this.reset();
    } else {
      this.recomputeMetrics();
    }
  }

  private recomputeMetrics(): void {
    const arr = Array.from(this.touches.values());
    if (arr.length === 1) {
      this.lastCenter = { x: arr[0].x, y: arr[0].y };
      this.lastDistance = null;
    } else if (arr.length >= 2) {
      this.lastCenter = {
        x: (arr[0].x + arr[1].x) / 2,
        y: (arr[0].y + arr[1].y) / 2,
      };
      this.lastDistance = Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y);
    }
  }
}
