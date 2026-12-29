import { useMemo } from "react";
import * as THREE from "three";
import { useMaterials } from "./materials";
import { useGeometries } from "./useDisposable";
import { Instances, type Item } from "./Instances";
import { cuspedArch, leafGeometry } from "../utils/geometry_extra";
import { rangoliTexture } from "../utils/textures";
import { seeded } from "../utils/animationUtils";
import type { Vec3 } from "../config/types";

/** Mango-leaf toran strung across the entrance, as at a traditional wedding threshold. */
export function Toran({ y = 10.05, z = 1.55, width = 7 }: { y?: number; z?: number; width?: number }) {
  const m = useMaterials();
  const geo = useGeometries(() => ({ leaf: leafGeometry(0.62, 0.22), cord: new THREE.BoxGeometry(1, 0.05, 0.05) }), []);
  const items = useMemo(() => {
    const r = seeded(13);
    const out: Item[] = [];
    for (let x = -width / 2; x <= width / 2; x += 0.17) out.push({ p: [x, y, z + r() * 0.05], r: [0, (r() - 0.5) * 0.9, (r() - 0.5) * 0.35], s: 0.85 + r() * 0.3 });
    return out;
  }, [y, z, width]);
  return (
    <>
      <mesh geometry={geo.cord} material={m.gold} position={[0, y, z]} scale={[width, 1, 1]} dispose={null} />
      <Instances geometry={geo.leaf} material={m.leaf} items={items} />
    </>
  );
}

const corners: [number, number][] = [[-5, -5], [5, -5], [-5, 5], [5, 5]];

/** Banana plants at the four corners of the mandap, a customary symbol of prosperity. */
export function BananaPlants() {
  const m = useMaterials();
  const geo = useGeometries(() => ({ leaf: leafGeometry(2.7, 0.85, 0.34), stem: new THREE.CylinderGeometry(0.13, 0.22, 3.4, 10) }), []);
  const { leaves, stems } = useMemo(() => {
    const r = seeded(17);
    const leaves: Item[] = [], stems: Item[] = [];
    for (const [cx, cz] of corners) {
      const x = cx * 1.12, z = cz * 1.12;
      stems.push({ p: [x, 2.4, z] });
      for (let i = 0; i < 9; i++) {
        const yaw = (i / 9) * Math.PI * 2 + r();
        // Blades grow upward then arch over: flip the hanging leaf and tilt it outward.
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI - 0.35 - r() * 0.75, yaw, 0, "YXZ"));
        const e = new THREE.Euler().setFromQuaternion(q);
        leaves.push({ p: [x, 3.2 + r() * 1.3, z], r: [e.x, e.y, e.z], s: 0.75 + r() * 0.4 });
      }
    }
    return { leaves, stems };
  }, []);
  return (
    <>
      <Instances geometry={geo.stem} material={m.leaf} items={stems} />
      <Instances geometry={geo.leaf} material={m.leaf} items={leaves} />
    </>
  );
}

/** Stacked kalash (water pots) crowned with mango leaves and a coconut. */
export function KalashStacks() {
  const m = useMaterials();
  const geo = useGeometries(
    () => ({
      pot: new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.46, 0.16], [0.52, 0.36], [0.42, 0.56], [0.22, 0.66], [0.2, 0.74], [0.3, 0.8], [0.26, 0.82], [0, 0.82]].map(([x, y]) => new THREE.Vector2(x, y)), 24),
      nut: new THREE.SphereGeometry(0.22, 14, 12),
      leaf: leafGeometry(0.55, 0.2, 0.5),
    }),
    [],
  );
  const { pots, nuts, leaves } = useMemo(() => {
    const pots: Item[] = [], nuts: Item[] = [], leaves: Item[] = [];
    const spots: Vec3[] = [[-5, 0.95, 5], [5, 0.95, 5], [-2.9, 0, 8.2], [2.9, 0, 8.2]];
    for (const [x, y, z] of spots) {
      let top = y;
      for (const s of [1, 0.78, 0.6]) {
        pots.push({ p: [x, top, z], s });
        top += 0.8 * s;
      }
      nuts.push({ p: [x, top + 0.16, z], s: [1, 1.2, 1] });
      for (let i = 0; i < 7; i++) {
        const e = new THREE.Euler(-2.1, (i / 7) * Math.PI * 2, 0, "YXZ");
        const f = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(e));
        leaves.push({ p: [x, top, z], r: [f.x, f.y, f.z] });
      }
    }
    return { pots, nuts, leaves };
  }, []);
  return (
    <>
      <Instances geometry={geo.pot} material={m.copper} items={pots} />
      <Instances geometry={geo.nut} material={m.wood} items={nuts} />
      <Instances geometry={geo.leaf} material={m.leaf} items={leaves} />
    </>
  );
}

/** Stepped copper fire altar with crossed firewood. */
export function HavanKund() {
  const m = useMaterials();
  const geo = useGeometries(
    () => ({ step: new THREE.BoxGeometry(1, 1, 1), log: new THREE.CylinderGeometry(0.055, 0.07, 0.95, 8), rim: cuspedArch(0.1, 0, 0.1, 0.02, 0.02, 2) }),
    [],
  );
  const logs: { p: Vec3; r: Vec3 }[] = [];
  for (let layer = 0; layer < 3; layer++) {
    for (const d of [-0.2, 0.2]) {
      const along = layer % 2 === 0;
      logs.push({ p: along ? [0, 1.5 + layer * 0.1, d] : [d, 1.5 + layer * 0.1, 0], r: along ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0] });
    }
  }
  return (
    <group position={[0, 0, 1.4]}>
      {[[1.9, 1.04], [1.6, 1.2], [1.3, 1.36]].map(([w, y], i) => (
        <mesh key={w} geometry={geo.step} material={i === 1 ? m.gold : m.copper} position={[0, y, 0]} scale={[w, 0.17, w]} dispose={null} />
      ))}
      {logs.map((l, i) => <mesh key={i} geometry={geo.log} material={m.wood} position={l.p} rotation={l.r} dispose={null} />)}
    </group>
  );
}

export function Rangoli({ position, size }: { position: Vec3; size: number }) {
  const geo = useGeometries(() => {
    const map = rangoliTexture();
    return { map, plane: new THREE.PlaneGeometry(1, 1), material: new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 }) };
  }, []);
  return <mesh geometry={geo.plane} material={geo.material} position={[position[0], position[1] + 0.03, position[2]]} rotation-x={-Math.PI / 2} scale={size} dispose={null} />;
}
