import { useMemo, useState } from "react";
import { TrackMap } from "../components/charts.jsx";
import LineChart from "../components/LineChart.jsx";
import Replay from "../components/Replay.jsx";
import Tower from "../components/Tower.jsx";
import { ErrorBox, Heading, Info, Loaded, Loading, Note, Select, tipOf, useLoad, WaitNotice } from "../components/ui.jsx";
import { get } from "../lib/api.js";
import { addDistance, deltaTime, fastestLapNumber, formatLaptime, groupBy, lapWindow, mergeLocation } from "../lib/data.js";
import { niceTicks, signed } from "../lib/format.js";
import { setParams } from "../route.js";
import { loadAll } from "../session.js";
import { useDark } from "../theme.jsx";

export const views = () => [["velocidade", "Velocidade"], ["pedais", "Pedais"], ["motor", "Marcha e motor"], ["mapa", "Mapa da pista"], ["replay", "Volta em 3D"]];

const CHANNELS = { speed: "Velocidade (km/h)", n_gear: "Marcha", throttle: "Acelerador (%)", brake: "Freio (%)" };

/** Escolhas do endereço ("1:36,81:37") ou, sem elas, a melhor volta dos primeiros em destaque. */
function readPicks(ctx, laps) {
  const available = new Map([...groupBy(laps, "driver_number")].filter(([n]) => ctx.drivers.has(n))
    .map(([n, own]) => [n, own.map((l) => l.lap_number).sort((a, b) => a - b)]));
  const lapFor = (n, lap) => (available.get(n).includes(lap) ? lap : fastestLapNumber(laps, n) ?? available.get(n).at(-1));
  const asked = (ctx.params.get("t") ?? "").split(",").filter(Boolean).map((p) => p.split(":").map(Number));
  let picks = [...new Map(asked.filter(([n]) => available.has(n)))].slice(0, 4);
  if (!picks.length) picks = [...new Set([...ctx.selected, ...available.keys()])].filter((n) => available.has(n)).slice(0, 2).map((n) => [n]);
  return { available, lapFor, picks: picks.map(([n, lap]) => ({ number: n, lap: lapFor(n, lap) })) };
}

const save = (picks) => setParams({ t: picks.map((p) => `${p.number}:${p.lap}`).join(",") });

function Slots({ ctx, laps, available, lapFor, picks }) {
  const free = [...available.keys()].filter((n) => !picks.some((p) => p.number === n));
  const times = new Map(laps.map((l) => [`${l.driver_number}:${l.lap_number}`, l.lap_duration]));
  const change = (i, next) => save(picks.map((p, k) => (k === i ? next : p)));
  return (
    <div className="slots">
      {picks.map((p, i) => {
        const d = ctx.drivers.get(p.number);
        const fastest = fastestLapNumber(laps, p.number);
        return (
          <fieldset key={i} className="slot" style={{ "--team": d.teamColor }}>
            <legend className="sr">Piloto {i + 1}</legend>
            <Select label="Piloto" value={p.number} onChange={(v) => change(i, { number: Number(v), lap: lapFor(Number(v)) })}
              items={[p.number, ...free].sort((a, b) => a - b).map((n) => [n, `${ctx.drivers.get(n).acronym} · ${ctx.drivers.get(n).lastName}`])} />
            <Select label="Volta" value={p.lap} onChange={(v) => change(i, { ...p, lap: Number(v) })}
              items={available.get(p.number).map((l) => [l, `${l} · ${formatLaptime(times.get(`${p.number}:${l}`))}${l === fastest ? " (melhor)" : ""}`])} />
            {picks.length > 1 && <button type="button" className="icon press" aria-label={`Tirar ${d.acronym}`} title={`Tirar ${d.acronym}`}
              onClick={() => save(picks.filter((_, k) => k !== i))}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>}
          </fieldset>
        );
      })}
      {picks.length < 4 && free.length > 0 && (
        <button type="button" className="add press" onClick={() => save([...picks, { number: free[0], lap: lapFor(free[0]) }])}>Adicionar piloto</button>
      )}
    </div>
  );
}

const SUMMARY = [
  { key: "lap", label: "Volta", width: "3.4rem", optional: true },
  { key: "time", label: "Tempo", width: "5.4rem", fmt: formatLaptime, best: "min" },
  { key: "diff", label: "Diferença", width: "5.2rem", fmt: signed(3) },
  { key: "vmax", label: "Vel. máxima", width: "5.6rem", desc: true, optional: true },
  { key: "full", label: "Aceleração total", width: "7.4rem", fmt: (v) => `${v}%`, desc: true, optional: true },
  { key: "brake", label: "Freando", width: "5rem", fmt: (v) => `${v}%`, desc: true, optional: true },
];

