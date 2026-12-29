import { useMemo } from "react";
import * as THREE from "three";
import { useMaterials } from "./materials";
import { useGeometries } from "./useDisposable";
import { Instances, type Item } from "./Instances";
import { Glows } from "./Glows";
import { Garlands, swag } from "./Flowers";
import { Toran } from "./Details";
import { cuspedArch } from "../utils/geometry_extra";
import { archCurve, archFrame, archHole, Batch, columnGeometry, domeGeometry, extrude } from "../utils/geometry";
import type { Vec3 } from "../config/types";

export const PORTAL = { halfW: 3, spring: 7, apex: 9.6 };

// Window bays per wing storey: [x, sill, spring, apex, halfWidth]
const bays: [number, number, number, number, number][] = [];
for (const side of [-1, 1]) {
  for (const x of [9.6, 12.4, 15.2]) {
    bays.push([side * x, 1.1, 3.5, 4.7, 0.9], [side * x, 6.0, 7.8, 8.9, 0.82]);
  }
}
const niches: [number, number, number, number, number][] = [-1, 1].flatMap((s) => [
  [s * 5.15, 1.2, 4.4, 5.8, 1.0],
  [s * 5.15, 7.4, 9.4, 10.7, 1.0],
]);
const uppers: [number, number, number, number, number][] = [-3.4, -1.7, 0, 1.7, 3.4].map((x) => [x, 11.2, 12.4, 13.1, 0.55]);

function facadeShape() {
  const shape = new THREE.Shape();
  const { halfW, spring, apex } = PORTAL;
  shape.moveTo(-18, -0.1);
  shape.lineTo(-halfW, -0.1);
  archCurve(shape, 0, halfW, spring, apex);
  shape.lineTo(halfW, -0.1);
  shape.lineTo(18, -0.1);
  shape.lineTo(18, 10);
  shape.lineTo(7, 10);
  shape.lineTo(7, 14.6);
  shape.lineTo(-7, 14.6);
  shape.lineTo(-7, 10);
  shape.lineTo(-18, 10);
  shape.lineTo(-18, -0.1);
  for (const [x, sill, sp, ap, w] of [...bays, ...niches, ...uppers]) shape.holes.push(archHole(x, sill, w, sp, ap));
  return shape;
}

