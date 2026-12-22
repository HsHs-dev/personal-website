import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * Ambient occlusion for the hall: where surfaces crowd each other (a door frame against the plaster, a
 * book in its case, the clock on the wall, a door's foot on the floor), less of the room's light gets
 * in. Ground-truth AO (GTAO), worked out from the scene's depth and normals at half the screen's
 * resolution and smoothed.
 *
 * It is laid over the finished frame as a tinted shade with its own alpha, not multiplied into an
 * image. The hall's canvas is see-through where the page's floor shows behind it, so a shade with
 * alpha darkens that floor too, under the doors, exactly where the 3D floor plane (which only catches
 * shadows) says the floor is.
 *
 * It costs a depth-and-normal pass of the scene, the AO and the smoothing, but only when something in
 * the room actually moves: a door, the camera, the size of the window. The sway of the tree's shadow
 * and the fireflies change only the light, so those frames reuse the shade already worked out and pay
 * for one full-screen quad.
 */
export function createOcclusion(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, solidOnly: THREE.Object3D[] = []) {
  // (The bundled types lag the pass: it takes AO and denoise settings as its 6th and 7th arguments.)
  const Pass = GTAOPass as unknown as new (...args: unknown[]) => GTAOPass;
  const pass = new Pass(scene, camera, 2, 2, undefined, {
    radius: 0.42, // world units: a little under the width of a door's frame
    distanceExponent: 1.6, // more samples near the point: crisp in the creases, soft further out
    thickness: 0.5, // depth gaps larger than this (the painted side wall, the sky) never occlude
    distanceFallOff: 1,
    scale: 1.05,
    samples: 24,
  }, { lumaPhi: 10, depthPhi: 1, normalPhi: 2, radius: 12, radiusExponent: 1.4, rings: 3, samples: 32 });
  pass.output = GTAOPass.OUTPUT.Off;

  const material = new THREE.ShaderMaterial({
    uniforms: { tAO: { value: pass.gtaoMap }, texel: { value: new THREE.Vector2(1, 1) }, tint: { value: new THREE.Color('#2a0d02') }, strength: { value: 0.9 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // Premultiplied: darkens what is drawn by (1 - a) and adds the tint, and over the see-through
    // floor leaves a shade of the tint for the page's floor to show through.
    fragmentShader: `
      uniform sampler2D tAO; uniform vec2 texel; uniform vec3 tint; uniform float strength; varying vec2 vUv;
      void main() {
        // A last soft blur (five bilinear reads, about a 4x4 patch of the half-size AO) takes off the
        // grain the sampling leaves.
        vec2 d = texel * 1.25;
        float ao = texture2D(tAO, vUv).r * 0.28
          + (texture2D(tAO, vUv + vec2(d.x, d.y)).r + texture2D(tAO, vUv + vec2(-d.x, d.y)).r
          + texture2D(tAO, vUv + vec2(d.x, -d.y)).r + texture2D(tAO, vUv + vec2(-d.x, -d.y)).r) * 0.18;
        float a = clamp((1.0 - ao) * strength, 0.0, 0.85);
        gl_FragColor = vec4(tint * a, a);
      }`,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    depthTest: false, depthWrite: false, transparent: true,
  });
  const quad = new FullScreenQuad(material);
  let stale = true;
  const hidden: THREE.Object3D[] = [];

  return {
    enabled: true,
    tint: material.uniforms.tint.value as THREE.Color,
    uniforms: material.uniforms,
    pass,
    /** Its shaders: the first draws the scene, off the screen; `off` fill a picture, `screen` the screen. */
    shaders: { scene: pass.normalMaterial as THREE.Material, off: [pass.gtaoMaterial, pass.pdMaterial] as THREE.Material[], screen: [material] as THREE.Material[] },
    /** Something moved: work the shade out again on the next draw. */
    invalidate() { stale = true; },
    /** The drawing buffer's size in pixels; the AO runs at half of it. */
    setSize(width: number, height: number) {
      const w = Math.max(1, Math.round(width / 2)), h = Math.max(1, Math.round(height / 2));
      pass.setSize(w, h);
      material.uniforms.texel.value.set(1 / w, 1 / h);
      stale = true;
    },
    /** After the scene is drawn: lay the shade over it. */
    render() {
      if (!this.enabled) return;
      if (stale) {
        // Glows, fake contact shadows and painted shading are not solid: leave them out of the depth
        // the AO reads (the floor that only catches shadows stays: the doors stand on it).
        scene.traverse(object => {
          if (!object.visible) return;
          const material = (object as THREE.Mesh).material as THREE.Material | undefined;
          const flat = object instanceof THREE.Sprite || ((object as THREE.Mesh).isMesh && !!material && !Array.isArray(material) && material.transparent && !(material instanceof THREE.ShadowMaterial));
          if (flat || object.userData.noOcclusion) { object.visible = false; hidden.push(object); }
        });
        // Solid only to the AO: the floor, which the eye sees on the page, not in the scene.
        const shown = solidOnly.filter(object => !object.visible);
        for (const object of shown) object.visible = true;
        (pass.render as (...args: unknown[]) => void)(renderer, null, null);
        for (const object of hidden) object.visible = true;
        for (const object of shown) object.visible = false;
        hidden.length = 0;
        renderer.setRenderTarget(null);
        stale = false;
      }
      this.lay();
    },
    /** Lay the shade worked out last over what is drawn, as it is. */
    lay() {
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      quad.render(renderer);
      renderer.autoClear = autoClear;
    },
    dispose() { pass.dispose(); material.dispose(); quad.dispose(); },
  };
}
