// The light behind the landing page: a soft glowing note, seen so close that
// it reads as abstract arms, printed through a woven, grainy screen. It turns
// slowly, takes the colour of a mood, and pulls back to show the whole note
// further down the page. The same canvas draws the reel as a curved screen.

const VERT = `attribute vec2 a; uniform vec4 uRect; uniform vec2 uRes; varying vec2 v;
void main(){ v = a; vec2 px = uRect.xy + a * uRect.zw; gl_Position = vec4(px.x/uRes.x*2.-1., 1.-px.y/uRes.y*2., 0., 1.); }`;

const COMMON = `precision highp float; varying vec2 v; uniform vec2 uRes; uniform float uTime; uniform float uDpr;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
// The screen everything is printed through: threads crossing at a slight tilt.
float weave(vec2 px){ px /= uDpr; float t = .035; px = mat2(cos(t),-sin(t),sin(t),cos(t)) * px;
  px += (noise(px*.035)-.5)*3.; return sin(px.x*1.32)*sin(px.y*1.08); }
float grain(vec2 px){ return hash(floor(px/max(1.,uDpr*.9)) + floor(uTime*14.)*vec2(17.,31.)) - .5; }
`;

// Where the pointer has been, kept in a small picture that heals over about a
// second: r how deep the cut is, g how fresh, ba which way it was going.
const TRAIL =
  COMMON +
  `
uniform sampler2D uPrev; uniform vec4 uSeg; uniform vec4 uStamp; uniform float uStep; uniform float uShift;
void main(){
  vec2 uv = gl_FragCoord.xy/uRes, px = 1./uRes;
  vec2 q = uv - vec2(0., uShift);
  // It creeps outward unevenly, like ink in paper.
  q += (vec2(noise(uv*vec2(26.,15.)+uTime*.3), noise(uv*vec2(26.,15.)+50.-uTime*.3))-.5)*px*1.6*uStep;
  vec4 c = texture2D(uPrev, q);
  vec4 n = (texture2D(uPrev,q+vec2(px.x,0.))+texture2D(uPrev,q-vec2(px.x,0.))+texture2D(uPrev,q+vec2(0.,px.y))+texture2D(uPrev,q-vec2(0.,px.y)))*.25;
  c = mix(c, n, .22);
  if(q.y<0. || q.y>1.) c = vec4(0.,0.,.502,.502);
  c.r = max(0., c.r*pow(.988,uStep) - .002*uStep);
  c.g = max(0., c.g*pow(.962,uStep) - .002*uStep);
  c.ba = mix(vec2(.502), c.ba, pow(.99,uStep));
  vec2 asp = vec2(uRes.x/uRes.y, 1.);
  vec2 p = uv*asp, a = uSeg.xy*asp, b = uSeg.zw*asp, ba = b-a;
  float d = length(p-a-ba*clamp(dot(p-a,ba)/max(dot(ba,ba),1e-6),0.,1.));
  float s = smoothstep(uStamp.x, uStamp.x*.3, d)*uStamp.y;
  gl_FragColor = vec4(max(c.r,s), max(c.g,s), mix(c.ba, uStamp.zw*.5+.502, s));
}`;

