import * as THREE from "three";
import { pointAt } from "../lib/track.js";
import { createCar } from "./car.js";
import { paint, release } from "./shapes.js";
import { lights, mountStage, reducedMotion } from "./stage.js";

const HALF = 7.5; // meia largura da pista, em metros
const LANE = 3.2; // carros lado a lado, para não se atravessarem
const SKY = "#C4D6E6";
const UP = new THREE.Vector3(0, 1, 0);

/** Posição, direção e lado (para a direita) no traçado; aqui y é a altura. */
function frameAt(path, s, reach = 4) {
  const p = pointAt(path, s);
  const [a, b] = [pointAt(path, s - reach), pointAt(path, s + reach)];
  const dir = new THREE.Vector3(b.x - a.x, b.z - a.z, a.y - b.y).normalize();
  const side = new THREE.Vector3().crossVectors(dir, UP).normalize();
  return { pos: new THREE.Vector3(p.x, p.z, -p.y), dir, side };
}

// Faixas da pista, de fora para dentro e de novo para fora. Não se sobrepõem, então não piscam de longe.
const BANDS = [[-16, -5, -9, 0, "grass"], [-9, 0, -HALF, 0, "kerb"], [-HALF, 0, -7.25, 0, "line"], [-7.25, 0, 7.25, 0, "road"],
  [7.25, 0, HALF, 0, "line"], [HALF, 0, 9, 0, "kerb"], [9, 0, 16, -5, "grass"]];

function buildRoad(path, frames, find) {
  const n = frames.length;
  const rows = path.closed ? n : n - 1;
  const position = [];
  const color = [];
  const c = Object.fromEntries(Object.entries({ grass: "#6C8F58", line: "#F4F4F4", road: "#4A4C52", red: "#D5202F", white: "#F1F1F1" })
    .map(([k, v]) => [k, new THREE.Color(v)]));
  const near = Math.round(12 / path.step);
  const turning = frames.map((f, i) => {
    const g = frames[path.closed ? (i + near) % n : Math.min(n - 1, i + near)];
    const h = frames[path.closed ? (i - near + n) % n : Math.max(0, i - near)];
    return h.dir.angleTo(g.dir) > 0.16;
  });
  for (let i = 0; i < rows; i += 1) {
    const [f, g] = [frames[i], frames[(i + 1) % n]];
    const grain = 0.93 + 0.14 * ((Math.sin(i * 127.1) * 43758.5) % 1) ** 2; // asfalto irregular, para se perceber a velocidade
    const bridge = find(f.pos.x, f.pos.z, 28).some((p) => p.y < f.pos.y - 3); // outro trecho passa por baixo: sem barranco
    for (const [o0, h0, o1, h1, kind] of BANDS) {
      if (bridge && kind === "grass") continue;
      const v = [[f, o0, h0], [f, o1, h1], [g, o0, h0], [g, o1, h1]].map(([r, o, h]) => [r.pos.x + r.side.x * o, r.pos.y + h, r.pos.z + r.side.z * o]);
      const paintOf = kind === "kerb" ? (turning[i] ? c[i % 2 ? "red" : "white"] : c.grass) : c[kind];
      const k = kind === "road" ? grain : 1;
      for (const q of [0, 1, 2, 1, 3, 2]) { position.push(...v[q]); color.push(paintOf.r * k, paintOf.g * k, paintOf.b * k); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  const road = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
  road.receiveShadow = true;
  return road;
}

/** Procura rápida dos pontos da pista perto de um lugar. */
function nearby(frames, cell = 30) {
  const cells = new Map();
  const id = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  for (const f of frames) {
    const k = id(f.pos.x, f.pos.z);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(f.pos);
  }
  return (x, z, r) => {
    const out = [];
    const reach = Math.ceil(r / cell);
    for (let i = -reach; i <= reach; i += 1) for (let j = -reach; j <= reach; j += 1) {
      for (const p of cells.get(id(x + i * cell, z + j * cell)) ?? []) if (Math.hypot(p.x - x, p.z - z) < r) out.push(p);
    }
    return out;
  };
}

/** Chão que acompanha o relevo e fica sempre abaixo da pista. */
function buildGround(frames, find, box) {
  const margin = 500;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const [w, d] = [size.x + margin * 2, size.z + margin * 2];
  const g = new THREE.PlaneGeometry(w, d, Math.min(150, Math.round(w / 22)), Math.min(150, Math.round(d / 22))).rotateX(-Math.PI / 2).translate(center.x, 0, center.z);
  const p = g.attributes.position;
  const coarse = frames.filter((_, i) => i % 12 === 0);
  for (let i = 0; i < p.count; i += 1) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const close = find(x, z, 48);
    let y;
    if (close.length) y = close.reduce((m, q) => Math.min(m, q.y), Infinity) - 1.2;
    else {
      let [sum, total] = [0, 0];
      for (const f of coarse) { const k = 1 / ((f.pos.x - x) ** 2 + (f.pos.z - z) ** 2) ** 1.5; sum += f.pos.y * k; total += k; }
      y = sum / total - 1.2;
    }
    p.setY(i, y);
  }
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#64864F", roughness: 1 }));
  ground.receiveShadow = true;
  return ground;
}

/** Árvores e muretas: cenário ilustrativo, que também dá a noção de velocidade. */
function buildScenery(frames, find, path) {
  const group = new THREE.Group();
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const fill = (mesh, items) => {
    items.forEach(([matrix, color], i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, new THREE.Color(color)); });
    mesh.count = items.length;
    mesh.frustumCulled = false;
    group.add(mesh);
  };

  const trees = [];
  for (let i = 0; i < frames.length; i += 5) {
    const f = frames[i];
    const at = f.pos.clone().addScaledVector(f.side, (random() < 0.5 ? -1 : 1) * (24 + random() * 70));
    if (find(at.x, at.z, 20).length) continue;
    const s = 0.7 + random() * 0.8;
    const ground = find(at.x, at.z, 48).reduce((a, b) => Math.min(a, b.y), f.pos.y);
    trees.push([m.clone().compose(at.setY(ground - 1.5), q, new THREE.Vector3(s, s * (0.9 + random() * 0.4), s)), ["#3F6B3A", "#4B7A41", "#375F3A", "#5A8548"][Math.floor(random() * 4)]]);
  }
  fill(new THREE.InstancedMesh(new THREE.ConeGeometry(3.4, 11, 7).translate(0, 6.5, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), trees.length), trees);

  const walls = [];
  const every = Math.max(1, Math.round(6 / path.step));
  for (let i = 0; i < frames.length; i += every) {
    const f = frames[i];
    q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), f.dir.clone().setY(0).normalize());
    for (const o of [-14.5, 14.5]) {
      const at = f.pos.clone().addScaledVector(f.side, o);
      if (find(at.x, at.z, 12.5).length) continue; // não atravessa outro trecho da pista
      walls.push([m.clone().compose(at.setY(f.pos.y - 2.2), q, new THREE.Vector3(1, 1, 1)), Math.floor(i / every) % 8 < 4 ? "#E9ECEF" : "#2E4A78"]);
    }
  }
  fill(new THREE.InstancedMesh(new THREE.BoxGeometry(every * path.step * 1.02, 3.4, 0.5).translate(0, 1.4, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), walls.length), walls);
  return group;
}

