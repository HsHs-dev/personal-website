/**
 * The picture tube: a bulging glass, a beam that draws in lines, three colours that never quite meet, the
 * glow around what is bright, and snow between channels. The hall's 3D set and the one that stands on the
 * floor (phones) both use it. `dots` is the size of the screen in real pixels.
 */
export const crtFragment = /* glsl */ `
uniform sampler2D picture;
uniform float time, snow;
uniform vec2 dots;
varying vec2 vUv;
float chance(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 at(vec2 uv) { vec2 in01 = step(vec2(0.0), uv) * step(uv, vec2(1.0)); return texture2D(picture, uv).rgb * in01.x * in01.y; }
void main() {
  // The glass bulges, so the picture does.
  vec2 p = vUv * 2.0 - 1.0;
  p *= 1.0 + 0.06 * p.yx * p.yx;
  vec2 uv = p * 0.5 + 0.5;
  float far = dot(p, p), beat = floor(time * 15.0);
  // Between channels every line loses its place.
  uv.x += snow * 0.1 * (chance(vec2(floor(uv.y * 40.0), beat)) - 0.5) + 0.0012 * sin(uv.y * 50.0 + time * 5.0);
  // The three beams meet in the middle, and drift apart towards the edge.
  float apart = 0.0025 + 0.0045 * far;
  vec3 c = vec3(at(uv + vec2(apart, 0.0)).r, at(uv).g, at(uv - vec2(apart, 0.0)).b);
  vec3 halo = at(uv + vec2(0.018, 0.0)) + at(uv - vec2(0.018, 0.0)) + at(uv + vec2(0.0, 0.018)) + at(uv - vec2(0.0, 0.018))
    + at(uv + vec2(0.034, 0.034)) + at(uv + vec2(-0.034, 0.034)) + at(uv + vec2(0.034, -0.034)) + at(uv - vec2(0.034, 0.034));
  c = c * 0.92 + halo * 0.055;
  c += (chance(uv * 91.7 + fract(time)) - 0.5) * 0.03;
  // (Dim, fine and even: a picture lost in snow, not a flash of white.)
  c = mix(c, vec3(0.32, 0.36, 0.4) * (0.35 + chance(floor(uv * 128.0) + beat * 0.37)), snow);
  // The lines: dark between them, less so where the beam is strong. As many as there are pixels to show them.
  float lines = clamp(floor(dots.y / 3.0), 32.0, 128.0), light = min(dot(c, vec3(0.3, 0.6, 0.1)), 1.0);
  c *= mix(mix(0.4, 1.3, 0.5 - 0.5 * cos(6.28318 * uv.y * lines)), 1.12, 0.4 * light);
  // The grille: red, green and blue stripes, one real pixel each.
  float stripe = mod(gl_FragCoord.x, 3.0);
  c *= stripe < 1.0 ? vec3(1.26, 0.86, 0.86) : stripe < 2.0 ? vec3(0.86, 1.26, 0.86) : vec3(0.86, 0.86, 1.26);
  // A slow, faint band, as when a camera films a screen, and the dimmer rim.
  c *= 1.0 + 0.03 * smoothstep(0.8, 1.0, fract(uv.y + time * 0.12));
  c *= 1.0 - 0.11 * far * far;
  // Phosphor is never quite black, and the glass has the window in it.
  c += vec3(0.016, 0.022, 0.02) + 0.05 * smoothstep(0.75, 0.0, length((p - vec2(-0.55, 0.62)) * vec2(1.0, 1.7)));
  vec2 q = max(abs(p) - 0.83, 0.0);
  c *= 1.0 - smoothstep(0.14, 0.175, length(q));
  gl_FragColor = vec4(c, 1.0);
}`;
