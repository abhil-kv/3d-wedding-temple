import { useMemo } from "react";
import * as THREE from "three";
import { WeddingMandap } from "../objects/WeddingMandap";
import { ModelSlot } from "../objects/ModelSlot";
import { useMaterials } from "../objects/materials";
import { useGeometries } from "../objects/useDisposable";
import { Glows } from "../objects/Glows";
import { archFrame, archHole, Batch, domeGeometry, extrude } from "../utils/geometry";
import type { Vec3 } from "../config/types";
import { useWorld } from "../WorldContext";

export const MANDAP_Z = -52;

/** The mandap and the glowing arched screen that closes the vista behind it. */
export function MandapScene() {
  const { template } = useWorld();
  const m = useMaterials();
  const xs = useMemo(() => [-18, -12, -6, 0, 6, 12, 18], []);
  const geo = useGeometries(() => {
    const stone = new Batch(), trim = new Batch(), gold = new Batch(), lit = new Batch();
    const wall = new THREE.Shape();
    wall.moveTo(-21, 0);
    wall.lineTo(21, 0);
    wall.lineTo(21, 10.5);
    wall.lineTo(-21, 10.5);
    for (const x of [-18, -12, -6, 0, 6, 12, 18]) wall.holes.push(archHole(x, 1.4, 2, 5.6, 8.2));
    stone.add(extrude(wall, 0.8), { p: [0, 0, -13] });
    lit.add(new THREE.PlaneGeometry(40, 7.4), { p: [0, 5, -13.3] });
    for (const x of [-18, -12, -6, 0, 6, 12, 18]) {
      trim.add(archFrame(2, 1.4, 5.6, 8.2, 0.25, 0.2), { p: [x, 0, -12.2] });
      for (let dx = -1.5; dx <= 1.5; dx += 0.5) gold.box(0.04, 6.8, 0.04, [x + dx, 4.6, -12.7]);
      for (let y = 2; y <= 7; y += 0.5) gold.box(4, 0.04, 0.04, [x, y, -12.7]);
    }
    trim.box(42.4, 0.35, 1.2, [0, 10.6, -12.6]);
    for (const x of [-21, -9, 9, 21]) gold.add(domeGeometry(16), { p: [x, 10.8, -12.6], s: 1.5 });
    return { stone: stone.build(5), trim: trim.build(), gold: gold.build(), lit: lit.build() };
  }, []);

  const jali = useGeometries(() => ({ m: new THREE.MeshBasicMaterial({ color: "#5e2a2a" }), wall: new THREE.MeshStandardMaterial({ color: "#8a5548", roughness: 0.9 }) }), []);
  const lanterns: Vec3[] = xs.map((x) => [x, 9.2, -11.6]);

  return (
    <group position={[0, 0, MANDAP_Z]}>
      <ModelSlot url={template.models.mandap}>
        <WeddingMandap />
      </ModelSlot>
      <mesh geometry={geo.stone} material={jali.wall} dispose={null} />
      <mesh geometry={geo.trim} material={m.trim} dispose={null} />
      <mesh geometry={geo.gold} material={m.gold} dispose={null} />
      <mesh geometry={geo.lit} material={jali.m} dispose={null} />
      <Glows at={lanterns} size={1.8} />
    </group>
  );
}