// The big title. The pointer cuts through it; the cut fills back in as specks,
// and grains of the letters drift off the way the pointer went.
const TITLE =
  COMMON +
  `
uniform sampler2D uText; uniform sampler2D uTrail; uniform float uTear; uniform float uSize; uniform vec4 uRect;
float ink(vec2 px){ vec2 t = vec2(px.x-uRect.x, uRes.y-px.y-uRect.y)/uRect.zw; return texture2D(uText, t).a; }
float soft(vec2 p, float r){
  float d = r*.7;
  return (ink(p)*2.+ink(p+vec2(r,0.))+ink(p-vec2(r,0.))+ink(p+vec2(0.,r))+ink(p-vec2(0.,r))
    +ink(p+vec2(d,d))+ink(p-vec2(d,d))+ink(p+vec2(d,-d))+ink(p+vec2(-d,d)))*.1; }
void main(){
  vec2 px = gl_FragCoord.xy, q = px/uDpr; float s = uSize;
  vec4 t = texture2D(uTrail, px/uRes);
  float c = t.r, fresh = t.g; vec2 way = (t.ba-.502)*2.;
  vec2 cell = floor(q/1.25);
  vec2 warp = (vec2(noise(q*.05/s), noise(q*.05/s+40.))-.5)*(3.6+uTear*110.)*s;
  warp += (vec2(hash(cell), hash(cell+71.))-.5)*(3.2+uTear*16.)*s;
  warp += way*c*34.*s;
  float a = soft(px - warp*uDpr, (2.2+uTear*7.)*s*uDpr);
  float clump = noise(q*.42)*.55 + hash(cell+13.)*.45;
  float cut = c + (clump-.5)*mix(1.15,.14,fresh)*smoothstep(0.,.16,c);
  float body = smoothstep(.42,.56, a - smoothstep(.34,.60,cut)*1.3);
  body *= 1.-step(.9962, hash(floor(q/1.5)+5.));

  // Grains: little pieces of letter, carried along and away.
  float age = 1.-fresh, on = 0.;
  if(c > .03){
    for(int i=0;i<3;i++){
      float k = float(i);
      vec2 go = way*age*(26.+k*38.) + (vec2(noise(q*.018+k*9.+uTime*.35), noise(q*.018+k*9.+60.-uTime*.35))-.5)*age*(46.+k*30.);
      vec2 g = (q - go*s)/(3.4-k*.5);
      vec2 id = floor(g), f = fract(g)-.5;
      float h = hash(id+k*37.);
      float lit = step(.70+k*.07, h)*(1.-smoothstep(.22,.42,length(f+(vec2(hash(id+3.),hash(id+7.))-.5)*.4)));
      if(lit > 0.) on = max(on, lit*step(.5, ink((id+.5)*(3.4-k*.5)*uDpr))*smoothstep(.05,.30,c*(.55+h*.6)));
    }
  }
  float alpha = max(body, on*smoothstep(.0,.25,age));
  if(alpha < .01) discard;
  gl_FragColor = vec4(1.,1.,1.,alpha);
}`;

const LIGHT =
  COMMON +
  `
uniform sampler2D uTrail;
uniform vec3 uTint; uniform vec2 uPos; uniform float uScale; uniform float uTurn; uniform float uTilt; uniform float uGlow;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float join(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float note(vec2 p){
  vec2 q = p - vec2(-.17,-.36); float c=cos(.35), s=sin(.35); q = mat2(c,-s,s,c)*q;
  float d = (length(q/vec2(1.28,.92)) - .155);
  d = join(d, seg(p, vec2(.0,-.33), vec2(.0,.46), .045,.06), .10);
  d = join(d, seg(p, vec2(.0,.44), vec2(.20,.20), .07,.075), .09);
  d = join(d, seg(p, vec2(.20,.20), vec2(.25,-.06), .07,.028), .08);
  return d; }
void main(){
  vec2 px = gl_FragCoord.xy; vec2 p = (px - .5*uRes)/uRes.y;
  // The light parts around the pointer too.
  vec4 tr = texture2D(uTrail, px/uRes);
  p -= (tr.ba-.502)*tr.r*.22;
  p -= uPos;
  p += .045*vec2(noise(p*1.7+uTime*.07)-.5, noise(p*1.7+9.-uTime*.06)-.5)*uScale;
  p /= uScale;
  float c=cos(uTilt), s=sin(uTilt); p = mat2(c,-s,s,c)*p;
  float cy = cos(uTurn); p.x /= (abs(cy)*.82+.18)*(cy<0.?-1.:1.);
  p.y *= 1. + .16*sin(uTurn)*p.x;
  float d = note(p);
  float body = smoothstep(.13, -.13, d);
  float halo = smoothstep(.5, .0, d);
  float shade = .34 + .52*noise(p*3.1 + vec2(uTime*.06, 3.)) + .12*noise(p*7. - uTime*.04);
  float I = (body*shade + halo*halo*.2) * uGlow * (1.-.5*smoothstep(.1,.8,tr.r));
  float mid = smoothstep(.02,.35,I)*(1.-smoothstep(.75,1.15,I));
  I += weave(px)*(.04 + .15*mid + .09*body);
  I += grain(px)*(.07 + .30*mid + .16*body*uGlow);
  I = clamp(I, 0., 1.);
  vec3 night = vec3(.004,.028,.032);
  vec3 dusk = mix(vec3(.15,.23,.28), uTint, .62);
  vec3 bone = mix(vec3(.77,.80,.78), uTint, .16);
  vec3 col = mix(night, dusk*.62, smoothstep(.02,.42,I));
  col = mix(col, bone, smoothstep(.36,1.08,I));
  gl_FragColor = vec4(col, 1.);
}`;

