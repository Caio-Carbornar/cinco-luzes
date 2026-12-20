// Cálculos sobre os dados da OpenF1. tests/data.test.mjs confere os resultados com um gabarito.

export const COMPOUND_COLORS = {
  SOFT: "#E8002D", MEDIUM: "#FFD12E", HARD: "#D9D9D9",
  INTERMEDIATE: "#43B02A", WET: "#0067AD", UNKNOWN: "#888888",
};

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const nums = (values) => values.filter(isNum);
const min = (values) => values.reduce((a, b) => (b < a ? b : a), Infinity);
const max = (values) => values.reduce((a, b) => (b > a ? b : a), -Infinity);
const minOrNull = (values) => (nums(values).length ? min(nums(values)) : null);
const maxOrNull = (values) => (nums(values).length ? max(nums(values)) : null);
const byDate = (a, b) => Date.parse(a.date) - Date.parse(b.date);

export { isNum, minOrNull, maxOrNull };

export function groupBy(rows, key) {
  const out = new Map();
  for (const r of rows) {
    if (!out.has(r[key])) out.set(r[key], []);
    out.get(r[key]).push(r);
  }
  return out;
}

export function formatLaptime(seconds) {
  if (!isNum(seconds)) return "—";
  const total = Math.round(seconds * 1000);
  const minutes = Math.floor(total / 60000);
  const sec = (total % 60000) / 1000;
  return minutes ? `${minutes}:${sec.toFixed(3).padStart(6, "0")}` : sec.toFixed(3);
}

/** Gap em segundos; "+1 LAP" e vazio viram null. */
export function toSeconds(value) {
  if (isNum(value)) return value;
  if (typeof value !== "string" || !value.trim()) return null;
  const n = Number(value.replace("+", ""));
  return Number.isFinite(n) ? n : null;
}

export function formatGap(v) {
  if (Array.isArray(v)) { // classificação: [Q1, Q2, Q3]
    const vals = v.filter((x) => x !== null && x !== undefined);
    return vals.length ? formatGap(vals.at(-1)) : "—";
  }
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  if (typeof v === "number") return v > 0 ? `+${v.toFixed(3)}` : "Líder";
  return String(v);
}

// --------------------------------------------------------------- pilotos
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

const luminance = (c) => {
  const [r, g, b] = c.map((v) => v / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Escurece a cor até ter contraste com o fundo claro da página. */
export function onLight(color, bg = [247, 247, 247], minRatio = 3) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  let c = rgb(color);
  while ((luminance(bg) + 0.05) / (luminance(c) + 0.05) < minRatio) c = c.map((v) => Math.trunc(v * 0.9));
  return hex(c);
}

/** Clareia a cor até ter contraste com os painéis do modo escuro (--panel). */
export function onDark(color, bg = [30, 30, 30], minRatio = 3) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  let c = rgb(color);
  while ((luminance(c) + 0.05) / (luminance(bg) + 0.05) < minRatio) c = c.map((v) => Math.ceil(v + (255 - v) * 0.1));
  return hex(c);
}

const shade = (color, factor) => hex(rgb(color).map((c) => Math.trunc(c + (255 - c) * (1 - factor))));

/** Pilotos por número, com cor de linha e traço (2º da equipe fica mais claro e tracejado). */
export function driverTable(rows) {
  const unique = new Map();
  for (const r of rows) unique.set(r.driver_number, r);
  const seenColor = new Map();
  const seenTeam = new Set();
  const out = new Map();
  for (const r of [...unique.values()].sort((a, b) => a.driver_number - b.driver_number)) {
    const raw = /^[0-9a-f]{6}$/i.test(r.team_colour ?? "") ? `#${r.team_colour}` : "#888888";
    const team = onLight(raw);
    const n = seenColor.get(team) ?? 0;
    seenColor.set(team, n + 1);
    const acronym = r.name_acronym ?? String(r.driver_number);
    const fullName = r.full_name ?? acronym;
    const last = fullName.split(" ").at(-1);
    out.set(r.driver_number, {
      number: r.driver_number,
      acronym,
      fullName,
      lastName: last.charAt(0).toUpperCase() + last.slice(1).toLowerCase(),
      team: r.team_name ?? "",
      teamRaw: raw, // para os painéis sempre escuros
      teamColor: team,
      color: n === 0 ? team : onLight(shade(team, 0.55)),
      dark: { teamColor: onDark(raw), color: n === 0 ? onDark(raw) : shade(onDark(raw), 0.55) },
      dash: seenTeam.has(r.team_name),
    });
    seenTeam.add(r.team_name);
  }
  return out;
}

