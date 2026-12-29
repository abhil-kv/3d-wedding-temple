import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGeometries } from "./useDisposable";
import { useMaterials } from "./materials";
import { Instances, type Item } from "./Instances";
import { GroundDecals } from "./GroundDecals";
import { Batch } from "../utils/geometry";
import { leafGeometry, marigoldGeometry } from "../utils/geometry_extra";
import { canvasTexture } from "../utils/textures";
import { seeded } from "../utils/animationUtils";
import type { Vec3 } from "../config/types";
import { useWorld } from "../WorldContext";

/*
 * A charbagh-style forecourt, mirrored about the path:
 * path | kerb | water channel | flower border | lawn with cypresses | palms
 */
const LAWN_Y = -0.2;
const Z0 = 9.5, Z1 = 74;
const SIDES = [-1, 1];
const CYPRESS_ROWS = [15, 22.5, 30, 37.5, 45, 52.5, 60];

/** Adds wind to a standard material; `uTime` is shared so one update drives every plant. */
function windy(material: THREE.MeshStandardMaterial, time: { value: number }, strength: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = "uniform float uTime;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float bend = position.y * position.y * ${strength.toFixed(3)};
      transformed.x += sin(uTime * 1.6 + root.x * 0.7 + root.z * 0.45) * bend;
      transformed.z += cos(uTime * 1.1 + root.z * 0.8) * bend * 0.6;`,
    );
  };
  material.customProgramCacheKey = () => `wind-${strength}`;
  return material;
}

function bladeGeometry() {
  const g = new THREE.PlaneGeometry(0.075, 1, 1, 3);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  const colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i);
    p.setX(i, p.getX(i) * (1 - t * 0.9));
    p.setZ(i, t * t * 0.28);
    const shade = 0.35 + t * 0.85; // dark at the soil, sunlit at the tip
    colours.set([shade, shade, shade], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const normals = g.attributes.normal;
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 0.85, 0.52); // light like a lawn, not like cards
  return g;
}

/** A sprig of small pointed leaves, the unit that trees and shrubs are built from. */
function sprigGeometry() {
  const batch = new Batch();
  const r = seeded(71);
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2;
    batch.add(leafGeometry(0.75 + r() * 0.45, 0.3, 0.25, 2, 3), { r: [Math.PI * 0.62 + r() * 0.75, a, 0], p: [(r() - 0.5) * 0.45, (r() - 0.5) * 0.7, (r() - 0.5) * 0.45] });
  }
  return batch.build();
}

function frondGeometry() {
  const batch = new Batch();
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    points.push(new THREE.Vector3(0, Math.sin(t * 2.1) * 1.25 - t * t * 0.9, t * 3.8));
  }
  batch.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.035, 4));
  points.slice(2).forEach((p, i) => {
    const length = 1.05 * Math.sin(((i + 2) / 23) * Math.PI) + 0.2;
    for (const s of SIDES) batch.add(leafGeometry(length, 0.13, 0.1, 1, 3), { p: [p.x, p.y, p.z], r: [-1.05, s * 1.05, 0] });
  });
  return batch.build();
}

function lawnTexture() {
  const tex = canvasTexture(512, 512, (c) => {
    const r = seeded(47);
    c.fillStyle = "#31471d";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      c.strokeStyle = `hsl(${74 + r() * 34}, ${34 + r() * 30}%, ${13 + r() * 24}%)`;
      c.lineWidth = 1 + r() * 1.6;
      const x = r() * 512, y = r() * 512;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 8, y - 3 - r() * 9);
      c.stroke();
    }
  });
  tex.repeat.set(5, 14);
  return tex;
}

function ripples() {
  const tex = canvasTexture(256, 256, (c) => {
    c.fillStyle = "rgb(128,128,255)";
    c.fillRect(0, 0, 256, 256);
    const r = seeded(59);
    for (let i = 0; i < 260; i++) {
      c.strokeStyle = r() > 0.5 ? "rgba(150,128,250,0.5)" : "rgba(106,128,250,0.5)";
      c.lineWidth = 2 + r() * 4;
      const x = r() * 256, y = r() * 256;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 14, y - 5 - r() * 5, x + 30 + r() * 20, y);
      c.stroke();
    }
  }, false);
  tex.repeat.set(1, 24);
  return tex;
}

function useGardenAssets() {
  return useGeometries(() => {
    const time = { value: 0 };
    const lawnMap = lawnTexture(), waterMap = ripples();
    const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
    return {
      blade: bladeGeometry(),
      sprig: sprigGeometry(),
      frond: frondGeometry(),
      trunk: new THREE.CylinderGeometry(0.11, 0.2, 1, 9),
      palmTrunk: new THREE.CylinderGeometry(0.2, 0.34, 1, 12),
      ringScar: new THREE.TorusGeometry(0.29, 0.035, 5, 14),
      urn: new THREE.LatheGeometry([[0, 0], [0.45, 0], [0.4, 0.12], [0.2, 0.22], [0.55, 0.55], [0.68, 0.85], [0.75, 0.9], [0.62, 0.94], [0, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 18),
      flower: marigoldGeometry(1),
      plane: new THREE.PlaneGeometry(1, 1),
      box: new THREE.BoxGeometry(1, 1, 1),
      grassMat: windy(std({ color: "#ffffff", vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), time, 0.22),
      leafMat: windy(std({ color: "#ffffff", roughness: 0.66, side: THREE.DoubleSide }), time, 0.045),
      bark: std({ color: "#6a4c35", roughness: 0.95 }),
      petal: std({ color: "#ffffff", roughness: 0.75, vertexColors: true }),
      lawn: std({ map: lawnMap, roughness: 1 }),
      soil: std({ color: "#2c1a10", roughness: 1 }),
      water: new THREE.MeshPhysicalMaterial({ color: "#0e2a2c", roughness: 0.06, metalness: 0.35, normalMap: waterMap, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 1, envMapIntensity: 2.2 }),
      lawnMap, waterMap,
      time: { dispose() {}, ...time, uniform: time },
    };
  }, []);
}

/** A patch of swaying grass spread over ground rectangles [x0, x1, z0, z1], in proportion to their area. */
export function GrassField({ areas, y }: { areas: [number, number, number, number][]; y: number }) {
  const a = useGardenAssets();
  useFrame(({ clock }) => {
    a.time.uniform.value = clock.elapsedTime;
  });
  return <Grass geometry={a.blade} material={a.grassMat} areas={areas} y={y} />;
}

function Grass({ geometry, material, areas, y }: { geometry: THREE.BufferGeometry; material: THREE.Material; areas?: [number, number, number, number][]; y?: number }) {
  const { quality } = useWorld();
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const r = seeded(101);
    const dummy = new THREE.Object3D(), colour = new THREE.Color();
    const sizes = areas?.map(([x0, x1, z0, z1]) => (x1 - x0) * (z1 - z0));
    const total = sizes?.reduce((a, b) => a + b, 0) ?? 0;
    for (let i = 0; i < quality.grass; i++) {
      const side = i % 2 ? 1 : -1;
      // Denser and finer close to the path, where the visitor looks.
      const x = 9.1 + Math.pow(r(), 1.6) * 15;
      dummy.position.set(side * x, LAWN_Y, Z0 + Math.pow(r(), 1.15) * (Z1 - Z0));
      if (areas && sizes) {
        let pick = r() * total, j = 0;
        while (pick > sizes[j] && j < areas.length - 1) pick -= sizes[j++];
        const [x0, x1, z0, z1] = areas[j];
        dummy.position.set(x0 + r() * (x1 - x0), y ?? LAWN_Y, z0 + r() * (z1 - z0));
      }
      dummy.rotation.set((r() - 0.5) * 0.5, r() * Math.PI * 2, (r() - 0.5) * 0.5);
      dummy.scale.set(0.8 + r() * 0.8, 0.22 + r() * r() * 0.42, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, colour.setHSL(0.21 + r() * 0.08, 0.42 + r() * 0.25, 0.2 + r() * 0.16));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }, [quality.grass, areas, y]);
  return <instancedMesh key={quality.grass} ref={ref} args={[geometry, material, quality.grass]} frustumCulled={false} userData={{ noCast: true }} dispose={null} />;
}

/** Scatters sprigs over a shape of revolution: `profile(t)` gives the radius at height fraction t. */
function crown(out: Item[], r: () => number, [x, y, z]: Vec3, height: number, radius: number, profile: (t: number) => number, count: number, sprig: number, hue: number) {
  const colour = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = (i + r()) / count, a = i * 2.39996 + r() * 0.6;
    const depth = i % 4 === 0 ? 0.45 : 0.82 + r() * 0.28; // a few inner sprigs stop see-through
    const rr = radius * profile(t) * depth;
    colour.setHSL(hue + r() * 0.04, 0.4 + r() * 0.2, 0.09 + depth * 0.1 + t * 0.05 + r() * 0.04);
    out.push({
      p: [x + Math.cos(a) * rr, y + t * height, z + Math.sin(a) * rr],
      r: [(r() - 0.5) * 0.7, -a + Math.PI / 2, (r() - 0.5) * 0.7],
      s: sprig * (0.75 + r() * 0.5) * (1 - t * 0.35),
      color: `#${colour.getHexString()}`,
    });
  }
}

