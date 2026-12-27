/**
 * Glass leg on a step, side view (outer side), facing +x. Drawn on a canvas.
 *
 * World units: origin = step surface under the ball of the foot, y down.
 * Three rigid parts: toes (never move), foot (turns around the toe joint P)
 * and shank + thigh (hang on the ankle joint). The Achilles tendon is fixed
 * to the back of the heel bone; both muscles run from their bone to the
 * tendon, so the heel sets their length. The change in thickness is
 * exaggerated so that it reads on a phone.
 */
export type P2 = {x: number; y: number};
const rad = Math.PI / 180;
export const P: P2 = {x: 3, y: -8.8}; // toe joint
const ANKLE: P2 = {x: -44, y: -32};
const INSERT: P2 = {x: -68.6, y: -25}; // tendon on the back upper edge of the heel bone
const SHANK = 180;
const TILT = 5; // the knee sits a little in front of the ankle
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sstep = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** foot frame -> world; heel > 0 = heel up */
export const footTo = (p: P2, heel: number): P2 => {
  const c = Math.cos(heel * rad);
  const s = Math.sin(heel * rad);
  return {x: P.x + (p.x - P.x) * c - (p.y - P.y) * s, y: P.y + (p.x - P.x) * s + (p.y - P.y) * c};
};
const HEEL: P2 = {x: -76, y: -10};
export const heelR = Math.hypot(HEEL.x - P.x, HEEL.y - P.y);
/** point on the way of the heel, r outside the shoe */
export const heelPath = (heel: number, r: number): P2 => {
  const k = (heelR + r) / heelR;
  return footTo({x: P.x + (HEEL.x - P.x) * k, y: P.y + (HEEL.y - P.y) * k}, heel);
};

