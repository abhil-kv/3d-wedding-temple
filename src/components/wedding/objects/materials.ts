import { createContext, useContext, useEffect, useMemo } from "react";
import * as THREE from "three";
import { doorMaps, glowTexture, jaliTexture, marbleMaps, stoneMaps } from "../utils/textures";
import { useWorld } from "../WorldContext";

export function useCreateMaterials() {
  const { quality, config } = useWorld();
  const set = useMemo(() => {
    const size = quality.textureSize;
    const stone = stoneMaps(size);
    const marble = marbleMaps(size);
    const door = doorMaps(size * 2);
    for (const t of [door.map, door.normal]) t.repeat.set(1 / 3, 1 / 9.6); // extrude UVs are in world units
    const jali = jaliTexture();
    const glowMap = glowTexture();
    const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
    const physical = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p);
    const materials = {
      stone: std({ map: stone.map, normalMap: stone.normal, roughness: 0.82 }),
      trim: std({ map: marble.map, color: "#e6cda6", roughness: 0.55 }),
      marble: physical({ map: marble.map, normalMap: marble.normal, color: "#b3a18b", roughness: 0.26, clearcoat: 0.3, clearcoatRoughness: 0.2 }),
      gold: std({ color: config.theme.accentColor, metalness: 1, roughness: 0.27 }),
      copper: std({ color: "#b0663a", metalness: 0.95, roughness: 0.38 }),
      door: std({ map: door.map, normalMap: door.normal, roughness: 0.44, metalness: 0.28 }),
      fabric: physical({ color: config.theme.primaryColor, roughness: 0.8, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color("#d8667a"), side: THREE.DoubleSide }),
      leaf: std({ color: "#3b5a2a", roughness: 0.62, side: THREE.DoubleSide }),
      wood: std({ color: "#4a2a17", roughness: 0.9 }),
      jali: std({ map: jali, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75 }),
      window: new THREE.MeshBasicMaterial({ color: new THREE.Color("#f0a04c").multiplyScalar(1.15) }),
      shade: std({ color: "#2b130e", roughness: 1 }),
      flame: new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffc46a").multiplyScalar(1.8) }),
      glow: new THREE.SpriteMaterial({ map: glowMap, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.45 }),
    };
    return { materials, textures: [stone.map, stone.normal, marble.map, marble.normal, door.map, door.normal, jali, glowMap] };
  }, [quality.textureSize, config.theme]);

  useEffect(
    () => () => {
      Object.values(set.materials).forEach((m) => m.dispose());
      set.textures.forEach((t) => t.dispose());
    },
    [set],
  );
  return set.materials;
}

export type Materials = ReturnType<typeof useCreateMaterials>;
export const MaterialsContext = createContext<Materials | null>(null);
export const useMaterials = () => useContext(MaterialsContext)!;
