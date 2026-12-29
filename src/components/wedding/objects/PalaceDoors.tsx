import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useMaterials } from "./materials";
import { useGeometries } from "./useDisposable";
import { Instances, type Item } from "./Instances";
import { PORTAL } from "./Palace";
import { extrude } from "../utils/geometry";
import { useWorld } from "../WorldContext";

export const MAX_DOOR_ANGLE = 1.85; // radians
const HINGE_Z = 1.12; // in front of the wall face, so leaves clear the masonry

/** A leaf whose local origin is its hinge line; `side` -1 is the left door. */
function leafGeometry(side: -1 | 1) {
  const { halfW, spring, apex } = PORTAL;
  const h = apex - spring;
  const d = -side; // leaves extend from the hinge toward the centre
  const s = new THREE.Shape();
  s.moveTo(0, 0.02);
  s.lineTo(0, spring);
  s.bezierCurveTo(0, spring + h * 0.62, d * halfW * 0.58, spring + h * 0.7, d * (halfW - 0.01), apex);
  s.lineTo(d * (halfW - 0.01), 0.02);
  s.closePath();
  return extrude(s, 0.22, 0.025);
}

function studs(side: -1 | 1): Item[] {
  const out: Item[] = [];
  for (let row = 0; row <= 5; row++) {
    for (const x of [0.22, 0.95, 1.68, 2.41, 2.82]) out.push({ p: [-side * x, 0.22 + row * 1.64, 0.27], s: 0.07 });
  }
  return out;
}

export function PalaceDoors() {
  const { state } = useWorld();
  const m = useMaterials();
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const geo = useGeometries(
    () => ({
      left: leafGeometry(-1),
      right: leafGeometry(1),
      stud: new THREE.SphereGeometry(1, 8, 6),
      ring: new THREE.TorusGeometry(0.28, 0.045, 8, 28),
      hinge: new THREE.CylinderGeometry(0.11, 0.11, 0.55, 10),
    }),
    [],
  );
  const studItems = useMemo(() => ({ left: studs(-1), right: studs(1) }), []);

  useFrame(() => {
    const angle = state.doorOpen * MAX_DOOR_ANGLE;
    // Both swing outward, toward the visitor, about their outer edges.
    if (left.current) left.current.rotation.y = -angle;
    if (right.current) right.current.rotation.y = angle;
  });

  const leaf = (side: -1 | 1) => (
    <group ref={side < 0 ? left : right} position={[side * PORTAL.halfW, 0, HINGE_Z]}>
      <mesh geometry={side < 0 ? geo.left : geo.right} material={m.door} dispose={null} />
      <Instances geometry={geo.stud} material={m.gold} items={side < 0 ? studItems.left : studItems.right} />
      <mesh geometry={geo.ring} material={m.gold} position={[-side * 2.45, 3.7, 0.34]} dispose={null} />
      {[1.2, 4, 6.6].map((y) => (
        <mesh key={y} geometry={geo.hinge} material={m.gold} position={[0, y, 0.12]} dispose={null} />
      ))}
    </group>
  );

  return (
    <>
      {leaf(-1)}
      {leaf(1)}
    </>
  );
}
