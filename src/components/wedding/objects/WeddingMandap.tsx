import { useMemo } from "react";
import * as THREE from "three";
import { useMaterials } from "./materials";
import { useGeometries } from "./useDisposable";
import { Glows } from "./Glows";
import { Garlands, swag, type Strand } from "./Flowers";
import { BananaPlants, HavanKund, KalashStacks, Rangoli } from "./Details";
import { Fire } from "./Fire";
import { cuspedArch } from "../utils/geometry_extra";
import { archFrame, Batch, columnGeometry, domeGeometry } from "../utils/geometry";
import type { Vec3 } from "../config/types";

const C = 4.2; // pillar offset from centre
const corners = [[-C, -C], [C, -C], [-C, C], [C, C]] as const;

function curtain() {
  const g = new THREE.PlaneGeometry(1.5, 6.2, 30, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const tie = 1 - 0.55 * Math.exp(-((y + 0.6) ** 2)); // gathered at the tie-back
    p.setXYZ(i, x * tie, y, Math.sin(x * 16) * 0.09);
  }
  g.computeVertexNormals();
  return g;
}

/** Procedural mandap, local origin at floor centre. Replace via `models.mandap`. */
export function WeddingMandap() {
  const m = useMaterials();
  const geo = useGeometries(() => {
    const marble = new Batch(), trim = new Batch(), gold = new Batch(), red = new Batch();
    // Stepped plinth
    [[13.6, 0.3], [12.4, 0.6], [11.2, 0.9]].forEach(([w, top]) => marble.box(w, 0.3, w, [0, top - 0.15, 0]));
    gold.box(11.25, 0.06, 11.25, [0, 0.87, 0]);
    marble.box(11, 0.08, 11, [0, 0.91, 0]);
    for (const [x, z] of corners) {
      trim.box(1.3, 0.8, 1.3, [x, 1.35, z]);
      gold.add(columnGeometry(16), { p: [x, 1.7, z], s: [0.85, 5.3, 0.85] });
      trim.box(1.2, 0.3, 1.2, [x, 7.1, z]);
      gold.add(domeGeometry(16), { p: [x, 7.9, z], s: 0.7 });
    }
    // Beams, scalloped arches on all four faces, and tiered roof
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const at = (d: number, y: number): Vec3 => [Math.sin(a) * d, y, Math.cos(a) * d];
      trim.add(new THREE.BoxGeometry(C * 2 + 1.4, 0.55, 0.7), { p: at(C, 7.5), r: [0, a, 0] });
      gold.add(new THREE.BoxGeometry(C * 2 + 1.7, 0.1, 0.95), { p: at(C, 7.85), r: [0, a, 0] });
      gold.add(cuspedArch(C - 0.45, 5.0, 7.0, 0.16, 0.16, 7), { p: at(C - 0.08, 0), r: [0, a, 0] });
    }
    trim.add(new THREE.CylinderGeometry(3.4, 4.6, 0.6, 8), { p: [0, 8.15, 0], r: [0, Math.PI / 8, 0] });
    red.add(new THREE.CylinderGeometry(3.0, 3.3, 0.8, 8), { p: [0, 8.85, 0], r: [0, Math.PI / 8, 0] });
    gold.add(domeGeometry(32), { p: [0, 9.25, 0], s: 2.9 });
    gold.add(new THREE.SphereGeometry(0.42, 14, 12), { p: [0, 14.6, 0] });
    gold.add(new THREE.ConeGeometry(0.16, 0.9, 10), { p: [0, 15.3, 0] });
    // Two thrones
    for (const x of [-1.5, 1.5]) {
      red.box(1.5, 0.3, 1.3, [x, 1.65, -1.4]);
      red.box(1.3, 1.9, 0.22, [x, 2.7, -2.0]);
      gold.add(archFrame(0.7, 1.7, 3.3, 4.2, 0.13, 0.26), { p: [x, 0, -2.15] });
      for (const dx of [-0.75, 0.75]) {
        gold.box(0.16, 0.16, 1.3, [x + dx, 2.25, -1.4]);
        for (const dz of [-1.95, -0.85]) gold.box(0.16, 1.1, 0.16, [x + dx, 1.5, dz]);
      }
    }
    return {
      marble: marble.build(4), trim: trim.build(), gold: gold.build(), red: red.build(),
      curtain: curtain(), pot: new THREE.SphereGeometry(0.4, 14, 10),
    };
  }, []);

  const strands = useMemo(() => {
    const out: { path: Strand; length: number; color?: number }[] = [];
    for (const [x, z] of corners) {
      // Spiral wrapped around each pillar
      out.push({ path: (t) => [x + Math.cos(t * 26) * 0.42, 1.9 + t * 4.8, z + Math.sin(t * 26) * 0.42], length: 12, color: 3 });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const at = (u: number, y: number, d = C + 0.5): Vec3 => [Math.sin(a) * d + Math.cos(a) * u, y, Math.cos(a) * d - Math.sin(a) * u];
      out.push({ path: swag(at(-C, 7.3), at(0, 7.3), 0.85), length: 5, color: 0 });
      out.push({ path: swag(at(0, 7.3), at(C, 7.3), 0.85), length: 5, color: 0 });
      // Hanging strings, short in the middle to frame the couple's seats
      for (let u = -3.3; u <= 3.31; u += 0.825) {
        const drop = 0.5 + Math.abs(u) * 0.42;
        out.push({ path: swag(at(u, 7.2, C), at(u, 7.2 - drop, C), 0), length: drop, color: Math.round(u / 0.825) % 2 ? 3 : 1 });
      }
    }
    return out;
  }, []);

  const lamps: Vec3[] = [[-C, 5.2, C + 0.9], [C, 5.2, C + 0.9], [-2.2, 5.6, 0], [2.2, 5.6, 0], [0, 6.2, -2]];

  return (
    <group>
      <mesh geometry={geo.marble} material={m.marble} dispose={null} />
      <mesh geometry={geo.trim} material={m.trim} dispose={null} />
      <mesh geometry={geo.gold} material={m.gold} dispose={null} />
      <mesh geometry={geo.red} material={m.fabric} dispose={null} />
      {corners.map(([x, z]) => (
        <mesh key={`${x}${z}`} geometry={geo.curtain} material={m.fabric} position={[x - Math.sign(x) * 0.95, 4.1, z]} dispose={null} />
      ))}
      <HavanKund />
      <Fire position={[0, 1.55, 1.4]} />
      <BananaPlants />
      <KalashStacks />
      <Rangoli position={[0, 0.02, 9.6]} size={5.4} />
      <Garlands strands={strands} radius={0.115} />
      {lamps.map((p) => (
        <mesh key={String(p)} geometry={geo.pot} material={m.flame} position={p} scale={0.32} dispose={null} />
      ))}
      <Glows at={lamps} size={1.5} />
    </group>
  );
}
