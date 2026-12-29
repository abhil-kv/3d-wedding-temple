import { useCallback, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { MaterialsContext, useCreateMaterials } from "../objects/materials";
import { AtmosphericDust, FloatingPetals, FlowerTransition, GoldenParticles } from "../objects/Particles";
import { Envelope } from "../objects/Envelope";
import { Birds } from "../objects/Ambient";
import { GrassField } from "../objects/Garden";
import { Effects, Shadows } from "../objects/Effects";
import { Rangoli, Toran } from "../objects/Details";
import { Garlands, swag } from "../objects/Flowers";
import { useGeometries } from "../objects/useDisposable";
import { glowTexture } from "../utils/textures";
import { TempleModel } from "./TempleModel";
import { TempleLighting } from "./TempleLighting";
import { CloudSky } from "./CloudSky";
import { Water } from "./Water";
import { Offerings } from "./Offerings";
import { useWorld } from "../WorldContext";
import { templeFx } from "./templeFx";
import { Undergrowth } from "./Undergrowth";
import { seeded } from "../utils/animationUtils";

// Lawns either side of the path, leaving the pond clear.
const lawns: [number, number, number, number][] = [
  [6.4, 24, 10, 68], [-9, -6.4, 10, 58], [-27, -9, 53.5, 68], [-36, -29, 10, 58], [24, 34, 10, 55],
];

/** The land running out to the horizon, open where the pond is sunk into it. */
function Land() {
  const geo = useGeometries(() => {
    const shape = new THREE.Shape([[-400, -400], [400, -400], [400, 400], [-400, 400]].map(([x, y]) => new THREE.Vector2(x, y)));
    // Shape space is (x, -z) once laid flat.
    shape.holes.push(new THREE.Path([[-28.3, -52.3], [-9.3, -52.3], [-9.3, -12.7], [-28.3, -12.7]].map(([x, y]) => new THREE.Vector2(x, y))));
    return { plane: new THREE.ShapeGeometry(shape), material: new THREE.MeshStandardMaterial({ color: "#2e2a14", roughness: 1 }) };
  }, []);
  return <mesh geometry={geo.plane} material={geo.material} rotation-x={-Math.PI / 2} position-y={-0.17} dispose={null} />;
}

/** Distant groves closing the horizon: one instanced clump, scattered in a ring around the temple. */
function Treeline() {
  const trees = useGeometries(() => {
    const clump = new THREE.IcosahedronGeometry(1, 2);
    const pos = clump.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      const k = 1 + 0.28 * Math.sin(x * 9 + y * 5) * Math.sin(z * 8 - y * 7);
      pos.setXYZ(i, x * k, y * k, z * k);
    }
    clump.computeVertexNormals();
    return { clump, material: new THREE.MeshStandardMaterial({ color: "#17240f", roughness: 1 }) };
  }, []);
  const place = useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const r = seeded(11), dummy = new THREE.Object3D();
    for (let i = 0; i < mesh.count; i++) {
      const angle = r() * Math.PI * 2, far = 1 + r() * 0.7;
      const size = 2.2 + r() * 3.2;
      dummy.position.set(Math.sin(angle) * 85 * far, size * 0.5, Math.cos(angle) * 125 * far - 10);
      dummy.scale.set(size * (1 + r() * 0.6), size * (0.8 + r() * 0.7), size);
      dummy.rotation.y = r() * Math.PI;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);
  return <instancedMesh ref={place} args={[trees.clump, trees.material, 650]} dispose={null} />;
}

const gateStrands = [
  { path: swag([-3.2, 6.9, 2.3], [0, 7.3, 2.35], 0.45), length: 3.6 },
  { path: swag([0, 7.3, 2.35], [3.2, 6.9, 2.3], 0.45), length: 3.6 },
  { path: swag([-3.45, 6.8, 2.2], [-3.45, 1.4, 2.2], 0), length: 5.4 },
  { path: swag([3.45, 6.8, 2.2], [3.45, 1.4, 2.2], 0), length: 5.4 },
];

/** Warm light from within the gateway, seen as the doors part. */
function DoorGlow() {
  const { state } = useWorld();
  const ref = useRef<THREE.Mesh>(null);
  const geo = useGeometries(() => {
    const map = glowTexture();
    return { map, plane: new THREE.PlaneGeometry(1, 1), material: new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }) };
  }, []);
  useFrame(({ camera }) => {
    geo.material.opacity = state.doorLight * 0.8 * THREE.MathUtils.smoothstep(camera.position.z, 2, 14);
    if (ref.current) ref.current.visible = geo.material.opacity > 0.01;
  });
  return <mesh ref={ref} geometry={geo.plane} material={geo.material} position={[0, 3.4, -1.9]} scale={[9, 11, 1]} dispose={null} />;
}

export default function KeralaTempleWorld() {
  const materials = useCreateMaterials();
  const { config, state } = useWorld();
  const fx = useMemo(() => templeFx(state), [state]);

  return (
    <MaterialsContext.Provider value={materials}>
      <TempleLighting />
      <CloudSky />
      <TempleModel />
      <Water />
      <Land />
      <Treeline />
      <Undergrowth />
      <GrassField areas={lawns} y={-0.14} />
      <Garlands strands={gateStrands} />
      <Toran y={6.5} z={2.3} width={6.2} />
      <Rangoli position={[0, -0.06, 14]} size={5} />
      <group position={[0, 0, -52]}>
        <Offerings />
      </group>
      <DoorGlow />
      <Birds />
      <Envelope />
      <Shadows />
      <Effects fx={fx} />
      {config.experience.enableParticles && (
        <>
          <FloatingPetals />
          <FlowerTransition />
          <GoldenParticles />
          <AtmosphericDust />
        </>
      )}
    </MaterialsContext.Provider>
  );
}
