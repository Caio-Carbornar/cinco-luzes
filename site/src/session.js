// Escolha da sessão e dados que todas as páginas usam.

import { DAY, get, MINUTE } from "./lib/api.js";
import { classification, driverTable } from "./lib/data.js";

export const FIRST_SEASON = 2023; // primeiro ano com dados na OpenF1
const NAMES = {
  Race: "Corrida", Qualifying: "Classificação", Sprint: "Sprint", "Sprint Qualifying": "Classificação da sprint",
  "Sprint Shootout": "Classificação da sprint", "Practice 1": "Treino 1", "Practice 2": "Treino 2", "Practice 3": "Treino 3",
};
export const sessionName = (s) => NAMES[s.session_name] ?? s.session_name;

const started = (row) => Date.parse(row.date_start) <= Date.now();
const byStart = (a, b) => Date.parse(a.date_start) - Date.parse(b.date_start);
const HOUR = { ttl: 60 * MINUTE };

const listMeetings = async (year) => (await get("meetings", { year }, HOUR))
  .filter((m) => m.is_cancelled !== true).sort(byStart);
const listSessions = async (meeting) => (await get("sessions", { meeting_key: meeting }, HOUR))
  .filter((s) => s.is_cancelled !== true).sort(byStart);
const lastStarted = (rows) => rows.filter(started).at(-1) ?? rows[0];

/** Última sessão já iniciada de um Grande Prêmio (a corrida, se já houve). */
export async function sessionOfMeeting(meetingKey) {
  const session = lastStarted(await listSessions(meetingKey));
  if (!session) throw new Error("Esse Grande Prêmio ainda não tem sessões.");
  return session.session_key;
}

export async function sessionOfYear(year) {
  const meeting = lastStarted(await listMeetings(year));
  if (!meeting) throw new Error("Ainda não há Grandes Prêmios nessa temporada.");
  return sessionOfMeeting(meeting.meeting_key);
}

async function latestSession() {
  for (let year = new Date().getFullYear(); year >= FIRST_SEASON; year -= 1) {
    // no começo do ano a temporada ainda não começou
    if ((await listMeetings(year)).some(started)) return sessionOfYear(year);
  }
  throw new Error("Nenhum Grande Prêmio encontrado.");
}

/** Sessão do endereço ou, sem ela, a mais recente que já começou. */
export async function loadSession(asked) {
  let rows = asked ? await get("sessions", { session_key: asked }, HOUR) : [];
  if (!rows.length) rows = await get("sessions", { session_key: await latestSession() }, HOUR);
  const session = rows[0];
  if (!session) throw new Error("Não encontrei essa sessão.");

  const now = Date.now();
  const end = Date.parse(session.date_end);
  const live = started(session) && now <= end + 30 * MINUTE;
  // sessões recentes ainda recebem correções; antigas não mudam
  const ttl = live ? 10_000 : now - end < 2 * DAY ? 10 * MINUTE : 7 * DAY;
  const of = (endpoint) => get(endpoint, { session_key: session.session_key }, { ttl });
  const [meetings, sessions, drivers, result, weather] = await Promise.all([
    listMeetings(session.year), listSessions(session.meeting_key), of("drivers"), of("session_result"), of("weather"),
  ]);
  return {
    session, meetings, sessions, live, ttl, result, weather,
    drivers: driverTable(drivers),
    isRace: String(session.session_type).toLowerCase() === "race",
  };
}

/** Números dos pilotos na ordem do resultado; quem não tem resultado vai para o fim. */
export function resultOrder({ result, drivers }) {
  const order = [...result].sort((a, b) => (a.position ?? 99) - (b.position ?? 99)).map((r) => r.driver_number);
  return [...new Set([...order, ...drivers.keys()])].filter((n) => drivers.has(n));
}

/** Pilotos do endereço; sem escolha, os três primeiros. "p=" vazio é nenhum. */
export function selectedDrivers(base, params) {
  if (params.has("p")) {
    const asked = params.get("p").split(",").filter(Boolean).map(Number);
    const here = asked.filter((n) => base.drivers.has(n));
    if (here.length || !asked.length) return here;
  }
  return resultOrder(base).slice(0, 3);
}

/** Linhas de vários endpoints da sessão aberta. */
export const loadAll = (ctx, endpoints) => Promise.all(
  endpoints.map((e) => get(e, { session_key: ctx.session.session_key }, { ttl: ctx.ttl })));

export async function loadClassification(ctx) {
  const [laps, stints, pits] = await loadAll(ctx, ["laps", "stints", "pit"]);
  // posição e intervalo transmitidos só valem enquanto não há resultado oficial
  const [positions, intervals = []] = ctx.result.length ? [[]]
    : await loadAll(ctx, ctx.isRace ? ["position", "intervals"] : ["position"]);
  return { laps, stints, pits,
    table: classification(ctx.drivers, { result: ctx.result, positions, intervals, laps, stints, pits }) };
}
