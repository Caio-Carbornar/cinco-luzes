import assert from "node:assert/strict";
import { test } from "node:test";
import { areaPath, curvePath, nearest, runs, valueBetween } from "../src/lib/curves.js";

const same = (v) => v;
const numbers = (d) => d.match(/-?[\d.]+/g).map(Number);

test("um valor vazio interrompe a linha", () => {
  assert.deepEqual(runs([1, 2, 3, 4], [5, null, 7, 8], same, same), [[[1, 5]], [[3, 7], [4, 8]]]);
  assert.deepEqual(runs([1, 2], [null, undefined], same, same), []);
});

test("cada tipo de curva passa pelos pontos medidos", () => {
  const points = [[0, 10], [10, 30], [20, 20]];
  assert.equal(curvePath(points), "M0 10L10 30L20 20");
  assert.equal(curvePath(points, "step"), "M0 10H10V30H20V20");
  assert.equal(curvePath(points, "bump"), "M0 10C5 10 5 30 10 30C15 30 15 20 20 20");
  assert.match(curvePath(points, "monotone"), /^M0 10C.* 10 30C.* 20 20$/);
  assert.equal(curvePath([], "monotone"), "");
  assert.equal(curvePath([[3, 4]], "monotone"), "M3 4");
});

test("a curva suave não inventa picos além dos valores medidos", () => {
  const ys = [10, 90, 88, 12, 12, 60];
  const d = curvePath(ys.map((y, i) => [i * 10, y]), "monotone");
  const drawn = numbers(d).filter((_, i) => i % 2 === 1);
  assert.ok(Math.min(...drawn) >= 10 && Math.max(...drawn) <= 90, d);
});

test("a área fecha na linha de base", () => {
  assert.equal(areaPath([[0, 10], [10, 30]], "linear", 50), "M0 10L10 30L10 50L0 50Z");
  assert.equal(areaPath([[0, 10]], "linear", 50), "");
});

test("leitura entre duas medidas", () => {
  const s = { x: [0, 10, 20, 30], y: [0, 100, null, 50] };
  assert.equal(nearest(s.x, 14), 1);
  assert.equal(valueBetween(s, 5), 50);
  assert.equal(valueBetween(s, 8), 80);
  assert.equal(valueBetween(s, 10), 100);
  assert.equal(valueBetween(s, 30), 50);
  assert.equal(valueBetween(s, 15), null);
  assert.equal(valueBetween(s, 25), null);
  assert.equal(valueBetween(s, 31), null);
  assert.equal(valueBetween({ x: [], y: [] }, 1), null);
});
