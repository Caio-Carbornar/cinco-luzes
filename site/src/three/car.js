import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COMPOUND_COLORS } from "../lib/data.js";
import { createHelmet } from "./helmet.js";
import { CARBON, font, loft, paint, plate, rod, scheme, surface, wing } from "./shapes.js";

// Medidas em metros, próximas às de um F1 atual. A frente é +x.
const AXLE = 1.7;
const R = 0.36;

const BODY = [
  [2.9, 0.195, 0, 0.1, 0.022, 2.6], [2.66, 0.235, 0, 0.155, 0.048, 2.8], [2.2, 0.335, 0, 0.19, 0.085, 3], [1.7, 0.44, 0, 0.22, 0.12, 3.2],
  [1.2, 0.505, 0, 0.255, 0.158, 3.4], [0.75, 0.515, 0, 0.295, 0.195, 3.4], [0.3, 0.49, 0, 0.335, 0.215, 3], [-0.3, 0.47, 0, 0.34, 0.215, 3],
  [-0.9, 0.44, 0, 0.27, 0.19, 2.6], [-1.5, 0.4, 0, 0.15, 0.15, 2.3], [-2.15, 0.37, 0, 0.07, 0.07, 2],
];
const COVER = [
  [-0.18, 0.8, 0, 0.12, 0.155, 2.5], [-0.5, 0.785, 0, 0.14, 0.185, 2.3], [-1, 0.715, 0, 0.14, 0.195, 2.1], [-1.5, 0.61, 0, 0.1, 0.17, 2],
  [-2.1, 0.47, 0, 0.045, 0.1, 2],
];
// laterais altas e de faces retas, com vão até o assoalho
const POD = [
  [0.66, 0.515, 0.5, 0.215, 0.15, 5], [0.3, 0.485, 0.54, 0.265, 0.19, 4.6], [-0.3, 0.455, 0.54, 0.265, 0.185, 4], [-0.9, 0.4, 0.46, 0.225, 0.15, 3.2],
  [-1.4, 0.32, 0.33, 0.135, 0.095, 2.6], [-1.8, 0.26, 0.23, 0.055, 0.04, 2],
];

/** Pintura da carenagem: cor da equipe em cima, carbono embaixo, cunha escura atrás. */
function bodyPaint({ color }) {
  const { base, dark, light } = scheme(color);
  return paint(2048, 512, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (const dir of [1, -1]) { // espelha os dois lados em volta do topo
      c.save();
      c.translate(0, h / 2);
      c.scale(1, dir);
      const poly = (fill, pts) => {
        c.fillStyle = fill;
        c.beginPath();
        pts.forEach(([x, y]) => c.lineTo(x * w, y * h));
        c.fill();
      };
      poly(dark, [[0, 0], [0.3, 0], [0.44, 0.36], [0, 0.36]]);
      poly(light, [[0.3, 0], [0.315, 0], [0.455, 0.36], [0.44, 0.36]]);
      poly(CARBON, [[0, 0.31], [0.66, 0.31], [0.74, 0.36], [1, 0.36], [1, 0.5], [0, 0.5]]);
      // três cortes inclinados na parte escura, como nos carros atuais
      for (const x of [0.2, 0.245, 0.29]) poly(x > 0.28 ? light : base, [[x, 0.13], [x + 0.022, 0.13], [x + 0.072, 0.3], [x + 0.05, 0.3]]);
      poly(light, [[0.655, 0.296], [0.745, 0.346], [1, 0.346], [1, 0.36], [0.74, 0.36], [0.652, 0.31]]);
      c.restore();
    }
  });
}

const numberDecal = (number, fill) => paint(256, 160, (c, w, h) => {
  c.font = font(150);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = fill;
  c.fillText(number, w / 2, h / 2 + 8);
});

