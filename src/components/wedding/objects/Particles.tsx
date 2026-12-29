import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGeometries } from "./useDisposable";
import { clamp01, seeded } from "../utils/animationUtils";
import { petalTexture } from "../utils/textures";
import { useWorld } from "../WorldContext";

function petalGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(0.55, -0.3, 0.6, 0.45, 0.12, 0.5);
  s.quadraticCurveTo(0, 0.4, -0.12, 0.5);
  s.bezierCurveTo(-0.6, 0.45, -0.55, -0.3, 0, -0.5);
  const g = new THREE.ShapeGeometry(s, 6);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, x * x * 0.7 + y * y * 0.25); // cupped, so it catches light while turning
    uv.setXY(i, x + 0.5, y + 0.5);
  }
  g.computeVertexNormals();
  return g;
}

function usePetalAssets() {
  return useGeometries(() => {
    const map = petalTexture();
    const material = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.65, emissive: "#3b0410" });
    return { geometry: petalGeometry(), material, map };
  }, []);
}

const wrap = (v: number, size: number) => ((v % size) + size) % size;

/** Ambient petals in a volume that travels with the camera. */
export function FloatingPetals() {
  const { state, quality } = useWorld();
  const { geometry, material } = usePetalAssets();
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const r = seeded(5);
    return Array.from({ length: quality.petals }, () => ({
      x: r() * 30, y: r() * 16, z: r() * 34, fall: 0.35 + r() * 0.8, drift: (r() - 0.5) * 0.9,
      sway: 0.3 + r() * 1.1, phase: r() * 6.28, spin: [(r() - 0.5) * 2.4, (r() - 0.5) * 2.4, (r() - 0.5) * 1.6], size: 0.14 + r() * 0.2,
    }));
  }, [quality.petals]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock, camera }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    mesh.count = Math.round(seeds.length * clamp01(state.petals));
    for (let i = 0; i < mesh.count; i++) {
      const s = seeds[i];
      dummy.position.set(
        wrap(s.x + s.drift * t + Math.sin(t * 0.6 + s.phase) * s.sway, 30) - 15,
        wrap(s.y - s.fall * t, 16),
        camera.position.z - 34 + wrap(s.z + Math.cos(t * 0.4 + s.phase) * s.sway, 30),
      );
      dummy.rotation.set(s.phase + t * s.spin[0], t * s.spin[1], s.phase + t * s.spin[2]);
      dummy.scale.setScalar(s.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh key={quality.petals} ref={ref} args={[geometry, material, quality.petals]} frustumCulled={false} userData={{ motionBlur: true }} dispose={null} />;
}

/** A wave of petals pouring through the doorway. Driven by scroll, so it rewinds exactly. */
export function FlowerTransition() {
  const { state, quality } = useWorld();
  const { geometry, material } = usePetalAssets();
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const r = seeded(77);
    return Array.from({ length: quality.burst }, () => ({
      a: r() * 6.28, rad: 0.6 + Math.sqrt(r()) * 9, delay: r() * 0.45, z: r() * 10, travel: 14 + r() * 22,
      spin: 3 + r() * 9, size: 0.16 + r() * 0.3, lift: (r() - 0.35) * 3,
    }));
  }, [quality.burst]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    if (ref.current) ref.current.visible = false;
  }, []);

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = state.burst > 0.001 && state.burst < 0.999;
    if (!mesh.visible) return;
    seeds.forEach((s, i) => {
      const k = clamp01((state.burst - s.delay) / 0.55);
      const spread = 0.2 + 0.8 * Math.sqrt(k);
      dummy.position.set(
        Math.cos(s.a + k * 1.6) * s.rad * spread,
        4.2 + Math.sin(s.a + k * 1.6) * s.rad * spread * 0.65 + s.lift * k - k * k * 2,
        -7 - s.z + s.travel * k,
      );
      dummy.rotation.set(s.a + k * s.spin, k * s.spin * 0.7, s.a * 2 + k * 2);
      dummy.scale.setScalar(k > 0 && k < 1 ? s.size * Math.min(1, Math.min(k, 1 - k) * 8) : 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh key={quality.burst} ref={ref} args={[geometry, material, quality.burst]} frustumCulled={false} userData={{ motionBlur: true }} dispose={null} />;
}

const vertexShader = /* glsl */ `
  attribute vec3 seed;
  uniform float uTime, uSize, uRise, uScale;
  uniform vec3 uBox;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.y = mod(p.y + uTime * uRise * (0.4 + seed.x), uBox.y);
    p.x += sin(uTime * 0.25 * (0.5 + seed.y) + seed.z * 6.28) * 0.9;
    p.z = cameraPosition.z - mod(cameraPosition.z - p.z, uBox.z);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = uSize * (0.35 + seed.x * seed.y) * uScale / max(-mv.z, 1.0);
    gl_PointSize = min(size, 40.0);
    vAlpha = (0.45 + 0.55 * sin(uTime * (0.6 + seed.z) + seed.y * 20.0)) * smoothstep(1.0, 5.0, -mv.z);
  }
`;
const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vAlpha * uOpacity;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }
`;

interface MoteProps { count: number; size: number; rise: number; color: string; opacity: number; driven?: boolean }

/** GPU-animated motes: no per-frame CPU work beyond three uniforms. */
function Motes({ count, size, rise, color, opacity, driven }: MoteProps) {
  const { state } = useWorld();
  const { geometry, material } = useGeometries(() => {
    const r = seeded(count);
    const pos = new Float32Array(count * 3), seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos.set([(r() - 0.5) * 44, r() * 22, r() * 70], i * 3);
      seed.set([r(), r(), r()], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("seed", new THREE.BufferAttribute(seed, 3));
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uSize: { value: size }, uRise: { value: rise }, uScale: { value: 1 },
        uBox: { value: new THREE.Vector3(44, 22, 70) }, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity },
      },
    });
    return { geometry, material };
  }, [count, size, rise, color, opacity]);

  useFrame(({ clock, size: view, viewport }) => {
    material.uniforms.uTime.value = clock.elapsedTime;
    material.uniforms.uScale.value = (view.height * viewport.dpr) / 40;
    material.uniforms.uOpacity.value = opacity * (driven ? state.gold : 1);
  });

  return <points geometry={geometry} material={material} frustumCulled={false} dispose={null} />;
}

export function GoldenParticles() {
  const { quality, config } = useWorld();
  return <Motes count={Math.round(quality.dust * 0.6)} size={9} rise={0.35} color={config.theme.accentColor} opacity={0.9} driven />;
}

export function AtmosphericDust() {
  const { quality } = useWorld();
  return <Motes count={Math.round(quality.dust * 0.4)} size={4} rise={0.08} color="#ffe3c2" opacity={0.35} />;
}
