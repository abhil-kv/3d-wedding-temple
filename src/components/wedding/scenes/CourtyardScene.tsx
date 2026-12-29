import { useMemo } from "react";
import * as THREE from "three";
import { useMaterials } from "../objects/materials";
import { useGeometries } from "../objects/useDisposable";
import { Instances, type Item } from "../objects/Instances";
import { Garlands, swag } from "../objects/Flowers";
import { Glows } from "../objects/Glows";
import { Flames } from "../objects/Flames";
import { GroundDecals } from "../objects/GroundDecals";
import { archFrame, archHole, Batch, columnGeometry, domeGeometry, extrude } from "../utils/geometry";
import type { Vec3 } from "../config/types";
import { cuspedArch } from "../utils/geometry_extra";

const BAY = 5;
const bayZ = Array.from({ length: 8 }, (_, i) => -4 - i * BAY);

/** Arcaded courtyard between the doors and the mandap, plus the shared ground. */
export function CourtyardScene() {
  const m = useMaterials();

  const geo = useGeometries(() => {
    const stone = new Batch(), trim = new Batch(), gold = new Batch(), floor = new Batch(), runner = new Batch();
    floor.box(46, 0.5, 90, [0, -0.3, -36]); // terrace
    floor.box(12, 0.4, 76, [0, -0.3, 45]); // causeway to the entrance
    runner.box(4.2, 0.04, 100, [0, -0.02, 18]);
    for (const x of [-2.3, 2.3]) gold.box(0.14, 0.05, 100, [x, -0.01, 18]);

    const wall = new THREE.Shape();
    wall.moveTo(-BAY / 2, 0);
    wall.lineTo(BAY / 2, 0);
    wall.lineTo(BAY / 2, 8);
    wall.lineTo(-BAY / 2, 8);
    wall.holes.push(archHole(0, 0.05, 1.8, 4.4, 6.5));
    for (const s of [-1, 1]) {
      const r: Vec3 = [0, (-s * Math.PI) / 2, 0];
      for (const z of bayZ) {
        stone.add(extrude(wall, 0.8), { p: [s * 12.4, 0, z], r });
        trim.add(archFrame(1.8, 0, 4.4, 6.5, 0.22, 0.2), { p: [s * 11.6, 0, z], r });
        trim.add(cuspedArch(1.8, 4.4, 6.5, 0.1, 0.16), { p: [s * 11.75, 0, z], r });
        stone.box(0.3, 8, BAY, [s * 14.6, 4, z]); // back wall of the gallery
        trim.add(columnGeometry(12), { p: [s * 11.2, 0, z + BAY / 2], s: [0.75, 7.9, 0.75] });
        trim.box(1.9, 0.3, BAY, [s * 11.6, 8.15, z]);
        gold.box(0.1, 0.1, BAY, [s * 10.66, 8.34, z]);
        gold.add(domeGeometry(14), { p: [s * 12, 8.3, z + BAY / 2], s: 0.85 });
      }
    }
    return { stone: stone.build(5), trim: trim.build(), gold: gold.build(), floor: floor.build(4), runner: runner.build() };
  }, []);

  const props = useGeometries(
    () => ({
      diya: new THREE.CylinderGeometry(0.2, 0.11, 0.12, 10),
      ground: new THREE.PlaneGeometry(600, 600),
      earth: new THREE.MeshStandardMaterial({ color: "#3d1d1f", roughness: 1 }),
    }),
    [],
  );

  const layout = useMemo(() => {
    const diyas: Item[] = [], flames: Vec3[] = [], glows: Vec3[] = [];
    for (let z = 8; z >= -40; z -= 2.4) {
      for (const x of [-2.9, 2.9]) {
        diyas.push({ p: [x, 0.07, z] });
        flames.push([x, 0.11, z]);
      }
    }
    const strands = [];
    for (const z of [-6, -11]) {
      strands.push({ path: swag([-11, 8.2, z], [0, 9.6, z], 1.2), length: 11.6 }, { path: swag([0, 9.6, z], [11, 8.2, z], 1.2), length: 11.6 });
    }
    for (const z of bayZ) for (const x of [-12, 12]) glows.push([x, 4.6, z]);
    // Side swags between the arcade columns keep the courtyard dressed without crossing the view.
    for (const z of bayZ) for (const x of [-10.8, 10.8]) strands.push({ path: swag([x, 7.4, z + BAY / 2], [x, 7.4, z - BAY / 2], 1.1), length: 5.6 });
    const columns: Vec3[] = bayZ.flatMap((z) => [-11.2, 11.2].map((x): Vec3 => [x, -0.03, z + BAY / 2]));
    return { diyas, flames, glows, strands, columns };
  }, []);

  return (
    <group>
      <mesh geometry={props.ground} material={props.earth} rotation-x={-Math.PI / 2} position={[0, -0.56, 0]} dispose={null} />
      <mesh geometry={geo.floor} material={m.marble} dispose={null} />
      <mesh geometry={geo.runner} material={m.fabric} dispose={null} />
      <mesh geometry={geo.stone} material={m.stone} dispose={null} />
      <mesh geometry={geo.trim} material={m.trim} dispose={null} />
      <mesh geometry={geo.gold} material={m.gold} dispose={null} />
      <Instances geometry={props.diya} material={m.gold} items={layout.diyas} />
      <Flames at={layout.flames} size={0.36} />
      <GroundDecals at={layout.flames} size={1.7} kind="light" lift={-0.07} />
      <GroundDecals at={layout.columns} size={2.6} kind="shadow" />
      <Garlands strands={layout.strands} radius={0.17} />
      <Glows at={layout.glows} size={2.6} />
    </group>
  );
}