function createWheel(width, compound, side, mats, detail) {
  const g = new THREE.Group();
  const hw = width / 2;
  const profile = [[0.235, -hw + 0.015], [0.25, -hw], [0.325, -hw], [0.348, -hw + 0.012], [R, -hw + 0.045], [R, hw - 0.045], [0.348, hw - 0.012],
    [0.325, hw], [0.25, hw], [0.235, hw - 0.015]].map(([x, y]) => new THREE.Vector2(x, y));
  const seg = Math.round(56 * detail);
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(profile, seg).rotateX(Math.PI / 2), mats.rubber);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, width - 0.06, seg, 1, true).rotateX(Math.PI / 2), mats.rimInside);
  const face = side * (hw + 0.002);
  const flat = (inner, outer, material, z) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, seg), material);
    m.position.z = z;
    if (side < 0) m.rotation.y = Math.PI;
    return m;
  };
  const band = new THREE.MeshStandardMaterial({ color: compound, roughness: 0.7 });
  g.add(tyre, barrel, flat(0.283, 0.309, band, face), flat(0.205, 0.238, mats.metal, side * (hw - 0.02)), flat(0, 0.21, mats.rimInside, side * (hw - 0.075)));
  // raios e porca central
  const spoke = new THREE.BoxGeometry(0.185, 0.02, 0.025).translate(0.115, 0, 0);
  for (let i = 0; i < 10; i += 1) {
    const m = new THREE.Mesh(spoke, mats.metal);
    m.rotation.z = (i / 10) * Math.PI * 2;
    m.position.z = side * (hw - 0.045);
    g.add(m);
  }
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.05, 12).rotateX((side * Math.PI) / 2), band);
  nut.position.z = side * (hw - 0.025);
  g.add(nut);
  return g;
}

/** Junta as peças de mesmo material: o carro passa de mais de cem desenhos por quadro para cerca de trinta. */
function bake(group, keep = () => true) {
  const byMaterial = new Map();
  for (const m of group.children.filter((o) => o.isMesh && keep(o))) {
    m.updateMatrix();
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrix);
    if (m.matrix.determinant() < 0) { // peça espelhada: inverte a ordem dos vértices
      for (const { array, itemSize } of Object.values(g.attributes)) {
        for (let i = 0; i < array.length; i += itemSize * 3) {
          for (let k = 0; k < itemSize; k += 1) [array[i + k], array[i + itemSize + k]] = [array[i + itemSize + k], array[i + k]];
        }
      }
    }
    byMaterial.set(m.material, [...(byMaterial.get(m.material) ?? []), g]);
    m.geometry.dispose();
    group.remove(m);
  }
  for (const [material, parts] of byMaterial) {
    group.add(new THREE.Mesh(mergeGeometries(parts), material));
    parts.forEach((g) => g.dispose());
  }
}

/**
 * Carro com a cor da equipe, o número do piloto e os pneus do composto atual.
 * Devolve um grupo com `spin(angle)` para girar as rodas.
 */
