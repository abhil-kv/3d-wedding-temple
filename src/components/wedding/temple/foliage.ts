import * as THREE from "three";

export interface LeafLight {
  time: { value: number };
  sun: { value: THREE.Vector3 }; // view-space direction to the sun
  sunColor: { value: THREE.Color };
  lamp: { value: THREE.Vector3 }; // view-space position of the great lamp
  lampStrength: { value: number };
}

export const SUN_DIRECTION = new THREE.Vector3(-0.55, 0.16, -0.82).normalize();
const LAMP = new THREE.Vector3(0, 3.2, -50.4);

export const createLeafLight = (): LeafLight => ({
  time: { value: 0 }, sun: { value: new THREE.Vector3() }, sunColor: { value: new THREE.Color() },
  lamp: { value: new THREE.Vector3() }, lampStrength: { value: 0 },
});

export function updateLeafLight(light: LeafLight, camera: THREE.Camera, time: number, night: number, glow: number) {
  light.time.value = time;
  light.sun.value.copy(SUN_DIRECTION).transformDirection(camera.matrixWorldInverse);
  light.sunColor.value.set("#ffb060").multiplyScalar(1.5 * (1 - night * 0.85));
  light.lamp.value.copy(LAMP).applyMatrix4(camera.matrixWorldInverse);
  light.lampStrength.value = glow;
}

export interface Plant { sway?: string; flutter?: string; translucent?: boolean }

/**
 * Adds wind in the vertex shader and light passing through thin leaves in the fragment shader.
 * Translucency: what strikes the far face comes through tinted by the leaf, strongest toward the light.
 */
export function addFoliage(material: THREE.MeshStandardMaterial, light: LeafLight, plant: Plant) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uWind: light.time, uSunView: light.sun, uSunColor: light.sunColor, uLampView: light.lamp, uLamp: light.lampStrength });
    shader.vertexShader = `uniform float uWind;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        ${plant.sway ?? ""}
        ${plant.flutter ?? ""}
      #endif`,
    );
    if (!plant.translucent) return;
    shader.fragmentShader = `uniform vec3 uSunView, uSunColor, uLampView;\nuniform float uLamp;\n${shader.fragmentShader}`.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      {
        vec3 toEye = normalize(vViewPosition);
        vec3 through = diffuseColor.rgb * vec3(1.15, 1.35, 0.5);
        float behind = 0.25 + 0.75 * max(-dot(normal, uSunView), 0.0);
        float facing = pow(max(dot(-toEye, uSunView), 0.0), 3.0);
        totalEmissiveRadiance += through * uSunColor * (behind * 0.16 + facing * 0.7);
        vec3 toLamp = uLampView + vViewPosition;
        float d = length(toLamp);
        toLamp /= d;
        totalEmissiveRadiance += through * vec3(1.0, 0.5, 0.15) * uLamp * (max(-dot(normal, toLamp), 0.0) + pow(max(dot(-toEye, toLamp), 0.0), 4.0)) * 5.0 / (1.0 + d * d * 0.12);
      }`,
    );
  };
  material.customProgramCacheKey = () => `foliage-${plant.sway}-${plant.flutter}-${plant.translucent}`;
}
