import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vec3 } from "../config/types";

export interface Placement { p?: Vec3; r?: Vec3; s?: Vec3 | number }

export function matrixOf({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Placement) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
  );
}

/** Collects static pieces that share a material and merges them into one draw call. */
export class Batch {
  private parts: THREE.BufferGeometry[] = [];

  add(source: THREE.BufferGeometry, placement: Placement = {}) {
    const g = source.index ? source.toNonIndexed() : source.clone();
    g.applyMatrix4(matrixOf(placement));
    this.parts.push(g);
    source.dispose();
    return this;
  }

  box(w: number, h: number, d: number, p: Vec3, r?: Vec3) {
    return this.add(new THREE.BoxGeometry(w, h, d), { p, r });
  }

  /** `uvScale` > 0 re-projects UVs in world units, keeping stone courses the same size everywhere. */
  build(uvScale = 0) {
    const merged = mergeGeometries(this.parts, false)!;
    this.parts.forEach((g) => g.dispose());
    this.parts = [];
    if (uvScale > 0) {
      const pos = merged.attributes.position, nor = merged.attributes.normal, uv = merged.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
        const flat = ny > nx && ny > nz;
        const u = !flat && nx > nz ? pos.getZ(i) : pos.getX(i);
        const v = flat ? pos.getZ(i) : pos.getY(i);
        uv.setXY(i, u / uvScale, v / uvScale);
      }
    }
    return merged;
  }
}

/** Traces a pointed (Mughal) arch from the left springing point, over the apex, down to the right. */
export function archCurve(path: THREE.Path, cx: number, halfW: number, spring: number, apex: number) {
  const h = apex - spring;
  path.lineTo(cx - halfW, spring);
  path.bezierCurveTo(cx - halfW, spring + h * 0.62, cx - halfW * 0.42, spring + h * 0.7, cx, apex);
  path.bezierCurveTo(cx + halfW * 0.42, spring + h * 0.7, cx + halfW, spring + h * 0.62, cx + halfW, spring);
}

export function archHole(cx: number, base: number, halfW: number, spring: number, apex: number) {
  const path = new THREE.Path();
  path.moveTo(cx - halfW, base);
  archCurve(path, cx, halfW, spring, apex);
  path.lineTo(cx + halfW, base);
  path.lineTo(cx - halfW, base);
  return path;
}

export function extrude(shape: THREE.Shape, depth: number, bevel = 0) {
  return new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 14, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
  });
}

/** A pointed-arch frame (moulding) standing on `base`. */
export function archFrame(halfW: number, base: number, spring: number, apex: number, band: number, depth: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW - band, base);
  archCurve(shape, 0, halfW + band, spring, apex + band * 1.3);
  shape.lineTo(halfW + band, base);
  shape.lineTo(halfW, base);
  shape.lineTo(halfW, spring);
  const h = apex - spring;
  shape.bezierCurveTo(halfW, spring + h * 0.62, halfW * 0.42, spring + h * 0.7, 0, apex);
  shape.bezierCurveTo(-halfW * 0.42, spring + h * 0.7, -halfW, spring + h * 0.62, -halfW, spring);
  shape.lineTo(-halfW, base);
  return extrude(shape, depth);
}

const lathe = (profile: [number, number][], segments: number) =>
  new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments);

/** Onion dome of radius 1, height ~1.75. */
export const domeGeometry = (segments = 24) =>
  lathe([[0.92, 0], [1.04, 0.14], [1.08, 0.4], [1.0, 0.68], [0.8, 0.94], [0.5, 1.16], [0.24, 1.34], [0.09, 1.52], [0.04, 1.75], [0, 1.76]], segments);

/** Turned column of unit height. */
export const columnGeometry = (segments = 16) =>
  lathe([[0.62, 0], [0.62, 0.05], [0.46, 0.08], [0.52, 0.11], [0.34, 0.15], [0.3, 0.5], [0.26, 0.82], [0.38, 0.85], [0.3, 0.89], [0.55, 0.95], [0.6, 1], [0, 1]], segments);
