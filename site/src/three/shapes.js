// Formas e pinturas usadas pelos modelos. Tudo é gerado por código: não há arquivos 3D para baixar.
import * as THREE from "three";

export const CARBON = "#17171C";

const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);

/** Grade de pontos (linhas x colunas) transformada em superfície. */
export function surface(rows, cols, at, { capStart = false, capEnd = false } = {}) {
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= rows; i += 1) {
    for (let j = 0; j <= cols; j += 1) {
      position.push(...at(i / rows, j / cols));
      uv.push(i / rows, j / cols);
    }
  }
  const id = (i, j) => i * (cols + 1) + j;
  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < cols; j += 1) index.push(id(i, j), id(i + 1, j), id(i, j + 1), id(i, j + 1), id(i + 1, j), id(i + 1, j + 1));
  }
  // tampas com vértices próprios, para a quina ficar viva
  for (const [on, i, flip] of [[capStart, 0, false], [capEnd, rows, true]]) {
    if (!on) continue;
    const start = position.length / 3;
    const center = [0, 0, 0];
    for (let j = 0; j < cols; j += 1) {
      const p = at(i / rows, j / cols);
      position.push(...p);
      uv.push(i / rows, j / cols);
      p.forEach((v, k) => { center[k] += v / cols; });
    }
    position.push(...center);
    uv.push(i / rows, 0.5);
    for (let j = 0; j < cols; j += 1) {
      const [a, b] = [start + j, start + ((j + 1) % cols)];
      index.push(...(flip ? [b, a, start + cols] : [a, b, start + cols]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * Casca lisa que passa por seções [x, y, z, meiaLargura, meiaAltura, expoente].
 * Expoente 2 é elipse; maior que isso, retângulo arredondado.
 * u corre de trás para a frente; v dá a volta a partir de baixo (0,5 é o topo).
 */
export function loft(sections, { rows = 56, cols = 36 } = {}) {
  const s = [...sections].sort((a, b) => a[0] - b[0]);
  const [x0, x1] = [s[0][0], s.at(-1)[0]];
  const section = (u) => {
    const x = x0 + (x1 - x0) * u;
    let i = 0;
    while (i < s.length - 2 && s[i + 1][0] < x) i += 1;
    const t = (x - s[i][0]) / (s[i + 1][0] - s[i][0]);
    return s[0].map((_, k) => (k ? catmull((s[i - 1] ?? s[i])[k], s[i][k], s[i + 1][k], (s[i + 2] ?? s[i + 1])[k], t) : x));
  };
  let last = null;
  return surface(rows, cols, (u, v) => {
    if (last?.u !== u) last = { u, at: section(u) };
    const [x, y, z, w, h, n] = last.at;
    const a = v * Math.PI * 2 - Math.PI / 2;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    return [x, y + Math.max(h, 0.004) * Math.sign(d) * Math.abs(d) ** (2 / n), z + Math.max(w, 0.004) * Math.sign(c) * Math.abs(c) ** (2 / n)];
  }, { capStart: true, capEnd: true });
}

/** Aerofólio ao longo de z. shape(s), com s de -1 a 1, devolve { x, y, chord, pitch, thick }. */
export function wing(halfSpan, shape, rows = 30) {
  return surface(rows, 20, (u, v) => {
    const s = u * 2 - 1;
    const { x, y, chord, pitch = 0, thick = 0.018 } = shape(s);
    const a = -v * Math.PI * 2;
    const along = (Math.cos(a) * chord) / 2;
    const up = Math.sin(a) * thick * (1 + 0.5 * Math.cos(a)) + ((along / chord) ** 2) * chord * 0.35;
    return [x + along * Math.cos(pitch) + up * Math.sin(pitch), y - along * Math.sin(pitch) + up * Math.cos(pitch), s * halfSpan];
  }, { capStart: true, capEnd: true });
}

/** Chapa fina de contorno [x, y] parada em z. */
export function plate(points, thickness, bevel = 0.004) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -thickness / 2);
  return g;
}

export function rod(from, to, radius, flat = 1) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const g = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 8);
  g.scale(1, 1, flat);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  g.translate(...a.add(b).multiplyScalar(0.5).toArray());
  return g;
}

export function paint(width, height, draw, { srgb = true } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const font = (size) => `700 ${size}px "Albert Sans", sans-serif`;

/** Cores da pintura a partir da cor da equipe. */
export function scheme(color) {
  const base = new THREE.Color(color);
  const hsl = base.getHSL({}, THREE.SRGBColorSpace);
  const dark = new THREE.Color().setHSL(hsl.h, Math.min(hsl.s, 0.75), Math.max(0.07, hsl.l * 0.28), THREE.SRGBColorSpace);
  // equipes cinzas ganham contraste com o branco; as claras, com o escuro
  const light = hsl.l > 0.62 ? `#${dark.getHexString()}` : "#F4F4F6";
  return { base: color, dark: `#${dark.getHexString()}`, light };
}

/** Libera a memória de vídeo de um modelo. */
export function release(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [o.material].flat().filter(Boolean)) {
      for (const v of Object.values(m)) if (v?.isTexture && !v.userData.shared) v.dispose();
      m.dispose();
    }
  });
}
