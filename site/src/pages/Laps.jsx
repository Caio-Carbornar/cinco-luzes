import { useState } from "react";
import { BoxChart, DotRows } from "../components/charts.jsx";
import LineChart from "../components/LineChart.jsx";
import Tower from "../components/Tower.jsx";
import { Heading, Info, Loaded, Note, tipOf } from "../components/ui.jsx";
import { formatLaptime, isNum, representativeLaps, sectorBests } from "../lib/data.js";
import { laptimeTicks } from "../lib/format.js";
import { loadAll } from "../session.js";

export const views = () => [["ritmo", "Ritmo"], ["consistencia", "Consistência"], ["velocidade", "Velocidade e setores"]];

let remembered = true; // vale para as duas vistas que usam o filtro

function Times({ ctx, laps, pace }) {
  const [clean, setClean] = useState(remembered);
  const numbers = ctx.selected.length ? ctx.selected : [...ctx.drivers.keys()].slice(0, 5);
  const base = clean ? representativeLaps(laps) : laps.filter((l) => isNum(l.lap_duration));
  const groups = numbers.map((n) => ({ driver: ctx.drivers.get(n),
    own: base.filter((l) => l.driver_number === n).sort((a, b) => a.lap_number - b.lap_number) })).filter((g) => g.own.length);
  const all = groups.flatMap((g) => g.own);
  return (
    <>
      <label className="toggle">
        <input type="checkbox" role="switch" checked={clean} onChange={(e) => { remembered = e.target.checked; setClean(remembered); }} />
        <span />Esconder voltas lentas (saída do box, safety car)
      </label>
      {!groups.length ? <Info>Sem voltas com tempo para esses pilotos.</Info>
        : pace ? <PaceChart key={`${numbers}${clean}`} groups={groups} all={all} />
          : <BoxChart label="Distribuição dos tempos de volta por piloto" groups={groups.map(({ driver: d, own }) => ({
            name: d.acronym, color: d.color,
            points: own.map((l) => ({ value: l.lap_duration, tip: tipOf(d.acronym, [[`Volta ${l.lap_number}`, formatLaptime(l.lap_duration)]]) })),
          }))} />}
    </>
  );
}

function PaceChart({ groups, all }) {
  const times = all.map((l) => l.lap_duration);
  const pad = (Math.max(...times) - Math.min(...times)) * 0.04 || 0.5;
  const domain = [Math.min(...times) - pad, Math.max(...times) + pad];
  const { ticks, fmt } = laptimeTicks(...domain);
  const at = all.map((l) => l.lap_number);
  const start = Math.min(...at);
  return <LineChart label="tempo de volta por piloto" xTitle="Volta" xTip={(v) => `Volta ${v}`} xFmt={(v) => String(Math.round(v))} reach={0.5} ranked
    xDomain={[start, Math.max(...at, start + 1)]}
    panels={[{ height: 420, domain, ticks, fmt, series: groups.map(({ driver: d, own }) => ({ name: d.acronym, color: d.color, dash: d.dash, curve: "monotone",
      x: own.map((l) => l.lap_number), y: own.map((l) => l.lap_duration), tip: formatLaptime })) }]} />;
}

function Speed({ ctx, laps }) {
  const rows = sectorBests(laps, ctx.drivers).filter((r) => r.trap !== null).sort((a, b) => b.trap - a.trap);
  if (!rows.length) return <Info>Sem dados de velocidade.</Info>;
  return <DotRows unit="km/h" rows={rows.map((r) => {
    const d = ctx.drivers.get(r.number);
    const on = ctx.selected.includes(r.number);
    return { name: d.acronym, value: r.trap, on, color: on ? d.color : "var(--off)" };
  })} />;
}

const time = (key, label, width) => ({ key, label, width, fmt: formatLaptime, best: "min" });
const speed = (key, label, width) => ({ key, label, width, best: "max", desc: true });
const SECTORS = [time("best", "Melhor volta", "5.8rem"), time("ideal", "Volta ideal", "5.4rem"), time("s1", "Setor 1", "4rem"),
  time("s2", "Setor 2", "4rem"), time("s3", "Setor 3", "4rem"), speed("i1", "Vel. setor 1", "5.4rem"), speed("i2", "Vel. setor 2", "5.4rem"),
  speed("trap", "Vel. máxima", "5.6rem")];

function Sectors({ ctx, laps }) {
  const rows = sectorBests(laps, ctx.drivers).sort((a, b) => (a.best ?? Infinity) - (b.best ?? Infinity) || 0);
  if (!rows.length) return <Info>Sem tempos de setor.</Info>;
  return (
    <>
      <Tower ctx={ctx} rows={rows} cols={SECTORS.filter((c) => rows.some((r) => r[c.key] !== null))} label="Melhores setores"
        posLabel="Nº" ranked minWidth="58rem" />
      <Note>Roxo: melhor marca da sessão. Volta ideal: soma dos três melhores setores do piloto. Velocidades em km/h: no fim dos setores 1 e 2 e no ponto de medição da velocidade máxima (speed trap).</Note>
    </>
  );
}

const HEADS = {
  ritmo: ["Tempo de volta", "Quanto mais baixa a linha, mais rápida a volta."],
  consistencia: ["Consistência", "Cada ponto é uma volta. Caixa mais curta: ritmo mais regular. O traço no meio é a volta típica (mediana)."],
  velocidade: ["Velocidade máxima", "Maior velocidade de cada piloto no ponto de medição da pista (speed trap), em km/h. Em cor, os pilotos em destaque."],
};

export default function Laps({ ctx, view }) {
  const [title, how] = HEADS[view];
  return (
    <>
      <Heading title={title} how={how} />
      <Loaded load={() => loadAll(ctx, ["laps"])} deps={[]}>
        {([laps]) => {
          if (!laps.length) return <Info>Sem voltas registradas.</Info>;
          if (view === "velocidade") return (
            <>
              <Speed ctx={ctx} laps={laps} />
              <section className="below wide">
                <Heading title="Melhores setores" how="Clique no título de uma coluna para ordenar." />
                <Sectors ctx={ctx} laps={laps} />
              </section>
            </>
          );
          return <Times ctx={ctx} laps={laps} pace={view === "ritmo"} />;
        }}
      </Loaded>
    </>
  );
}
