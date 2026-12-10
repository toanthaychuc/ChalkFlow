import { recomputeElementBBox } from '../../core/utils/bbox';
import type {
  GeometryArc,
  GeometryElement,
  GeometryVertex,
  Point,
} from '../../types/scene';

const INTERNAL_TICK_IDS = new Set(['m0', 'm1', 'm2', 'ra0', 'ra1', 'ra2']);

function isCoordinateTickVertex(stampType: string | undefined, vId: string): boolean {
  if (stampType !== 'oxy') return false;
  return vId.startsWith('txA_') || vId.startsWith('txB_') || vId.startsWith('tyA_') || vId.startsWith('tyB_');
}

/**
 * Returns all interactive control handles (vertices + virtual rim/depth handles)
 * for any GeometryElement so every shape can be adjusted freely.
 */
export function getEditableGeometryHandles(geo: GeometryElement): GeometryVertex[] {
  const handles: GeometryVertex[] = [];

  if (geo.stampType === 'parabola') {
    for (const id of ['p0', 'p12', 'p24']) {
      const v = geo.vertices.find((item) => item.id === id);
      if (v) handles.push(v);
    }
    if (handles.length > 0) return handles;
  }

  if (geo.stampType === 'hyperbola') {
    for (const id of ['l8', 'r8', 'l0', 'r16']) {
      const v = geo.vertices.find((item) => item.id === id);
      if (v) handles.push(v);
    }
    if (handles.length > 0) return handles;
  }

  if (geo.stampType === 'line-infinite' || geo.stampType === 'ray') {
    for (const id of ['v0', 'v1']) {
      const v = geo.vertices.find((item) => item.id === id);
      if (v) handles.push(v);
    }
    if (handles.length > 0) return handles;
  }

  for (const v of geo.vertices) {
    if (INTERNAL_TICK_IDS.has(v.id)) continue;
    if (isCoordinateTickVertex(geo.stampType, v.id)) continue;
    // Skip non-center hideDot helper points except arc centers (so arcs can bend)
    if (v.hideDot && v.id !== 'c0') continue;
    handles.push(v);
  }

  const vMap = new Map(geo.vertices.map((v) => [v.id, v]));

  if (geo.arcs && geo.arcs.length > 0) {
    if (
      geo.kind === 'ellipse' ||
      geo.stampType === 'circle' ||
      geo.stampType === 'ellipse' ||
      geo.stampType === 'annulus'
    ) {
      const primary = geo.arcs[0];
      const c = vMap.get(primary.centerId);
      if (c) {
        handles.push(
          { id: `__rim_right_${c.id}`, x: c.x + primary.rx, y: c.y },
          { id: `__rim_left_${c.id}`, x: c.x - primary.rx, y: c.y },
          { id: `__rim_top_${c.id}`, x: c.x, y: c.y - primary.ry },
          { id: `__rim_bottom_${c.id}`, x: c.x, y: c.y + primary.ry }
        );
      }
    } else if (geo.stampType === 'solid-sphere') {
      const primary = geo.arcs[0];
      const c = vMap.get(primary.centerId);
      if (c) {
        handles.push(
          { id: `__rim_right_${c.id}`, x: c.x + primary.rx, y: c.y },
          { id: `__rim_left_${c.id}`, x: c.x - primary.rx, y: c.y },
          { id: `__rim_top_${c.id}`, x: c.x, y: c.y - primary.ry },
          { id: `__rim_bottom_${c.id}`, x: c.x, y: c.y + primary.ry }
        );
      }
    } else if (geo.stampType === 'solid-spherical-cap') {
      const topArc = geo.arcs[0];
      const baseArc = geo.arcs[1] ?? topArc;
      const c = vMap.get(baseArc.centerId);
      if (c) {
        handles.push(
          { id: `__rim_right_${c.id}`, x: c.x + baseArc.rx, y: c.y },
          { id: `__rim_left_${c.id}`, x: c.x - baseArc.rx, y: c.y },
          { id: `__cap_top_${c.id}`, x: c.x, y: c.y - topArc.ry }
        );
      }
    } else if (
      geo.stampType === 'solid-cone' ||
      geo.stampType === 'cone' ||
      geo.stampType === 'solid-cylinder' ||
      geo.stampType === 'cylinder' ||
      geo.stampType === 'solid-frustum-cone'
    ) {
      const baseCenterId = vMap.has('o2')
        ? 'o2'
        : vMap.has('o')
          ? 'o'
          : vMap.has('O')
            ? 'O'
            : null;
      if (baseCenterId) {
        const baseCenter = vMap.get(baseCenterId);
        const baseArc = geo.arcs.find((a) => a.centerId === baseCenterId);
        if (baseCenter && baseArc) {
          handles.push({
            id: `__depth_${baseCenterId}`,
            x: baseCenter.x,
            y: baseCenter.y + baseArc.ry,
          });
        }
      }
    }
  }

  return handles;
}

