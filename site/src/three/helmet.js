import * as THREE from "three";
import { CARBON, font, paint, rod, scheme, wing } from "./shapes.js";

const smooth = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Molda a esfera em capacete: nuca longa, queixeira à frente e base reta. A frente é +x. */
function mould(geometry, scale = 1) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const low = smooth(-y, 0.05, 0.75);
    const front = Math.max(0, x);
    x = x * (x > 0 ? 1.08 : 1.17) + front * low * 0.34;
    z *= 0.93 - 0.1 * low;
    y = y > -0.6 ? y * 1.04 : -0.624 - (-0.6 - y) * 0.22;
    if (x < 0) y += low * 0.1; // a nuca sobe um pouco
    p.setXYZ(i, x * scale, y * scale, z * scale);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const roundedMask = (w, h, r) => paint(w, h, (c) => {
  c.fillStyle = "#000";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#FFF";
  c.beginPath();
  c.roundRect(3, 3, w - 6, h - 6, r);
  c.fill();
}, { srgb: false });

// Desenhos próprios, não os dos pilotos: a equipe dá as cores e o número escolhe o padrão.
function livery(c, w, h, { number, color, second }) {
  const { base, dark, light } = scheme(color);
  const pattern = second ? 1 + (number % 2) * 2 : (number % 2) * 2;
  const ground = second ? light : base;
  const mark = second ? base : light;
  c.fillStyle = ground;
  c.fillRect(0, 0, w, h);
  const band = (y0, y1, fill) => { c.fillStyle = fill; c.fillRect(0, y0 * h, w, (y1 - y0) * h); };
  const mirrored = (draw) => [1, -1].forEach((dir) => {
    c.save();
    c.translate(w / 2, 0);
    c.scale(dir, 1);
    draw();
    c.restore();
  });
  const poly = (fill, pts) => {
    c.fillStyle = fill;
    c.beginPath();
    pts.forEach(([x, y]) => c.lineTo(x * w, y * h));
    c.fill();
  };
  if (pattern === 0) { // faixa que sobe da queixeira para a nuca
    band(0, 0.17, dark);
    band(0.17, 0.19, mark);
    mirrored(() => {
      poly(dark, [[0, 0.62], [0.16, 0.6], [0.5, 0.34], [0.5, 0.48], [0.2, 0.74], [0, 0.78]]);
      poly(mark, [[0.16, 0.575], [0.5, 0.31], [0.5, 0.335], [0.16, 0.6]]);
    });
  } else if (pattern === 1) { // anéis
    band(0, 0.14, color);
    band(0.17, 0.2, mark);
    band(0.64, 0.7, mark);
    band(0.7, 1, dark);
  } else if (pattern === 2) { // raios a partir do topo
    for (let i = 0; i < 12; i += 1) poly(i % 2 ? dark : mark, [[(i + 0.18) / 12, 0.04], [(i + 0.82) / 12, 0.04], [(i + 0.5) / 12, 0.33]]);
    band(0, 0.07, dark);
    band(0.66, 0.68, mark);
    band(0.68, 1, dark);
  } else { // cunhas laterais
    band(0, 0.2, dark);
    mirrored(() => {
      poly(mark, [[0.1, 0.2], [0.5, 0.2], [0.5, 0.36], [0.19, 0.5]]);
      poly(dark, [[0.06, 0.66], [0.5, 0.56], [0.5, 0.8], [0.06, 0.8]]);
    });
  }
  band(0.8, 1, CARBON);
  c.font = font(h * 0.2);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineWidth = h * 0.022;
  c.lineJoin = "round";
  for (const u of [0.19, 0.81]) {
    c.strokeStyle = CARBON;
    c.strokeText(number, u * w, 0.49 * h);
    c.fillStyle = "#FFF";
    c.fillText(number, u * w, 0.49 * h);
  }
}

/** Capacete de raio 1 com a pintura da equipe e o número do piloto. */
export function createHelmet(driver, detail = 1) {
  const group = new THREE.Group();
  const colors = scheme(driver.color);
  const seg = (n) => Math.round(n * detail);
  const shell = new THREE.Mesh(mould(new THREE.SphereGeometry(1, seg(72), seg(48))), new THREE.MeshPhysicalMaterial({
    map: paint(1024, 512, (c, w, h) => livery(c, w, h, driver)), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }));
  const patch = (half, top, bottom, scale, material) => new THREE.Mesh(
    mould(new THREE.SphereGeometry(1, seg(48), seg(20), Math.PI - half, half * 2, top, bottom - top), scale), material);
  const seal = patch(1.2, 1.06, 1.67, 1.008, new THREE.MeshStandardMaterial({ color: "#0D0D10", roughness: 0.7,
    alphaMap: roundedMask(512, 160, 60), transparent: true }));
  const visor = patch(1.14, 1.1, 1.625, 1.02, new THREE.MeshPhysicalMaterial({ color: "#4A1018", metalness: 0.9, roughness: 0.1,
    iridescence: 0.35, iridescenceIOR: 1.5, clearcoat: 1, envMapIntensity: 1.6, alphaMap: roundedMask(512, 140, 54), transparent: true }));
  seal.renderOrder = 1;
  visor.renderOrder = 2;
  // faixa no alto da viseira, com a sigla do piloto
  const strip = patch(1.14, 1.1, 1.235, 1.03, new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 1,
    map: paint(1024, 64, (c, w, h) => {
      c.fillStyle = "#0E0E12";
      c.fillRect(0, 0, w, h);
      c.fillStyle = colors.base;
      c.fillRect(0, 0, w * 0.13, h);
      c.fillRect(w * 0.87, 0, w * 0.13, h);
      c.font = font(58);
      c.letterSpacing = "12px";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#FFF";
      c.fillText(driver.acronym ?? "", w / 2 + 6, h / 2 + 4);
    }) }));
  strip.renderOrder = 3;
  group.add(shell, seal, visor, strip);

  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  const metal = new THREE.MeshStandardMaterial({ color: "#3A3A42", metalness: 0.8, roughness: 0.35 });
  const black = new THREE.MeshStandardMaterial({ color: "#0B0B0E", roughness: 0.7 });
  const gloss = new THREE.MeshPhysicalMaterial({ color: driver.second ? colors.base : colors.light, roughness: 0.35, clearcoat: 1 });
  for (const side of [1, -1]) { // articulação da viseira
    add(new THREE.CylinderGeometry(0.13, 0.14, 0.05, seg(32)).rotateX(Math.PI / 2), black, 0.27, 0.2, side * 0.895);
    add(new THREE.CylinderGeometry(0.075, 0.085, 0.05, seg(24)).rotateX(Math.PI / 2), metal, 0.27, 0.2, side * 0.925);
  }
  // aleta atrás e entradas de ar no alto e no queixo
  add(wing(0.5, (s) => ({ x: -0.98 + s * s * 0.2, y: 0.8 - s * s * 0.2, chord: 0.36, pitch: 0.12, thick: 0.028 }), seg(24)), gloss);
  for (const z of [0.26, -0.26]) add(rod([-0.78, 0.6, z], [-0.95, 0.78, z], 0.05, 0.4), gloss);
  for (const z of [0.16, -0.16]) add(new THREE.SphereGeometry(1, seg(20), seg(12)).scale(0.11, 0.035, 0.05), black, 0.42, 0.955, z).rotation.z = -0.36;
  add(new THREE.SphereGeometry(1, seg(24), seg(12)).scale(0.05, 0.07, 0.17), black, 1.155, -0.4, 0);
  return group;
}