export function Garden() {
  const { quality } = useWorld();
  const m = useMaterials();
  const a = useGardenAssets();

  const layout = useMemo(() => {
    const r = seeded(131);
    const leaves: Item[] = [], trunks: Item[] = [], shade: Vec3[] = [], urns: Item[] = [], flowers: Item[] = [];
    const palms: Item[] = [], fronds: Item[] = [], scars: Item[] = [];
    const density = quality.foliage;
    const petals = ["#f2a01f", "#d91f46", "#f6d25a", "#f7ece0", "#e8577c"];

    for (const s of SIDES) {
      // Tall Italian cypresses, the classic charbagh tree, each in a brass urn
      for (const z of CYPRESS_ROWS) {
        const x = s * (10.6 + (r() - 0.5) * 0.3), height = 6 + r() * 1.3;
        trunks.push({ p: [x, 0.75, z], s: [1, 1.9, 1] });
        crown(leaves, r, [x, 0.9, z], height, 1.05, (t) => Math.sin(Math.min(1, t * 0.86 + 0.13) * Math.PI) ** 0.8 * (1 - t * 0.35), Math.round(520 * density), 0.34 / Math.sqrt(density), 0.29);
        urns.push({ p: [x, LAWN_Y, z], s: [1.15, 0.85, 1.15] });
        shade.push([x, LAWN_Y + 0.02, z]);
      }
      // Rounded flowering shrubs between them
      for (const z of CYPRESS_ROWS.slice(0, -1).map((v) => v + 3.75)) {
        const x = s * (11.6 + r() * 0.8);
        crown(leaves, r, [x, -0.05, z], 1.5, 1.05, (t) => Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)), Math.round(150 * density), 0.3 / Math.sqrt(density), 0.25);
        for (let i = 0; i < 34; i++) {
          const th = r() * Math.PI * 2, ph = r() * 1.2;
          flowers.push({ p: [x + Math.cos(th) * Math.sin(ph) * 1.15, 0.7 + Math.cos(ph) * 0.82, z + Math.sin(th) * Math.sin(ph) * 1.15], s: 0.075, color: petals[s > 0 ? 1 : 4] });
        }
        shade.push([x, LAWN_Y + 0.02, z]);
      }
      // Flower border beside the water
      for (let z = Z0; z < Z1; z += 0.2) {
        const band = Math.floor(z / 3.75);
        for (let i = 0; i < 2; i++) {
          flowers.push({ p: [s * (8.35 + i * 0.36 + r() * 0.2), LAWN_Y + 0.22 + r() * 0.14, z + r() * 0.2], r: [r(), r() * 3, r()], s: 0.11 + r() * 0.07, color: petals[[0, 1, 2, 3][(band + i) % 4]] });
        }
      }
      // Date palms behind, for depth against the sky
      for (const z of [14, 27, 40, 53, 66]) {
        const x = s * (18 + r() * 5), height = 8 + r() * 3.5, lean = s * (r() * 0.09);
        palms.push({ p: [x, height / 2, z], r: [0, 0, -lean], s: [1, height, 1] });
        const top: Vec3 = [x + lean * height * 0.5, height, z];
        for (let y = 0.6; y < height - 0.3; y += 0.45) scars.push({ p: [x + lean * (y - height / 2), y, z], r: [Math.PI / 2, 0, 0], s: 1.05 - (y / height) * 0.3 });
        for (let i = 0; i < 13; i++) {
          const yaw = (i / 13) * Math.PI * 2 + r() * 0.5;
          const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55 + r() * 0.95, yaw, 0, "YXZ")));
          fronds.push({ p: top, r: [q.x, q.y, q.z], s: 0.85 + r() * 0.3, color: i % 3 ? "#3f5f24" : "#59722a" });
        }
        shade.push([x, LAWN_Y + 0.02, z]);
      }
    }
    return { leaves, trunks, shade, urns, flowers, palms, fronds, scars };
  }, [quality.foliage]);

  useFrame(({ clock }) => {
    a.time.uniform.value = clock.elapsedTime;
    a.waterMap.offset.y = -clock.elapsedTime * 0.012;
  });

  const depth = Z1 - Z0, mid = (Z0 + Z1) / 2;

  return (
    <group>
      {SIDES.map((s) => (
        <group key={s}>
          <mesh geometry={a.plane} material={a.lawn} position={[s * 24, LAWN_Y, mid]} rotation-x={-Math.PI / 2} scale={[31.4, depth, 1]} dispose={null} />
          <mesh geometry={a.box} material={a.water} position={[s * 7, -0.3, mid]} scale={[1.5, 0.2, depth]} userData={{ noCast: true }} dispose={null} />
          {[6.12, 7.9].map((x) => <mesh key={x} geometry={a.box} material={m.trim} position={[s * x, -0.13, mid]} scale={[0.3, 0.3, depth]} dispose={null} />)}
          <mesh geometry={a.box} material={a.soil} position={[s * 8.6, -0.22, mid]} scale={[1.1, 0.14, depth]} dispose={null} />
        </group>
      ))}
      <Grass geometry={a.blade} material={a.grassMat} />
      <Instances geometry={a.trunk} material={a.bark} items={layout.trunks} />
      <Instances geometry={a.sprig} material={a.leafMat} items={layout.leaves} />
      <Instances geometry={a.urn} material={m.copper} items={layout.urns} />
      <Instances geometry={a.flower} material={a.petal} items={layout.flowers} />
      <Instances geometry={a.palmTrunk} material={a.bark} items={layout.palms} />
      <Instances geometry={a.ringScar} material={a.bark} items={layout.scars} />
      <Instances geometry={a.frond} material={a.leafMat} items={layout.fronds} />
      <GroundDecals at={layout.shade} size={4.2} kind="shadow" />
    </group>
  );
}
