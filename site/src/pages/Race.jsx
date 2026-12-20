import { StintBars } from "../components/charts.jsx";
import LineChart from "../components/LineChart.jsx";
import Tower from "../components/Tower.jsx";
import { Heading, Info, Loaded, Note, tipOf } from "../components/ui.jsx";
import { COMPOUND_COLORS, gapsByLap, groupBy, isNum, positionsByLap, stintsTable } from "../lib/data.js";
import { niceTicks, plural, signed, tyreName } from "../lib/format.js";
import { loadAll, loadClassification } from "../session.js";
import Radio from "./Radio.jsx";

const MUTED = "var(--muted)";
const lapTip = (v) => `Volta ${v}`;
const lapFmt = (v) => String(Math.round(v));

export const views = (ctx) => [["posicoes", "Posições"], ...(ctx.isRace ? [["diferenca", "Diferença para o líder"]] : []),
  ["pneus", "Pneus e paradas"], ["radio", "Rádio e direção"]];

function positionsChart(ctx, rows) {
  const laps = rows.map((r) => r.lap);
  const [start, end] = [Math.min(...laps), Math.max(...laps)];
  const worst = Math.max(...rows.map((r) => r.value));
  const labels = new Map();
  const on = (n) => ctx.selected.includes(n);
  // o cinza vai primeiro para os pilotos em destaque ficarem por cima
  const series = [...groupBy(rows, "number")].sort((a, b) => on(a[0]) - on(b[0])).map(([n, own]) => {
    const d = ctx.drivers.get(n);
    const last = own.at(-1);
    const finished = last.lap >= end - 4; // tolera quem terminou voltas atrás
    if (on(n) || finished) {
      const x = finished ? end : last.lap;
      const key = `${x}|${last.value}`; // dois pilotos na mesma posição dividem o rótulo
      if (!labels.has(key)) labels.set(key, { x, y: last.value, parts: [] });
      labels.get(key).parts.push({ text: d?.acronym ?? String(n), strong: on(n) });
    }
    return { name: d?.acronym ?? String(n), color: on(n) ? d.color : MUTED, accent: d?.color, dash: on(n) && d.dash, width: on(n) ? 3 : 1.2,
      curve: "bump", muted: !on(n), x: own.map((r) => r.lap), y: own.map((r) => r.value), tip: (v) => `P${v}` };
  });
  const ticks = [1];
  for (let p = 5; p <= worst; p += 5) ticks.push(p);
  return { xDomain: [start, Math.max(end, start + 1)], endLabels: [...labels.values()],
    panels: [{ height: 500, series, domain: [0.5, worst + 0.5], ticks, reverse: true, grid: false }] };
}

function Positions({ ctx }) {
  return (
    <>
      <Heading title="Posição volta a volta" how="Em cor, os pilotos em destaque. Em cinza, o resto do grid: passe o mouse por uma linha para ver de quem é." />
      <Loaded load={() => loadAll(ctx, ["laps", "position", ...(ctx.isRace ? ["overtakes"] : [])])} deps={[]}>
        {([laps, positions, overtakes = []]) => {
          const rows = positionsByLap(laps, positions);
          const passes = countPasses(overtakes);
          return (
            <>
              {rows.length ? <LineChart key={ctx.selected.join()} {...positionsChart(ctx, rows)} label="posição de cada piloto ao fim de cada volta"
                legend={false} ranked xTitle="Volta" xTip={lapTip} xFmt={lapFmt} padLeft={34} padRight={78} />
                : <Info>Sem dados de posição por volta.</Info>}
              {passes.length > 0 && <section className="below"><Heading title="Ultrapassagens" />
                <Tower ctx={ctx} rows={passes} cols={PASS_COLS} label="Ultrapassagens" posLabel="Nº" ranked /></section>}
            </>
          );
        }}
      </Loaded>
    </>
  );
}

function Gap({ ctx }) {
  return (
    <>
      <Heading title="Diferença para o líder" how="Segundos atrás do líder ao fim de cada volta. Quanto mais baixo, mais longe da liderança." />
      <Loaded load={() => loadAll(ctx, ["laps", "intervals"])} deps={[]}>
        {([laps, intervals]) => {
          const rows = gapsByLap(laps, intervals).filter((r) => !ctx.selected.length || ctx.selected.includes(r.number));
          const values = rows.map((r) => r.value).filter(isNum);
          if (!values.length) return <Info>Sem dados de diferença para esses pilotos.</Info>;
          const top = Math.max(...values, 1) * 1.04;
          const at = rows.map((r) => r.lap);
          const series = [...groupBy(rows, "number")].map(([n, own]) => {
            const d = ctx.drivers.get(n);
            return { name: d?.acronym ?? String(n), color: d?.color ?? "#888", dash: d?.dash, curve: "monotone", x: own.map((r) => r.lap),
              y: own.map((r) => r.value), tip: (v) => `+${v.toFixed(1)} s` };
          });
          return <LineChart key={ctx.selected.join()} label="segundos atrás do líder por volta" ranked xTitle="Volta" xTip={lapTip} xFmt={lapFmt}
            xDomain={[Math.min(...at), Math.max(...at, 2)]}
            panels={[{ height: 400, series, domain: [-top * 0.02, top], ticks: niceTicks(0, top), reverse: true, fmt: (v) => `${v} s` }]} />;
        }}
      </Loaded>
    </>
  );
}