/** piecewise smooth interpolation through [y, x] pairs */
const spline = (pts: [number, number][]) => (y: number) => {
  const n = pts.length;
  if (y <= pts[0][0]) return pts[0][1];
  if (y >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0;
  while (pts[i + 1][0] < y) i++;
  const slope = (j: number) => (j <= 0 || j >= n - 1 ? (pts[Math.min(n - 1, j + 1)][1] - pts[Math.max(0, j - 1)][1]) / (pts[Math.min(n - 1, j + 1)][0] - pts[Math.max(0, j - 1)][0]) : (pts[j + 1][1] - pts[j - 1][1]) / (pts[j + 1][0] - pts[j - 1][0]));
  const h = pts[i + 1][0] - pts[i][0];
  const t = (y - pts[i][0]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * slope(i + 1);
};

export type Band = {top: number; bottom: number; back: (y: number) => number; front: (y: number) => number};
/** everything in the knee frame (0,0 = knee joint, y runs down the shin) */
export const rig = (heel: number, grow = 0) => {
  const ankle = footTo(ANKLE, heel);
  const c = Math.cos(TILT * rad);
  const s = Math.sin(TILT * rad);
  const knee = {x: ankle.x + s * SHANK, y: ankle.y - c * SHANK};
  const toWorld = (p: P2): P2 => ({x: knee.x + p.x * c - p.y * s, y: knee.y + p.x * s + p.y * c});
  const toKnee = (w: P2): P2 => ({x: (w.x - knee.x) * c + (w.y - knee.y) * s, y: -(w.x - knee.x) * s + (w.y - knee.y) * c});
  const ins = toKnee(footTo(INSERT, heel));
  const up = clamp((heel + 25) / 50); // 0 = stretched, 1 = shortened
  const pull = ins.y - 188; // how far the heel bone has pulled the tendon

  // gastrocnemius: back of the thigh bone (above the knee) -> tendon
  const gT = -21;
  const gB = 113 + pull * 1.25;
  const thick = lerp(21, 30, up) * (1 + grow); // grow = measured change in thickness
  const at = (v: number) => gT + (gB - gT) * v;
  const peak = lerp(0.52, 0.45, up);
  const gFront = spline([[at(0), -11], [at(0.16), -13], [at(peak), lerp(-15, -11, up)], [at(0.8), lerp(-17, -15.5, up)], [at(1), -20.5]]);
  const shape = spline([[at(0), 2.5], [at(0.12), 7 + thick * 0.16], [at(peak * 0.62), thick * 0.84], [at(peak), thick], [at(0.72), thick * 0.72], [at(0.88), thick * 0.36 + 1.5], [at(1), 5]]);
  const gastroc: Band = {top: gT, bottom: gB, front: gFront, back: (y) => gFront(y) - shape(y)};

  // Achilles: always one straight, tight line from the calf to the heel bone
  const joinX = gFront(gB - 6) - shape(gB - 6) * 0.6;
  const mid = (y: number) => joinX + ((ins.x - joinX) * (y - (gB - 6))) / (ins.y - (gB - 6));
  const tT = gB - 36;
  const wide = spline([[tT, 1.2], [gB - 14, 3.5], [gB + 4, 4], [lerp(gB, ins.y, 0.6), 3], [ins.y - 8, 2.7], [ins.y + 1.5, 2.3]]);
  const tendon: Band = {top: tT, bottom: ins.y + 1.5, back: (y) => mid(y) - wide(y), front: (y) => mid(y) + wide(y)};

  // soleus: deeper and lower, from the shin bones; tapers onto the front of the same tendon
  const sT = 26;
  const sB = ins.y - 22;
  const sv = (v: number) => sT + (sB - sT) * v;
  const st = lerp(15, 20, up);
  const belly = spline([[sv(0), -8], [sv(0.2), -3], [sv(0.46), lerp(-3.5, -1, up)], [sv(0.62), lerp(-6, -4, up)]]);
  const join = (y: number) => sstep(sv(0.42), sv(0.97), y);
  const sFront = (y: number) => lerp(belly(y), mid(y) + wide(y) - 0.4, join(y));
  const sShape = spline([[sv(0), 4], [sv(0.22), st], [sv(0.5), st * 1.05], [sv(0.7), st * 0.9]]);
  const soleus: Band = {top: sT, bottom: sB, front: sFront, back: (y) => lerp(sFront(y) - sShape(y), mid(y), sstep(sv(0.3), sv(0.62), y))};

  // skin: one smooth line from the thigh over the calf down to the heel of the shoe
  const heelBack = toKnee(footTo({x: -75.6, y: lerp(-22, -9, up)}, heel));
  const rest = spline([[-230, -44], [-130, -40], [-60, -32], [-24, -28], [20, -29], [60, -31], [100, -28], [130, -24], [240, -20]]);
  const raw = (y: number) => {
    let x = rest(y);
    if (y > gT + 4 && y < gB) x = Math.min(x, gastroc.back(y) - 3.6);
    if (y > gB - 6) x = Math.min(y > gB + 30 ? 99 : x, tendon.back(Math.min(y, ins.y)) - 3.6);
    return lerp(x, heelBack.x, sstep(heelBack.y - lerp(34, 62, up), heelBack.y + 2, y));
  };
  const N = 320;
  const first = Array.from({length: N}, (_, i) => raw(-80 + i));
  // widest line within reach, then a soft average: smooth and never inside the calf
  const table = first.map((_, i) => Math.min(...first.slice(Math.max(0, i - 7), i + 8)));
  const back = (y: number) => {
    if (y < -60) return rest(y);
    let sum = 0;
    let ws = 0;
    for (let k = -30; k <= 30; k++) {
      const g = Math.exp(-((k / 14) ** 2));
      const q = clamp(y + 80 + k, 0, N - 1);
      const i = Math.floor(q);
      sum += g * lerp(table[i], table[Math.min(N - 1, i + 1)], q - i);
      ws += g;
    }
    return lerp(rest(y), sum / ws, sstep(-60, -25, y));
  };
  const bent = sstep(0, 0.6, up); // the hollow in front of the ankle opens as the heel rises
  const front = spline([[-230, 46], [-130, 42], [-70, 32], [-38, 26.5], [-13, 28], [6, 24.5], [24, 22.5], [60, 20], [110, 17], [142, 15.2], [152, lerp(17, 16.4, bent)], [160, lerp(21.5, 18.4, bent)], [165, lerp(28, 20.4, bent)], [169, lerp(38, 22.2, bent)], [173, lerp(52, 24, bent)], [240, 60]]);
  // where the calf is thickest
  const py = at(peak);
  const caliper = [toWorld({x: gastroc.back(py), y: py}), toWorld({x: gastroc.front(py), y: py})] as const;
  return {caliper, heelBack, knee, ankle, toWorld, toKnee, ins, up, gastroc, soleus, tendon, back, front};
};
export type Rig = ReturnType<typeof rig>;

// ── drawing ───────────────────────────────────────────────────────────
export const LEG_IMAGES = ['femur', 'patella', 'shin', 'foot', 'toes', 'gastroc', 'gastroc-glow', 'soleus', 'soleus-glow', 'tendon'] as const;
export type LegImages = Record<(typeof LEG_IMAGES)[number], HTMLImageElement>;
// position of the bone pictures in their own frame: x, y, width, height
const BOX = {femur: [-26, -138, 48, 144], patella: [9.9, -27, 17.6, 30.8], shin: [-24, 0, 48, 198], foot: [-78, -46, 90, 46], toes: [-2, -16, 40, 16]} as const;

type Pt = P2 & {sharp?: boolean};
const smooth = (p: Pt[], close = true) => {
  const n = p.length;
  const path = new Path2D();
  const at = (i: number) => p[close ? (i + n) % n : clamp(i, 0, n - 1)];
  const tan = (i: number) => (at(i).sharp ? {x: 0, y: 0} : {x: (at(i + 1).x - at(i - 1).x) / 6, y: (at(i + 1).y - at(i - 1).y) / 6});
  path.moveTo(p[0].x, p[0].y);
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const a = at(i);
    const b = at(i + 1);
    const t = tan(i);
    const u = tan(i + 1);
    path.bezierCurveTo(a.x + t.x, a.y + t.y, b.x - u.x, b.y - u.y, b.x, b.y);
  }
  if (close) path.closePath();
  return path;
};
const side = (f: (y: number) => number, a: number, b: number, n = 70): P2[] => Array.from({length: n + 1}, (_, i) => ({x: f(a + ((b - a) * i) / n), y: a + ((b - a) * i) / n}));
const poly = (pts: P2[], close = true) => {
  const p = new Path2D();
  pts.forEach((q, i) => (i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)));
  if (close) p.closePath();
  return p;
};

