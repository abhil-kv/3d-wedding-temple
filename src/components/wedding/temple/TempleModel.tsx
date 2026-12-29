import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { useModel } from "../utils/assetLoader";
import { Flames } from "../objects/Flames";
import { MAX_DOOR_ANGLE } from "../objects/PalaceDoors";
import type { Vec3 } from "../config/types";
import { useWorld } from "../WorldContext";
import { addFoliage, createLeafLight, updateLeafLight } from "./foliage";

const ROOT = "/models/temple";
const SETS = ["laterite", "granite", "plaster", "teak", "terracotta", "copper", "palmbark", "palmleaf", "bananaleaf", "bananastem"] as const;
const LIGHT_GROUPS = ["gate", "court", "shrine", "ground"] as const;
type Instanced = Record<"tile" | "lamp" | "palm0" | "palm1" | "palm2" | "palmfar" | "banana" | "flame" | "bigflame", number[][]>;

/** Instance placements are exported by the Blender script alongside the GLB. */
let instanceRequest: Promise<Instanced> | null = null;
let instanceData: Instanced | null = null;
function readInstances(): Instanced {
  if (instanceData) return instanceData;
  instanceRequest ??= fetch(`${ROOT}/instances.json`).then((r) => {
    if (!r.ok) throw new Error(`instances.json: ${r.status}`);
    return r.json();
  }).then((data: Instanced) => (instanceData = data));
  throw instanceRequest; // Suspense
}

// Every part of a plant shares the trunk sway, so nothing comes apart; only the blades flutter.
const PALM_SWAY = "transformed.x += sin(uWind * 0.85 + phase) * position.y * position.y * 0.0022;";
const PALM_FLUTTER = "transformed.y += sin(uWind * 1.9 + phase + position.x * 2.1 + position.z * 1.7) * max(length(position.xz) - 1.0, 0.0) * 0.03;";
const BANANA_FLUTTER = "transformed.y += sin(uWind * 1.9 + phase + position.x * 2.1 + position.z * 1.7) * max(length(position.xz) - 0.45, 0.0) * 0.035;";

function useTempleMaterials() {
  const { config } = useWorld();
  const paths = [
    ...SETS.flatMap((n) => ["color", "normal", "rough"].map((k) => `/textures/temple/${n}_${k}.jpg`)),
    ...LIGHT_GROUPS.map((g) => `${ROOT}/light_${g}.jpg`),
  ];
  const textures = useTexture(paths);

  const library = useMemo(() => {
    textures.forEach((t, i) => {
      t.flipY = false; // glTF UV convention
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      t.colorSpace = i >= SETS.length * 3 || i % 3 === 0 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.channel = i >= SETS.length * 3 ? 1 : 0; // lightmaps use the second UV set
      t.needsUpdate = true;
    });
    const pbr = (name: (typeof SETS)[number], extra: THREE.MeshPhysicalMaterialParameters = {}) => {
      const i = SETS.indexOf(name) * 3;
      return {
        map: textures[i], normalMap: textures[i + 1], roughnessMap: textures[i + 2], roughness: 1,
        normalScale: new THREE.Vector2(1, -1), ...extra,
      };
    };
    // Thin leaves let a little of the evening through.
    const leafy = { side: THREE.DoubleSide, emissive: new THREE.Color("#070c03"), roughness: 1 };
    const base: Record<string, THREE.MeshPhysicalMaterialParameters> = {
      laterite: pbr("laterite"),
      granite: pbr("granite", { color: "#b9b0a4" }),
      plaster: pbr("plaster", { color: "#e6dcc6" }),
      teak: pbr("teak", { clearcoat: 0.25, clearcoatRoughness: 0.4 }),
      teak_light: pbr("teak", { color: "#e0a878" }),
      terracotta: pbr("terracotta"),
      copper: pbr("copper", { metalness: 0.75, side: THREE.DoubleSide }),
      gold: { color: config.theme.accentColor, metalness: 1, roughness: 0.24 },
      brass: { color: "#c8953c", metalness: 1, roughness: 0.34 },
      earth: { color: "#3f2a1a", roughness: 1 },
      palm_bark: pbr("palmbark"),
      palm_leaf: pbr("palmleaf", { ...leafy, color: "#d4e4bc" }),
      palm_leaf_dry: pbr("palmleaf", { ...leafy, color: "#ffb070", emissive: "#241006" }),
      palm_rachis: { color: "#8c8a34", roughness: 0.6 },
      palm_sheath: pbr("palmbark", { color: "#c08a58", side: THREE.DoubleSide }),
      coconut: { color: "#5f7a1e", roughness: 0.38, clearcoat: 0.4 },
      coconut_ripe: { color: "#c8801c", roughness: 0.4, clearcoat: 0.4 },
      palm_flower: { color: "#e8cf78", roughness: 0.7 },
      banana_leaf: pbr("bananaleaf", { ...leafy, clearcoat: 0.2, clearcoatRoughness: 0.45 }),
      banana_leaf_dry: pbr("bananaleaf", { ...leafy, color: "#ff9a62", emissive: "#1c0c04" }),
      banana_rib: { color: "#93a33a", roughness: 0.5 },
      banana_stem: pbr("bananastem", { side: THREE.DoubleSide }),
      banana_fruit: { color: "#d9a81e", roughness: 0.42, clearcoat: 0.3 },
      banana_bud: { color: "#64142c", roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide },
    };
    const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffa347").multiplyScalar(0.95), side: THREE.DoubleSide });
    const leafLight = createLeafLight();
    const cache = new Map<string, THREE.Material>();
    const lit: THREE.MeshPhysicalMaterial[] = [];
    /** One material per (base, lightmap) pair. */
    const get = (name: string, group?: string): THREE.Material => {
      if (name === "warm") return warm;
      const slot = group ? LIGHT_GROUPS.indexOf(group as (typeof LIGHT_GROUPS)[number]) : -1;
      const key = `${name}:${slot}`;
      let m = cache.get(key);
      if (!m) {
        const material = new THREE.MeshPhysicalMaterial(base[name] ?? base.teak);
        if (slot >= 0) {
          material.lightMap = textures[SETS.length * 3 + slot];
          lit.push(material);
        }
        const blade = name.startsWith("palm_leaf") || name.startsWith("banana_leaf");
        if (name.startsWith("palm_")) addFoliage(material, leafLight, { sway: PALM_SWAY, flutter: blade ? PALM_FLUTTER : "", translucent: blade });
        if (name.startsWith("banana_")) addFoliage(material, leafLight, { flutter: blade || name === "banana_rib" ? BANANA_FLUTTER : "", translucent: blade });
        cache.set(key, (m = material));
      }
      return m;
    };
    return { get, lit, leafLight, dispose: () => [...cache.values(), warm].forEach((m) => m.dispose()) };
  }, [textures, config.theme.accentColor]);

  useEffect(() => () => library.dispose(), [library]);
  return library;
}