function summaryRows(traces) {
  const best = Math.min(...traces.map((t) => t.time ?? Infinity));
  const share = (car, test) => Math.round((car.filter(test).length / car.length) * 100);
  return [...traces].sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || 0).map((t) => ({
    number: t.number, lap: t.lap, time: t.time, diff: t.time === null || t.time === best ? null : t.time - best,
    vmax: Math.max(...t.car.map((r) => r.speed)), full: share(t.car, (r) => r.throttle >= 99), brake: share(t.car, (r) => r.brake > 0),
  }));
}

function buildPanels(view, traces) {
  const style = (t) => ({ name: `${t.driver.acronym}, volta ${t.lap}`, color: t.driver.color, dash: t.driver.dash, width: 2 });
  const values = (key) => traces.flatMap((t) => t.car.map((r) => r[key])).filter((v) => v !== null && v !== undefined);
  const panel = (key, title, height, extra) => ({ title, height, ...extra, series: traces.map((t) => ({ ...style(t),
    step: ["n_gear", "drs_open", "brake"].includes(key), x: t.car.map((r) => r.distance), y: t.car.map((r) => r[key] ?? null) })) });

  if (view === "pedais") {
    const percent = { area: true, domain: [-4, 104], ticks: [0, 50, 100] };
    return [panel("throttle", "Acelerador (%)", 200, percent), panel("brake", "Freio (%)", 120, percent)];
  }
  if (view === "motor") {
    const rpm = values("rpm");
    const domain = rpm.length ? [Math.min(...rpm), Math.max(...rpm)] : [0, 1];
    const out = [panel("n_gear", "Marcha", 200, { domain: [0, 8.4], ticks: [2, 4, 6, 8] }),
      panel("rpm", "Rotação (RPM)", 200, { domain, ticks: niceTicks(...domain, 5), fmt: (v) => v.toLocaleString("pt-BR") })];
    // sem uso de DRS a faixa ficaria vazia
    if (values("drs_open").some(Boolean)) out.push(panel("drs_open", "DRS aberto", 50, { domain: [-0.15, 1.15], ticks: [0, 1], fmt: (v) => (v ? "sim" : "não") }));
    return out;
  }
  const speed = values("speed");
  const range = [Math.min(...speed) - 10, Math.max(...speed) + 10];
  const out = [panel("speed", "Velocidade (km/h)", 300, { domain: range, ticks: niceTicks(...range) })];
  if (traces.length > 1) {
    const series = traces.slice(1).map((t) => {
      const d = deltaTime(traces[0].car, t.car);
      return { ...style(t), x: d.distance, y: d.delta, tip: (v) => `${signed(3)(v)} s` };
    });
    const all = series.flatMap((s) => s.y);
    const [lo, hi] = [Math.min(0, ...all), Math.max(0, ...all)];
    const pad = (hi - lo) * 0.1 || 0.1;
    const domain = [lo - pad, hi + pad];
    const ticks = niceTicks(...domain, 4);
    const digits = ticks.length > 1 && ticks[1] - ticks[0] < 0.1 ? 2 : ticks.length > 1 && ticks[1] - ticks[0] < 1 ? 1 : 0;
    out.push({ title: `Diferença para ${traces[0].driver.acronym} (s)`, height: 150, series, domain, ticks, zero: true, area: true,
      fmt: (v) => (v === 0 ? "0" : signed(digits)(v)) });
  }
  return out;
}

const distance = (v) => Math.round(v).toLocaleString("pt-BR");

function Channels({ view, traces }) {
  const panels = useMemo(() => buildPanels(view, traces), [view, traces]);
  const ref = traces[0].driver.acronym;
  const [title, how] = {
    pedais: ["Acelerador e freio", "Onde cada piloto tira o pé e onde freia."],
    motor: ["Marcha e rotação", "Trocas de marcha e giro do motor ao longo da volta."],
    velocidade: ["Velocidade ao longo da volta", traces.length > 1
      ? `Embaixo, o tempo ganho ou perdido em relação a ${ref}: acima de zero, mais lento que ${ref}.`
      : "Adicione outro piloto para comparar o tempo."],
  }[view];
  return (
    <>
      <Heading title={title} how={how} />
      <LineChart label={panels.map((p) => p.title.toLowerCase()).join(" e ")} panels={panels} xTitle="Distância (m)" minZoom={100} reach={60}
        xDomain={[0, Math.max(...traces.map((t) => t.car.at(-1).distance))]} xTip={(v) => `${distance(v)} m`} xFmt={distance} />
    </>
  );
}

