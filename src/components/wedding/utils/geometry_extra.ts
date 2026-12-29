import * as THREE from "three";
import { extrude } from "./geometry";

/** Rajasthani multifoil (cusped) arch ring: scalloped inside edge, pointed outside edge. */
export function cuspedArch(halfW: number, spring: number, apex: number, band: number, depth: number, lobes = 5) {
  const h = apex - spring;
  const side = new THREE.CubicBezierCurve(
    new THREE.Vector2(-halfW, spring), new THREE.Vector2(-halfW, spring + h * 0.62),
    new THREE.Vector2(-halfW * 0.42, spring + h * 0.7), new THREE.Vector2(0, apex),
  );
  const steps = lobes * 8;
  const inner: THREE.Vector2[] = [], outer: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = side.getPoint(t), tangent = side.getTangent(t);
    const n = new THREE.Vector2(tangent.y, -tangent.x); // toward the opening
    const scallop = band * 1.5 * (1 - Math.abs(Math.sin(t * lobes * Math.PI)));
    inner.push(p.clone().addScaledVector(n, scallop));
    outer.push(p.clone().addScaledVector(n, -band));
  }
  const mirror = (pts: THREE.Vector2[]) => pts.slice(0, -1).reverse().map((p) => new THREE.Vector2(-p.x, p.y));
  inner[steps].x = 0;
  outer[steps].x = 0;
  const shape = new THREE.Shape([...outer, ...mirror(outer), ...[...inner, ...mirror(inner)].reverse()]);
  return extrude(shape, depth);
}

/** A leaf blade, stem at the origin, hanging toward -Y. */
export function leafGeometry(length: number, width: number, curl = 0.18, across = 2, along = 5) {
  const g = new THREE.PlaneGeometry(1, 1, across, along);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), t = 0.5 - p.getY(i);
    const w = width * Math.sin(Math.PI * Math.min(0.97, t * 0.92 + 0.04));
    p.setXYZ(i, x * w, -t * length, Math.abs(x) * width * 0.5 + t * t * length * curl);
  }
  g.computeVertexNormals();
  return g;
}

/** Ruffled marigold head of radius ~1. */
export function marigoldGeometry(detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail).toNonIndexed();
  const p = g.attributes.position;
  const colours = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const ruffle = Math.sin(v.x * 11) * Math.sin(v.y * 12 + 1.7) * Math.sin(v.z * 10 + 0.6);
    const k = 1 + ruffle * 0.34;
    p.setXYZ(i, v.x * k, v.y * k * 0.82, v.z * k);
    const shade = THREE.MathUtils.clamp(0.78 + ruffle * 0.9, 0.42, 1.15);
    colours.set([shade, shade, shade], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  g.computeVertexNormals();
  return g;
}
