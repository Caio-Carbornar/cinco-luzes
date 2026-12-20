export const TYRE_NAMES = { SOFT: "Macio", MEDIUM: "Médio", HARD: "Duro", INTERMEDIATE: "Intermediário", WET: "Chuva" };
export const tyreName = (c) => TYRE_NAMES[c] ?? "Desconhecido";

const clock = new Intl.DateTimeFormat("pt-BR", { timeStyle: "medium", timeZone: "America/Sao_Paulo" });
const full = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
export const formatClock = (date) => clock.format(new Date(date));
export const formatDate = (date) => full.format(new Date(date)).replace(",", "");

export const signed = (digits) => (v) => `${v > 0 ? "+" : ""}${v.toFixed(digits)}`;
export const formatPoints = (v) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Marcas redondas para um eixo. */
export function niceTicks(lo, hi, count = 6) {
  const span = hi - lo || 1;
  const mag = 10 ** Math.floor(Math.log10(span / count));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag;
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(Number(v.toFixed(6)));
  return out;
}

/** Marcas redondas para tempos de volta, em m:ss. */
export function laptimeTicks(lo, hi) {
  const step = [0.2, 0.5, 1, 2, 5, 10, 20, 30, 60].find((s) => (hi - lo) / s <= 7) ?? 120;
  const ticks = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) ticks.push(v);
  const fmt = (v) => {
    const total = Math.round(v * 10) / 10;
    const m = Math.floor(total / 60);
    const s = total - m * 60;
    return `${m}:${step < 1 ? s.toFixed(1).padStart(4, "0") : String(Math.round(s)).padStart(2, "0")}`;
  };
  return { ticks, fmt };
}
