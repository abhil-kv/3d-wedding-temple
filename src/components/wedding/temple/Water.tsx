import { useRef, useState } from "react";
import { MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGeometries } from "../objects/useDisposable";
import { canvasTexture } from "../utils/textures";
import { seeded } from "../utils/animationUtils";
import { useWorld } from "../WorldContext";

function ripples() {
  const tex = canvasTexture(256, 256, (c) => {
    const img = c.createImageData(256, 256);
    const r = seeded(5);
    const waves = Array.from({ length: 14 }, () => ({ fx: Math.round((r() - 0.5) * 9), fy: Math.round(r() * 7) + 1, p: r() * 6.28, a: 0.4 + r() * 0.6 }));
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        let h = 0;
        for (const w of waves) h += Math.sin(((w.fx * x + w.fy * y) / 256) * 6.28318 + w.p) * w.a;
        const i = (y * 256 + x) * 4, v = Math.max(0, Math.min(255, 128 + h * 26));
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }, false);
  tex.repeat.set(2, 4);
  return tex;
}

/** Rain pools lying in the hollows of the path: an alpha mask cut from overlapping soft blots. */
function puddles() {
  return canvasTexture(256, 1024, (c) => {
    const r = seeded(9);
    c.fillStyle = "#000";
    c.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 46; i++) {
      const x = 30 + r() * 196, y = 20 + r() * 984, size = 8 + r() * 26;
      for (let k = 0; k < 7; k++) {
        const dx = x + (r() - 0.5) * size * 2.2, dy = y + (r() - 0.5) * size * 1.6, rad = size * (0.35 + r() * 0.6);
        const g = c.createRadialGradient(dx, dy, rad * 0.55, dx, dy, rad);
        g.addColorStop(0, "rgba(255,255,255,0.95)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.fillRect(dx - rad, dy - rad, rad * 2, rad * 2);
      }
    }
  }, false);
}

/** Planar reflections: rain pools on the path, the temple pond, and the polished granite floor of the mandapam. */
export function Water() {
  const { quality } = useWorld();
  const geo = useGeometries(() => ({ pond: new THREE.PlaneGeometry(17.4, 38), floor: new THREE.PlaneGeometry(11.1, 11.1), path: new THREE.PlaneGeometry(9.6, 58), pools: puddles(), map: ripples() }), []);
  // Each mirror draws the scene again, so only those near the camera stay mounted, and the two
  // decorative ones are dropped for good if the device cannot hold the frame rate.
  const [near, setNear] = useState({ path: true, pond: true, floor: false });
  const [extras, setExtras] = useState(true);
  const slow = useRef({ frames: 0, time: 0 });
  useFrame(({ camera }, delta) => {
    const z = camera.position.z;
    const next = { path: z > 13, pond: z > 8, floor: z < -18 };
    if (next.path !== near.path || next.pond !== near.pond || next.floor !== near.floor) setNear(next);
    const w = slow.current;
    if (!extras || delta > 0.5) return; // a long gap is a hidden tab or a load, not a slow device
    w.time += delta;
    if (++w.frames < 120) return;
    if (w.time / w.frames > 0.028) setExtras(false);
    w.frames = w.time = 0;
  });
  useFrame(({ clock }) => {
    geo.map.offset.set(Math.sin(clock.elapsedTime * 0.11) * 0.04, clock.elapsedTime * 0.008);
  });
  const resolution = quality.tier === "high" ? 1024 : 512;

  return (
    <>
      <mesh geometry={geo.pond} position={[-18.8, -1.02, 32.5]} rotation-x={-Math.PI / 2} userData={{ noCast: true }} dispose={null}>
        {quality.tier === "low" || !near.pond ? (
          <meshStandardMaterial color="#123034" roughness={0.08} metalness={0.6} envMapIntensity={2.5} />
        ) : (
          <MeshReflectorMaterial resolution={resolution} mirror={1} mixBlur={0.35} mixStrength={1.9} blur={[180, 60]} distortionMap={geo.map} distortion={0.22} color="#5c8478" roughness={0.7} metalness={0.3} />
        )}
      </mesh>
      {quality.tier === "high" && extras && near.path && (
        <mesh geometry={geo.path} position={[0, -0.072, 41]} rotation-x={-Math.PI / 2} userData={{ noCast: true }} dispose={null}>
          <MeshReflectorMaterial resolution={512} mirror={1} mixBlur={0.2} mixStrength={2.4} blur={[60, 30]} color="#8d8478" roughness={0.35} metalness={0.4} alphaMap={geo.pools} transparent depthWrite={false} />
        </mesh>
      )}
      {quality.tier === "high" && extras && near.floor && (
        <mesh geometry={geo.floor} position={[0, 0.925, -52]} rotation-x={-Math.PI / 2} userData={{ noCast: true }} dispose={null}>
          <MeshReflectorMaterial resolution={512} mirror={0.55} mixBlur={1.4} mixStrength={0.9} blur={[300, 120]} color="#6b625a" roughness={0.85} metalness={0.25} />
        </mesh>
      )}
    </>
  );
}
