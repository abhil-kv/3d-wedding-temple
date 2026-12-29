import { useCallback, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGeometries } from "../objects/useDisposable";
import { seeded } from "../utils/animationUtils";
import { useWorld } from "../WorldContext";
import { addFoliage, createLeafLight, updateLeafLight } from "./foliage";

type Area = [number, number, number, number]; // x0, x1, z0, z1
type Place = { p: [number, number, number]; s: [number, number, number]; yaw: number; tilt?: number };

/** A heart-shaped colocasia (chembu) leaf, held out on its stalk. */
function colocasiaLeaf(yaw: number, lean: number, height: number) {
  const leaf = new THREE.PlaneGeometry(1, 1, 8, 8);
  const p = leaf.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, t = p.getY(i) + 0.5;
    const half = 0.36 * Math.sin(Math.PI * Math.min(0.97, t * 0.85 + 0.12)) ** 0.7;
    const notch = t < 0.18 ? (0.18 - t) * 1.6 * (1 - Math.abs(u)) : 0;
    const x = u * half, z = t * 0.95 - 0.28 + notch;
    p.setXYZ(i, x, x * x * 0.9 - z * z * 0.28 + Math.sin(u * 9) * 0.008, z);
  }
  leaf.computeVertexNormals();
  leaf.rotateX(lean);
  leaf.translate(0, height, height * 0.42);
  const stalk = new THREE.CylinderGeometry(0.012, 0.028, Math.hypot(height, height * 0.42), 5, 3, true);
  stalk.translate(0, Math.hypot(height, height * 0.42) / 2, 0);
  stalk.rotateX(Math.atan2(height * 0.42, height));
  for (const g of [leaf, stalk]) g.rotateY(yaw);
  return [leaf, stalk];
}

/** A clump of arching fern fronds with pinnae. */
function fernClump() {
  const r = seeded(31), parts: number[] = [];
  const tri = (...v: THREE.Vector3[]) => v.forEach((p) => parts.push(p.x, p.y, p.z));
  for (let f = 0; f < 11; f++) {
    const yaw = f * 2.39996, len = 0.55 + r() * 0.45, rise = 0.4 + r() * 0.5;
    const out = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), side = new THREE.Vector3(-out.z, 0, out.x);
    const at = (t: number) => out.clone().multiplyScalar(t * len).setY(Math.sin(t * 2.3) * rise * len);
    for (let i = 1; i < 14; i++) {
      const t = i / 14, p = at(t), next = at(t + 0.06);
      const w = 0.17 * Math.sin(Math.PI * (t * 0.85 + 0.1));
      for (const s of [-1, 1]) tri(p, next, p.clone().addScaledVector(side, s * w).addScaledVector(out, 0.07).setY(p.y - w * 0.25));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(parts, 3));
  g.computeVertexNormals();
  return g;
}

const POND: Area = [-29, -8.8, 12, 53];
const inside = (x: number, z: number, [x0, x1, z0, z1]: Area) => x > x0 && x < x1 && z > z0 && z < z1;

/** Rejection-sampled placements, in clusters so planting looks grown rather than sprinkled. */
function scatter(seed: number, count: number, areas: Area[], y: number, size: [number, number], cluster = 1) {
  const r = seeded(seed), out: Place[] = [];
  while (out.length < count) {
    const [x0, x1, z0, z1] = areas[Math.floor(r() * areas.length)];
    const cx = x0 + r() * (x1 - x0), cz = z0 + r() * (z1 - z0);
    for (let k = 0; k < cluster && out.length < count; k++) {
      const x = cx + (k ? (r() - 0.5) * 1.8 : 0), z = cz + (k ? (r() - 0.5) * 1.8 : 0);
      if (inside(x, z, POND)) continue;
      const s = size[0] + r() * (size[1] - size[0]);
      out.push({ p: [x, y, z], s: [s, s * (0.85 + r() * 0.3), s], yaw: r() * Math.PI * 2, tilt: (r() - 0.5) * 0.12 });
    }
  }
  return out;
}

