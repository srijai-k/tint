// Liquid glass: pieces that bend what is behind them at their rounded edges,
// the way a thick lens does. Chrome and Edge can bend the page itself; other
// browsers get the same pieces frosted instead.

const NS = 'http://www.w3.org/2000/svg';

type Brands = { userAgentData?: { brands: { brand: string }[] } };
const canBend = () => !!(navigator as Brands).userAgentData?.brands.some((b) => b.brand === 'Chromium');

// A picture of which way, and how far, each point of the glass looks: red for
// across, green for down, grey for straight through.
function bendMap(w: number, h: number, radius: number, bezel: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const d = g.createImageData(w, h);
  const r = Math.min(radius, w / 2, h / 2);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r);
      const qy = Math.abs(py) - (h / 2 - r);
      const mx = Math.max(qx, 0);
      const my = Math.max(qy, 0);
      const len = Math.hypot(mx, my);
      const inside = r - len - Math.min(Math.max(qx, qy), 0); // distance in from the edge
      let nx = 0;
      let ny = 0;
      if (len > 0) [nx, ny] = [(mx / len) * Math.sign(px), (my / len) * Math.sign(py)];
      else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);
      const t = Math.min(1, Math.max(0, 1 - inside / bezel));
      const m = 1 - Math.sqrt(1 - t * t); // a round edge: gentle, then steep
      const i = (y * w + x) * 4;
      d.data[i] = 127.5 - nx * m * 127.5;
      d.data[i + 1] = 127.5 - ny * m * 127.5;
      d.data[i + 2] = 127;
      d.data[i + 3] = 255;
    }
  g.putImageData(d, 0, 0);
  return c.toDataURL();
}

// Turns every element with data-glass into glass, and keeps it right when its
// size changes. data-glass="bend,blur,rim,split": how far it bends, how
// frosted it is, how wide its round rim is, and whether the rim splits colours.
export function makeGlass(root: HTMLElement) {
  if (!canBend()) return () => {};
  const defs = document.createElementNS(NS, 'svg');
  defs.setAttribute('width', '0');
  defs.setAttribute('height', '0');
  defs.setAttribute('aria-hidden', 'true');
  defs.style.position = 'absolute';
  root.append(defs);
  const maps = new Map<string, string>();
  const made = new Map<Element, SVGFilterElement>();
  let n = 0;

  const shape = (el: HTMLElement) => {
    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    if (w < 8 || h < 8) return;
    const [bend, blur, rim, split] = el.dataset.glass!.split(',').map(Number);
    const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    const bezel = rim || Math.max(10, Math.min(radius, Math.min(w, h) * 0.42, 34));
    const key = [w, h, Math.round(radius), Math.round(bezel)].join();
    let f = made.get(el);
    if (f?.dataset.key === key) return;
    if (!maps.has(key)) maps.set(key, bendMap(w, h, radius, bezel));
    if (!f) {
      f = document.createElementNS(NS, 'filter');
      f.id = `tp-glass-${++n}-${Date.now().toString(36)}`;
      defs.append(f);
      made.set(el, f);
    }
    f.dataset.key = key;
    for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h })) f.setAttribute(k, String(v));
    f.setAttribute('filterUnits', 'userSpaceOnUse');
    f.setAttribute('primitiveUnits', 'userSpaceOnUse');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    const bent = (name: string, scale: number, row: string) =>
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>` +
      `<feColorMatrix values="${row}" result="${name}"/>`;
    // Red bends a touch more than blue, which gives a thin coloured rim. It
    // costs three times as much, so only the small pieces have it.
    f.innerHTML =
      `<feImage href="${maps.get(key)}" x="0" y="0" width="${w}" height="${h}" result="map"/>` +
      (split
        ? bent('r', bend * 1.14, '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0') +
          bent('g', bend, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0') +
          bent('b', bend * 0.86, '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0') +
          '<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/>'
        : `<feDisplacementMap in="SourceGraphic" in2="map" scale="${bend}" xChannelSelector="R" yChannelSelector="G"/>`);
    // The browser's own blur is far quicker than one inside the filter.
    el.style.setProperty('backdrop-filter', `${blur ? `blur(${blur}px) saturate(1.35) ` : ''}url(#${f.id})`);
  };

  const watch = new ResizeObserver((list) => list.forEach((e) => shape(e.target as HTMLElement)));
  root.querySelectorAll<HTMLElement>('[data-glass]').forEach((el) => watch.observe(el));
  return () => watch.disconnect();
}