/** Procedural Rajasthani facade. Replace with a GLB through the template's `models.palace`. */
export function Palace() {
  const m = useMaterials();

  const geo = useGeometries(() => {
    const stone = new Batch(), trim = new Batch(), gold = new Batch(), lit = new Batch(), jali = new Batch();
    stone.add(extrude(facadeShape(), 2), { p: [0, 0, -1] });

    // Lit window recesses and their mouldings
    for (const [x, sill, sp, ap, w] of [...bays, ...niches, ...uppers]) {
      lit.add(new THREE.PlaneGeometry(w * 2, ap - sill), { p: [x, (sill + ap) / 2, -0.45] });
      trim.add(archFrame(w, sill, sp, ap, 0.18, 0.18), { p: [x, 0, 0.95] });
      trim.box(w * 2 + 0.6, 0.18, 0.55, [x, sill - 0.05, 1.15]);
      const screen = new THREE.PlaneGeometry(w * 2, (sp - sill) * 0.62);
      const uv = screen.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 1.6, uv.getY(i) * (sp - sill) * 0.5);
      jali.add(screen, { p: [x, sill + (sp - sill) * 0.31, 0.45] });
      trim.add(cuspedArch(w * 0.98, sp, ap, 0.1, 0.12, 4), { p: [x, 0, 0.55] });
    }

    // Grand portal mouldings, receding in layers
    trim.add(archFrame(PORTAL.halfW + 0.05, 0, PORTAL.spring, PORTAL.apex + 0.05, 0.34, 0.36), { p: [0, 0, 0.9] });
    gold.add(archFrame(PORTAL.halfW + 0.52, 0, PORTAL.spring, PORTAL.apex + 0.6, 0.1, 0.3), { p: [0, 0, 0.9] });
    trim.add(archFrame(PORTAL.halfW + 0.78, 0, PORTAL.spring, PORTAL.apex + 0.95, 0.22, 0.24), { p: [0, 0, 0.9] });
    for (const s of [-1, 1]) {
      trim.box(0.3, 14.6, 0.35, [s * 6.75, 7.3, 1.1]);
      trim.box(0.22, 10, 0.3, [s * 4.1, 5, 1.05]);
    }

    trim.add(cuspedArch(PORTAL.halfW, PORTAL.spring, PORTAL.apex, 0.14, 0.3, 7), { p: [0, 0, 0.1] });

    // Cornices and deep eaves
    const cornice = (x: number, y: number, w: number) => {
      trim.box(w, 0.28, 0.9, [x, y, 1.1]);
      stone.box(w, 0.2, 0.6, [x, y - 0.25, 1.0]);
      gold.box(w, 0.07, 0.07, [x, y + 0.17, 1.56]);
    };
    cornice(0, 14.6, 14.6);
    cornice(0, 11.0, 13.6);
    for (const s of [-1, 1]) {
      cornice(s * 12.5, 10, 11.4);
      cornice(s * 12.5, 5.5, 11.4);
    }

    // Jharokha balconies over the central bays of each wing
    for (const x of [-12.4, 12.4]) {
      trim.box(2.7, 0.22, 1.3, [x, 5.85, 1.55]);
      stone.box(2.2, 0.35, 0.9, [x, 5.55, 1.35]);
      trim.box(2.7, 0.18, 1.3, [x, 9.15, 1.55]);
      for (const dx of [-1.15, -0.4, 0.4, 1.15]) trim.add(columnGeometry(8), { p: [x + dx, 5.95, 2.05], s: [0.22, 3.1, 0.22] });
      for (const y of [6.25, 6.65]) gold.box(2.4, 0.07, 0.07, [x, y, 2.1]);
      gold.add(domeGeometry(18), { p: [x, 9.22, 1.45], s: [1.25, 0.95, 0.65] });
    }

    // Corner towers with chhatri pavilions
    const chhatri = (x: number, y: number, z: number, k: number) => {
      trim.add(new THREE.CylinderGeometry(1.35 * k, 1.5 * k, 0.3 * k, 8), { p: [x, y + 0.15 * k, z] });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        trim.add(columnGeometry(8), { p: [x + Math.cos(a) * 1.05 * k, y + 0.3 * k, z + Math.sin(a) * 1.05 * k], s: [0.22 * k, 1.7 * k, 0.22 * k] });
      }
      trim.add(new THREE.CylinderGeometry(1.25 * k, 1.75 * k, 0.28 * k, 8), { p: [x, y + 2.14 * k, z] });
      gold.add(domeGeometry(20), { p: [x, y + 2.26 * k, z], s: 1.15 * k });
      gold.add(new THREE.SphereGeometry(0.13 * k, 8, 8), { p: [x, y + 4.4 * k, z] });
    };
    for (const s of [-1, 1]) {
      for (const [x, h, rad, k] of [[18.8, 12.5, 1.5, 1.15], [7.5, 16, 0.85, 0.7]] as const) {
        stone.add(new THREE.CylinderGeometry(rad, rad * 1.12, h, 16), { p: [s * x, h / 2, 0.4] });
        for (const f of [0.34, 0.68, 0.99]) trim.add(new THREE.CylinderGeometry(rad * 1.25, rad * 1.18, 0.3, 16), { p: [s * x, h * f, 0.4] });
        chhatri(s * x, h, 0.4, k);
      }
      chhatri(s * 11, 10, -0.2, 0.75);
      chhatri(s * 14.6, 10, -0.2, 0.6);
    }
    // Central dome on an octagonal drum
    stone.add(new THREE.CylinderGeometry(3.6, 3.9, 2.6, 16), { p: [0, 15.6, -2.4] });
    trim.add(new THREE.CylinderGeometry(4.1, 3.7, 0.4, 16), { p: [0, 17, -2.4] });
    gold.add(domeGeometry(36), { p: [0, 17.15, -2.4], s: 3.6 });
    gold.add(new THREE.CylinderGeometry(0.05, 0.12, 1.8, 8), { p: [0, 24, -2.4] });
    gold.add(new THREE.SphereGeometry(0.32, 12, 12), { p: [0, 24.1, -2.4] });
    chhatri(-4.9, 14.7, -0.4, 0.75);
    chhatri(4.9, 14.7, -0.4, 0.75);

    return { stone: stone.build(5), trim: trim.build(), gold: gold.build(), lit: lit.build(), jali: jali.build() };
  }, []);

  const merlon = useGeometries(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.24, 0);
    archCurve(s, 0, 0.24, 0.25, 0.68);
    s.lineTo(0.24, 0);
    return { g: extrude(s, 0.3) };
  }, []);

  const merlons = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (let x = -6; x <= 6; x += 0.72) out.push({ p: [x, 14.72, 1.0] });
    for (let x = 8.6; x <= 17.2; x += 0.72) out.push({ p: [x, 10.12, 1.0] }, { p: [-x, 10.12, 1.0] });
    return out;
  }, []);

  // Stepped stone brackets (toda) under the eaves, the signature shadow line of Rajasthani facades
  const bracket = useGeometries(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.62, 0);
    s.quadraticCurveTo(0.6, -0.2, 0.4, -0.2);
    s.quadraticCurveTo(0.42, -0.4, 0.2, -0.4);
    s.quadraticCurveTo(0.2, -0.62, 0, -0.68);
    const g = extrude(s, 0.14);
    g.rotateY(-Math.PI / 2);
    return { g };
  }, []);
  const brackets = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (let x = -6.6; x <= 6.6; x += 0.55) {
      out.push({ p: [x, 14.46, 0.95] });
      if (Math.abs(x) > 4.3) out.push({ p: [x, 10.86, 0.95] });
    }
    for (let x = 7.1; x <= 17.3; x += 0.55) for (const s of [-1, 1]) out.push({ p: [s * x, 9.86, 0.95] }, { p: [s * x, 5.36, 0.95] });
    return out;
  }, []);

  const strands = useMemo(
    () => [
      { path: swag([-3.1, 9.0, 1.35], [0, 10.6, 1.4], 0.5), length: 4 },
      { path: swag([0, 10.6, 1.4], [3.1, 9.0, 1.35], 0.5), length: 4 },
      ...[-1, 1].flatMap((s) => [
        { path: swag([s * 3.5, 9.2, 1.45], [s * 3.5, 1.5, 1.45], 0), length: 7.7 },
        { path: swag([s * 6.7, 10.7, 1.45], [s * 3.6, 10.7, 1.45], 0.9), length: 3.8 },
      ]),
    ],
    [],
  );

  const lamps: Vec3[] = [-1, 1].flatMap((s) => [[s * 4.25, 6.4, 1.6], [s * 7.5, 6, 1.7], [s * 17, 3, 1.6]] as Vec3[]);

  return (
    <group>
      <mesh geometry={geo.stone} material={m.stone} dispose={null} />
      <mesh geometry={geo.trim} material={m.trim} dispose={null} />
      <mesh geometry={geo.gold} material={m.gold} dispose={null} />
      <mesh geometry={geo.lit} material={m.window} dispose={null} />
      <mesh geometry={geo.jali} material={m.jali} dispose={null} />
      <Toran />
      <Instances geometry={merlon.g} material={m.trim} items={merlons} />
      <Instances geometry={bracket.g} material={m.trim} items={brackets} />
      <Garlands strands={strands} />
      <Glows at={lamps} size={1.7} />
    </group>
  );
}
