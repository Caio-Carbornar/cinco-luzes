import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildPath, monotone, pointAt, progress, timeAt } from "../src/lib/track.js";

// círculo de 300 m de raio a 50 m/s, lido a cada 0,27 s, em décimos de metro
const start = Date.parse("2026-01-01T00:00:00Z");
const lap = (2 * Math.PI * 300) / 50;
const circle = (speed = 50) => {
  const out = [];
  for (let t = 0.1; t < (2 * Math.PI * 300) / speed; t += 0.27) {
    const a = (t * speed) / 300;
    out.push({ date: new Date(start + t * 1000).toISOString(), x: 3000 * Math.cos(a) + 5000, y: 3000 * Math.sin(a) - 200, z: 40 });
  }
  return out;
};

test("traçado fechado, liso e em metros", () => {
  const path = buildPath(circle());
  assert.ok(path.closed);
  assert.ok(Math.abs(path.length - 2 * Math.PI * 300) < 5, `${path.length}`);
  for (const p of path.points) assert.ok(Math.abs(Math.hypot(p.x, p.y) - 300) < 2);
  const [a, b] = [pointAt(path, path.length - 1), pointAt(path, 1)];
  assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 2) < 0.5, "emenda sem salto");
});
test("avanço segue a velocidade e o atraso sai certo", () => {
  const path = buildPath(circle());
  const fast = progress(path, circle(), start);
  const slow = progress(path, circle(49), start);
  for (let t = 1; t < lap - 1; t += 0.5) {
    assert.ok(Math.abs(fast.at(t) - fast.at(0) - 50 * t) < 6);
    assert.ok(fast.at(t + 0.05) >= fast.at(t));
  }
  const gap = 30 - timeAt(fast.at, slow.at(30), lap);
  assert.ok(Math.abs(gap - 0.6) < 0.12, `${gap}`);
});
test("interpolação não volta para trás", () => {
  const f = monotone([0, 1, 2, 3], [0, 0, 10, 10]);
  for (let x = 0; x < 3; x += 0.05) assert.ok(f(x + 0.05) >= f(x) - 1e-9);
});
test("sem pontos não há traçado", () => assert.equal(buildPath([]), null));
if (process.env.FIXTURE) test("sessão real", () => {
  const { cars, pair } = JSON.parse(readFileSync(process.env.FIXTURE, "utf8"));
  const ref = cars[pair[0]].location;
  const path = buildPath(ref);
  for (const n of pair) {
    const own = cars[n].location;
    const p = progress(path, own, Date.parse(own[0].date));
    console.log(n, "pista", Math.round(path.length), "fechada", path.closed, "avanço", Math.round(p.along[0]), "→", Math.round(p.along.at(-1)), "usados", p.times.length, "de", own.length);
    assert.ok(p.times.length > own.length * 0.95);
    assert.ok(Math.abs(p.along.at(-1) - p.along[0] - path.length) < 120);
  }
});
