import CountUp from "../components/react-bits/CountUp.jsx";
import Showroom from "../components/Showroom.jsx";
import Tower from "../components/Tower.jsx";
import { Heading, Info, Loaded, Note, Tyre } from "../components/ui.jsx";
import { formatLaptime, isNum, stintsTable, toSeconds } from "../lib/data.js";
import { plural, tyreName } from "../lib/format.js";
import { loadClassification } from "../session.js";

const gapCell = (r) => (r.status ? <span className="out">{r.status}</span> : r.gap);
// quem está voltas atrás ou fora vem depois de todos os gaps em segundos
const gapOrder = (r) => (r.status ? 1e6 : r.gap === "Líder" ? 0 : toSeconds(r.gap) ?? 1e5 + (parseInt(r.gap.slice(1), 10) || 0));
const COLS = [
  { key: "team", label: "Equipe", width: "minmax(7.5rem, 1fr)", left: true, end: true },
  { key: "gap", label: "Gap", width: "5rem", render: gapCell, sort: gapOrder },
  { key: "laps", label: "Voltas", width: "3.4rem", desc: true, end: true },
  { key: "best", label: "Melhor volta", width: "5.8rem", fmt: formatLaptime, best: "min" },
  { key: "tyre", label: "Pneu", width: "2.6rem", left: true, sort: (r) => r.tyre, render: (r) => <Tyre compound={r.tyre} /> },
  { key: "pits", label: "Pits", width: "2.2rem" },
];
const INTERVAL = { key: "interval", label: "Intervalo", width: "5rem", sort: false };

function FollowCard({ driver, row, stints }) {
  const used = stints.filter((s) => s.number === driver.number).sort((a, b) => a.order - b.order);
  return (
    <div className="card" style={{ "--team": driver.teamColor }}>
      <span className="p">{isNum(row.position) ? `P${row.position}` : "—"}</span>
      <span className="n">{driver.acronym}</span>
      <span className="g">{row.status ? <span className="bad">{row.status}</span> : row.gap}</span>
      <small>{[row.tyre && tyreName(row.tyre.toUpperCase()), row.pits !== null && plural(row.pits, "parada", "paradas"),
        row.best && `melhor ${formatLaptime(row.best)}`].filter(Boolean).join(" · ")}</small>
      {used.length > 0 && <small>Pneus: {used.map((s) => `${tyreName(s.compound)} ${s.start}–${s.end}`).join(" → ")}</small>}
    </div>
  );
}

export default function Overview({ ctx }) {
  return (
    <Loaded load={() => loadClassification(ctx)} deps={[]}>
      {({ laps, stints, table }) => {
        const rows = table.map((r) => ({ ...r, pos: r.position, team: ctx.drivers.get(r.number).team }));
        const last = laps.reduce((m, l) => Math.max(m, l.lap_number), 0);
        const quickest = table.filter((r) => r.best !== null).reduce((a, b) => (!a || b.best < a.best ? b : a), null);
        const live = table.some((r) => r.interval !== null);
        const all = stintsTable(stints, laps);
        return (
          <>
          <Showroom ctx={ctx} rows={table} />
          <div className="split home">
            <section>
              <Heading title="Resultado" />
              <Tower ctx={ctx} rows={rows} cols={live ? [...COLS.slice(0, 2), INTERVAL, ...COLS.slice(2)] : COLS} label="Resultado" minWidth={live ? "48.9rem" : "43rem"} />
              <Note>Faixa vermelha: pilotos em destaque. Roxo: volta mais rápida da sessão. Pneu: o atual (S macio, M médio,
                H duro, I intermediário, W chuva). Clique no título de uma coluna para ordenar.</Note>
              {!ctx.result.length && <Note>Ainda sem resultado oficial: vale a posição mais recente transmitida.</Note>}
            </section>
            <section>
              {last > 0 && (
                <div className="state">
                  <div><span>Volta</span><b><CountUp to={last} duration={0.6} trigger="load" /></b>
                    <em>{ctx.live ? "em andamento" : "última registrada"}</em></div>
                  {quickest && <div><span>Volta mais rápida</span><b>{formatLaptime(quickest.best)}</b>
                    <em>{ctx.drivers.get(quickest.number).acronym}</em></div>}
                </div>
              )}
              <Heading title="Pilotos em destaque" />
              {ctx.selected.length ? <div className="follow">{ctx.selected.map((n) => (
                <FollowCard key={n} driver={ctx.drivers.get(n)} row={table.find((r) => r.number === n)} stints={all} />
              ))}</div> : <Info>Escolha pilotos no topo da página para vê-los aqui.</Info>}
            </section>
          </div>
          </>
        );
      }}
    </Loaded>
  );
}
