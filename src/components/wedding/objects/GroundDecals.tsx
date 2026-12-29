import { useMemo } from "react";
import * as THREE from "three";
import { useGeometries } from "./useDisposable";
import { Instances, type Item } from "./Instances";
import { canvasTexture } from "../utils/textures";
import type { Vec3 } from "../config/types";

/** Soft contact shadows, or warm light pools, painted on the ground in one draw call. */
export function GroundDecals({ at, size, kind, lift = 0 }: { at: Vec3[]; size: number; kind: "shadow" | "light"; lift?: number }) {
  const geo = useGeometries(() => {
    const light = kind === "light";
    const map = canvasTexture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      const rgb = light ? "255,150,55" : "8,4,2";
      g.addColorStop(0, `rgba(${rgb},${light ? 0.42 : 0.78})`);
      g.addColorStop(0.45, `rgba(${rgb},${light ? 0.16 : 0.42})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    const plane = new THREE.PlaneGeometry(1, 1);
    plane.rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
      map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    return { plane, material, map };
  }, [kind]);
  const items = useMemo<Item[]>(() => at.map((p) => ({ p: [p[0], p[1] + lift, p[2]], s: size })), [at, size, lift]);
  return <Instances geometry={geo.plane} material={geo.material} items={items} />;
}
