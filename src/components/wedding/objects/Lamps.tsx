import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGeometries } from "./useDisposable";
import { useMaterials } from "./materials";
import { Instances, type Item } from "./Instances";
import { Flames } from "./Flames";
import { Glows } from "./Glows";
import { GroundDecals } from "./GroundDecals";
import type { Vec3 } from "../config/types";
import { useWorld } from "../WorldContext";

const X = 5.3;
const ROWS = [13, 23, 33, 43, 53, 63];

/** Tiered brass oil lamps (deepastambham) lining the approach. */
export function PathLamps() {
  const m = useMaterials();
  const { quality } = useWorld();
  const geo = useGeometries(() => {
    const points = [
      [0, 0], [0.62, 0], [0.6, 0.12], [0.36, 0.2], [0.2, 0.34], [0.13, 0.5], [0.1, 0.9], [0.17, 0.98], [0.09, 1.06],
      [0.08, 1.5], [0.52, 1.56], [0.56, 1.66], [0.12, 1.64], [0.07, 1.74], [0.07, 2.14], [0.38, 2.2], [0.42, 2.29],
      [0.1, 2.28], [0.06, 2.4], [0.06, 2.62], [0.26, 2.68], [0.28, 2.76], [0.05, 2.76], [0.09, 2.9], [0.02, 3.12], [0, 3.14],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return { post: new THREE.LatheGeometry(points, 28) };
  }, []);

  const layout = useMemo(() => {
    const posts: Item[] = [], flames: Vec3[] = [], glows: Vec3[] = [], bases: Vec3[] = [];
    for (const z of ROWS) {
      for (const x of [-X, X]) {
        posts.push({ p: [x, -0.1, z] });
        bases.push([x, -0.085, z]);
        for (const [radius, y, n] of [[0.5, 1.55, 8], [0.37, 2.18, 6], [0.24, 2.66, 4]]) {
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            flames.push([x + Math.cos(a) * radius, y, z + Math.sin(a) * radius]);
          }
        }
        glows.push([x, 2.2, z]);
      }
    }
    return { posts, flames, glows, bases };
  }, []);

  return (
    <>
      <Instances geometry={geo.post} material={m.gold} items={layout.posts} />
      <Flames at={layout.flames} size={0.46} />
      <Glows at={layout.glows} size={2.4} />
      {/* warm pool on the paving, then the darker footprint of the base */}
      <GroundDecals at={layout.bases} size={6.4} kind="light" />
      <GroundDecals at={layout.bases} size={2} kind="shadow" lift={0.008} />
      <LampLights count={quality.lampShadows} />
    </>
  );
}

/**
 * Real flickering lights with shadows at the lamps nearest the palace. Lamps do not move,
 * so each shadow map is drawn only during the first frames.
 */
function LampLights({ count }: { count: number }) {
  const group = useRef<THREE.Group>(null);
  const frames = useRef(0);
  const spots = useMemo<Vec3[]>(() => [[-X, 2.95, 23], [X, 2.95, 23], [-X, 2.95, 13], [X, 2.95, 13]], []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current?.children.forEach((child, i) => {
      const light = child as THREE.PointLight;
      light.intensity = 26 + Math.sin(t * 9 + i * 2.1) * 2.6 + Math.sin(t * 23 + i) * 1.3;
      if (frames.current < 4) light.shadow.needsUpdate = true;
    });
    frames.current++;
  });

  return (
    <group ref={group}>
      {spots.slice(0, count).map((p) => (
        <pointLight
          key={String(p)}
          position={p}
          color="#ff9c3f"
          distance={16}
          decay={1.7}
          castShadow
          shadow-autoUpdate={false}
          shadow-mapSize={[512, 512]}
          shadow-bias={-0.004}
          shadow-camera-near={0.5}
          shadow-camera-far={16}
        />
      ))}
    </group>
  );
}