/** Bends a (u, v) muscle map between the two edges of a band, row by row. */
const bend = (b: Band, imgs: {img: HTMLImageElement; alpha: number; mode?: GlobalCompositeOperation; bright?: number}[], z: number) => {
  z *= 2; // twice the pixels: clean edges
  let x0 = 1e9;
  let x1 = -1e9;
  for (let i = 0; i <= 60; i++) {
    const y = b.top + ((b.bottom - b.top) * i) / 60;
    x0 = Math.min(x0, b.back(y));
    x1 = Math.max(x1, b.front(y));
  }
  x0 -= 1;
  x1 += 1;
  const c = document.createElement('canvas');
  c.width = Math.ceil((x1 - x0) * z);
  c.height = Math.ceil((b.bottom - b.top) * z);
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  for (const m of imgs) {
    if (m.alpha <= 0.003) continue;
    g.globalAlpha = m.alpha;
    g.globalCompositeOperation = m.mode ?? 'source-over';
    const iw = m.img.naturalWidth;
    const ih = m.img.naturalHeight;
    for (let r = 0; r < c.height; r++) {
      const y = b.top + (r + 0.5) / z;
      const l = b.back(y);
      const w = b.front(y) - l;
      g.drawImage(m.img, 0, clamp((r / c.height) * ih, 0, ih - 1.01), iw, Math.max(1, ih / c.height), (l - x0) * z, r, w * z, 1);
    }
  }
  return {c, x: x0, y: b.top, w: c.width / z, h: c.height / z, g};
};

const FIBRES = [0.14, 0.32, 0.5, 0.68, 0.86];
/** Path of one fibre in the muscle, same lean as the texture. */
const fibre = (b: Band, u: number, v0: number, v1: number, n = 24) =>
  Array.from({length: n + 1}, (_, i) => {
    const v = v0 + ((v1 - v0) * i) / n;
    const y = b.top + (b.bottom - b.top) * v;
    const q = u - 0.3 * (v - 0.5) * (1 - (2 * u - 1) ** 2);
    return {x: b.back(y) + (b.front(y) - b.back(y)) * q, y};
  });

