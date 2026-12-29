import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { matrixOf, type Placement } from "../utils/geometry";

export interface Item extends Placement { color?: string }

/** Static instanced mesh: one draw call for any number of repeats. */
export function Instances({ geometry, material, items }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: Item[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const color = new THREE.Color();
    items.forEach((item, i) => {
      mesh.setMatrixAt(i, matrixOf(item));
      if (item.color) mesh.setColorAt(i, color.set(item.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, geometry]);
  return <instancedMesh key={items.length} ref={ref} args={[geometry, material, items.length]} dispose={null} />;
}
