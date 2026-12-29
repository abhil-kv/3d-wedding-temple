import { useMemo } from "react";
import * as THREE from "three";
import { Instances, type Item } from "./Instances";
import { useGeometries } from "./useDisposable";
import { seeded } from "../utils/animationUtils";
import { marigoldGeometry } from "../utils/geometry_extra";
import type { Vec3 } from "../config/types";
import { useWorld } from "../WorldContext";

export type Strand = (t: number) => Vec3;

export const swag = (a: Vec3, b: Vec3, sag: number): Strand => (t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag,
  a[2] + (b[2] - a[2]) * t,
];

const palette = ["#f2a01f", "#f6b73c", "#e8871a", "#f7e7c6", "#b8183a"];

/** Marigold garlands: every blossom on every strand shares one instanced draw call. */
export function Garlands({ strands, radius = 0.14 }: { strands: { path: Strand; length: number; color?: number }[]; radius?: number }) {
  const { quality } = useWorld();
  const { bloom, material } = useGeometries(
    () => ({
      bloom: marigoldGeometry(),
      material: new THREE.MeshStandardMaterial({ roughness: 0.82, vertexColors: true, emissive: "#2a0e00", emissiveIntensity: 0.5 }),
    }),
    [],
  );
  const items = useMemo(() => {
    const r = seeded(31);
    const out: Item[] = [];
    for (const strand of strands) {
      // Fewer but larger blossoms on low tiers, so garlands stay continuous.
      const size = radius / Math.sqrt(quality.flowers);
      const n = Math.max(2, Math.ceil(strand.length / (size * 1.45)));
      for (let i = 0; i <= n; i++) {
        out.push({
          p: strand.path(i / n),
          r: [r() * 3, r() * 3, r() * 3],
          s: size * (0.8 + r() * 0.45),
          color: palette[strand.color ?? (Math.floor(i / 5) % 3)],
        });
      }
    }
    return out;
  }, [strands, radius, quality.flowers]);
  return <Instances geometry={bloom} material={material} items={items} />;
}
