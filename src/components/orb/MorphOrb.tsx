import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { makeOrbSim, N, ORB_PALETTES, OrbProps } from './core';

// The orb on the phone: the same blob field and heat ramp as the web version,
// drawn by a Skia runtime shader. The motion runs on the JS thread each frame
// and hands the shader its uniforms through a shared value.

const SKSL = `
uniform float4 uB[${N}];
uniform float3 uC0;
uniform float3 uC1;
uniform float3 uC2;
uniform float3 uC3;
uniform float uGrain;
uniform float uGlow;
uniform float uTime;
uniform float uSize;

float field(float2 p) {
  float f = 0.0;
  for (int i = 0; i < ${N}; i++) {
    float2 d = p - uB[i].xy;
    f += uB[i].w * exp(-dot(d, d) / (uB[i].z * uB[i].z));
  }
  return f;
}

float3 ramp(float x) {
  float3 c = mix(uC0, uC1, smoothstep(0.35, 0.75, x));
  c = mix(c, uC2, smoothstep(0.75, 1.15, x));
  return mix(c, uC3, smoothstep(1.15, 1.7, x));
}

half4 main(float2 pos) {
  float2 v = float2(pos.x / uSize * 2.0 - 1.0, 1.0 - pos.y / uSize * 2.0);
  float n = fract(sin(dot(pos * 3.0, float2(12.9898, 78.233)) + uTime) * 43758.5453) - 0.5;
  float f = field(v) * (1.0 + n * uGrain);
  float a = smoothstep(mix(0.3, 0.02, uGlow), 0.55, f);
  float m = smoothstep(1.0, 0.85, length(v));
  return half4(half3(ramp(f) * a * m), half(a * m));
}
`;

const effect = Skia.RuntimeEffect.Make(SKSL);

type Uniforms = {
  uB: number[];
  uC0: number[];
  uC1: number[];
  uC2: number[];
  uC3: number[];
  uGrain: number;
  uGlow: number;
  uTime: number;
  uSize: number;
};

export function MorphOrb({
  shape = 'eclipse',
  state = 'idle',
  colors = ORB_PALETTES.ember,
  speed = 1,
  glow = 0.7,
  grain = 0.25,
  size = 240,
}: OrbProps) {
  const uniforms = useSharedValue<Uniforms>({
    uB: new Array(N * 4).fill(0),
    uC0: [0, 0, 0],
    uC1: [0, 0, 0],
    uC2: [0, 0, 0],
    uC3: [0, 0, 0],
    uGrain: grain,
    uGlow: glow,
    uTime: 0,
    uSize: size,
  });
  const latest = useRef({ shape, state, colors, speed, glow, grain, size });
  useEffect(() => {
    latest.current = { shape, state, colors, speed, glow, grain, size };
  });

  useEffect(() => {
    const sim = makeOrbSim();
    let reduced = false;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => (reduced = r));
    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const o = latest.current;
      const dt = (now - last) / 1000;
      last = now;
      const { blobs, colors: c } = sim.step(dt, now / 1000, { ...o, speed: o.speed * (reduced ? 0.25 : 1) });
      uniforms.set({
        uB: Array.from(blobs),
        uC0: [c[0], c[1], c[2]],
        uC1: [c[3], c[4], c[5]],
        uC2: [c[6], c[7], c[8]],
        uC3: [c[9], c[10], c[11]],
        uGrain: o.grain,
        uGlow: o.glow,
        uTime: (now / 1000) % 1,
        uSize: o.size,
      });
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [uniforms]);

  if (!effect) return null;
  return (
    <Canvas style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel={`Tint is ${state}`}>
      <Fill>
        <Shader source={effect} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}
