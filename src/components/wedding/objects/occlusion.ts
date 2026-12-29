import * as THREE from "three";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

/** Screen-space ambient occlusion from the scene's own depth buffer: contact shade in every crease. */
export class OcclusionPass extends ShaderPass {
  private camera: THREE.PerspectiveCamera;
  private depth: () => THREE.Texture | null;

  constructor(camera: THREE.PerspectiveCamera, depth: () => THREE.Texture | null) {
    super({
      uniforms: {
        tDiffuse: { value: null }, tDepth: { value: null },
        projection: { value: new THREE.Matrix4() }, inverseProjection: { value: new THREE.Matrix4() },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse, tDepth;
        uniform mat4 projection, inverseProjection;
        varying vec2 vUv;
        const float RADIUS = 0.85;
        vec3 viewAt(vec2 uv) {
          vec4 p = inverseProjection * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0);
          return p.xyz / p.w;
        }
        void main() {
          vec4 colour = texture2D(tDiffuse, vUv);
          vec3 p = viewAt(vUv);
          gl_FragColor = colour;
          if (-p.z > 110.0) return;
          vec3 n = normalize(cross(dFdx(p), dFdy(p)));
          float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float reach = RADIUS * projection[1][1] * 0.5 / -p.z;
          float aspect = projection[1][1] / projection[0][0];
          float shade = 0.0;
          for (int i = 0; i < 16; i++) {
            float t = (float(i) + noise) / 16.0;
            float a = float(i) * 2.39996 + noise * 6.2831;
            vec3 d = viewAt(vUv + vec2(cos(a) / aspect, sin(a)) * reach * t) - p;
            float len = length(d);
            shade += max(dot(n, d / max(len, 0.001)) - 0.12, 0.0) * (1.0 - smoothstep(RADIUS * 0.6, RADIUS * 1.8, len));
          }
          float ao = clamp(1.0 - shade / 16.0 * 2.1, 0.3, 1.0);
          // Bright things (flames, lit windows) are light sources and are not darkened.
          float lit = smoothstep(1.0, 2.0, max(colour.r, max(colour.g, colour.b)));
          gl_FragColor.rgb *= mix(mix(ao, 1.0, lit), 1.0, smoothstep(70.0, 110.0, -p.z));
        }`,
    });
    this.camera = camera;
    this.depth = depth;
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget, delta: number, mask: boolean) {
    this.uniforms.tDepth.value = this.depth();
    this.uniforms.projection.value.copy(this.camera.projectionMatrix);
    this.uniforms.inverseProjection.value.copy(this.camera.projectionMatrixInverse);
    super.render(renderer, writeBuffer, readBuffer, delta, mask);
  }
}