const SCREEN =
  COMMON +
  `
uniform sampler2D uTex; uniform float uBend; uniform float uColour; uniform vec3 uTint; uniform float uOn;
void main(){
  vec2 c = v*2.-1.;
  // Bulge like an old tube: edges bow, corners are round.
  vec2 b = c * (1. + uBend*vec2(c.y*c.y, c.x*c.x)) * 1.015;
  vec2 e = abs(b); float k = .055; vec2 r = max(e-(1.-vec2(k,k*1.78)), 0.)/vec2(k,k*1.78);
  float edge = max(max(e.x,e.y)-1., length(r)-1.);
  float mask = 1. - smoothstep(-.02, .015, edge + (hash(gl_FragCoord.xy)-.5)*.02);
  if(mask <= 0.) discard;
  vec2 uv = b*.5+.5;
  vec3 t = texture2D(uTex, uv).rgb;
  float l = dot(t, vec3(.3,.59,.11));
  l = smoothstep(.06,.98,l);
  vec2 px = gl_FragCoord.xy;
  float n = l + weave(px)*.13 + grain(px)*.20;
  vec3 dusk = mix(vec3(.13,.20,.24), uTint, .35);
  vec3 duo = mix(vec3(.01,.045,.055), dusk, smoothstep(.0,.45,n));
  duo = mix(duo, vec3(.80,.83,.80), smoothstep(.4,1.05,n));
  vec3 full = t + weave(px)*.03 + grain(px)*.06;
  vec3 col = mix(duo, full, uColour);
  col *= mix(.55, 1., smoothstep(1.25,.2,length(c*vec2(.8,.8))));
  gl_FragColor = vec4(col*mix(.0,1.,uOn), mask*uOn);
}`;

export type LightState = {
  x: number;
  y: number;
  scale: number;
  turn: number;
  tilt: number;
  glow: number;
  tint: [number, number, number];
};
export type ScreenState = { rect: DOMRect | null; bend: number; colour: number; on: number };

export type Stroke = { x0: number; y0: number; x1: number; y1: number; vx: number; vy: number; size: number; force: number };
export type WordState = { x: number; y: number; w: number; h: number; tear: number; size: number };

