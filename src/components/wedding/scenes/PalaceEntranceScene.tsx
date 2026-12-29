import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PalaceDoors } from "../objects/PalaceDoors";
import { ModelSlot } from "../objects/ModelSlot";
import { useGeometries } from "../objects/useDisposable";
import { glowTexture } from "../utils/textures";
import { useWorld } from "../WorldContext";

/** Doors and the warm light spilling from behind them. */
export function PalaceEntranceScene() {
  const { state, template } = useWorld();
  const halo = useRef<THREE.Mesh>(null);
  const geo = useGeometries(() => {
    const map = glowTexture();
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    return { plane: new THREE.PlaneGeometry(1, 1), material, map };
  }, []);

  useFrame(({ camera }) => {
    // Fades out as the camera walks through, so it never washes out the frame.
    geo.material.opacity = state.doorLight * THREE.MathUtils.smoothstep(camera.position.z, 2, 14);
    if (halo.current) halo.current.visible = geo.material.opacity > 0.01;
  });

  return (
    <group>
      <ModelSlot url={template.models.doors} doors>
        <PalaceDoors />
      </ModelSlot>
      <mesh ref={halo} geometry={geo.plane} material={geo.material} position={[0, 3.8, -0.9]} scale={[12, 15, 1]} dispose={null} />
    </group>
  );
}
