// The album's light, filling the window: sixteen colours read off the cover,
// each kept where it sits on the album, melted together and slowly moving.
// A new song spreads out from where it was started, and the pointer stirs it.

const VERT = `attribute vec2 a; varying vec2 v; void main(){ v = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;
const FRAG = `precision highp float; varying vec2 v;
uniform vec3 uFrom[16]; uniform vec3 uTo[16]; uniform float uMix; uniform vec2 uAt; uniform float uTime; uniform float uAsp;
uniform vec2 uHand; uniform vec2 uPush; uniform float uBeat; uniform float uDark;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 uv = vec2(v.x, 1.-v.y);
  vec2 flat_ = uv;
  // Slow currents, not far enough for a colour to lose its place.
  uv += (vec2(noise(uv*2.1+uTime*.10), noise(uv*2.1+30.-uTime*.09))-.5)*.24;
  uv += (vec2(noise(uv*4.7-uTime*.13), noise(uv*4.7+60.+uTime*.12))-.5)*.08;
  vec2 d = (flat_-uHand)*vec2(uAsp,1.);
  uv -= uPush*exp(-dot(d,d)*9.);
  uv = (uv-.5)*(1.-uBeat*.05)+.5;
  float reach = length((flat_-uAt)*vec2(uAsp,1.)) + (noise(flat_*3.+uTime*.2)-.5)*.35;
  float front = uMix*(uAsp+1.3)-.35;
  float k = smoothstep(.45, 0., reach-front);
  vec3 c = vec3(0.); float w = 0.;
  for(int i=0;i<16;i++){
    float x = mod(float(i),4.), y = floor(float(i)/4.);
    vec2 e = uv-(vec2(x,y)+.5)/4.;
    float g = exp(-dot(e,e)*26.);
    c += mix(uFrom[i],uTo[i],k)*g; w += g;
  }
  c /= w;
  // A little brighter along the edge of the spreading colour.
  float rim = k*(1.-k)*4.*step(.001,uMix)*step(uMix,.999);
  c += rim*mix(.10,.07,uDark);
  c += (hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014;
  gl_FragColor = vec4(c,1.);
}`;

export type Tones = number[]; // 48 numbers, 0 to 1

export function createLight(canvas: HTMLCanvasElement, dark: () => boolean) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return null;
  const p = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(p, n);
  const at = {
    from: u('uFrom'),
    to: u('uTo'),
    mix: u('uMix'),
    where: u('uAt'),
    time: u('uTime'),
    asp: u('uAsp'),
    hand: u('uHand'),
    push: u('uPush'),
    beat: u('uBeat'),
    dark: u('uDark'),
  };

  const resize = () => {
    // It is all soft colour, so half the dots look the same.
    canvas.width = Math.max(2, Math.round(window.innerWidth / 2));
    canvas.height = Math.max(2, Math.round(window.innerHeight / 2));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();

  let from: Tones = [];
  let to: Tones = [];
  const spread = { v: 1, x: 0.5, y: 0.5 };
  const hand = { x: 0.5, y: 0.5, px: 0, py: 0, tx: 0.5, ty: 0.5 };

  return {
    resize,
    hand,
    // `x`, `y`: where the new colour starts from, 0 to 1.
    show(tones: Tones, x = 0.5, y = 0.5, instant = false) {
      // Caught mid-change: carry on from the colours it had mostly reached.
      from = !to.length || instant ? tones : to.map((c, i) => from[i] + (c - from[i]) * Math.min(1, spread.v * 1.4));
      to = tones;
      Object.assign(spread, { v: instant ? 1 : 0, x, y });
    },
    draw(time: number, dt: number, beat: number) {
      if (!to.length) return;
      spread.v = Math.min(1, spread.v + dt / 1.7);
      const ease = 1 - (1 - spread.v) ** 2.2;
      const f = Math.min(1, dt * 7);
      const dx = (hand.tx - hand.x) * f;
      const dy = (hand.ty - hand.y) * f;
      hand.x += dx;
      hand.y += dy;
      const c = Math.min(1, dt * 3);
      hand.px += (Math.max(-0.2, Math.min(0.2, dx * 9)) - hand.px) * c;
      hand.py += (Math.max(-0.2, Math.min(0.2, dy * 9)) - hand.py) * c;
      gl.uniform3fv(at.from, from);
      gl.uniform3fv(at.to, to);
      gl.uniform1f(at.mix, ease);
      gl.uniform2f(at.where, spread.x, spread.y);
      gl.uniform1f(at.time, time);
      gl.uniform1f(at.asp, canvas.width / canvas.height);
      gl.uniform2f(at.hand, hand.x, hand.y);
      gl.uniform2f(at.push, hand.px, hand.py);
      gl.uniform1f(at.beat, beat);
      gl.uniform1f(at.dark, dark() ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destroy: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