export function createCar(driver, { compound = "SOFT", detail = 1 } = {}) {
  const car = new THREE.Group();
  const colors = scheme(driver.color);
  const gloss = (extra) => new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.12, ...extra });
  const mats = {
    body: gloss({ map: bodyPaint(driver) }),
    paint: gloss({ color: driver.color }),
    dark: gloss({ color: colors.dark }),
    carbon: new THREE.MeshStandardMaterial({ color: CARBON, roughness: 0.45, metalness: 0.25, side: THREE.DoubleSide }),
    black: new THREE.MeshStandardMaterial({ color: "#08080A", roughness: 0.9 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#1B1B1E", roughness: 0.82 }),
    rimInside: new THREE.MeshStandardMaterial({ color: "#0C0C0F", roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide }),
    metal: new THREE.MeshStandardMaterial({ color: "#55555F", roughness: 0.32, metalness: 0.85 }),
  };
  const add = (geometry, material, mirror = false) => {
    car.add(new THREE.Mesh(geometry, material));
    if (!mirror) return;
    const m = new THREE.Mesh(geometry, material);
    m.scale.z = -1;
    car.add(m);
  };
  const q = { rows: Math.round(64 * detail), cols: Math.round(40 * detail) };

  add(loft(BODY, q), mats.body);
  add(loft(COVER, q), mats.body);
  add(loft(POD, q), mats.body, true);
  // entradas de ar: placa escura logo à frente da boca
  const mouth = (x, y, z, w, h, n) => loft([[x, y, z, w, h, n], [x + 0.006, y, z, w, h, n]], { rows: 1, cols: 32 });
  add(mouth(0.662, 0.525, 0.5, 0.185, 0.105, 5), mats.black, true);
  add(mouth(-0.178, 0.825, 0, 0.085, 0.088, 2.4), mats.black);

  // assoalho e difusor
  const floor = new THREE.Shape([[1.15, 0.2], [0.75, 0.62], [0.3, 0.8], [-1.15, 0.8], [-1.3, 0.5], [-1.95, 0.46], [-1.95, -0.46], [-1.3, -0.5],
    [-1.15, -0.8], [0.3, -0.8], [0.75, -0.62], [1.15, -0.2]].map(([x, z]) => new THREE.Vector2(x, z)));
  add(new THREE.ExtrudeGeometry(floor, { depth: 0.03, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.11, 0), mats.carbon);
  add(surface(8, 8, (u, v) => [-1.6 - u * 0.65, 0.09 + u * u * 0.2, (v - 0.5) * 0.92]), mats.carbon);
  for (const z of [-0.45, -0.18, 0.18, 0.45]) add(plate([[-1.6, 0.06], [-2.25, 0.09], [-2.25, 0.29], [-1.6, 0.1]], 0.01, 0).translate(0, 0, z), mats.carbon);
  add(plate([[0.55, 0.12], [-1.1, 0.12], [-1.1, 0.17], [0.4, 0.2]], 0.012, 0).translate(0, 0, 0.8), mats.dark, true);

  // asa dianteira: três elementos que sobem nas pontas
  const flap = (dx, dy, chord, pitch) => wing(0.93, (s) => {
    const a = Math.abs(s);
    return { x: 2.62 - a * a * 0.22 - dx, y: 0.12 + dy + (a > 0.25 ? (a - 0.25) * 0.05 : 0), chord: chord * (1 - a * 0.18), pitch, thick: 0.011 };
  }, Math.round(36 * detail));
  add(flap(0, 0, 0.26, -0.06), mats.carbon);
  add(flap(0.17, 0.05, 0.2, -0.3), mats.paint);
  add(flap(0.3, 0.115, 0.17, -0.5), mats.dark);
  add(plate([[2.62, 0.07], [2.1, 0.07], [2.06, 0.2], [2.12, 0.31], [2.3, 0.3], [2.6, 0.14]], 0.014).translate(0, 0, 0.935), mats.paint, true);
  add(rod([2.6, 0.24, 0.07], [2.6, 0.13, 0.07], 0.02, 0.4), mats.carbon, true);

  // asa traseira
  add(wing(0.5, () => ({ x: -2.3, y: 0.83, chord: 0.36, pitch: -0.18, thick: 0.016 }), 4), mats.carbon);
  add(wing(0.5, () => ({ x: -2.5, y: 0.945, chord: 0.22, pitch: -0.62, thick: 0.012 }), 4), mats.paint);
  add(plate([[-2.06, 0.5], [-2.1, 0.94], [-2.2, 1], [-2.62, 1.02], [-2.64, 0.84], [-2.46, 0.6], [-2.4, 0.34], [-2.2, 0.34]], 0.016).translate(0, 0, 0.505), mats.paint, true);
  add(wing(0.46, () => ({ x: -2.28, y: 0.42, chord: 0.2, pitch: -0.2, thick: 0.01 }), 4), mats.carbon);
  add(plate([[-2.1, 0.38], [-2.22, 0.38], [-2.4, 0.82], [-2.28, 0.82]], 0.02).translate(0, 0, 0.08), mats.carbon, true);
  add(new THREE.BoxGeometry(0.05, 0.12, 0.07).translate(-2.27, 0.35, 0), new THREE.MeshStandardMaterial({ color: "#FF2020", emissive: "#FF1010", emissiveIntensity: 1.4 }));

  // barbatana com o número dos dois lados
  add(plate([[-0.75, 0.9], [-1.4, 0.93], [-2.04, 0.87], [-2.08, 0.5], [-1.4, 0.6]], 0.012), mats.paint);
  const decal = new THREE.MeshBasicMaterial({ map: numberDecal(driver.number, colors.light), transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const side of [1, -1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2125), decal);
    m.position.set(-1.84, 0.765, side * 0.0125);
    if (side < 0) m.rotation.y = Math.PI;
    car.add(m);
  }

  const nose = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1625).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), decal);
  nose.position.set(1.95, 0.506, 0);
  nose.rotation.z = -0.28;
  car.add(nose);

  // cockpit, halo, espelhos
  const opening = new THREE.SphereGeometry(1, 32, 16).scale(0.42, 0.06, 0.225).translate(0.22, 0.69, 0);
  add(opening, mats.black);
  add(loft([[-0.2, 0.75, 0, 0.2, 0.1, 3], [-0.08, 0.74, 0, 0.21, 0.09, 3], [0.02, 0.7, 0, 0.215, 0.06, 3]], { rows: 10, cols: 28 }), mats.carbon);
  const halo = new THREE.CatmullRomCurve3([[-0.22, 0.79, 0.25], [0.05, 0.88, 0.265], [0.36, 0.935, 0.2], [0.53, 0.945, 0], [0.36, 0.935, -0.2],
    [0.05, 0.88, -0.265], [-0.22, 0.79, -0.25]].map((p) => new THREE.Vector3(...p)));
  add(new THREE.TubeGeometry(halo, Math.round(56 * detail), 0.027, 10), mats.carbon);
  add(rod([0.53, 0.945, 0], [0.75, 0.68, 0], 0.028, 0.5), mats.carbon);
  add(loft([[0.5, 0.715, 0.46, 0.075, 0.04, 4], [0.56, 0.715, 0.46, 0.08, 0.042, 3], [0.62, 0.715, 0.46, 0.04, 0.02, 2]], { rows: 8, cols: 20 }), mats.paint, true);
  add(rod([0.56, 0.69, 0.43], [0.52, 0.6, 0.3], 0.011), mats.carbon, true);

  // câmera sobre o piloto: preta no primeiro carro da equipe, amarela no segundo
  const camera = new THREE.MeshStandardMaterial({ color: driver.second ? "#D8F205" : "#101014", roughness: 0.5 });
  add(rod([-0.36, 0.94, 0], [-0.36, 1.02, 0], 0.02), mats.carbon);
  add(new THREE.BoxGeometry(0.1, 0.045, 0.26).translate(-0.35, 1.035, 0), camera);

  const helmet = createHelmet(driver, 0.5 * detail);
  helmet.scale.setScalar(0.15);
  helmet.position.set(0.13, 0.79, 0);
  car.add(helmet);

  // rodas e suspensão
  const tyre = compound === "HARD" ? "#F2F2F2" : COMPOUND_COLORS[compound] ?? "#F2F2F2";
  const wheels = [];
  for (const side of [1, -1]) {
    for (const [x, z, width] of [[AXLE, 0.8, 0.3], [-AXLE, 0.76, 0.39]]) {
      const w = createWheel(width, tyre, side, mats, detail);
      w.position.set(x, R, side * z);
      car.add(w);
      wheels.push(w);
    }
  }
  for (const [x, inner, y0] of [[AXLE, 0.16, 0.5], [-AXLE, 0.1, 0.46]]) {
    const hub = x > 0 ? 0.68 : 0.6;
    for (const dx of [0.28, -0.2]) {
      add(rod([x + dx, y0, inner], [x, 0.5, hub], 0.016, 0.45), mats.carbon, true);
      add(rod([x + dx, y0 - 0.17, inner], [x, 0.22, hub], 0.016, 0.45), mats.carbon, true);
    }
    add(rod([x - 0.05, y0 + (x > 0 ? 0.06 : -0.1), inner], [x, x > 0 ? 0.24 : 0.46, hub], 0.013), mats.carbon, true);
  }

  bake(car, (o) => o.material !== decal);
  wheels.forEach((w) => bake(w));
  car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = o.material !== decal; } });
  car.userData.spin = (angle) => wheels.forEach((w) => { w.rotation.z = -angle; });
  car.userData.wheelRadius = R;
  return car;
}
