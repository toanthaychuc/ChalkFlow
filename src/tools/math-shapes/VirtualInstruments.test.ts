import { describe, expect, it } from 'vitest';
import {
  buildCompassArcGeometry,
  createInitialCompass,
  createInitialProtractor,
  createInitialRuler,
  createInitialSetSquare,
  hitTestProtractor,
  hitTestRuler,
  hitTestSetSquare,
  projectPointOntoProtractor,
  projectPointOntoRulerEdge,
  projectPointOntoSetSquareEdge,
  rotateRulerAngleByWheelDelta,
  snapRulerAngle,
} from './VirtualInstruments';

describe('VirtualInstruments', () => {
  it('snaps ruler angle when close to 45 degrees', () => {
    const raw = (43.5 * Math.PI) / 180;
    const snapped = snapRulerAngle(raw);
    expect((snapped * 180) / Math.PI).toBeCloseTo(45, 4);
  });

  it('projects pen point onto nearest straightedge of ruler', () => {
    const ruler = createInitialRuler({ x: 200, y: 200 });
    ruler.visible = true;
    const proj = projectPointOntoRulerEdge(ruler, { x: 220, y: 170 }, 20);
    expect(proj).not.toBeNull();
    expect(proj!.edgeSide).toBe(-1);
    expect(proj!.projected.y).toBeCloseTo(200 - ruler.width / 2);
  });

  it('builds a full circle geometry when compass sweeps >= 345 deg', () => {
    const compass = createInitialCompass({ x: 300, y: 300 });
    compass.visible = true;
    compass.radius = 90;
    compass.sweepStartRad = 0;
    compass.sweepCurrentRad = Math.PI * 1.98;
    const geo = buildCompassArcGeometry(compass, '#38bdf8', 3, true, 1);
    expect(geo).not.toBeNull();
    expect(geo!.kind).toBe('ellipse');
    expect(geo!.arcs?.[0].dashed).toBe(true);
    expect(geo!.arcs?.[0].rx).toBe(90);
  });

  it('rotates ruler angle cleanly via wheel delta when hovering inside the ruler', () => {
    const ruler = createInitialRuler({ x: 200, y: 200 });
    ruler.visible = true;
    expect(hitTestRuler(ruler, { x: 220, y: 205 }, 1)).toBe('body');
    expect(hitTestRuler(ruler, { x: 220, y: 260 }, 1)).toBe('none');

    // Standard wheel notch steps by 3 deg (or 1 deg with Shift) and wraps across 180 deg
    const rotated = rotateRulerAngleByWheelDelta(ruler.angleRad, 100, 0, false);
    expect((rotated * 180) / Math.PI).toBeCloseTo(3, 5);

    const fine = rotateRulerAngleByWheelDelta(rotated, -100, 0, true);
    expect((fine * 180) / Math.PI).toBeCloseTo(2, 5);

    const wrapped = rotateRulerAngleByWheelDelta((179 * Math.PI) / 180, 100, 0, false);
    expect((wrapped * 180) / Math.PI).toBeCloseTo(-178, 5);
  });

  it('supports Set Square straightedge snapping and Protractor baseline/arc snapping', () => {
    const sq = createInitialSetSquare({ x: 300, y: 300 });
    sq.visible = true;
    expect(hitTestSetSquare(sq, { x: 300, y: 300 }, 1)).toBe('body');
    const edgeProj = projectPointOntoSetSquareEdge(sq, { x: 310, y: 300 + sq.legLength / 3 + 5 }, 20);
    expect(edgeProj).not.toBeNull();
    expect(edgeProj!.edgeIdx).toBe(0);

    const pr = createInitialProtractor({ x: 400, y: 400 });
    pr.visible = true;
    expect(hitTestProtractor(pr, { x: 400, y: 350 }, 1)).toBe('body');
    const arcProj = projectPointOntoProtractor(pr, { x: 400, y: 400 - pr.radius + 4 }, 20);
    expect(arcProj).not.toBeNull();
    expect(arcProj!.mode).toBe('arc');
    expect(arcProj!.projected.y).toBeCloseTo(400 - pr.radius, 3);
  });
});