function Field({ geometry, material, items, colours, cast }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: Place[]; colours?: string[]; cast?: boolean }) {
  const place = useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const d = new THREE.Object3D(), c = new THREE.Color();
    items.forEach((it, i) => {
      d.position.set(...it.p);
      d.rotation.set(it.tilt ?? 0, it.yaw, 0);
      d.scale.set(...it.s);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      if (colours) mesh.setColorAt(i, c.set(colours[(i * 7 + (i >> 3)) % colours.length]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, colours]);
  return <instancedMesh key={items.length} ref={place} args={[geometry, material, items.length]} userData={{ noCast: !cast }} dispose={null} />;
}

const beds: Area[] = [[6.6, 8.4, 12, 66], [-8.4, -6.6, 12, 58], [9, 22, 10, 14], [-27, -10, 53.6, 60], [-33, -29.2, 12, 55], [8, 26, 58, 68]];
const lawns: Area[] = [[6.4, 28, 10, 68], [-9, -6.4, 10, 58], [-28, -9, 53.5, 68], [-36, -29, 10, 58]];
const LEAVES = ["#3f7a24", "#57902a", "#2f6420", "#6a9a30"];
const FERNS = ["#3c6e1e", "#507f22", "#2c5a1c"];
const STONES = ["#6d665c", "#837a6c", "#514c45"];
const FALLEN = ["#8a5a20", "#a8762a", "#5e4a1c", "#77661f"];

/** Procedural planting and ground litter, GPU instanced: a few kilobytes of code, thousands of pieces. */
export function Undergrowth() {
  const { quality, state } = useWorld();
  const share = quality.tier === "high" ? 1 : quality.tier === "medium" ? 0.55 : 0.25;
  const light = useMemo(() => createLeafLight(), []);

  const geo = useGeometries(() => {
    const chembu = mergeGeometries([0, 1, 2, 3, 4, 5].flatMap((i) => colocasiaLeaf(i * 2.39996, 0.25 + (i % 3) * 0.22, 0.45 + (i % 4) * 0.17)))!;
    const leafy = (options: THREE.MeshStandardMaterialParameters) => {
      const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55, ...options });
      addFoliage(m, light, { translucent: true, flutter: "transformed.x += sin(uWind * 1.6 + phase + position.y * 3.0) * position.y * position.y * 0.07;" });
      return m;
    };
    return {
      chembu, fern: fernClump(),
      stone: new THREE.DodecahedronGeometry(1, 0),
      dry: new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2).scale(1, 1, 0.5),
      pad: new THREE.CircleGeometry(1, 24, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2),
      petal: new THREE.SphereGeometry(1, 8, 6).scale(0.34, 0.08, 1).translate(0, 0, 0.85),
      leafMat: leafy({ color: "#ffffff" }),
      fernMat: leafy({ color: "#ffffff", roughness: 0.7 }),
      padMat: leafy({ color: "#2f6a30", roughness: 0.3 }),
      stoneMat: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, flatShading: true }),
      dryMat: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, side: THREE.DoubleSide }),
      petalMat: new THREE.MeshStandardMaterial({ color: "#f08cab", roughness: 0.5, emissive: "#3a0c1c" }),
    };
  }, [light]);

  const plants = useMemo(() => {
    const n = (count: number) => Math.round(count * share);
    // lotus on the pond: pads in drifts, a flower here and there, petals built from one shape
    const r = seeded(62);
    const water: Place[] = [], petals: Place[] = [];
    for (let i = 0; i < n(150); i++) {
      const drift = i % 9, x = -23.5 + ((drift * 5.3) % 9.5) + (r() - 0.5) * 2.6, z = 17 + drift * 3.6 + (r() - 0.5) * 2.4;
      const pad = 0.22 + r() * 0.33;
      water.push({ p: [x, -0.99 + r() * 0.008, z], s: [pad, 1, pad], yaw: r() * Math.PI * 2 });
      if (i % 7 !== 0) continue;
      for (let ring = 0; ring < 3; ring++) {
        for (let k = 0; k < 8; k++) {
          const s = 0.2 - ring * 0.035;
          petals.push({ p: [x + 0.2, -0.93 + ring * 0.05, z + 0.1], s: [s, s, s], yaw: (k / 8) * Math.PI * 2 + ring * 0.4, tilt: -0.25 - ring * 0.42 });
        }
      }
    }
    return {
      chembu: scatter(41, n(260), beds, -0.15, [0.5, 1.05], 3),
      ferns: scatter(42, n(620), beds, -0.14, [0.35, 0.85], 4),
      stones: scatter(43, n(700), lawns, -0.13, [0.04, 0.13], 5).map((s) => ({ ...s, s: [s.s[0], s.s[0] * 0.55, s.s[2]] as Place["s"] })),
      litter: scatter(44, n(1100), [...lawns, [-5.8, -2.6, 12, 70], [2.6, 5.8, 12, 70]], -0.06, [0.05, 0.12], 3),
      water, petals,
    };
  }, [share]);

  useFrame(({ camera, clock }) => updateLeafLight(light, camera, clock.elapsedTime, state.night, state.mandapGlow));

  return (
    <>
      <Field geometry={geo.chembu} material={geo.leafMat} items={plants.chembu} colours={LEAVES} cast />
      <Field geometry={geo.fern} material={geo.fernMat} items={plants.ferns} colours={FERNS} />
      <Field geometry={geo.stone} material={geo.stoneMat} items={plants.stones} colours={STONES} />
      <Field geometry={geo.dry} material={geo.dryMat} items={plants.litter} colours={FALLEN} />
      <Field geometry={geo.pad} material={geo.padMat} items={plants.water} />
      <Field geometry={geo.petal} material={geo.petalMat} items={plants.petals} />
    </>
  );
}
