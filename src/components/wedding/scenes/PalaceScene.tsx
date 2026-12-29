import { useMemo } from "react";
import * as THREE from "three";
import { Palace } from "../objects/Palace";
import { ModelSlot } from "../objects/ModelSlot";
import { useGeometries } from "../objects/useDisposable";
import { Instances, type Item } from "../objects/Instances";
import { Garden } from "../objects/Garden";
import { PathLamps } from "../objects/Lamps";
import { Rangoli } from "../objects/Details";
import { Birds } from "../objects/Ambient";
import { domeGeometry } from "../utils/geometry";
import { seeded } from "../utils/animationUtils";
import { useWorld } from "../WorldContext";

/** The palace with its forecourt: foreground lamps and cypresses, distant skyline behind. */
export function PalaceScene() {
  const { template } = useWorld();
  const geo = useGeometries(
    () => ({
      tower: new THREE.CylinderGeometry(0.8, 1, 1, 8),
      dome: domeGeometry(12),
      silhouette: new THREE.MeshBasicMaterial({ color: "#6b2f40" }),
    }),
    [],
  );

  const layout = useMemo(() => {
    const r = seeded(91);
    const towers: Item[] = [], domes: Item[] = [];
    for (let i = 0; i < 26; i++) {
      const x = (i < 13 ? -1 : 1) * (30 + r() * 90), z = -70 - r() * 70, h = 3 + r() * 10, w = 2 + r() * 3.5;
      towers.push({ p: [x, h / 2, z], s: [w, h, w] });
      domes.push({ p: [x, h, z], s: w * 0.9 });
    }
    return { towers, domes };
  }, []);

  return (
    <group>
      <ModelSlot url={template.models.palace}>
        <Palace />
      </ModelSlot>
      <Garden />
      <PathLamps />
      <Instances geometry={geo.tower} material={geo.silhouette} items={layout.towers} />
      <Instances geometry={geo.dome} material={geo.silhouette} items={layout.domes} />
      <Rangoli position={[0, 0.02, 8]} size={5} />
      <Birds />
    </group>
  );
}