const checks = (nx, ny) => paint(nx * 16, ny * 16, (c) => {
  for (let i = 0; i < nx; i += 1) for (let j = 0; j < ny; j += 1) { c.fillStyle = (i + j) % 2 ? "#111" : "#FFF"; c.fillRect(i * 16, j * 16, 16, 16); }
});

/** Linha e pórtico de chegada. */
function buildFinish(frame) {
  const g = new THREE.Group();
  const line = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 1.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: checks(30, 3), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  line.position.y = 0.02;
  const steel = new THREE.MeshStandardMaterial({ color: "#2A2B33", roughness: 0.6 });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(22, 1.5, 0.5), [steel, steel, steel, steel, 0, 0].map((x) => x || new THREE.MeshStandardMaterial({ map: checks(44, 3), roughness: 0.8 })));
  beam.position.y = 7;
  const posts = [-11, 11].map((x) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 10, 0.5), steel); p.position.set(x, 2.5, 0); return p; });
  g.add(line, beam, ...posts);
  g.position.copy(frame.pos);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), frame.dir.clone().setY(0).normalize());
  return g;
}

/**
 * Replay de uma volta. cars: [{ driver, compound, at(t) → metros, end }].
 * onTick({ t, playing }) avisa cerca de dez vezes por segundo.
 */
