// Desenho das linhas dos gráficos: trechos, curvas e áreas, já em pixels.

export const r1 = (v) => Math.round(v * 10) / 10;
export const missing = (v) => v === null || v === undefined || Number.isNaN(v);

/** Separa a série em trechos contínuos de pontos [px, py]; um valor vazio interrompe a linha. */
export function runs(x, y, X, Y) {
  const out = [];
  let run = null;
  for (let i = 0; i < x.length; i += 1) {
    if (missing(y[i])) { run = null; continue; }
    if (!run) out.push(run = []);
    run.push([X(x[i]), Y(y[i])]);
  }
  return out;
}

/** Inclinação em cada ponto para a curva nunca passar dos valores medidos (Fritsch e Carlson). */
function slopes(points) {
  const n = points.length;
  const secant = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0] || 1));
  return points.map((_, i) => {
    if (i === 0) return secant[0];
    if (i === n - 1) return secant[n - 2];
    const [a, b] = [secant[i - 1], secant[i]];
    if (a * b <= 0) return 0;
    return Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.abs(a), 3 * Math.abs(b));
  });
}

/** Caminho SVG de um trecho. type: linear, step, bump (troca de posição em S) ou monotone (suave). */
export function curvePath(points, type = "linear") {
  if (!points.length) return "";
  const m = type === "monotone" && points.length > 2 ? slopes(points) : null;
  let d = `M${r1(points[0][0])} ${r1(points[0][1])}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x, y] = points[i];
    if (type === "step") d += `H${r1(x)}V${r1(y)}`;
    else if (type === "bump") d += `C${r1((x0 + x) / 2)} ${r1(y0)} ${r1((x0 + x) / 2)} ${r1(y)} ${r1(x)} ${r1(y)}`;
    else if (m) {
      const h = (x - x0) / 3;
      d += `C${r1(x0 + h)} ${r1(y0 + m[i - 1] * h)} ${r1(x - h)} ${r1(y - m[i] * h)} ${r1(x)} ${r1(y)}`;
    } else d += `L${r1(x)} ${r1(y)}`;
  }
  return d;
}

/** A mesma curva, fechada até a linha de base. */
export function areaPath(points, type, base) {
  if (points.length < 2) return "";
  return `${curvePath(points, type)}L${r1(points.at(-1)[0])} ${r1(base)}L${r1(points[0][0])} ${r1(base)}Z`;
}

/** Índice do valor mais próximo em uma lista crescente. */
export function nearest(xs, v) {
  let lo = 0;
  let hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= v) lo = mid; else hi = mid;
  }
  return Math.abs(xs[lo] - v) <= Math.abs(xs[hi] - v) ? lo : hi;
}

/** Valor da série em qualquer ponto do eixo, entre as duas medidas vizinhas; null fora dela ou em uma falha. */
export function valueBetween({ x, y }, v) {
  if (!x.length || v < x[0] || v > x.at(-1)) return null;
  const near = nearest(x, v);
  const i = x[near] > v ? near - 1 : near;
  if (missing(y[i])) return null;
  if (x[i] === v || i === x.length - 1) return y[i];
  return missing(y[i + 1]) ? null : y[i] + ((y[i + 1] - y[i]) * (v - x[i])) / (x[i + 1] - x[i]);
}
