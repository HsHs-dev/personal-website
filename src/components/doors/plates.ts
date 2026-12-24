import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * The hall, lit once. Its camera stands still, so almost every pixel is the same from frame to frame;
 * only the window's light moves over it (the tree outside), and a few small things in it. Lighting it
 * all again each frame took 19 ms on an Intel laptop chip, more than a 60 Hz frame has.
 *
 * So the finished hall (lights, soft shadows, ambient occlusion) is drawn twice and kept: once with the
 * window dark, once with it fully bright. Each frame then only mixes the two, pixel by pixel, by how
 * much light the window's moving picture lets through there. The mix is done on linear light, so it is
 * what lighting the room again would have given.
 *
 * A third picture keeps where each pixel falls in the window's light (and how deep it is, so that things
 * drawn over the plate, like the fireflies, still pass behind what stands in front of them).
 */
export function createPlates(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.OrthographicCamera, light: THREE.SpotLight, gobo: THREE.Texture) {
  let width = 0, height = 0, ready = false;
  let dark = new THREE.FramebufferTexture(1, 1), bright = new THREE.FramebufferTexture(1, 1), scratch = new THREE.FramebufferTexture(1, 1);
  const place = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(1, 1) });
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  white.needsUpdate = true;

  // Where each point falls in the window's picture: the same projection the spotlight itself uses, down
  // to the nudge along the surface (its shadow's normalBias) it makes first.
  const placeMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { window: { value: light.shadow.matrix }, nudge: { value: light.shadow.normalBias } },
    vertexShader: `
      uniform mat4 window; uniform float nudge; varying vec4 vAt;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 world = modelMatrix * p;
        // Its normal as the renderer works it out: through the view and back, so scaling is allowed for.
        n = normalize((vec4(normalMatrix * n, 0.0) * viewMatrix).xyz);
        vAt = window * (world + vec4(n * nudge, 0.0));
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: 'varying vec4 vAt; void main() { gl_FragColor = vec4(vAt.xy / vAt.w, 0.0, 1.0); }',
  });
  const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const mixMaterial = new THREE.ShaderMaterial({
    uniforms: { dark: { value: dark }, bright: { value: bright }, place: { value: place.texture }, depth: { value: place.depthTexture }, gobo: { value: gobo } },
    vertexShader,
    fragmentShader: `
      uniform sampler2D dark, bright, place, depth, gobo; varying vec2 vUv;
      // From the screen's colours back to light, and out again: three's neutral tone curve and sRGB, each
      // way. Light can be mixed; colours already squeezed for the screen cannot.
      const float START = 0.76, LEFT = 0.24;
      vec3 toLight(vec3 c) {
        c = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
        float top = min(max(c.r, max(c.g, c.b)), 0.996);
        if (top > START) {
          float peak = LEFT * LEFT / (1.0 - top) - LEFT + START;
          float pale = 1.0 - 1.0 / (0.15 * (peak - top) + 1.0);
          c = max((c - top * pale) / (1.0 - pale), 0.0) * peak / top;
        }
        float low = min(c.r, min(c.g, c.b));
        return c + (low < 0.04 ? sqrt(low / 6.25) - low : 0.04);
      }
      vec3 toScreen(vec3 c) {
        float low = min(c.r, min(c.g, c.b));
        c -= low < 0.08 ? low - 6.25 * low * low : 0.04;
        float peak = max(c.r, max(c.g, c.b));
        if (peak > START) {
          float top = 1.0 - LEFT * LEFT / (peak + LEFT - START);
          c = mix(c * top / peak, vec3(top), 1.0 - 1.0 / (0.15 * (peak - top) + 1.0));
        }
        return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      }
      void main() {
        vec4 a = texture2D(dark, vUv), b = texture2D(bright, vUv);
        vec3 through = texture2D(gobo, texture2D(place, vUv).xy).rgb;
        vec3 lit = toScreen(mix(toLight(a.rgb), toLight(b.rgb), through));
        // Out of the window's light the two are the same picture: used as it is, to the last bit.
        vec3 differs = abs(b.rgb - a.rgb);
        gl_FragColor = vec4(max(differs.r, max(differs.g, differs.b)) < 0.002 ? a.rgb : lit, a.a);
        gl_FragDepth = texture2D(depth, vUv).r;
      }`,
    blending: THREE.NoBlending, depthFunc: THREE.AlwaysDepth, depthWrite: true,
  });
  // A kept picture laid over the frame: the previous mood fading out, or a frame drawn small, scaled up.
  const overMaterial = new THREE.ShaderMaterial({
    uniforms: { picture: { value: scratch }, part: { value: 1 } },
    vertexShader,
    fragmentShader: 'uniform sampler2D picture; uniform float part; varying vec2 vUv; void main() { gl_FragColor = texture2D(picture, vUv * part); }',
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneMinusConstantAlphaFactor, blendDst: THREE.ConstantAlphaFactor,
    blendSrcAlpha: THREE.OneMinusConstantAlphaFactor, blendDstAlpha: THREE.ConstantAlphaFactor,
    depthTest: false, depthWrite: false, transparent: true,
  });
  const mixQuad = new FullScreenQuad(mixMaterial), overQuad = new FullScreenQuad(overMaterial);
  /** Draws a quad over what is there, without clearing it first. */
  const lay = (quad: FullScreenQuad) => { const clear = renderer.autoClear; renderer.autoClear = false; quad.render(renderer); renderer.autoClear = clear; };

  return {
    get ready() { return ready; },
    /** The shaders this needs: the first draws the scene, off the screen; the others fill the screen. */
    shaders: { scene: placeMaterial, screen: [mixMaterial, overMaterial] },
    /** The room, its light or its size changed: the kept pictures no longer match it. */
    drop() { ready = false; },
    setSize(w: number, h: number) {
      if (w === width && h === height) return;
      width = w; height = h; ready = false;
      for (const texture of [dark, bright, scratch]) texture.dispose();
      dark = new THREE.FramebufferTexture(w, h); bright = new THREE.FramebufferTexture(w, h); scratch = new THREE.FramebufferTexture(w, h);
      scratch.minFilter = scratch.magFilter = THREE.LinearFilter;
      mixMaterial.uniforms.dark.value = dark; mixMaterial.uniforms.bright.value = bright; overMaterial.uniforms.picture.value = scratch;
      place.setSize(w, h);
    },
    /**
     * Light the hall and keep it. `draw` draws the finished hall to the screen; `skip` is what is left out
     * of the kept pictures and drawn live instead (the fireflies). In steps, so that the first time, while
     * the loader is still playing, the page can breathe between them; otherwise run straight through.
     */
    *bake(draw: () => void, skip: THREE.Object3D[]): Generator<void, void> {
      const { intensity, map } = light, target = dark;
      const shown = skip.filter((object) => object.visible);
      for (const object of shown) object.visible = false;
      light.intensity = 0;
      draw(); renderer.copyFramebufferToTexture(dark);
      yield;
      light.intensity = intensity; light.map = white;
      draw(); renderer.copyFramebufferToTexture(bright);
      light.map = map;
      yield;
      // Glass, glows and painted shadows are not where the light lands: only what is solid counts (stickers too).
      const hidden: THREE.Object3D[] = [];
      scene.traverse((object) => {
        const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (object.visible && material && !Array.isArray(material) && material.transparent && !material.depthWrite) { object.visible = false; hidden.push(object); }
      });
      scene.overrideMaterial = placeMaterial;
      renderer.setRenderTarget(place);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      scene.overrideMaterial = null;
      for (const object of [...hidden, ...shown]) object.visible = true;
      // (Unless the window changed size between two steps: then it is lit again.)
      ready = target === dark;
    },
    /** The hall as it looks right now, under the window's light as it falls right now. */
    draw() { lay(mixQuad); },
    /** Keep what is on the screen (in the same task as it was drawn). */
    keep() { renderer.copyFramebufferToTexture(scratch); },
    /** Lay the kept picture over the frame: `gone` 0 covers it, 1 leaves none of it. */
    layKept(gone: number, part = 1) {
      // Covering all of it is not a blend of 0: three.js forgets to send a 0 after other blending, and the
      // graphics chip would go on with the last fade's (the picture invisible, once the light had changed).
      overMaterial.blending = gone > 0 ? THREE.CustomBlending : THREE.NoBlending;
      overMaterial.blendAlpha = gone; overMaterial.uniforms.part.value = part;
      lay(overQuad);
    },
    dispose() {
      for (const texture of [dark, bright, scratch, white]) texture.dispose();
      place.depthTexture?.dispose(); place.dispose();
      for (const material of [placeMaterial, mixMaterial, overMaterial]) material.dispose();
      mixQuad.dispose(); overQuad.dispose();
    },
  };
}
