"use client";

import { Suspense, useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { CameraController } from "./camera/CameraController";
import { WorldContext, type World } from "./WorldContext";
import { getTemplate } from "./config/templates";

/** Compiles shaders up front, then reports that the first real frames are on screen. */
function Ready({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    let second = 0;
    gl.compile(scene, camera);
    const first = requestAnimationFrame(() => (second = requestAnimationFrame(onReady)));
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [gl, scene, camera, onReady]);
  return null;
}

interface Props { world: World; active: boolean; onReady: () => void; onLost: () => void }

export default function WeddingCanvas({ world, active, onReady, onLost }: Props) {
  const { quality, template } = world;
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, quality.dpr));
  const { World: Scenery } = getTemplate(template.id);

  return (
    <Canvas
      aria-hidden="true"
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 40, near: 0.3, far: 900, position: [0, 13, 80] }}
      gl={{ antialias: quality.antialias, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 0.88;
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onLost();
        });
      }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(window.devicePixelRatio, quality.dpr, d + 0.25))}
        flipflops={3}
      />
      <WorldContext.Provider value={world}>
        {/* one boundary: the loading veil lifts only once models and textures have arrived */}
        <Suspense fallback={null}>
          <CameraController />
          <Scenery />
          <Ready onReady={onReady} />
        </Suspense>
      </WorldContext.Provider>
    </Canvas>
  );
}