function Track({ traces, fetchWindow }) {
  const dark = useDark();
  const [number, setNumber] = useState(traces[0].number);
  const [channel, setChannel] = useState("speed");
  const t = traces.find((x) => x.number === number) ?? traces[0];
  return (
    <>
      <Heading title="Mapa da pista" how={`Quanto mais ${dark ? "claro" : "escuro"} o traçado, maior o valor.`} />
      <div className="fields">
        <Select label="Piloto" value={t.number} onChange={(v) => setNumber(Number(v))} items={traces.map((x) => [x.number, x.driver.acronym])} />
        <Select label="Cor por" value={channel} onChange={setChannel} items={Object.entries(CHANNELS)} />
      </div>
      <Loaded load={async () => mergeLocation(t.car, await fetchWindow("location", t))} deps={[t.number, t.lap]}>
        {(points) => (points.length < 2 ? <Info>Sem dados de localização para essa volta.</Info>
          : <TrackMap title={CHANNELS[channel]} label={`Traçado colorido por ${CHANNELS[channel].toLowerCase()}`}
            points={points.map((p) => ({ x: p.x, y: p.y, value: p[channel] ?? 0, tip: tipOf(`${p.speed} km/h`, [["Marcha", p.n_gear], ["Acelerador", `${p.throttle}%`], ["Freio", p.brake > 0 ? "sim" : "não"]]) }))} />)}
      </Loaded>
    </>
  );
}

function Comparison({ ctx, laps, picks, view, tabs }) {
  const fetchWindow = async (endpoint, p) => {
    const w = lapWindow(laps, p.number, p.lap);
    if (!w) return [];
    const iso = (ms) => new Date(ms).toISOString().replace("Z", "+00:00");
    return get(endpoint, { session_key: ctx.session.session_key, driver_number: p.number },
      { ttl: ctx.ttl, filters: [["date", ">=", iso(w.start)], ["date", "<=", iso(w.end)]] });
  };
  const { data: loaded, error, pending, retry } = useLoad(async () => (await Promise.all(picks.map(async (p) => ({
    ...p, car: addDistance(await fetchWindow("car_data", p)),
    time: laps.find((l) => l.driver_number === p.number && l.lap_number === p.lap)?.lap_duration ?? null,
  })))).filter((t) => t.car.length), [picks.map((p) => `${p.number}:${p.lap}`).join()]);
  // o piloto entra aqui, e não junto com os dados, para a cor acompanhar o modo claro ou escuro
  const traces = useMemo(() => loaded?.map((t) => ({ ...t, driver: ctx.drivers.get(t.number) })), [loaded, ctx.drivers]);

  if (error) return <ErrorBox error={error} retry={retry} />;
  if (!traces) return <Loading />;
  if (!traces.length) return <Info>Sem dados de telemetria para essas voltas.</Info>;
  return (<>
    {pending && <WaitNotice />}
    {/* enquanto a nova volta carrega, a anterior continua na tela, mais apagada */}
    <div className="reveal" data-pending={pending} aria-busy={pending}>
      <Tower ctx={ctx} rows={summaryRows(traces)} cols={SUMMARY} label="Resumo das voltas comparadas" posLabel="Nº" ranked />
      <Note className="wide-only">Aceleração total e freando: parte da volta com acelerador a 100% e com o freio acionado. Velocidade em km/h.</Note>
      {tabs}
      <div key={view} className="reveal">
        {view === "mapa" ? <Track traces={traces} fetchWindow={fetchWindow} />
          : view === "replay" ? <Replay key={traces.map((t) => `${t.number}:${t.lap}`).join()} ctx={ctx} laps={laps} traces={traces} fetchWindow={fetchWindow} />
            : <Channels view={view} traces={traces} />}
      </div>
    </div>
  </>);
}

export default function Telemetry({ ctx, view, tabs }) {
  return (
    <Loaded load={() => loadAll(ctx, ["laps"])} deps={[]}>
      {([laps]) => {
        const state = readPicks(ctx, laps);
        if (!state.picks.length) return <Info>Sem voltas para analisar.</Info>;
        return <><Slots ctx={ctx} laps={laps} {...state} /><Comparison ctx={ctx} laps={laps} picks={state.picks} view={view} tabs={tabs} /></>;
      }}
    </Loaded>
  );
}
