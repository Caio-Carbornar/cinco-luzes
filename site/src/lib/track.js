// Traçado da pista e posição de cada carro nele, a partir dos pontos de localização da OpenF1.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Posição a `s` metros da largada. Em pista fechada, dá a volta. */
export function pointAt(path, s) {
  const { points, step, length, closed } = path;
  const along = closed ? ((s % length) + length) % length : clamp(s, 0, length);
  const i = Math.min(Math.floor(along / step), points.length - 1);
  const a = points[i];
  const b = points[closed ? (i + 1) % points.length : Math.min(i + 1, points.length - 1)];
  const t = along / step - i;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

/** Pontos a cada `step` metros (aproximados para caber um número inteiro deles). */
function resample(points, closed, step) {
  const ring = closed ? [...points, points[0]] : points;
  const at = [0];
  for (let i = 1; i < ring.length; i += 1) at.push(at[i - 1] + dist(ring[i - 1], ring[i]));
  const length = at.at(-1);
  const n = Math.max(2, Math.round(length / step));
  const out = [];
  for (let k = 0, i = 0; k < (closed ? n : n + 1); k += 1) {
    const s = (k / n) * length;
    while (i < ring.length - 2 && at[i + 1] < s) i += 1;
    const t = (s - at[i]) / (at[i + 1] - at[i] || 1);
    const [a, b] = [ring[i], ring[i + 1]];
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
  }
  return { points: out, step: length / n, length, closed };
}

/**
 * Traçado liso, em metros e centrado na origem. As leituras vêm a cada 20 m, em média, e em décimos de metro.
 * Devolve null se não houver pontos para desenhar uma volta.
 */
export function buildPath(location, step = 3) {
  let raw = [];
  for (const p of [...location].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))) {
    const q = { x: p.x / 10, y: p.y / 10, z: (p.z ?? 0) / 10 };
    if (!raw.length || dist(raw.at(-1), q) > 4) raw.push(q);
  }
  if (raw.length < 20) return null;

  const [first, second] = raw;
  const closed = dist(first, raw.at(-1)) < 200;
  if (closed) {
    // o fim da volta passa um pouco do começo: tira o que se sobrepõe
    const d = dist(first, second);
    const past = (p) => ((p.x - first.x) * (second.x - first.x) + (p.y - first.y) * (second.y - first.y)) / d > -4;
    while (raw.length > 20 && dist(raw.at(-1), first) < 200 && past(raw.at(-1))) raw.pop();
  }
  const mid = (k) => (Math.min(...raw.map((p) => p[k])) + Math.max(...raw.map((p) => p[k]))) / 2;
  const [cx, cy, cz] = [mid("x"), mid("y"), Math.min(...raw.map((p) => p.z))];
  raw = raw.map((p) => ({ x: p.x - cx, y: p.y - cy, z: p.z - cz }));

  // Catmull-Rom centrípeta: passa pelos pontos sem dar laços nas curvas fechadas
  const n = raw.length;
  const get = (i) => (closed ? raw[(i + n) % n] : raw[clamp(i, 0, n - 1)]);
  const dense = [];
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const p = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    const t = [0];
    for (let k = 1; k < 4; k += 1) t.push(t[k - 1] + Math.sqrt(Math.max(dist(p[k - 1], p[k]), 0.01)));
    const cuts = Math.max(1, Math.ceil(dist(p[1], p[2]) / step));
    for (let c = 0; c < cuts; c += 1) {
      const u = t[1] + ((t[2] - t[1]) * c) / cuts;
      const mix = (a, b, ta, tb) => { const w = (u - ta) / (tb - ta); return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w }; };
      const [a, b, d] = [0, 1, 2].map((k) => mix(p[k], p[k + 1], t[k], t[k + 1]));
      dense.push(mix(mix(a, b, t[0], t[2]), mix(b, d, t[1], t[3]), t[1], t[2]));
    }
  }
  if (!closed) dense.push(raw.at(-1));

  // média móvel de 15 m no plano e 60 m na altura, para tirar o ruído da medição
  const even = resample(dense, closed, step).points;
  const mean = (i, key, reach) => {
    let [sum, count] = [0, 0];
    for (let k = -reach; k <= reach; k += 1) {
      const j = closed ? (i + k + even.length) % even.length : i + k;
      if (even[j]) { sum += even[j][key]; count += 1; }
    }
    return sum / count;
  };
  const smooth = even.map((_, i) => ({ x: mean(i, "x", 2), y: mean(i, "y", 2), z: mean(i, "z", 10) }));
  return { ...resample(smooth, closed, step), origin: { x: cx, y: cy } };
}

/** Curva crescente e lisa pelos pontos (Fritsch-Carlson); fora deles, segue com a mesma velocidade. */
export function monotone(xs, ys) {
  const n = xs.length;
  if (n < 2) return () => ys[0] ?? 0;
  const d = [];
  for (let i = 0; i < n - 1; i += 1) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m = [d[0]];
  for (let i = 1; i < n - 1; i += 1) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(d[n - 2]);
  return (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let [lo, hi] = [0, n - 1];
    while (hi - lo > 1) { const c = (lo + hi) >> 1; if (xs[c] <= x) lo = c; else hi = c; }
    const h = xs[hi] - xs[lo];
    const t = (x - xs[lo]) / h;
    return ys[lo] * (1 + 2 * t) * (1 - t) ** 2 + m[lo] * h * t * (1 - t) ** 2 + ys[hi] * t * t * (3 - 2 * t) + m[hi] * h * t * t * (t - 1);
  };
}

/** Metros percorridos no traçado em função do tempo de volta (s), para um carro. */
export function progress(path, location, start) {
  const { points, step, length, closed, origin } = path;
  const n = points.length;
  const times = [];
  const along = [];
  for (const p of [...location].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))) {
    const q = { x: p.x / 10 - origin.x, y: p.y / 10 - origin.y };
    const t = (Date.parse(p.date) - start) / 1000;
    const from = along.length ? along.at(-1) : closed ? -150 : 0;
    const reach = along.length ? 100 * Math.max(0.5, t - times.at(-1)) + 40 : 400; // 100 m/s é mais que qualquer F1
    let best = null;
    for (let k = Math.ceil(from / step); k * step <= from + reach; k += 1) {
      if (!closed && k >= n) break;
      const d = dist(points[((k % n) + n) % n], q);
      if (!best || d < best.d) best = { d, s: k * step };
    }
    if (!best || best.d > 60 || (times.length && t <= times.at(-1))) continue;
    times.push(t);
    along.push(Math.max(best.s, along.length ? along.at(-1) : -Infinity));
  }
  return times.length > 1 ? { at: monotone(times, along), times, along, length } : null;
}

/** Tempo em que o carro passou por `s` (busca binária, porque o avanço só cresce). */
export function timeAt(at, s, end) {
  let [lo, hi] = [0, end];
  for (let k = 0; k < 24; k += 1) { const c = (lo + hi) / 2; if (at(c) < s) lo = c; else hi = c; }
  return hi;
}
