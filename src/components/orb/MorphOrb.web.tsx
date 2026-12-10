import { useEffect, useRef } from 'react';
import { makeOrbSim, N, ORB_PALETTES, OrbProps } from './core';

// The orb in the browser: the blob field drawn by a WebGL fragment shader.

const VERT = `attribute vec2 a; varying vec2 v; void main(){ v = a; gl_Position = vec4(a, 0.0, 1.0); }`;
const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
uniform vec4 uB[${N}];
uniform vec3 uC[4];
uniform float uGrain, uGlow, uTime;
float field(vec2 p){
  float f = 0.0;
  for (int i = 0; i < ${N}; i++) {
    vec2 d = p - uB[i].xy;
    f += uB[i].w * exp(-dot(d, d) / (uB[i].z * uB[i].z));
  }
  return f;
}
vec3 ramp(float x){
  vec3 c = mix(uC[0], uC[1], smoothstep(0.35, 0.75, x));
  c = mix(c, uC[2], smoothstep(0.75, 1.15, x));
  return mix(c, uC[3], smoothstep(1.15, 1.7, x));
}
void main(){
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTime) * 43758.5453) - 0.5;
  float f = field(v) * (1.0 + n * uGrain);
  float a = smoothstep(mix(0.3, 0.02, uGlow), 0.55, f);
  gl_FragColor = vec4(ramp(f) * a, a) * smoothstep(1.0, 0.85, length(v));
}`;

function createPainter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('MorphOrb shader:', gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.bindAttribLocation(prog, 0, 'a');
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const uB = u('uB[0]');
  const uC = u('uC[0]');
  const uGrain = u('uGrain');
  const uGlow = u('uGlow');
  const uTime = u('uTime');
  return {
    paint(blobs: Float32Array, colors: Float32Array, grain: number, glow: number, T: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform4fv(uB, blobs);
      gl.uniform3fv(uC, colors);
      gl.uniform1f(uGrain, grain);
      gl.uniform1f(uGlow, glow);
      gl.uniform1f(uTime, T % 1);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose: () => gl.deleteProgram(prog),
  };
}

export function MorphOrb({
  shape = 'eclipse',
  state = 'idle',
  colors = ORB_PALETTES.ember,
  speed = 1,
  glow = 0.7,
  grain = 0.25,
  size = 240,
}: OrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ shape, state, colors, speed, glow, grain, size });
  useEffect(() => {
    latest.current = { shape, state, colors, speed, glow, grain, size };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const painter = canvas && createPainter(canvas);
    if (!canvas || !painter) return;
    const sim = makeOrbSim();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const o = latest.current;
      const dt = (now - last) / 1000;
      last = now;
      const { blobs, colors: col } = sim.step(dt, now / 1000, { ...o, speed: o.speed * (reduced ? 0.25 : 1) });
      const px = Math.round(o.size * Math.min(devicePixelRatio, 2));
      if (canvas.width !== px) canvas.width = canvas.height = px;
      painter.paint(blobs, col, o.grain, o.glow, now / 1000);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      painter.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} role="img" aria-label={`Tint is ${state}`} style={{ width: size, height: size }} />;
}
