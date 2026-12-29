import { useMemo } from "react";
import * as THREE from "three";
import { useMaterials } from "../objects/materials";
import { useGeometries } from "../objects/useDisposable";
import { Instances, type Item } from "../objects/Instances";
import { Garlands, swag, type Strand } from "../objects/Flowers";
import { Rangoli, Toran } from "../objects/Details";
import { Fire } from "../objects/Fire";
import { Flames } from "../objects/Flames";
import { leafGeometry } from "../utils/geometry_extra";
import { seeded } from "../utils/animationUtils";
import type { Vec3 } from "../config/types";
import { useWorld } from "../WorldContext";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";

const lathe = (points: [number, number][], segments = 32) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
const C = 4.3;

const lamps: { at: Vec3; s: number }[] = [{ at: [0, 0.92, 1.4], s: 1 }, { at: [-2.6, 0.92, 2.6], s: 0.62 }, { at: [2.6, 0.92, 2.6], s: 0.62 }];

/** Kerala wedding arrangement: nilavilakku lamps, nirapara and jasmine (the banana plants are part of the temple model). */
export function Offerings() {
  const m = useMaterials();
  const { state } = useWorld();
  const burst = useRef<THREE.Group>(null);
  const geo = useGeometries(
    () => ({
      vilakku: lathe([[0, 0], [0.52, 0], [0.54, 0.06], [0.3, 0.16], [0.12, 0.26], [0.09, 0.5], [0.15, 0.56], [0.07, 0.64], [0.07, 1.14], [0.16, 1.22], [0.08, 1.3], [0.09, 1.46], [0.44, 1.56], [0.48, 1.66], [0.4, 1.66], [0.08, 1.6], [0.06, 1.72], [0.13, 1.8], [0.05, 1.9], [0.08, 1.98], [0, 2.14]]),
      para: lathe([[0, 0], [0.34, 0], [0.36, 0.05], [0.3, 0.1], [0.34, 0.6], [0.4, 0.66], [0.38, 0.7], [0, 0.66]]),
      paddy: new THREE.ConeGeometry(0.34, 0.3, 24),
      grain: new THREE.SphereGeometry(0.018, 5, 4),
      seat: new THREE.BoxGeometry(1.3, 0.2, 0.9),
      foot: new THREE.BoxGeometry(0.14, 0.26, 0.14),
      cloth: new THREE.BoxGeometry(1.1, 0.05, 0.72),
      nut: new THREE.SphereGeometry(0.19, 16, 14),
      plantain: leafGeometry(1.5, 0.62, 0.02, 4, 10),
      paddyMat: new THREE.MeshStandardMaterial({ color: "#c9a24a", roughness: 0.9 }),
      spikeMat: new THREE.MeshStandardMaterial({ color: "#f1e4ac", roughness: 0.7 }),
    }),
    [],
  );

  const spike = useMemo<Item[]>(() => {
    // Coconut inflorescence (pookkula): beaded stalks fanning out of the paddy measure.
    const r = seeded(43);
    const out: Item[] = [];
    for (const x of [-1.35, 1.35]) {
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, lean = 0.1 + r() * 0.5, len = 0.55 + r() * 0.5;
        for (let k = 1; k <= 14; k++) {
          const t = k / 14;
          out.push({ p: [x + Math.cos(a) * lean * t * t, 1.72 + len * t - 0.12 * t * t, 1.9 + Math.sin(a) * lean * t * t], s: 1.3 - t * 0.5 });
        }
      }
    }
    return out;
  }, []);

  const strands = useMemo(() => {
    const out: { path: Strand; length: number; color?: number }[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const at = (u: number, y: number, d = C + 0.45): Vec3 => [Math.sin(a) * d + Math.cos(a) * u, y, Math.cos(a) * d - Math.sin(a) * u];
      out.push({ path: swag(at(-C, 6.35), at(0, 6.35), 0.75), length: 5, color: 3 });
      out.push({ path: swag(at(0, 6.35), at(C, 6.35), 0.75), length: 5, color: 3 });
      out.push({ path: swag(at(-C, 6.5), at(C, 6.5), 0.32), length: 8.7, color: 0 });
      for (let u = -3.5; u <= 3.51; u += 0.5) {
        const drop = 0.35 + Math.abs(u) * 0.34;
        out.push({ path: swag(at(u, 6.25, C), at(u, 6.25 - drop, C), 0), length: drop, color: 3 });
      }
    }
    for (const x of [-C, C]) for (const z of [-C, C]) {
      out.push({ path: (t) => [x + Math.cos(t * 30) * 0.4, 1.4 + t * 4.6, z + Math.sin(t * 30) * 0.4], length: 13, color: 3 });
    }
    return out;
  }, []);

  const wicks = useMemo(() => {
    const at: Vec3[] = [], sizes: number[] = [];
    for (const lamp of lamps) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
        at.push([lamp.at[0] + Math.cos(a) * 0.45 * lamp.s, lamp.at[1] + 1.66 * lamp.s, lamp.at[2] + Math.sin(a) * 0.45 * lamp.s]);
        sizes.push(0.5 * lamp.s);
      }
    }
    return { at, sizes };
  }, []);

  useFrame(() => {
    if (!burst.current) return;
    burst.current.visible = state.flare > 0.02;
    burst.current.scale.setScalar(Math.max(0.01, state.flare));
  });

  return (
    <group>
      {lamps.map((l) => <mesh key={String(l.at)} geometry={geo.vilakku} material={m.gold} position={l.at} scale={l.s} dispose={null} />)}
      <Flames at={wicks.at} sizes={wicks.sizes} />
      {/* the lamp surges as the invitation is born from it */}
      <group ref={burst} position={[0, 2.6, 1.4]}>
        <Fire position={[0, 0, 0]} />
      </group>
      {[-1.35, 1.35].map((x) => (
        <group key={x} position={[x, 0.92, 1.9]}>
          <mesh geometry={geo.para} material={m.copper} dispose={null} />
          <mesh geometry={geo.paddy} material={geo.paddyMat} position-y={0.8} dispose={null} />
        </group>
      ))}
      <Instances geometry={geo.grain} material={geo.spikeMat} items={spike} />
      <mesh geometry={geo.plantain} material={m.leaf} position={[0, 0.96, 2.4]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} dispose={null} />
      {[-0.35, 0.05, 0.42].map((x) => <mesh key={x} geometry={geo.nut} material={m.wood} position={[x, 1.15, 2.4]} scale={[1, 1.15, 1]} dispose={null} />)}
      {[-0.85, 0.85].map((x) => (
        <group key={x} position={[x, 1.18, -0.6]}>
          <mesh geometry={geo.seat} material={m.wood} dispose={null} />
          <mesh geometry={geo.cloth} material={m.fabric} position-y={0.12} dispose={null} />
          {[-0.55, 0.55].flatMap((fx) => [-0.35, 0.35].map((fz) => <mesh key={`${fx}${fz}`} geometry={geo.foot} material={m.gold} position={[fx, -0.15, fz]} dispose={null} />))}
        </group>
      ))}
      <Garlands strands={strands} radius={0.095} />
      <Toran y={6.3} z={4.85} width={8.4} />
      <Rangoli position={[0, 0.0, 9.6]} size={5.4} />
    </group>
  );
}