function matrixMesh(geometry: THREE.BufferGeometry, material: THREE.Material, matrices: number[][], cast: boolean) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  const m = new THREE.Matrix4();
  matrices.forEach((a, i) => mesh.setMatrixAt(i, m.fromArray(a)));
  mesh.computeBoundingSphere();
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

/** The temple modelled in Blender: merged architecture with baked lamp light, plus instanced parts. */
export function TempleModel() {
  const { scene } = useModel(`${ROOT}/temple.glb`);
  const data = readInstances();
  const library = useTempleMaterials();
  const { state, quality } = useWorld();
  const gl = useThree((s) => s.gl);

  const built = useMemo(() => {
    const statics = new THREE.Group(), doors: THREE.Object3D[] = [], instanced = new THREE.Group();
    const protos = new Map<string, [string, THREE.BufferGeometry][]>();
    scene.updateMatrixWorld(true);
    for (const node of [...scene.children]) {
      const name = node.name;
      if (name.startsWith("Door")) {
        const door = node.clone(true);
        door.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.material = library.get(o.name.includes("brass") ? "brass" : "teak");
          mesh.castShadow = mesh.receiveShadow = true;
        });
        door.userData.motionBlur = true;
        doors.push(door);
        continue;
      }
      const source = node as THREE.Mesh;
      if (!source.isMesh) continue;
      const [group, material] = name.replace(/^proto_/, "").split("__");
      if (name.startsWith("proto_")) {
        const list = protos.get(group) ?? [];
        list.push([material, source.geometry]);
        protos.set(group, list);
        continue;
      }
      const detail = material.endsWith("_d");
      const base = detail ? material.slice(0, -2) : material;
      const baked = !detail && !["warm", "gold", "brass", "copper"].includes(base);
      const mesh = new THREE.Mesh(source.geometry, library.get(base, baked ? group : undefined));
      mesh.name = name;
      mesh.castShadow = group !== "ground" && base !== "warm";
      mesh.receiveShadow = true;
      statics.add(mesh);
    }
    for (const [proto, parts] of protos) {
      let matrices = data[proto as keyof Instanced];
      // Lighter tiers thin the palm grove; architecture is never thinned.
      if (proto.startsWith("palm") && quality.tier === "low") matrices = matrices.filter((_, i) => i % 2 === 0);
      for (const [material, geometry] of parts) instanced.add(matrixMesh(geometry, library.get(material), matrices, proto !== "lamp"));
    }
    return { statics, doors, instanced };
  }, [scene, data, library, quality.tier]);

  const flames = useMemo(() => {
    const at: Vec3[] = [], sizes: number[] = [];
    for (const list of [data.flame, data.bigflame]) {
      for (const m of list) {
        at.push([m[12], m[13], m[14]]);
        sizes.push(Math.hypot(m[0], m[1], m[2]));
      }
    }
    return { at, sizes };
  }, [data]);

  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
  }, [gl, built]);

  useFrame(({ clock, camera }) => {
    updateLeafLight(library.leafLight, camera, clock.elapsedTime, state.night, state.mandapGlow);
    for (const door of built.doors) door.rotation.y = (door.name === "DoorLeft" ? -1 : 1) * state.doorOpen * MAX_DOOR_ANGLE;
    // Baked lamp light reads stronger as daylight leaves.
    const intensity = Math.PI * 4 * (0.3 + state.night * 0.55);
    for (const m of library.lit) m.lightMapIntensity = intensity;
  });

  return (
    <>
      <primitive object={built.statics} />
      <primitive object={built.instanced} />
      {built.doors.map((d) => <primitive key={d.name} object={d} />)}
      <Flames at={flames.at} sizes={flames.sizes} />
    </>
  );
}
