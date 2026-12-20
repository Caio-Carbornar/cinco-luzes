// Calendário da temporada: etapas, situação de cada uma e pódio das corridas já disputadas.

import { DAY, get, MINUTE } from "./api.js";
import { driverTable, groupBy, isNum } from "./data.js";
import { sessionName } from "../session.js";

const HOUR = { ttl: 60 * MINUTE };
const ms = (iso) => Date.parse(iso);
const byStart = (a, b) => ms(a.date_start) - ms(b.date_start);

/** Ano em vigor. */
export const currentSeason = () => new Date().getFullYear();

/** Ano pedido no endereço: só vale o em vigor e o seguinte. */
export const seasonOf = (asked) => (Number(asked) === currentSeason() + 1 ? currentSeason() + 1 : currentSeason());

/**
 * Etapas do ano: um Grande Prêmio com corrida. Testes de pré-temporada não entram.
 * status: "passed" (já correu), "live" (fim de semana em andamento), "next" (a próxima), "upcoming".
 */
export async function loadSeason(year) {
  const [meetings, sessions] = await Promise.all([
    get("meetings", { year }, HOUR),
    get("sessions", { year }, HOUR),
  ]);
  const byMeeting = groupBy(sessions.filter((s) => s.is_cancelled !== true).sort(byStart), "meeting_key");
  const now = Date.now();

  const found = meetings.filter((m) => m.is_cancelled !== true).sort(byStart).flatMap((m) => {
    const list = byMeeting.get(m.meeting_key) ?? [];
    const race = list.find((s) => s.session_name === "Race");
    if (!race) return [];
    return [{
      key: m.meeting_key,
      name: m.meeting_name,
      circuit: m.circuit_short_name ?? m.location ?? "",
      country: m.country_name ?? "",
      start: list[0].date_start,
      end: race.date_end,
      raceKey: race.session_key,
      sessions: list.map((s) => ({
        key: s.session_key, name: sessionName(s), start: s.date_start, end: s.date_end, isRace: s.session_name === "Race",
      })),
    }];
  });

  const events = found.map((e, i) => {
    let status = "upcoming";
    if (now > ms(e.end)) status = "passed";
    else if (now >= ms(e.start)) status = "live";
    return { ...e, round: i + 1, status };
  });
  const first = events.find((e) => e.status === "upcoming");
  if (first) first.status = "next";
  const nextEvent = events.find((e) => e.status === "live" || e.status === "next") ?? null;

  return { year, events, nextKey: nextEvent?.key ?? null, nextEvent };
}

const stamp = (iso) => new Date(iso).toISOString().replace(/[-:]|\.\d+/g, ""); // 20270314T150000Z

/** Link que abre o Google Agenda com a sessão preenchida; quem salva é a pessoa, na conta dela. */
export function googleCalendarUrl(event, session) {
  // a OpenF1 às vezes traz a sessão sem fim, ou com fim igual ao início: vale a duração normal
  const end = ms(session.end) > ms(session.start) ? session.end : ms(session.start) + (session.isRace ? 120 : 60) * MINUTE;
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: `F1: ${event.name} (${session.name})`,
    dates: `${stamp(session.start)}/${stamp(end)}`,
    location: [event.circuit, event.country].filter(Boolean).join(", "),
    details: "Horário informado pela OpenF1. Pode mudar até o dia da sessão.",
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}

/** Três primeiros de uma corrida já disputada. */
export async function loadPodium(sessionKey) {
  const [result, drivers] = await Promise.all([
    get("session_result", { session_key: sessionKey }, { ttl: 7 * DAY }),
    get("drivers", { session_key: sessionKey }, { ttl: 7 * DAY }),
  ]);
  const table = driverTable(drivers);
  return result
    .filter((r) => isNum(r.position) && r.position <= 3)
    .sort((a, b) => a.position - b.position)
    .map((r) => ({ position: r.position, driver: table.get(r.driver_number) ?? null }));
}
