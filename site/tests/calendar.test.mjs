// O calendário mostra a temporada em vigor e a próxima, e nada além disso.
import assert from "node:assert/strict";
import test from "node:test";
import { currentSeason, googleCalendarUrl, seasonOf } from "../src/lib/calendar.js";

test("ano do calendário", () => {
  const now = currentSeason();
  assert.equal(seasonOf(String(now + 1)), now + 1);
  for (const asked of [null, "", String(now), String(now + 2), String(now - 1), "abc"]) assert.equal(seasonOf(asked), now);
});

test("evento do Google Agenda", () => {
  const url = new URL(googleCalendarUrl({ name: "São Paulo Grand Prix", circuit: "Interlagos", country: "Brazil" },
    { name: "Corrida", start: "2027-11-07T14:00:00-03:00", end: "2027-11-07T19:00:00+00:00" }));
  assert.equal(url.origin + url.pathname, "https://calendar.google.com/calendar/render");
  assert.equal(url.searchParams.get("action"), "TEMPLATE");
  assert.equal(url.searchParams.get("text"), "F1: São Paulo Grand Prix (Corrida)");
  assert.equal(url.searchParams.get("dates"), "20271107T170000Z/20271107T190000Z"); // sempre em UTC
  assert.equal(url.searchParams.get("location"), "Interlagos, Brazil");
});
test("sessão sem fim válido usa a duração normal", () => {
  const start = "2027-10-29T21:00:00+00:00";
  const dates = (session) => new URL(googleCalendarUrl({ name: "x" }, { name: "y", start, ...session })).searchParams.get("dates");
  assert.equal(dates({ end: start }), "20271029T210000Z/20271029T220000Z");
  assert.equal(dates({ end: null }), "20271029T210000Z/20271029T220000Z");
  assert.equal(dates({ isRace: true }), "20271029T210000Z/20271029T230000Z");
});