/** Os mesmos pilotos, com as cores do modo escuro. */
export const inDark = (drivers) => new Map([...drivers].map(([n, d]) => [n, { ...d, ...d.dark }]));

// --------------------------------------------------------- classificação
function latestPerDriver(rows) {
  const out = new Map();
  for (const r of [...rows].sort(byDate)) {
    const prev = out.get(r.driver_number) ?? {};
    const merged = { ...prev };
    for (const [k, v] of Object.entries(r)) if (v !== null && v !== undefined) merged[k] = v;
    out.set(r.driver_number, merged);
  }
  return out;
}

/** Usa o resultado oficial se existir; senão, a posição mais recente transmitida. */
export function classification(drivers, { result, positions, intervals, laps, stints, pits }) {
  const official = result.length > 0 && result.some((r) => "position" in r);
  const res = new Map(result.map((r) => [r.driver_number, r]));
  const pos = official ? null : latestPerDriver(positions);
  const gaps = official ? null : latestPerDriver(intervals);
  const lapsBy = groupBy(laps, "driver_number");
  const pitsBy = groupBy(pits, "driver_number");
  const stintsBy = groupBy(stints, "driver_number");

  const rows = [...drivers.values()].map((d) => {
    const own = lapsBy.get(d.number) ?? [];
    const r = official ? res.get(d.number) : pos.get(d.number);
    const iv = official ? null : gaps.get(d.number);
    const lastStint = [...(stintsBy.get(d.number) ?? [])].sort((a, b) => a.stint_number - b.stint_number).at(-1);
    return {
      number: d.number,
      position: r?.position ?? null,
      status: official ? (r?.dsq ? "DSQ" : r?.dns ? "DNS" : r?.dnf ? "DNF" : "") : "",
      gap: official ? formatGap(r?.gap_to_leader) : formatGap(iv?.gap_to_leader),
      interval: official || !intervals.length ? null : formatGap(iv?.interval),
      laps: maxOrNull(own.map((l) => l.lap_number)),
      best: minOrNull(own.map((l) => l.lap_duration)),
      tyre: lastStint?.compound ?? null,
      pits: pits.length ? (pitsBy.get(d.number)?.length ?? 0) : null,
    };
  });
  return rows.sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity) || 0);
}

// ----------------------------------------------------------------- voltas
const timed = (laps) => laps.filter((l) => isNum(l.lap_duration));

export function quantile(sorted, q) {
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (i - lo);
}

/** Tira saída do box e voltas acima de 107% da mediana (SC, VSC, entrada no box). */
export function representativeLaps(laps, threshold = 1.07) {
  const valid = timed(laps).filter((l) => l.is_pit_out_lap !== true);
  if (!valid.length) return valid;
  const limit = quantile(valid.map((l) => l.lap_duration).sort((a, b) => a - b), 0.5) * threshold;
  return valid.filter((l) => l.lap_duration <= limit);
}

export function sectorBests(laps, drivers) {
  const out = [];
  for (const [number, own] of groupBy(laps, "driver_number")) {
    if (!drivers.has(number)) continue;
    const s = [1, 2, 3].map((i) => minOrNull(own.map((l) => l[`duration_sector_${i}`])));
    out.push({
      number,
      best: minOrNull(own.map((l) => l.lap_duration)),
      ideal: s.every(isNum) ? s[0] + s[1] + s[2] : null,
      s1: s[0], s2: s[1], s3: s[2],
      i1: maxOrNull(own.map((l) => l.i1_speed)),
      i2: maxOrNull(own.map((l) => l.i2_speed)),
      trap: maxOrNull(own.map((l) => l.st_speed)),
    });
  }
  return out;
}

/** Para cada volta, a última leitura transmitida até o fim dela. */
function readingAtLapEnd(laps, readings, pick) {
  const byDriver = groupBy([...readings].sort(byDate), "driver_number");
  const out = [];
  const ordered = laps.filter((l) => l.date_start)
    .sort((a, b) => a.driver_number - b.driver_number || a.lap_number - b.lap_number);
  for (const l of ordered) {
    const own = byDriver.get(l.driver_number) ?? [];
    const end = Date.parse(l.date_start) + (l.lap_duration ?? 0) * 1000;
    let lo = 0;
    let hi = own.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (Date.parse(own[mid].date) <= end) lo = mid + 1; else hi = mid;
    }
    out.push({ number: l.driver_number, lap: l.lap_number, value: lo ? pick(own[lo - 1]) : null });
  }
  return out;
}

