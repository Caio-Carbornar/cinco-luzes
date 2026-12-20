import { BarRows } from "../components/charts.jsx";
import CountUp from "../components/react-bits/CountUp.jsx";
import Tower from "../components/Tower.jsx";
import { Heading, Info, Loaded, Note, tipOf } from "../components/ui.jsx";
import { isNum } from "../lib/data.js";
import { formatPoints } from "../lib/format.js";
import { loadAll } from "../session.js";

const COLS = [
  { key: "points", label: "Pontos", width: "3.8rem", fmt: formatPoints, desc: true },
  { key: "won", label: "Na corrida", width: "5.2rem", fmt: (v) => `${v > 0 ? "+" : ""}${formatPoints(v)}`, desc: true },
  { key: "move", label: "Posições", width: "4.6rem", desc: true, sort: (r) => r.move ?? 0,
    render: (r) => (r.move ? <span className={r.move > 0 ? "up" : "down"}>{r.move > 0 ? "▲" : "▼"} {Math.abs(r.move)}</span> : "—") },
];
const byPosition = (a, b) => (a.position_current ?? 999) - (b.position_current ?? 999);

export default function Championship({ ctx }) {
  if (!ctx.isRace) return <Info>O campeonato só muda em corridas e sprints. Escolha uma delas em “Sessão”.</Info>;
  return (
    <Loaded load={() => loadAll(ctx, ["championship_drivers", "championship_teams"])} deps={[]}>
      {([drivers, teams]) => {
        if (!drivers.length) return <Info>Ainda não há dados de campeonato para essa corrida.</Info>;
        const rows = [...drivers].sort(byPosition).map((r) => ({
          number: r.driver_number, pos: r.position_current, points: r.points_current,
          won: (r.points_current ?? 0) - (r.points_start ?? 0) || null,
          move: isNum(r.position_start) && isNum(r.position_current) ? r.position_start - r.position_current : null,
        }));
        const colors = new Map([...ctx.drivers.values()].map((d) => [d.team, d.teamColor]));
        const top = Math.max(...teams.map((t) => t.points_current ?? 0), 1);
        return (
          <div className="split">
            <section>
              <Heading title="Pilotos" />
              <Tower ctx={ctx} rows={rows} cols={COLS} label="Campeonato de pilotos" />
              <Note>Na corrida: pontos somados nesta etapa. Posições: lugares ganhos ou perdidos no campeonato.</Note>
            </section>
            {teams.length > 0 && (
              <section>
                <Heading title="Construtores" />
                <BarRows rows={[...teams].sort(byPosition).map((t) => {
                  const points = t.points_current ?? 0;
                  return { name: t.team_name, value: points, color: colors.get(t.team_name) ?? "#888888",
                    show: <CountUp to={points} duration={0.6} trigger="load" />,
                    tip: tipOf(t.team_name, [["Pontos", formatPoints(points)], ["Na corrida", `+${formatPoints(points - (t.points_start ?? 0))}`],
                      ["Atrás do líder", points === top ? "—" : formatPoints(top - points)]]) };
                })} />
              </section>
            )}
          </div>
        );
      }}
    </Loaded>
  );
}