/**
 * Moves a vertex or virtual rim handle of a GeometryElement while preserving
 * coupled geometric features (circular arcs, cone/cylinder rims, parabola curve,
 * right-angle corner marks, infinite line/ray extensions).
 */
export function moveGeometryVertex(
  geo: GeometryElement,
  handleId: string,
  nextPos: Point
): GeometryElement {
  const vMap = new Map(geo.vertices.map((v) => [v.id, v]));
  const isPureCircle =
    Boolean(geo.arcs && geo.arcs.length === 1) &&
    !vMap.has('f1') &&
    !vMap.has('f2') &&
    geo.stampType !== 'ellipse' &&
    geo.stampType !== 'annulus' &&
    geo.stampType !== 'solid-sphere' &&
    geo.stampType !== 'solid-spherical-cap' &&
    Math.abs((geo.arcs?.[0].rx ?? 0) - (geo.arcs?.[0].ry ?? 0)) <= 1e-3;

  // 1. Virtual horizontal rim handle (__rim_right_<cid>, __rim_left_<cid>)
  if (handleId.startsWith('__rim_right_') || handleId.startsWith('__rim_left_')) {
    const cid = handleId.replace(/^__rim_(right|left)_/, '');
    const c = vMap.get(cid);
    if (c && geo.arcs && geo.arcs.length > 0) {
      const newRx = Math.max(6, Math.abs(nextPos.x - c.x));
      const oldRx = Math.max(1, geo.arcs[0].rx);
      const ratio = newRx / oldRx;
      const nextArcs: GeometryArc[] = geo.arcs.map((arc, idx) => {
        if (arc.centerId !== cid) return arc;
        if (geo.stampType === 'circle' || isPureCircle) {
          return { ...arc, rx: newRx, ry: newRx };
        }
        if (geo.stampType === 'annulus') {
          return { ...arc, rx: arc.rx * ratio, ry: arc.rx * ratio };
        }
        if (geo.stampType === 'solid-sphere') {
          return idx === 0
            ? { ...arc, rx: newRx, ry: newRx }
            : { ...arc, rx: newRx, ry: Math.max(5, newRx * 0.3) };
        }
        if (geo.stampType === 'solid-spherical-cap') {
          return { ...arc, rx: newRx };
        }
        return { ...arc, rx: newRx };
      });
      let nextVertices = geo.vertices;
      if (isPureCircle) {
        const rimPt = vMap.get('p0');
        if (rimPt) {
          const ang = Math.atan2(rimPt.y - c.y, rimPt.x - c.x);
          nextVertices = geo.vertices.map((v) =>
            v.id === 'p0'
              ? { ...v, x: c.x + Math.cos(ang) * newRx, y: c.y + Math.sin(ang) * newRx }
              : v
          );
        }
      }
      const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
      out.bbox = recomputeElementBBox(out);
      return out;
    }
  }

  // 2. Virtual vertical rim handle (__rim_top_<cid>, __rim_bottom_<cid>)
  if (handleId.startsWith('__rim_top_') || handleId.startsWith('__rim_bottom_')) {
    const cid = handleId.replace(/^__rim_(top|bottom)_/, '');
    const c = vMap.get(cid);
    if (c && geo.arcs && geo.arcs.length > 0) {
      const newRy = Math.max(6, Math.abs(nextPos.y - c.y));
      const oldRy = Math.max(1, geo.arcs[0].ry);
      const ratio = newRy / oldRy;
      const nextArcs: GeometryArc[] = geo.arcs.map((arc, idx) => {
        if (arc.centerId !== cid) return arc;
        if (geo.stampType === 'circle' || isPureCircle) {
          return { ...arc, rx: newRy, ry: newRy };
        }
        if (geo.stampType === 'annulus') {
          return { ...arc, rx: arc.rx * ratio, ry: arc.ry * ratio };
        }
        if (geo.stampType === 'solid-sphere') {
          return idx === 0
            ? { ...arc, rx: newRy, ry: newRy }
            : { ...arc, rx: newRy, ry: Math.max(5, newRy * 0.3) };
        }
        return { ...arc, ry: newRy };
      });
      let nextVertices = geo.vertices;
      if (isPureCircle) {
        const rimPt = vMap.get('p0');
        if (rimPt) {
          const ang = Math.atan2(rimPt.y - c.y, rimPt.x - c.x);
          nextVertices = geo.vertices.map((v) =>
            v.id === 'p0'
              ? { ...v, x: c.x + Math.cos(ang) * newRy, y: c.y + Math.sin(ang) * newRy }
              : v
          );
        }
      }
      const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
      out.bbox = recomputeElementBBox(out);
      return out;
    }
  }

  // 2b. Constructed circle-center-pt ('c0' + 'p0') direct vertex drag
  if (isPureCircle && geo.arcs && geo.arcs.length === 1 && geo.vertices.length === 2) {
    const c0 = vMap.get('c0');
    const p0 = vMap.get('p0');
    if (c0 && p0) {
      if (handleId === 'p0') {
        const nextR = Math.max(8, Math.hypot(nextPos.x - c0.x, nextPos.y - c0.y));
        const nextVertices = geo.vertices.map((v) =>
          v.id === 'p0' ? { ...v, x: nextPos.x, y: nextPos.y } : v
        );
        const nextArcs = geo.arcs.map((arc) => ({ ...arc, rx: nextR, ry: nextR }));
        const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
      if (handleId === 'c0') {
        const nextR = Math.max(8, Math.hypot(p0.x - nextPos.x, p0.y - nextPos.y));
        const nextVertices = geo.vertices.map((v) =>
          v.id === 'c0' ? { ...v, x: nextPos.x, y: nextPos.y } : v
        );
        const nextArcs = geo.arcs.map((arc) => ({ ...arc, rx: nextR, ry: nextR }));
        const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
    }
  }

  // 3. Spherical cap top dome height handle
  if (handleId.startsWith('__cap_top_')) {
    const cid = handleId.replace('__cap_top_', '');
    const c = vMap.get(cid);
    if (c && geo.arcs && geo.arcs.length > 0) {
      const nextRy = Math.max(10, c.y - nextPos.y);
      const nextArcs = geo.arcs.map((arc, idx) => (idx === 0 ? { ...arc, ry: nextRy } : arc));
      const out = { ...geo, arcs: nextArcs };
      out.bbox = recomputeElementBBox(out);
      return out;
    }
  }

  // 4. Perspective ellipse depth handle (__depth_<cid>)
  if (handleId.startsWith('__depth_')) {
    const cid = handleId.replace('__depth_', '');
    const c = vMap.get(cid);
    if (c && geo.arcs && geo.arcs.length > 0) {
      const nextRy = Math.max(4, Math.abs(nextPos.y - c.y));
      const nextArcs = geo.arcs.map((arc) =>
        arc.centerId === cid ? { ...arc, ry: nextRy } : arc
      );
      const out = { ...geo, arcs: nextArcs };
      out.bbox = recomputeElementBBox(out);
      return out;
    }
  }

  // 5. Sphere stamp ('sphere' with 'O' and 'R')
  if (geo.stampType === 'sphere' && geo.arcs) {
    const o = vMap.get('O');
    if (o && handleId === 'R') {
      const r = Math.max(10, Math.hypot(nextPos.x - o.x, nextPos.y - o.y));
      const nextVertices = geo.vertices.map((v) =>
        v.id === 'R' ? { ...v, x: o.x + r, y: o.y } : v
      );
      const nextArcs = geo.arcs.map((arc, idx) =>
        idx === 0 ? { ...arc, rx: r, ry: r } : { ...arc, rx: r, ry: Math.max(6, r * 0.32) }
      );
      const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
      out.bbox = recomputeElementBBox(out);
      return out;
    }
    if (o && handleId === 'O') {
      const dx = nextPos.x - o.x;
      const dy = nextPos.y - o.y;
      const out = {
        ...geo,
        vertices: geo.vertices.map((v) => ({ ...v, x: v.x + dx, y: v.y + dy })),
      };
      out.bbox = recomputeElementBBox(out);
      return out;
    }
  }

  // 6. Cone ('solid-cone' with s,o,l,r OR 'cone' stamp with S,O,L,R)
  if ((geo.stampType === 'solid-cone' || geo.stampType === 'cone') && geo.arcs) {
    const isUpper = geo.stampType === 'cone';
    const oid = isUpper ? 'O' : 'o';
    const lid = isUpper ? 'L' : 'l';
    const rid = isUpper ? 'R' : 'r';
    const o = vMap.get(oid);
    if (o) {
      if (handleId === lid || handleId === rid) {
        const rx = Math.max(8, Math.abs(nextPos.x - o.x));
        const nextVertices = geo.vertices.map((v) => {
          if (v.id === lid) return { ...v, x: o.x - rx, y: o.y };
          if (v.id === rid) return { ...v, x: o.x + rx, y: o.y };
          return v;
        });
        const nextArcs = geo.arcs.map((arc) =>
          arc.centerId === oid ? { ...arc, rx } : arc
        );
        const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
      if (handleId === oid) {
        const dx = nextPos.x - o.x;
        const dy = nextPos.y - o.y;
        const nextVertices = geo.vertices.map((v) =>
          v.id === oid || v.id === lid || v.id === rid
            ? { ...v, x: v.x + dx, y: v.y + dy }
            : v
        );
        const out = { ...geo, vertices: nextVertices };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
    }
  }

  // 7. Cylinder & Frustum Cone
  if (
    (geo.stampType === 'solid-cylinder' ||
      geo.stampType === 'cylinder' ||
      geo.stampType === 'solid-frustum-cone') &&
    geo.arcs
  ) {
    const isStamp = geo.stampType === 'cylinder';
    const topCId = isStamp ? 'Op' : 'o1';
    const botCId = isStamp ? 'O' : 'o2';
    const tlId = isStamp ? 'Lp' : 'tl';
    const trId = isStamp ? 'Rp' : 'tr';
    const blId = isStamp ? 'L' : 'bl';
    const brId = isStamp ? 'R' : 'br';

    const topC = vMap.get(topCId);
    const botC = vMap.get(botCId);
    const isCylinder = geo.stampType === 'solid-cylinder' || geo.stampType === 'cylinder';

    if (topC && botC) {
      if (handleId === topCId || handleId === botCId) {
        const ref = handleId === topCId ? topC : botC;
        const dx = nextPos.x - ref.x;
        const dy = nextPos.y - ref.y;
        const moveSet =
          handleId === topCId
            ? new Set([topCId, tlId, trId])
            : new Set([botCId, blId, brId]);
        const nextVertices = geo.vertices.map((v) =>
          moveSet.has(v.id) ? { ...v, x: v.x + dx, y: v.y + dy } : v
        );
        const out = { ...geo, vertices: nextVertices };
        out.bbox = recomputeElementBBox(out);
        return out;
      }

      if (handleId === tlId || handleId === trId) {
        const rxTop = Math.max(8, Math.abs(nextPos.x - topC.x));
        const newTopY = nextPos.y;
        const nextVertices = geo.vertices.map((v) => {
          if (v.id === topCId) return { ...v, y: newTopY };
          if (v.id === tlId) return { ...v, x: topC.x - rxTop, y: newTopY };
          if (v.id === trId) return { ...v, x: topC.x + rxTop, y: newTopY };
          if (isCylinder && v.id === blId) return { ...v, x: botC.x - rxTop };
          if (isCylinder && v.id === brId) return { ...v, x: botC.x + rxTop };
          return v;
        });
        const nextArcs = geo.arcs.map((arc) => {
          if (arc.centerId === topCId) return { ...arc, rx: rxTop };
          if (isCylinder && arc.centerId === botCId) return { ...arc, rx: rxTop };
          return arc;
        });
        const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
        out.bbox = recomputeElementBBox(out);
        return out;
      }

      if (handleId === blId || handleId === brId) {
        const rxBot = Math.max(8, Math.abs(nextPos.x - botC.x));
        const newBotY = nextPos.y;
        const nextVertices = geo.vertices.map((v) => {
          if (v.id === botCId) return { ...v, y: newBotY };
          if (v.id === blId) return { ...v, x: botC.x - rxBot, y: newBotY };
          if (v.id === brId) return { ...v, x: botC.x + rxBot, y: newBotY };
          if (isCylinder && v.id === tlId) return { ...v, x: topC.x - rxBot };
          if (isCylinder && v.id === trId) return { ...v, x: topC.x + rxBot };
          return v;
        });
        const nextArcs = geo.arcs.map((arc) => {
          if (arc.centerId === botCId) return { ...arc, rx: rxBot };
          if (isCylinder && arc.centerId === topCId) return { ...arc, rx: rxBot };
          return arc;
        });
        const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
    }
  }

  // 8. Frustum Cylinder
  if (geo.stampType === 'solid-frustum-cylinder' && geo.arcs) {
    const tl = vMap.get('tl');
    const tr = vMap.get('tr');
    const o2 = vMap.get('o2');
    if (tl && tr && o2) {
      if (handleId === 'tl' || handleId === 'tr') {
        const ntl = handleId === 'tl' ? nextPos : tl;
        const ntr = handleId === 'tr' ? nextPos : tr;
        const o1x = (ntl.x + ntr.x) / 2;
        const o1y = (ntl.y + ntr.y) / 2;
        const tilt = Math.atan2(ntr.y - ntl.y, ntr.x - ntl.x);
        const rxTop = Math.max(8, Math.hypot(ntr.x - ntl.x, ntr.y - ntl.y) / 2);
        const nextVertices = geo.vertices.map((v) => {
          if (v.id === 'tl') return { ...v, x: ntl.x, y: ntl.y };
          if (v.id === 'tr') return { ...v, x: ntr.x, y: ntr.y };
          if (v.id === 'o1') return { ...v, x: o1x, y: o1y };
          return v;
        });
        const nextArcs = geo.arcs.map((arc) =>
          arc.centerId === 'o1' ? { ...arc, rx: rxTop, rotation: tilt } : arc
        );
        const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
      if (handleId === 'bl' || handleId === 'br') {
        const rxBot = Math.max(8, Math.abs(nextPos.x - o2.x));
        const newY = nextPos.y;
        const nextVertices = geo.vertices.map((v) => {
          if (v.id === 'o2') return { ...v, y: newY };
          if (v.id === 'bl') return { ...v, x: o2.x - rxBot, y: newY };
          if (v.id === 'br') return { ...v, x: o2.x + rxBot, y: newY };
          return v;
        });
        const nextArcs = geo.arcs.map((arc) =>
          arc.centerId === 'o2' ? { ...arc, rx: rxBot } : arc
        );
        const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
    }
  }

  // 9. Semicircle ('c0', 'v0', 'v1')
  if (geo.stampType === 'semicircle' && geo.arcs) {
    const c0 = vMap.get('c0');
    const v0 = vMap.get('v0');
    const v1 = vMap.get('v1');
    if (c0 && v0 && v1) {
      if (handleId === 'v0' || handleId === 'v1') {
        const other = handleId === 'v0' ? v1 : v0;
        const nx = nextPos.x;
        const leftX = handleId === 'v0' ? Math.min(nx, other.x - 16) : other.x;
        const rightX = handleId === 'v1' ? Math.max(nx, other.x + 16) : other.x;
        const cx = (leftX + rightX) / 2;
        const rx = (rightX - leftX) / 2;
        const cy = nextPos.y;
        const nextVertices = geo.vertices.map((v) => {
          if (v.id === 'c0') return { ...v, x: cx, y: cy };
          if (v.id === 'v0') return { ...v, x: leftX, y: cy };
          if (v.id === 'v1') return { ...v, x: rightX, y: cy };
          return v;
        });
        const nextArcs = geo.arcs.map((arc) => ({
          ...arc,
          rx,
          ry: Math.max(10, Math.min(arc.ry, rx)),
        }));
        const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
      if (handleId === 'c0') {
        const dx = nextPos.x - c0.x;
        const dy = nextPos.y - c0.y;
        const out = {
          ...geo,
          vertices: geo.vertices.map((v) => ({ ...v, x: v.x + dx, y: v.y + dy })),
        };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
    }
  }

  // 10. Sector & Arc-Circle ('c0' + two radial endpoints)
  const isConstructedArcCenter2Pt =
    geo.kind === 'arc' &&
    Boolean(geo.arcs && geo.arcs.length === 1) &&
    vMap.has('c0') &&
    vMap.has('p0') &&
    vMap.has('p1') &&
    geo.edges.length !== 1 &&
    Math.abs((geo.arcs?.[0].endAngle ?? 0) - (geo.arcs?.[0].startAngle ?? 0) - Math.PI) > 1e-3;
  if ((geo.stampType === 'sector' || geo.stampType === 'arc-circle' || isConstructedArcCenter2Pt) && geo.arcs) {
    const c0 = vMap.get('c0');
    const endAId = geo.stampType === 'sector' ? 'v1' : 'p0';
    const endBId = geo.stampType === 'sector' ? 'v2' : 'p1';
    const endA = vMap.get(endAId);
    const endB = vMap.get(endBId);
    if (c0 && endA && endB) {
      if (handleId === endAId || handleId === endBId) {
        const r = Math.max(8, Math.hypot(nextPos.x - c0.x, nextPos.y - c0.y));
        const aA =
          handleId === endAId
            ? Math.atan2(nextPos.y - c0.y, nextPos.x - c0.x)
            : Math.atan2(endA.y - c0.y, endA.x - c0.x);
        const aB =
          handleId === endBId
            ? Math.atan2(nextPos.y - c0.y, nextPos.x - c0.x)
            : Math.atan2(endB.y - c0.y, endB.x - c0.x);
        const pA = { x: c0.x + Math.cos(aA) * r, y: c0.y + Math.sin(aA) * r };
        const pB = { x: c0.x + Math.cos(aB) * r, y: c0.y + Math.sin(aB) * r };
        let startAngle = aA;
        let endAngle = aB;
        if (endAngle <= startAngle) endAngle += Math.PI * 2;
        const nextVertices = geo.vertices.map((v) => {
          if (v.id === endAId) return { ...v, x: pA.x, y: pA.y };
          if (v.id === endBId) return { ...v, x: pB.x, y: pB.y };
          return v;
        });
        const nextArcs = geo.arcs.map((arc) => ({
          ...arc,
          rx: r,
          ry: r,
          startAngle,
          endAngle,
        }));
        const out = { ...geo, vertices: nextVertices, arcs: nextArcs };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
      if (handleId === 'c0') {
        const dx = nextPos.x - c0.x;
        const dy = nextPos.y - c0.y;
        const out = {
          ...geo,
          vertices: geo.vertices.map((v) => ({ ...v, x: v.x + dx, y: v.y + dy })),
        };
        out.bbox = recomputeElementBBox(out);
        return out;
      }
    }
  }

  // 10b. Constructed Ellipse with foci ('c0', 'f1', 'f2', 'p0')
  if (
    geo.arcs &&
    geo.arcs.length === 1 &&
    vMap.has('c0') &&
    vMap.has('f1') &&
    vMap.has('f2') &&
    vMap.has('p0') &&
    (handleId === 'f1' || handleId === 'f2' || handleId === 'p0')
  ) {
    const f1 = handleId === 'f1' ? nextPos : vMap.get('f1')!;
    const f2 = handleId === 'f2' ? nextPos : vMap.get('f2')!;
    const p = handleId === 'p0' ? nextPos : vMap.get('p0')!;
    const center = { x: (f1.x + f2.x) / 2, y: (f1.y + f2.y) / 2 };
    const cDist = Math.hypot(f2.x - f1.x, f2.y - f1.y) / 2;
    const sumDist = Math.hypot(p.x - f1.x, p.y - f1.y) + Math.hypot(p.x - f2.x, p.y - f2.y);
    const rx = Math.max(cDist + 8, sumDist / 2);
    const ry = Math.max(8, Math.sqrt(Math.max(16, rx * rx - cDist * cDist)));
    const rot = Math.atan2(f2.y - f1.y, f2.x - f1.x);
    const out: GeometryElement = {
      ...geo,
      vertices: geo.vertices.map((v) => {
        if (v.id === 'c0') return { ...v, x: center.x, y: center.y };
        if (v.id === 'f1') return { ...v, x: f1.x, y: f1.y };
        if (v.id === 'f2') return { ...v, x: f2.x, y: f2.y };
        if (v.id === 'p0') return { ...v, x: p.x, y: p.y };
        return v;
      }),
      arcs: [{ ...geo.arcs[0], rx, ry, rotation: rot }],
    };
    out.bbox = recomputeElementBBox(out);
    return out;
  }

  // 11. Parabola (recompute all 25 curve samples cleanly from p0, p12 apex, p24)
  if (geo.stampType === 'parabola' && (handleId === 'p0' || handleId === 'p12' || handleId === 'p24')) {
    const p0 = handleId === 'p0' ? nextPos : vMap.get('p0');
    const pMid = handleId === 'p12' ? nextPos : vMap.get('p12');
    const p24 = handleId === 'p24' ? nextPos : vMap.get('p24');
    if (p0 && pMid && p24) {
      const ctrl = {
        x: 2 * pMid.x - 0.5 * (p0.x + p24.x),
        y: 2 * pMid.y - 0.5 * (p0.y + p24.y),
      };
      const samples = geo.vertices.length - 1;
      const nextVertices = geo.vertices.map((v, idx) => {
        const t = idx / Math.max(1, samples);
        const mt = 1 - t;
        return {
          ...v,
          x: mt * mt * p0.x + 2 * mt * t * ctrl.x + t * t * p24.x,
          y: mt * mt * p0.y + 2 * mt * t * ctrl.y + t * t * p24.y,
        };
      });
      const out = { ...geo, vertices: nextVertices };
      out.bbox = recomputeElementBBox(out);
      return out;
    }
  }

  // 12. Hyperbola (adjust opening a / slope b)
  if (geo.stampType === 'hyperbola' && (handleId === 'l8' || handleId === 'r8' || handleId === 'l0' || handleId === 'r16')) {
    const l8 = vMap.get('l8');
    const r8 = vMap.get('r8');
    const r16 = vMap.get('r16');
    if (l8 && r8 && r16) {
      const cx = (l8.x + r8.x) / 2;
      const cy = handleId === 'l8' || handleId === 'r8' ? nextPos.y : (l8.y + r8.y) / 2;
      const tMax = 1.35;
      const a =
        handleId === 'l8' || handleId === 'r8'
          ? Math.max(6, Math.abs(nextPos.x - cx))
          : Math.max(6, Math.abs(r8.x - cx));
      const b =
        handleId === 'l0' || handleId === 'r16'
          ? Math.max(8, Math.abs(nextPos.y - cy) / Math.sinh(tMax))
          : Math.max(8, Math.abs(r16.y - cy) / Math.sinh(tMax));

      const samples = 16;
      const nextVertices = geo.vertices.map((v) => {
        const side = v.id.startsWith('l') ? -1 : 1;
        const idx = Number(v.id.slice(1));
        if (Number.isNaN(idx)) return v;
        const t = -tMax + (idx / samples) * (2 * tMax);
        return {
          ...v,
          x: cx + side * a * Math.cosh(t),
          y: cy + b * Math.sinh(t),
        };
      });
      const out = { ...geo, vertices: nextVertices };
      out.bbox = recomputeElementBBox(out);
      return out;
    }
  }

  // 13. Infinite line & Ray extension helper maintenance
  if ((geo.stampType === 'line-infinite' || geo.stampType === 'ray') && (handleId === 'v0' || handleId === 'v1')) {
    const v0 = handleId === 'v0' ? nextPos : vMap.get('v0');
    const v1 = handleId === 'v1' ? nextPos : vMap.get('v1');
    if (v0 && v1) {
      const len = Math.max(1e-4, Math.hypot(v1.x - v0.x, v1.y - v0.y));
      const ux = (v1.x - v0.x) / len;
      const uy = (v1.y - v0.y) / len;
      const ext = Math.max(48, len * (geo.stampType === 'ray' ? 0.45 : 0.38));
      const nextVertices = geo.vertices.map((v) => {
        if (v.id === 'v0') return { ...v, x: v0.x, y: v0.y };
        if (v.id === 'v1') return { ...v, x: v1.x, y: v1.y };
        if (v.id === 'ext0') return { ...v, x: v0.x - ux * ext, y: v0.y - uy * ext };
        if (v.id === 'ext1') return { ...v, x: v1.x + ux * ext, y: v1.y + uy * ext };
        return v;
      });
      const out = { ...geo, vertices: nextVertices };
      out.bbox = recomputeElementBBox(out);
      return out;
    }
  }

  // 14. Right-angle helper mark preservation when corner vertex moves
  const movedTarget = vMap.get(handleId);
  if (
    movedTarget &&
    ((geo.stampType === 'triangle-right-angle' && handleId === 'v0') ||
      (geo.stampType === 'triangle-altitude' && handleId === 'v3') ||
      ((geo.stampType === 'solid-pyramid-tri-perp' ||
        geo.stampType === 'solid-pyramid-parallelogram-perp') &&
        handleId === 'a'))
  ) {
    const dx = nextPos.x - movedTarget.x;
    const dy = nextPos.y - movedTarget.y;
    const nextVertices = geo.vertices.map((v) => {
      if (v.id === handleId) return { ...v, x: nextPos.x, y: nextPos.y };
      if (INTERNAL_TICK_IDS.has(v.id)) return { ...v, x: v.x + dx, y: v.y + dy };
      return v;
    });
    const out = { ...geo, vertices: nextVertices };
    out.bbox = recomputeElementBBox(out);
    return out;
  }

  // 15. Default vertex drag (works for all lines, triangles, polygons, pyramids, prisms, cuboids, stamps, constructions)
  const out: GeometryElement = {
    ...geo,
    vertices: geo.vertices.map((v) =>
      v.id === handleId ? { ...v, x: nextPos.x, y: nextPos.y } : v
    ),
  };
  out.bbox = recomputeElementBBox(out);
  return out;
}