const barColor = (c) => (c === "HARD" ? "#BEBEBE" : COMPOUND_COLORS[c] ?? "#888888");

function Tyres({ ctx }) {
  return (
    <>
      <Heading title="Estratégia de pneus" how="Cada barra é um jogo de pneus e o número é quantas voltas ele durou. Pilotos na ordem do resultado." />
      <Loaded load={() => loadClassification(ctx)} deps={[]}>
        {({ laps, stints, pits, table }) => {
          const all = stintsTable(stints, laps);
          if (!all.length) return <><Info>Sem dados de pneus.</Info><Stops ctx={ctx} pits={pits} /></>;
          const rows = table.map((r) => {
            const name = ctx.drivers.get(r.number).acronym;
            return { name, on: ctx.selected.includes(r.number), segments: all.filter((s) => s.number === r.number)
              .sort((a, b) => a.order - b.order).map((s) => ({ start: s.start - 1, length: s.laps, kind: s.compound, color: barColor(s.compound),
                inverse: s.compound === "SOFT" || s.compound === "WET",
                tip: tipOf(`${name}, ${tyreName(s.compound).toLowerCase()}`, [["Voltas", `${s.start} a ${s.end}`], ["Duração", plural(s.laps, "volta", "voltas")],
                  ...(s.age ? [["Uso no início", plural(s.age, "volta", "voltas")]] : [])]),
                text: `${name}: ${tyreName(s.compound).toLowerCase()}, voltas ${s.start} a ${s.end}`
                  + (s.age ? ` (pneu com ${plural(s.age, "volta", "voltas")} no início)` : "") })) };
          }).filter((r) => r.segments.length);
          return (
            <>
              <StintBars rows={rows} total={Math.max(...all.map((s) => s.end))} unit="Volta"
                kinds={Object.keys(COMPOUND_COLORS).filter((c) => all.some((s) => s.compound === c)).map((c) => ({ key: c, label: tyreName(c), color: barColor(c) }))} />
              <Stops ctx={ctx} pits={pits} />
            </>
          );
        }}
      </Loaded>
    </>
  );
}

const STOP_COLS = [
  { key: "stop", label: "Parado (s)", width: "5.6rem", fmt: (v) => v.toFixed(1), best: "min" },
  { key: "lane", label: "Nos boxes (s)", width: "6.2rem", fmt: (v) => v.toFixed(1), best: "min" },
];
const PASS_COLS = [
  { key: "made", label: "Fez", width: "2.8rem", desc: true },
  { key: "lost", label: "Sofreu", width: "3.6rem", desc: true },
  { key: "net", label: "Saldo", width: "3.2rem", fmt: signed(0), desc: true },
];

function countPasses(overtakes) {
  const count = new Map();
  const bump = (number, key) => {
    if (!count.has(number)) count.set(number, { number, made: 0, lost: 0 });
    count.get(number)[key] += 1;
  };
  for (const o of overtakes) { bump(o.overtaking_driver_number, "made"); bump(o.overtaken_driver_number, "lost"); }
  return [...count.values()].map((r) => ({ ...r, net: r.made - r.lost })).sort((a, b) => b.made - a.made || a.lost - b.lost);
}

function Stops({ ctx, pits }) {
  const stops = pits.map((p, i) => ({ id: `${p.driver_number}-${p.lap_number}-${i}`, number: p.driver_number, pos: p.lap_number,
    stop: p.stop_duration ?? null, lane: p.lane_duration ?? p.pit_duration ?? null })).sort((a, b) => a.pos - b.pos || a.number - b.number);
  return (
    <section className="below">
      <Heading title="Pit stops" />
      {stops.length ? <><Tower ctx={ctx} rows={stops} label="Pit stops" posLabel="Volta"
        cols={STOP_COLS.filter((c) => stops.some((s) => s[c.key] !== null))} />
      <Note>Parado: tempo com o carro imóvel. Nos boxes: da entrada à saída do pit lane. Roxo: menor tempo da sessão. Clique no título de uma coluna para ordenar.</Note></>
        : <Info>Nenhum pit stop registrado.</Info>}
    </section>
  );
}

const VIEWS = { posicoes: Positions, diferenca: Gap, pneus: Tyres, radio: Radio };
export default function Race({ ctx, view }) {
  const View = VIEWS[view];
  return <View ctx={ctx} />;
}
