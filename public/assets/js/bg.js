// assets/js/bg.js — Expertmotion background: one fullscreen fragment shader in raw WebGL 1 (no library).
// Lime "motion curves" + an audio-waveform strip with cut segments + a playhead + drifting dust.
const VERT = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
uniform vec2  uRes;
uniform float uTime;
uniform float uScroll;
uniform vec2  uPointer;
uniform vec3  uLime;
uniform vec3  uBg;

float hash11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(float x){ float i = floor(x); float f = fract(x); float u = f * f * (3.0 - 2.0 * f); return mix(hash11(i), hash11(i + 1.0), u); }

void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float aspect = uRes.x / uRes.y;
  float t = uTime;
  float s = uScroll;
  vec2 q = p + uPointer * 0.015;

  // Scroll choreography: the band starts low and wide behind the hero, rises to the middle, then settles slightly high.
  float baseY = mix(-0.21, 0.02, smoothstep(0.0, 0.30, s)) + 0.05 * smoothstep(0.70, 1.0, s);
  float amp   = mix(1.0, 0.72, smoothstep(0.0, 0.35, s));
  float edge  = smoothstep(0.0, 0.28 * aspect, 0.5 * aspect - abs(q.x));

  vec3 col = uBg * (1.0 - 0.45 * length(p));

  // 1. Motion curves (four glowing ribbons)
  float glow = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float y = baseY
      + amp * (0.10 + 0.03 * fi) * sin(q.x * (1.5 + fi * 0.55) + t * (0.32 + fi * 0.11) + fi * 1.7)
      + amp * 0.09 * (vnoise(q.x * 1.25 - t * 0.22 + fi * 13.0) - 0.5);
    float d = abs(q.y - y);
    glow += (0.0015 + 0.0011 * fi) / (d + 0.0045) * (0.6 - fi * 0.1);
  }
  col += uLime * glow * 0.36 * edge;

  // 2. Audio waveform strip; every few segments one is "cut" (dimmed) with a marker at its edges
  float pitch = 0.011;
  float xs = q.x + t * 0.055;
  float cell = floor(xs / pitch);
  float fx = fract(xs / pitch);
  float seg = floor(cell / 22.0);
  float isCut = step(0.70, hash11(seg * 7.13 + 1.0));
  float stripY = baseY - 0.20 * amp;
  float h = 0.012 + 0.055 * pow(hash11(cell * 1.37), 1.5) * (0.65 + 0.35 * sin(cell * 0.23 + t * 0.6));
  float bar = step(0.22, fx) * step(fx, 0.78) * step(abs(q.y - stripY), h);
  col += uLime * bar * mix(0.38, 0.07, isCut) * edge;
  float segPos = fract(cell / 22.0);
  float marker = isCut * step(segPos, 1.0 / 22.0) * step(abs(q.y - stripY), 0.085) * step(0.35, fx) * step(fx, 0.65);
  col += uLime * marker * 0.55 * edge;

  // 3. Playhead
  float phX = 0.17 * aspect;
  float ph = 0.0010 / (abs(q.x - phX) + 0.0010) * smoothstep(0.34, 0.0, abs(q.y - baseY + 0.06));
  col += uLime * ph * 0.22;

  // 4. Drifting dust
  vec2 g = q * 16.0 + vec2(t * 0.12, -t * 0.04);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float r = hash21(id);
  vec2 off = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.6;
  float dust = smoothstep(0.07, 0.0, length(f - off)) * step(0.88, r) * (0.55 + 0.45 * sin(t * 1.3 + r * 40.0));
  col += mix(vec3(1.0), uLime, 0.55) * dust * 0.30;

  col = 1.0 - exp(-col * 1.35);
  gl_FragColor = vec4(col, 1.0);
}`;

function shader(gl, type, source) {
  const handle = gl.createShader(type);
  gl.shaderSource(handle, source);
  gl.compileShader(handle);
  if (!gl.getShaderParameter(handle, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(handle));
  }
  return handle;
}

function makeScene(gl) {
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = name => gl.getUniformLocation(program, name);
  const time = uniform('uTime');
  const resolution = uniform('uRes');
  gl.uniform1f(uniform('uScroll'), 0);
  gl.uniform2f(uniform('uPointer'), 0, 0);
  gl.uniform3f(uniform('uLime'), 0.784, 1.0, 0.239);
  gl.uniform3f(uniform('uBg'), 0.020, 0.022, 0.016);
  return {
    draw(seconds, width, height) {
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolution, width, height);
      gl.uniform1f(time, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

export function bootBackground(hero) {
  if (!('IntersectionObserver' in window)) return;
  const canvas = hero.querySelector('.bg-canvas');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let scene;
  let visible = false;
  let frame = 0;
  let last;
  let elapsed = 0;
  let fallback = false;
  let still = false;
  function begin() {
    const gl = canvas.getContext('webgl', {
      antialias:false, alpha:false, depth:false, stencil:false, powerPreference:'low-power',
    });
    if (!gl) return;
    const extension = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : '';
    still = /swiftshader|llvmpipe|software|basic render/i.test(renderer);
    // Low-cost software or reduced-motion rendering uses a single still frame.
    scene = makeScene(gl);
  }
  function draw(seconds) {
    const cap = still || reduced.matches ? 240 : 630;
    const ratio = Math.min(cap / Math.max(hero.clientWidth,1), .55);
    const width = Math.max(1, Math.round(hero.clientWidth * ratio));
    const height = Math.max(1, Math.round(hero.clientHeight * ratio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    scene.draw(seconds, width, height);
    canvas.classList.add('is-ready');
  }
  function loop(now) {
    frame = requestAnimationFrame(loop);
    if (now - last < 42) return;
    elapsed += (now - last) / 1000;
    last = now;
    draw(elapsed);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || fallback) return;
    if (!scene) {
      try { begin(); } catch { fallback = true; }
      if (!scene) { fallback = true; return; }
    }
    if (still || reduced.matches) { draw(3); return; }
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  addEventListener('resize', () => { if (visible && scene && (reduced.matches || still)) draw(3); }, {passive:true});
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    fallback = true;
    canvas.classList.remove('is-ready');
  });
}
