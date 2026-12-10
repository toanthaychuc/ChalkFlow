import { A4_PAGE_WIDTH, type BBox, type BoardSpaceMode, type CameraState, type Point } from '../../types/scene';

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4.0;

export class Camera {
  public x: number;
  public y: number;
  public zoom: number;
  public viewportWidth: number;
  public viewportHeight: number;
  public spaceMode: BoardSpaceMode;
  public leftInsetPx = 0;
  public rightInsetPx = 0;

  constructor(
    initial?: Partial<CameraState>,
    viewportWidth = 1280,
    viewportHeight = 800,
    spaceMode: BoardSpaceMode = 'a4-vertical'
  ) {
    this.x = initial?.x ?? -120;
    this.y = initial?.y ?? -40;
    this.zoom = clampZoom(initial?.zoom ?? 1);
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.spaceMode = spaceMode;
    this.clampBounds();
  }

  public setLeftInsetPx(inset: number): void {
    const next = Math.max(0, inset);
    if (this.leftInsetPx === next) return;
    this.leftInsetPx = next;
    this.clampBounds();
  }

  public setRightInsetPx(inset: number): void {
    const next = Math.max(0, inset);
    if (this.rightInsetPx === next) return;
    this.rightInsetPx = next;
    this.clampBounds();
  }

  public setViewport(width: number, height: number): void {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
    this.clampBounds();
  }

  public centerOnA4Page(): void {
    const availableW = Math.max(200, this.viewportWidth - this.leftInsetPx - this.rightInsetPx);
    const screenCenterX = this.leftInsetPx + (availableW - A4_PAGE_WIDTH * this.zoom) / 2;
    this.x = -screenCenterX / this.zoom;
    this.y = 0;
  }

  public screenToWorld(screenX: number, screenY: number): Point {
    return {
      x: this.x + screenX / this.zoom,
      y: this.y + screenY / this.zoom,
    };
  }

  public worldToScreen(worldX: number, worldY: number): Point {
    return {
      x: (worldX - this.x) * this.zoom,
      y: (worldY - this.y) * this.zoom,
    };
  }

  public panByScreenDelta(dx: number, dy: number): void {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this.clampBounds();
  }

  public zoomAtScreenPoint(newZoom: number, screenX: number, screenY: number): void {
    const clamped = clampZoom(newZoom);
    const worldBefore = this.screenToWorld(screenX, screenY);
    this.zoom = clamped;
    this.x = worldBefore.x - screenX / this.zoom;
    this.y = worldBefore.y - screenY / this.zoom;
    this.clampBounds();
  }

  public zoomByFactor(factor: number, screenX: number, screenY: number): void {
    this.zoomAtScreenPoint(this.zoom * factor, screenX, screenY);
  }

  public getVisibleWorldBBox(marginWorld = 32): BBox {
    const topLeft = this.screenToWorld(0, 0);
    const bottomRight = this.screenToWorld(this.viewportWidth, this.viewportHeight);
    return {
      minX: topLeft.x - marginWorld,
      minY: topLeft.y - marginWorld,
      maxX: bottomRight.x + marginWorld,
      maxY: bottomRight.y + marginWorld,
    };
  }

  public toState(): CameraState {
    return { x: this.x, y: this.y, zoom: this.zoom };
  }

  public applyState(state: CameraState): void {
    this.x = state.x;
    this.y = state.y;
    this.zoom = clampZoom(state.zoom);
    this.clampBounds();
  }

  public setSpaceMode(mode: BoardSpaceMode): void {
    this.spaceMode = mode;
    this.clampBounds();
  }

  private clampBounds(): void {
    if (this.spaceMode === 'a4-vertical') {
      const sheetScreenWidth = A4_PAGE_WIDTH * this.zoom;
      const availableW = Math.max(200, this.viewportWidth - this.leftInsetPx - this.rightInsetPx);
      if (sheetScreenWidth <= availableW + 0.5) {
        // Keep the A4 writing sheet centered in open space when narrower, or locked edge-to-edge when filling width
        const screenLeft = this.leftInsetPx + (availableW - sheetScreenWidth) / 2;
        this.x = -screenLeft / this.zoom;
      } else {
        // When zoomed in larger than open viewport, pan horizontally strictly within A4 bounds up to the right inset
        const minX = -this.leftInsetPx / this.zoom;
        const maxX = A4_PAGE_WIDTH - (this.viewportWidth - this.rightInsetPx) / this.zoom;
        this.x = Math.max(minX, Math.min(maxX, this.x));
      }
      // Lock top of Page 1 flush at canvas top (zero outer top margin)
      if (this.y < 0) {
        this.y = 0;
      }
    }
  }
}

export function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}