export function createLight(canvas: HTMLCanvasElement, reel: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const build = (frag: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, frag],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    const seen = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      u: (n: string) => {
        if (!seen.has(n)) seen.set(n, gl.getUniformLocation(p, n));
        return seen.get(n)!;
      },
    };
  };
  const light = build(LIGHT);
  const screen = build(SCREEN);
  const trail = build(TRAIL);
  const title = build(TITLE);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const texture = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, val] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, val);
    return t;
  };
  const tex = texture();
  const textTex = texture();
  let hasText = false;

  // The trail is drawn from one small picture into another, back and forth.
  const pads = [0, 1].map(() => ({ tex: texture(), fbo: gl.createFramebuffer() }));
  let tw = 0;
  let th = 0;
  const sizeTrail = () => {
    tw = Math.max(2, Math.round(window.innerWidth / 3));
    th = Math.max(2, Math.round(window.innerHeight / 3));
    for (const p of pads) {
      gl.bindTexture(gl.TEXTURE_2D, p.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, p.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.tex, 0);
      gl.clearColor(0, 0, 0.502, 0.502);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const bindTo = (unit: number, t: WebGLTexture | null, where: WebGLUniformLocation | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(where, unit);
  };

  let dpr = 1;
  let quality = 1;
  const resize = () => {
    // The print is grainy on purpose, so more than 1.5x is wasted work.
    dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    sizeTrail();
  };
  resize();

  const common = (prog: ReturnType<typeof build>, t: number, x: number, y: number, w: number, h: number) => {
    gl.useProgram(prog.p);
    gl.uniform2f(prog.u('uRes'), canvas.width, canvas.height);
    gl.uniform4f(prog.u('uRect'), x, y, w, h);
    gl.uniform1f(prog.u('uTime'), t);
    gl.uniform1f(prog.u('uDpr'), dpr);
  };

  return {
    resize,
    // For slower computers: fewer dots, same picture.
    soften() {
      if (quality > 0.5) quality -= 0.2;
      resize();
    },
    setText(c: HTMLCanvasElement) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      hasText = true;
    },
    // One step of the trail. Positions are 0 to 1 from the top left.
    trail(t: number, frames: number, shift: number, s: Stroke | null) {
      const [from, to] = pads;
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
      gl.viewport(0, 0, tw, th);
      gl.disable(gl.BLEND);
      gl.useProgram(trail.p);
      gl.uniform2f(trail.u('uRes'), tw, th);
      gl.uniform4f(trail.u('uRect'), 0, 0, tw, th);
      gl.uniform1f(trail.u('uTime'), t);
      gl.uniform1f(trail.u('uStep'), frames);
      gl.uniform1f(trail.u('uShift'), shift);
      gl.uniform4f(trail.u('uSeg'), s ? s.x0 : -9, s ? 1 - s.y0 : -9, s ? s.x1 : -9, s ? 1 - s.y1 : -9);
      gl.uniform4f(trail.u('uStamp'), s ? s.size : 0.001, s ? s.force : 0, s ? s.vx : 0, s ? -s.vy : 0);
      bindTo(1, from.tex, trail.u('uPrev'));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      pads.reverse();
    },
    draw(t: number, l: LightState, s: ScreenState, w: WordState | null) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      common(light, t, 0, 0, canvas.width, canvas.height);
      bindTo(1, pads[0].tex, light.u('uTrail'));
      gl.uniform2f(light.u('uPos'), l.x, l.y);
      gl.uniform1f(light.u('uScale'), l.scale);
      gl.uniform1f(light.u('uTurn'), l.turn);
      gl.uniform1f(light.u('uTilt'), l.tilt);
      gl.uniform1f(light.u('uGlow'), l.glow);
      gl.uniform3f(light.u('uTint'), ...l.tint);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (w && hasText && w.y + w.h > 0) {
        common(title, t, w.x * dpr, w.y * dpr, w.w * dpr, w.h * dpr);
        bindTo(0, textTex, title.u('uText'));
        bindTo(1, pads[0].tex, title.u('uTrail'));
        gl.uniform1f(title.u('uTear'), w.tear);
        gl.uniform1f(title.u('uSize'), w.size);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      const r = s.rect;
      if (r && s.on > 0.01 && r.bottom > 0 && r.top < window.innerHeight) {
        common(screen, t, r.left * dpr, r.top * dpr, r.width * dpr, r.height * dpr);
        bindTo(0, tex, screen.u('uTex'));
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, reel);
        gl.uniform1f(screen.u('uBend'), s.bend);
        gl.uniform1f(screen.u('uColour'), s.colour);
        gl.uniform1f(screen.u('uOn'), s.on);
        gl.uniform3f(screen.u('uTint'), ...l.tint);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    },
    destroy: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