export type LegOptions = {heel: number; grow?: number; t: number; /** 0..1 light in the fibres */ glow: number; images: LegImages; /** device px per unit, sets the sharpness of the muscles */ z: number};
/** Draws the leg; the context must already map world units to the screen. */
export const drawLeg = (ctx: CanvasRenderingContext2D, {heel, grow, t, glow, images: I, z}: LegOptions) => {
  const R = rig(heel, grow);
  const F = (p: Pt): Pt => ({...footTo(p, heel), sharp: p.sharp});
  const shoe = smooth([
    ...[{x: -9, y: -33}, {x: -20, y: -42}, {x: -30, y: -50}, {x: -44, y: -50}, {x: -58, y: -44}, {x: -69, y: -33}, {x: -76, y: -21}, {x: -76.5, y: -9}, {x: -72, y: -1}, {x: -62, y: 0, sharp: true}, {x: -14, y: 0}].map(F),
    {x: 6, y: 0}, {x: 30, y: 0}, {x: 38, y: -6}, {x: 35, y: -15}, {x: 22, y: -20.5}, {x: lerp(5, 10, R.up), y: lerp(-25.5, -25, R.up)},
  ]);
  const top = -150;
  const skin = poly([...side(R.back, top, R.heelBack.y), ...side(R.front, top, 178).reverse()].map(R.toWorld));
  const knee = (fn: () => void) => {
    ctx.save();
    ctx.translate(R.knee.x, R.knee.y);
    ctx.rotate(TILT * rad);
    fn();
    ctx.restore();
  };
  const foot = (fn: () => void) => {
    ctx.save();
    ctx.translate(P.x, P.y);
    ctx.rotate(heel * rad);
    ctx.translate(-P.x, -P.y);
    fn();
    ctx.restore();
  };
  const bone = (k: keyof typeof BOX) => ctx.drawImage(I[k], BOX[k][0], BOX[k][1], BOX[k][2], BOX[k][3]);
  ctx.imageSmoothingQuality = 'high';

  // shape of leg + shoe as one piece of glass, on its own layer
  const area = {x: -100, y: -400, w: 170, h: 450};
  const layer = (fn: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(area.w * z);
    c.height = Math.ceil(area.h * z);
    const g = c.getContext('2d')!;
    g.scale(z, z);
    g.translate(-area.x, -area.y);
    fn(g);
    return c;
  };
  const stamp = (c: HTMLCanvasElement) => ctx.drawImage(c, area.x, area.y, c.width / z, c.height / z);
  // leg and shoe are melted into one outline: blur the joined shape, then cut
  // it at half height; a slightly lower cut gives the same outline a rim further out
  const soft = 2.8 * z;
  const melted = layer((g) => {
    g.filter = `blur(${soft}px)`;
    const p = new Path2D(skin);
    p.addPath(shoe);
    g.fillStyle = '#fff';
    g.fill(p);
  });
  const field = melted.getContext('2d')!.getImageData(0, 0, melted.width, melted.height);
  const cut = (rim: number) => {
    const out = new ImageData(melted.width, melted.height);
    const gain = soft * 2.507;
    const edge = (v: number, w: number) => clamp((v / 255 - 0.5) * gain + 0.5 + w);
    const lut = Uint8ClampedArray.from({length: 256}, (_, v) => 255 * (rim ? edge(v, rim) - edge(v, 0) : edge(v, 0)));
    for (let i = 3; i < field.data.length; i += 4) {
      out.data[i - 3] = out.data[i - 2] = out.data[i - 1] = 255;
      out.data[i] = lut[field.data[i]];
    }
    const c = document.createElement('canvas');
    c.width = melted.width;
    c.height = melted.height;
    c.getContext('2d')!.putImageData(out, 0, 0);
    return c;
  };
  const whole = cut(0);
  const paste = (g: CanvasRenderingContext2D, c: HTMLCanvasElement) => g.drawImage(c, area.x, area.y, c.width / z, c.height / z);

  // 1. body of the glass
  stamp(layer((g) => {
    g.fillStyle = 'rgba(17,28,24,0.6)';
    g.fillRect(area.x, area.y, area.w, area.h);
    g.globalCompositeOperation = 'destination-in';
    paste(g, whole);
  }));

  const tn = bend(R.tendon, [{img: I.tendon, alpha: 1}], z);
  // the sheet fades in on the muscle
  tn.g.globalCompositeOperation = 'destination-in';
  const tf = tn.g.createLinearGradient(0, 0, 0, tn.c.height);
  tf.addColorStop(0, 'rgba(0,0,0,0)');
  tf.addColorStop(30 / tn.h, '#000');
  tf.addColorStop(1, '#000');
  tn.g.fillStyle = tf;
  tn.g.fillRect(0, 0, tn.c.width, tn.c.height);
  const drawTendon = () => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 1.8 * z;
    ctx.drawImage(tn.c, tn.x, tn.y, tn.w, tn.h);
    ctx.restore();
  };

  // 2. tendon and bones, rigid; the heel bone covers the end of the tendon
  knee(drawTendon);
  bone('toes');
  foot(() => bone('foot'));
  knee(() => {
    ctx.save();
    ctx.rotate(-4 * rad); // the knee is almost straight
    bone('femur');
    ctx.restore();
    // one thin line of cartilage between thigh bone and shin bone
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(206,222,214,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-14, 4.3);
    ctx.quadraticCurveTo(0, 5.2, 13.5, 4.6);
    ctx.stroke();
    // tendon above and below the kneecap
    ctx.lineCap = 'round';
    for (const [w, c] of [[5, '#5B5240'], [4, '#CFC3A8'], [1.4, '#F3EBD8']] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(18.2, -3);
      ctx.quadraticCurveTo(19.2, 10, 17, 23);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(18.4, -20);
      ctx.quadraticCurveTo(16.4, -44, 9, -120);
      ctx.stroke();
    }
    bone('patella');
    bone('shin');
  });

  // 3. muscles and tendon
  knee(() => {
    const deep = R.up; // shortened = deep red
    const put = (b: Band, name: 'gastroc' | 'soleus', k: number) => {
      const m = bend(b, [{img: I[name], alpha: 1}], z);
      m.g.globalAlpha = 1;
      m.g.globalCompositeOperation = 'source-atop';
      m.g.fillStyle = `rgba(84,0,8,${0.3 * deep})`;
      m.g.fillRect(0, 0, m.c.width, m.c.height);
      m.g.fillStyle = `rgba(200,10,20,${0.22 * glow * k})`;
      m.g.fillRect(0, 0, m.c.width, m.c.height);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 2.6 * z;
      ctx.shadowOffsetX = 0.8 * z;
      ctx.drawImage(m.c, m.x, m.y, m.w, m.h);
      ctx.restore();
      if (glow * k > 0.003) {
        const l = bend(b, [{img: I[`${name}-glow`], alpha: 1}], z);
        ctx.save();
        ctx.filter = `blur(${1.1 * z}px)`;
        ctx.globalAlpha = 0.12 * glow * k;
        ctx.drawImage(l.c, l.x, l.y, l.w, l.h);
        ctx.filter = 'none';
        ctx.globalAlpha = 0.22 * glow * k;
        ctx.drawImage(l.c, l.x, l.y, l.w, l.h);
        ctx.restore();
      }
    };
    put(R.soleus, 'soleus', 0.45);
    put(R.gastroc, 'gastroc', 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-80, -100, 160, R.ins.y - 10 + 100); // above the heel bone the tendon lies on top
    ctx.clip();
    drawTendon();
    ctx.restore();

    // light pulses running along the fibres
    if (glow > 0.01) {
      ctx.save();
      ctx.lineCap = 'round';
      const lines = FIBRES.map((u) => poly(fibre(R.gastroc, u, 0.07, 0.9), false));
      const {top: gt, bottom: gb} = R.gastroc;
      for (const [soft, width, colour, alpha] of [[2.4, 1.9, '120,235,50', 0.3], [0, 0.95, '140,240,70', 0.8], [0, 0.42, '236,255,215', 0.9]] as const) {
        ctx.filter = soft ? `blur(${soft * z * 0.5}px)` : 'none';
        const g = ctx.createLinearGradient(0, gt, 0, gb);
        for (const [o, k] of [[0.06, 0], [0.24, 1], [0.72, 1], [0.92, 0]]) g.addColorStop(o, `rgba(${colour},${alpha * glow * k})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = width;
        lines.forEach((l) => ctx.stroke(l));
      }
      ctx.filter = 'none';
      FIBRES.forEach((u, i) => {
        for (const o of [0, 0.5]) {
          const h = (t * 0.75 + i * 0.37 + o) % 1;
          const v = 0.08 + 0.8 * h;
          const fade = Math.sin(Math.PI * h) ** 0.6 * glow;
          for (let k = 0; k < 6; k++) {
            const seg = poly(fibre(R.gastroc, u, Math.max(0.05, v - 0.13 * (1 - k / 6)), v, 10), false);
            ctx.strokeStyle = `rgba(${k > 3 ? '255,255,250' : '205,255,150'},${0.3 * fade})`;
            ctx.lineWidth = 1.9 - k * 0.16;
            ctx.stroke(seg);
          }
          const tip = fibre(R.gastroc, u, v, v, 1)[0];
          const g = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 5);
          g.addColorStop(0, `rgba(250,255,240,${fade})`);
          g.addColorStop(0.25, `rgba(190,255,130,${0.5 * fade})`);
          g.addColorStop(1, 'rgba(140,240,70,0)');
          ctx.fillStyle = g;
          ctx.fillRect(tip.x - 5, tip.y - 5, 10, 10);
        }
      });
      ctx.restore();
    }
  });

  // 4. surface of the glass: frost at the edges, then a thin rim light
  for (const [soft, power] of [[14, 0.5], [6, 0.55], [2, 0.7]]) {
    stamp(layer((g) => {
      paste(g, whole);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = `rgba(216,238,226,${power})`;
      g.fillRect(area.x, area.y, area.w, area.h);
      g.globalCompositeOperation = 'destination-out';
      g.filter = `blur(${soft * z * 0.5}px)`;
      paste(g, whole);
    }));
  }
  stamp(cut(0.85 * z));
  // sole
  ctx.save();
  ctx.clip(shoe);
  const sole = smooth([...[{x: -80, y: -5}, {x: -62, y: -5}, {x: -14, y: -5}].map(F), {x: 6, y: -4.6}, {x: 30, y: -4.6}, {x: 42, y: -6}], false);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 0.7;
  ctx.stroke(sole);
  ctx.restore();
  ctx.save();
  ctx.clip(skin);
  knee(() => {
    // long reflection near the front edge and a short one on the calf
    ctx.save();
    ctx.lineCap = 'round';
    ctx.filter = `blur(${1.3 * z}px)`;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2.4;
    ctx.stroke(poly(side((y) => R.front(y) - 5.5, 34, 140), false));
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 3;
    ctx.stroke(poly(side((y) => R.back(y) + 6, 14, 70), false));
    ctx.restore();

    // the solid mannequin starts above the knee
    const g = ctx.createLinearGradient(-42, 0, 42, 0);
    g.addColorStop(0, '#9EA4AC');
    g.addColorStop(0.3, '#FFFFFF');
    g.addColorStop(0.68, '#EEF0F2');
    g.addColorStop(1, '#8D949D');
    const o = document.createElement('canvas');
    o.width = Math.ceil(100 * z);
    o.height = Math.ceil(120 * z);
    const q = o.getContext('2d')!;
    q.scale(z, z);
    q.translate(50, 150);
    q.fillStyle = g;
    q.fillRect(-50, -150, 100, 120);
    q.globalCompositeOperation = 'destination-in';
    const m = q.createLinearGradient(0, -88, 0, -42);
    m.addColorStop(0, '#000');
    m.addColorStop(0.5, 'rgba(0,0,0,0.42)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = m;
    q.fillRect(-50, -150, 100, 120);
    ctx.drawImage(o, -50, -150, 100, 120);
  });
  ctx.restore();
};
