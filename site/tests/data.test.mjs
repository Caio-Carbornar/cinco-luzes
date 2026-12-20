// Confere os cálculos do site com o gabarito salvo em fixture.json.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildUrl } from "../src/lib/api.js";
import * as D from "../src/lib/data.js";

const file = process.env.FIXTURE ?? new URL("./fixture.json", import.meta.url);
const { raw, pair, cars, expected } = JSON.parse(readFileSync(file, "utf8"));
const drivers = D.driverTable(raw.drivers);

/** Compara tabelas, aceitando só diferença de arredondamento nos números. */
function same(actual, wanted, tolerance = 1e-6) {
  assert.equal(actual.length, wanted.length, "número de linhas");
  wanted.forEach((row, i) => row.forEach((w, k) => {
    const a = actual[i][k];
    const ok = typeof w === "number" && typeof a === "number" ? Math.abs(a - w) <= tolerance : a === w;
    assert.ok(ok, `linha ${i}, coluna ${k}: site ${a}, gabarito ${w} (${JSON.stringify(row)})`);
  }));
}
const sorted = (rows) => rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

for (const kind of ["official", "live"]) {
  test(`classificação (${kind})`, () => {
    const rows = D.classification(drivers, { result: kind === "official" ? raw.session_result : [], positions: raw.position,
      intervals: raw.intervals, laps: raw.laps, stints: raw.stints, pits: raw.pit });
    // sem posição, a ordem entre eles é indiferente
    const key = (r) => [r[1] ?? 999, r[0]];
    const sort = (t) => [...t].sort((a, b) => key(a)[0] - key(b)[0] || key(a)[1] - key(b)[1]);
    const gap = (v) => v ?? "—"; // o gabarito omite a coluna quando não há dado
    same(sort(rows.map((r) => [r.number, r.position, r.status, gap(r.gap), gap(r.interval), r.laps, r.best, r.tyre, r.pits])),
      sort(expected[kind].map((r) => r.map((v, i) => (i === 3 || i === 4 ? gap(v) : v)))));
  });
}

test("voltas representativas", () => same(sorted(D.representativeLaps(raw.laps).map((l) => [l.driver_number, l.lap_number])), expected.representative));
test("melhores setores", () => same(sorted(D.sectorBests(raw.laps, drivers)
  .map((r) => [r.number, r.best, r.ideal, r.s1, r.s2, r.s3, r.i1, r.i2, r.trap])), expected.sectors));
test("posição por volta", () => same(sorted(D.positionsByLap(raw.laps, raw.position).map((r) => [r.number, r.lap, r.value])), expected.positions));
test("diferença por volta", () => same(sorted(D.gapsByLap(raw.laps, raw.intervals).map((r) => [r.number, r.lap, r.value])), expected.gaps));
test("stints", () => same(D.stintsTable(raw.stints, raw.laps).map((s) => [s.number, s.order, s.compound, s.start, s.end, s.laps]), expected.stints));
test("volta mais rápida", () => same([...drivers.keys()].map((n) => [n, D.fastestLapNumber(raw.laps, n)]), expected.fastest));
test("formato do tempo", () => same(expected.laptimes.map(([s]) => [s, D.formatLaptime(s)]), expected.laptimes));

const traces = pair.map((n) => D.addDistance(cars[n].car_data));
test("início e fim da volta", () => same(pair.map((n) => {
  const w = D.lapWindow(raw.laps, n, D.fastestLapNumber(raw.laps, n));
  return [n, w.start, w.end];
}), expected.windows, 1));
// as datas do navegador têm milissegundos e as do gabarito, microssegundos
test("distância", () => traces.forEach((t, i) => same(t.map((r) => [r.time, r.distance, r.drs_open]), expected.distance[i], 0.1)));
test("diferença de tempo na pista", () => {
  const d = D.deltaTime(...traces);
  const size = Math.min(d.distance.length, expected.delta.length);
  assert.ok(Math.abs(d.distance.length - expected.delta.length) <= 1);
  same(d.distance.slice(0, size).map((x, i) => [x, d.delta[i]]), expected.delta.slice(0, size), 0.005);
});
test("mapa da pista", () => pair.forEach((n, i) => same(D.mergeLocation(traces[i], cars[n].location)
  .map((p) => [p.x, p.y, p.speed, p.n_gear, p.throttle, p.brake]), expected.track[i])));

test("cores com contraste no fundo claro e companheiros diferentes", () => {
  const colors = [...drivers.values()];
  for (const d of colors) assert.match(d.color, /^#[0-9a-f]{6}$/);
  for (const [, team] of D.groupBy(colors, "team")) {
    if (team.length > 1) assert.notEqual(team[0].dash, team[1].dash);
  }
});
test("cores com contraste nos dois fundos", () => {
  const lum = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const [list, bg] of [[drivers, "#F7F7F7"], [D.inDark(drivers), "#1E1E1E"]]) {
    for (const d of list.values()) for (const c of [d.color, d.teamColor]) assert.ok(ratio(c, bg) >= 3, `${d.acronym} ${c} em ${bg}`);
  }
});
test("endereço da API", () => assert.equal(
  buildUrl("car_data", { session_key: 9, driver_number: null }, [["date", ">=", "2026-01-01T00:00:00+00:00"]]),
  "https://api.openf1.org/v1/car_data?session_key=9&date%3E=2026-01-01T00%3A00%3A00%2B00%3A00"));
