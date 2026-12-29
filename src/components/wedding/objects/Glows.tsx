import { useMaterials } from "./materials";
import type { Vec3 } from "../config/types";

/** Cheap bloom substitute: additive sprites, no post-processing pass. */
export function Glows({ at, size }: { at: Vec3[]; size: number }) {
  const { glow } = useMaterials();
  return (
    <>
      {at.map((p, i) => (
        <sprite key={i} position={p} scale={size} material={glow} dispose={null} />
      ))}
    </>
  );
}
