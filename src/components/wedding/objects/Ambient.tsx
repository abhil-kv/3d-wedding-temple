import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGeometries } from "./useDisposable";
import { seeded } from "../utils/animationUtils";
import { useWorld } from "../WorldContext";

/** A flock wheeling over the domes at dusk. */
export function Birds() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useGeometries(() => {
    const wing = new THREE.BufferGeometry();
    wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.18, 0, 0, -0.18, 1, 0, -0.1], 3));
    return { wing, material: new THREE.MeshBasicMaterial({ color: "#2a1220", side: THREE.DoubleSide }) };
  }, []);
  const seeds = useMemo(() => {
    const r = seeded(53);
    return Array.from({ length: 18 }, () => ({ a: r() * 1.4, rad: 18 + r() * 16, y: 24 + r() * 10, speed: 0.07 + r() * 0.03, phase: r() * 6 }));
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    seeds.forEach((s, i) => {
      const a = s.a + t * s.speed;
      for (const side of [0, 1]) {
        dummy.position.set(Math.cos(a) * s.rad, s.y + Math.sin(t * 0.5 + s.phase), -12 + Math.sin(a) * s.rad * 0.5);
        dummy.rotation.set(0, -a + (side ? Math.PI : 0), Math.sin(t * 7 + s.phase) * 0.6);
        dummy.scale.setScalar(0.7);
        dummy.updateMatrix();
        ref.current?.setMatrixAt(i * 2 + side, dummy.matrix);
      }
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo.wing, geo.material, 36]} frustumCulled={false} userData={{ motionBlur: true }} dispose={null} />;
}

/** Paper sky lanterns drifting upward for the whole evening. */
export function SkyLanterns() {
  const { quality, state } = useWorld();
  const count = quality.tier === "low" ? 16 : 44;
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useGeometries(
    () => ({
      body: new THREE.CylinderGeometry(0.42, 0.28, 0.8, 10, 1, true),
      material: new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff9b3d").multiplyScalar(1.7), side: THREE.DoubleSide, fog: false }),
    }),
    [],
  );
  const seeds = useMemo(() => {
    const r = seeded(83);
    return Array.from({ length: count }, () => ({ x: (r() - 0.5) * 150, y: r() * 60, z: -80 - r() * 80, rise: 0.5 + r() * 0.8, phase: r() * 6 }));
  }, [count]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    seeds.forEach((s, i) => {
      dummy.position.set(s.x + Math.sin(t * 0.2 + s.phase) * 2, 8 + ((s.y + t * s.rise) % 60), s.z);
      dummy.scale.setScalar(0.7 + state.night * 0.5);
      dummy.updateMatrix();
      ref.current?.setMatrixAt(i, dummy.matrix);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh key={count} ref={ref} args={[geo.body, geo.material, count]} frustumCulled={false} dispose={null} />;
}