export async function mountReplay(host, { path, cars, onTick }) {
  await document.fonts.load('700 20px "Albert Sans"', "12").catch(() => {});
  const stage = mountStage(host, { fov: 50 });
  const { scene, camera } = stage;
  scene.background = new THREE.Color(SKY);
  const fog = new THREE.Fog(SKY, 120, 900);
  const { key, back } = lights(scene, 14);
  back.castShadow = false;
  scene.add(key.target, new THREE.HemisphereLight("#E6F0FA", "#6C8F58", 1.1));

  const frames = path.points.map((_, i) => frameAt(path, i * path.step));
  const box = new THREE.Box3().setFromPoints(frames.map((f) => f.pos));
  const extent = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
  const find = nearby(frames);
  const ground = buildGround(frames, find, box);
  const plain = new THREE.Mesh(new THREE.CircleGeometry(extent * 6, 48).rotateX(-Math.PI / 2), ground.material); // até o horizonte
  plain.position.copy(box.getCenter(new THREE.Vector3())).setY(box.min.y - 4);
  scene.add(buildRoad(path, frames, find), ground, plain, buildScenery(frames, find, path), buildFinish(frameAt(path, 0)));

  const models = cars.map((c, i) => {
    const car = createCar(c.driver, { compound: c.compound, detail: 0.6 });
    const holder = new THREE.Group();
    holder.add(car);
    scene.add(holder);
    return { ...c, car, holder, lane: (i - (cars.length - 1) / 2) * LANE };
  });
  const end = Math.max(...cars.map((c) => c.end));
  const big = Math.max(1, extent / 125); // no mapa, carros em tamanho real seriam invisíveis

  const state = { t: 0, playing: !reducedMotion(), rate: 1, follow: 0, view: "atras" };
  let told = 0;
  let blend = 1; // passagem entre câmeras
  const from = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const look = new THREE.Object3D();
  const basis = new THREE.Matrix4();
  let aspect = 1;
  stage.resized = (w, h) => { aspect = w / h; };

  function aim() {
    const c = models[state.follow] ?? models[0];
    const s = c.at(Math.min(state.t, c.end));
    const here = frameAt(path, s);
    if (state.view === "alto") {
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const t = Math.tan((50 * Math.PI) / 360);
      // vira o mapa quando ele cabe melhor deitado
      const fit = (tall, wide) => Math.max((tall * 0.6 + 70) / t, (wide * 0.54 + 70) / (t * aspect));
      const [upright, lying] = [fit(size.z, size.x), fit(size.x, size.z)];
      const height = Math.min(upright, lying);
      look.position.copy(center).addScaledVector(UP, height * 0.94);
      if (lying < upright) look.position.x += height * 0.34; else look.position.z += height * 0.34;
      basis.lookAt(look.position, center, UP);
      return { near: height / 12, far: height * 4, fov: 50, here };
    }
    if (state.view === "bordo") {
      const ahead = frameAt(path, s + 22, 8);
      look.position.copy(here.pos).addScaledVector(here.side, c.lane).addScaledVector(here.dir, -0.5).addScaledVector(UP, 1.28);
      basis.lookAt(look.position, ahead.pos.clone().addScaledVector(ahead.side, c.lane).addScaledVector(UP, 0.3), UP);
      return { near: 0.08, far: 1600, fov: 68, here };
    }
    const behind = frameAt(path, s - 8.5, 8);
    const ahead = frameAt(path, s + 9, 8);
    look.position.copy(behind.pos).addScaledVector(behind.side, c.lane * 0.8).addScaledVector(UP, 2.7);
    basis.lookAt(look.position, ahead.pos.clone().addScaledVector(ahead.side, c.lane * 0.8).addScaledVector(UP, 0.6), UP);
    const speed = c.at(state.t + 0.1) - c.at(state.t - 0.1); // a lente abre com a velocidade
    return { near: 0.4, far: 1600, fov: 46 + Math.min(18, (speed / 0.2) * 0.19), here };
  }

  function tell(force) {
    const now = performance.now();
    if (!force && now - told < 100) return;
    told = now;
    onTick({ t: state.t, playing: state.playing });
  }

  stage.frame = (dt) => {
    if (state.playing) {
      state.t = Math.min(end, state.t + dt * state.rate);
      if (state.t >= end) { state.playing = false; tell(true); } else tell(false);
    }
    const map = state.view === "alto";
    for (const c of models) {
      const s = c.at(Math.min(state.t, c.end));
      const f = frameAt(path, s);
      c.holder.position.copy(f.pos).addScaledVector(f.side, c.lane * (map ? big * 0.7 : 1));
      c.holder.quaternion.setFromRotationMatrix(basis.makeBasis(f.dir, new THREE.Vector3().crossVectors(f.side, f.dir), f.side));
      c.holder.scale.setScalar(map ? big : 1);
      c.car.userData.spin((s / c.car.userData.wheelRadius) % (Math.PI * 2));
    }
    const lens = aim();
    look.quaternion.setFromRotationMatrix(basis);
    if (blend < 1) {
      blend = Math.min(1, blend + dt / 0.9);
      const k = blend * blend * (3 - 2 * blend);
      camera.position.lerpVectors(from.pos, look.position, k);
      camera.quaternion.slerpQuaternions(from.quat, look.quaternion, k);
    } else {
      camera.position.copy(look.position);
      camera.quaternion.copy(look.quaternion);
    }
    camera.near = blend < 1 ? Math.min(1, lens.near) : lens.near;
    camera.far = Math.max(lens.far, blend < 1 ? extent * 5 : 0);
    camera.fov += (lens.fov - camera.fov) * Math.min(1, dt * 5);
    camera.updateProjectionMatrix();
    scene.fog = map || blend < 1 ? null : fog;
    key.castShadow = !map;
    key.target.position.copy(lens.here.pos);
    key.position.copy(lens.here.pos).add(new THREE.Vector3(9, 26, 14));
    return state.playing || blend < 1 || Math.abs(lens.fov - camera.fov) > 0.05;
  };
  stage.resized(host.clientWidth, host.clientHeight);
  aim();
  await stage.start();
  tell(true);

  const cut = () => { from.pos.copy(camera.position); from.quat.copy(camera.quaternion); blend = reducedMotion() ? 1 : 0; };
  return {
    set(changes) {
      if (("view" in changes && changes.view !== state.view) || ("follow" in changes && changes.follow !== state.follow)) cut();
      if (changes.playing && state.t >= end) state.t = 0;
      Object.assign(state, changes);
      tell(true);
      stage.wake();
    },
    dispose() {
      release(scene);
      stage.dispose();
    },
  };
}
