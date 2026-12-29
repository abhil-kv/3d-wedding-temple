import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { MaterialsContext, useCreateMaterials } from "../objects/materials";
import { Lighting } from "../objects/Lighting";
import { Sky } from "../objects/Sky";
import { AtmosphericDust, FloatingPetals, FlowerTransition, GoldenParticles } from "../objects/Particles";
import { PalaceScene } from "./PalaceScene";
import { PalaceEntranceScene } from "./PalaceEntranceScene";
import { CourtyardScene } from "./CourtyardScene";
import { MandapScene } from "./MandapScene";
import { Envelope } from "../objects/Envelope";
import { SkyLanterns } from "../objects/Ambient";
import { Effects, Shadows } from "../objects/Effects";
import { useWorld } from "../WorldContext";

export default function RoyalPalaceWorld() {
  const materials = useCreateMaterials();
  const { config, state } = useWorld();
  const facade = useRef<Group>(null);
  const mandap = useRef<Group>(null);

  useFrame(({ camera }) => {
    // Skip whole areas that cannot be seen.
    if (facade.current) facade.current.visible = camera.position.z > -9;
    if (mandap.current) mandap.current.visible = state.progress > 0.22;
  });

  return (
    <MaterialsContext.Provider value={materials}>
      <Lighting />
      <Sky />
      <group ref={facade}>
        <PalaceScene />
        <PalaceEntranceScene />
      </group>
      <CourtyardScene />
      <group ref={mandap}>
        <MandapScene />
      </group>
      <Envelope />
      <Shadows />
      <Effects />
      {config.experience.enableParticles && (
        <>
          <FloatingPetals />
          <FlowerTransition />
          <GoldenParticles />
          <AtmosphericDust />
          <SkyLanterns />
        </>
      )}
    </MaterialsContext.Provider>
  );
}