export function positionsByLap(laps, positions) {
  return readingAtLapEnd(laps, positions, (p) => p.position ?? null).filter((r) => r.value !== null);
}

/** Segundos atrás do líder ao fim de cada volta; null para quem está voltas atrás. */
export function gapsByLap(laps, intervals) {
  const empty = (v) => v === null || v === undefined;
  // A API às vezes manda uma leitura sem gap (mas com intervalo): vale a anterior.
  // Gap e intervalo vazios juntos são o líder.
  const valid = intervals.filter((i) => i.date && (!empty(i.gap_to_leader) || empty(i.interval)));
  return readingAtLapEnd(timed(laps), valid,
    (i) => (empty(i.gap_to_leader) ? 0 : toSeconds(i.gap_to_leader)));
}

export function stintsTable(stints, laps) {
  const lastLap = new Map([...groupBy(laps, "driver_number")]
    .map(([n, own]) => [n, maxOrNull(own.map((l) => l.lap_number))]));
  return stints.map((s) => {
    const end = s.lap_end ?? lastLap.get(s.driver_number) ?? s.lap_start;
    return {
      number: s.driver_number,
      compound: (s.compound ?? "UNKNOWN").toUpperCase(),
      start: s.lap_start, end, laps: end - s.lap_start + 1,
      age: s.tyre_age_at_start ?? 0, order: s.stint_number,
    };
  });
}

// -------------------------------------------------------------- telemetria
export function fastestLapNumber(laps, number) {
  const own = timed(laps).filter((l) => l.driver_number === number && l.is_pit_out_lap !== true);
  if (!own.length) return null;
  return own.reduce((a, b) => (b.lap_duration < a.lap_duration ? b : a)).lap_number;
}

/** Início e fim da volta, em ms. */
export function lapWindow(laps, number, lap) {
  const own = laps.filter((l) => l.driver_number === number);
  const row = own.find((l) => l.lap_number === lap);
  if (!row?.date_start) return null;
  const start = Date.parse(row.date_start);
  if (isNum(row.lap_duration)) return { start, end: start + row.lap_duration * 1000 };
  const next = own.find((l) => l.lap_number === lap + 1);
  return { start, end: next?.date_start ? Date.parse(next.date_start) : start + 150_000 };
}

/** Distância em metros, integrando a velocidade, para comparar pilotos no mesmo ponto da pista. */
export function addDistance(car) {
  const rows = [...car].sort(byDate);
  if (!rows.length) return [];
  const t0 = Date.parse(rows[0].date);
  let distance = 0;
  return rows.map((r, i) => {
    const t = Date.parse(r.date);
    if (i) distance += (rows[i - 1].speed / 3.6) * ((t - Date.parse(rows[i - 1].date)) / 1000);
    return { ...r, t, time: (t - t0) / 1000, distance, drs_open: [10, 12, 14].includes(r.drs) ? 1 : 0 };
  });
}

function interp(grid, xs, ys) {
  let i = 0;
  return grid.map((g) => {
    while (i < xs.length - 2 && xs[i + 1] <= g) i += 1;
    if (xs.length < 2 || g <= xs[0]) return ys[0];
    const span = xs[i + 1] - xs[i];
    return span ? ys[i] + ((ys[i + 1] - ys[i]) * (g - xs[i])) / span : ys[i + 1];
  });
}

/** Tempo acumulado de `cmp` menos o de `ref`, a cada `step` metros. */
export function deltaTime(ref, cmp, step = 10) {
  if (!ref.length || !cmp.length) return { distance: [], delta: [] };
  const end = Math.min(ref.at(-1).distance, cmp.at(-1).distance);
  const grid = [];
  for (let d = 0; d < end; d += step) grid.push(d);
  const at = (car) => interp(grid, car.map((r) => r.distance), car.map((r) => r.time));
  const a = at(ref);
  const b = at(cmp);
  return { distance: grid, delta: grid.map((_, i) => b[i] - a[i]) };
}

/** Junta cada ponto da pista à leitura do carro mais próxima no tempo (até 1 s). */
export function mergeLocation(car, location) {
  if (!car.length) return [];
  let i = 0;
  const out = [];
  for (const p of [...location].sort(byDate)) {
    const t = Date.parse(p.date);
    while (i < car.length - 1 && Math.abs(car[i + 1].t - t) < Math.abs(car[i].t - t)) i += 1;
    if (Math.abs(car[i].t - t) <= 1000) {
      const { speed, n_gear, throttle, brake } = car[i];
      out.push({ x: p.x, y: p.y, speed, n_gear, throttle, brake });
    }
  }
  return out;
}
