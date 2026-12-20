import { useMemo, useState } from "react";
import { r1 } from "../lib/curves.js";
import { formatLaptime, quantile } from "../lib/data.js";
import { laptimeTicks, niceTicks } from "../lib/format.js";
import { useDark } from "../theme.jsx";
import { useWidth } from "./LineChart.jsx";
import { tipOf } from "./ui.jsx";

/** Distribuição por piloto. groups: [{ name, color, points: [{ value, tip }] }] */
export function BoxChart({ groups, label, height = 420 }) {
  const [ref, width] = useWidth();
  const all = groups.flatMap((g) => g.points.map((p) => p.value));
  const pad = (Math.max(...all) - Math.min(...all)) * 0.05 || 0.5;
  const [lo, hi] = [Math.min(...all) - pad, Math.max(...all) + pad];
  const { ticks, fmt } = laptimeTicks(lo, hi);
  const left = 48;
  const top = 10;
  const bottom = top + height;
  const Y = (v) => r1(bottom - ((v - lo) / (hi - lo)) * height);
  const col = (width - left - 10) / groups.length;
  const half = Math.min(col * 0.3, 60);
  const stats = groups.map((g) => {
    const v = g.points.map((p) => p.value).sort((a, b) => a - b);
    const [q1, q2, q3] = [0.25, 0.5, 0.75].map((q) => quantile(v, q));
    const spread = (q3 - q1) * 1.5;
    return { q1, q2, q3, best: v[0], low: v.find((x) => x >= q1 - spread), high: v.filter((x) => x <= q3 + spread).at(-1), n: v.length };
  });

  return (
    <div className="chart">
      <ul className="sr">{groups.map((g, i) => (
        <li key={g.name}>{g.name}: mediana {formatLaptime(stats[i].q2)}, melhor {formatLaptime(stats[i].best)}, {stats[i].n} voltas</li>))}</ul>
      <div ref={ref} className="plot still" style={{ height: bottom + 46 }}>
        {width > 0 && (
          <svg width={width} height={bottom + 46} role="img" aria-label={label} className="boxes">
            {ticks.map((t) => (
              <g key={t}><line className="grid" x1={left} x2={width - 10} y1={Y(t)} y2={Y(t)} />
                <text className="tick" x={left - 8} y={Y(t) + 4} textAnchor="end">{fmt(t)}</text></g>
            ))}
            <line className="base" x1={left} x2={width - 10} y1={bottom} y2={bottom} />
            {groups.map((g, i) => {
              const c = r1(left + col * (i + 0.5));
              const { q1, q2, q3, low, high, best, n } = stats[i];
              return (
                <g key={g.name} className="box-group">
                  <rect className="band" x={r1(left + col * i)} y={top} width={r1(col)} height={height} rx="6" data-tip-color={g.color}
                    data-tip={tipOf(g.name, [["Mediana", formatLaptime(q2)], ["Metade das voltas", `${formatLaptime(q1)} a ${formatLaptime(q3)}`], ["Melhor", formatLaptime(best)], ["Voltas", n]])} />
                  <g fill="none" stroke={g.color} strokeWidth="2" strokeLinecap="round" pointerEvents="none">
                    <path d={`M${c} ${Y(q3)}V${Y(high)}M${c} ${Y(q1)}V${Y(low)}M${c - 8} ${Y(high)}h16M${c - 8} ${Y(low)}h16`} />
                    <rect x={r1(c - half)} y={Y(q3)} width={r1(half * 2)} height={Math.max(1, Y(q1) - Y(q3))} rx={Math.min(6, (Y(q1) - Y(q3)) / 2)} fill={g.color} fillOpacity=".14" />
                  </g>
                  {g.points.map((p, k) => (
                    // o espalhamento é fixo: o ponto não muda de lugar ao redesenhar
                    <circle key={k} className="dot" cx={r1(c + (((k * 0.618034) % 1) - 0.5) * half)} cy={Y(p.value)} r="4" fill={g.color} data-tip={p.tip} data-tip-color={g.color} />
                  ))}
                  <path className="median" d={`M${r1(c - half + 2)} ${Y(q2)}H${r1(c + half - 2)}`} stroke={g.color} />
                  <text className="end strong" x={c} y={bottom + 22} textAnchor="middle">{g.name}</text>
                  {col >= 58 && <text className="tick" x={c} y={bottom + 39} textAnchor="middle">{formatLaptime(q2)}</text>}
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}

/** Linhas verticais atrás das fileiras. at: posições em % */
const Guides = ({ at }) => <div className="guides" aria-hidden="true"><div>{at.map((x) => <i key={x} style={{ left: `${x}%` }} />)}</div></div>;

/**
 * Barras horizontais de trechos.
 * rows: [{ name, on, segments: [{ start, length, kind, color, inverse, text, tip }] }]
 * kinds: [{ key, label, color }], na legenda; passar por um deles realça os trechos dele.
 */
export function StintBars({ rows, kinds, total, unit }) {
  const [over, setOver] = useState(null);
  const [pinned, setPinned] = useState(null);
  const active = over ?? pinned;
  const ticks = niceTicks(0, total).filter((t) => t > 0);
  const at = (t) => (t / total) * 100;
  return (
    <>
      <div className="legend">{kinds.map((k) => (
        <button key={k.key} type="button" className="key press" aria-pressed={pinned === k.key} data-dim={active !== null && active !== k.key} title={`Realçar ${k.label.toLowerCase()}`}
          onClick={() => setPinned(pinned === k.key ? null : k.key)} onPointerEnter={(e) => e.pointerType === "mouse" && setOver(k.key)} onPointerLeave={() => setOver(null)}>
          <i className="box" style={{ "--c": k.color }} />{k.label}
        </button>))}</div>
      <div className="hrows">
        <Guides at={ticks.map(at)} />
        {rows.map((r) => (
          <div key={r.name} className={`hrow${r.on ? " on" : ""}`}>
            <span>{r.name}</span>
            <div className="lane grow">
              {r.segments.map((s) => (
                <span key={s.start} className={`seg${s.inverse ? " inv" : ""}`} role="img" aria-label={s.text} data-tip={s.tip} data-tip-color={s.color}
                  data-dim={active !== null && active !== s.kind} style={{ left: `${at(s.start)}%`, width: `${at(s.length)}%`, "--c": s.color }}>
                  {s.length >= 4 ? s.length : ""}
                </span>
              ))}
            </div>
          </div>
        ))}
        <div className="hrow axis" aria-hidden="true">
          <span>{unit}</span>
          <div className="lane">{ticks.map((t) => <span key={t} style={{ left: `${at(t)}%` }}>{t}</span>)}</div>
        </div>
      </div>
    </>
  );
}

/** Um ponto por linha, na posição do valor (o eixo não começa em zero). rows: [{ name, value, color, on }] */
export function DotRows({ rows, unit }) {
  const values = rows.map((r) => r.value);
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  const at = (v) => (hi > lo ? 4 + ((v - lo) / (hi - lo)) * 84 : 50);
  const ticks = hi > lo ? niceTicks(lo, hi) : [];
  return (
    <div className="hrows dots">
      <Guides at={ticks.map(at)} />
      {rows.map((r) => {
        const left = `${at(r.value)}%`;
        return (
          <div key={r.name} className={`hrow${r.on ? " on" : ""}`} data-tip-color={r.color}
            data-tip={tipOf(r.name, [["Máxima", `${r.value} ${unit}`], ["Para o mais rápido", r.value === hi ? "—" : `${r.value - hi} ${unit}`]])}>
            <span>{r.name}</span>
            <div className="lane"><i className="pin" style={{ left, "--c": r.color }} /><em style={{ left }}>{r.value}</em></div>
          </div>
        );
      })}
      {ticks.length > 0 && (
        <div className="hrow axis" aria-hidden="true">
          <span>{unit}</span>
          <div className="lane">{ticks.map((t) => <span key={t} style={{ left: `${at(t)}%` }}>{t}</span>)}</div>
        </div>
      )}
    </div>
  );
}

/** Barras a partir de zero, com o nome e o valor em cima. rows: [{ name, value, show, color, tip }] */
export function BarRows({ rows }) {
  const top = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ol className="bars">{rows.map((r) => (
      <li key={r.name} data-tip={r.tip} data-tip-color={r.color}>
        <span>{r.name}</span><b>{r.show}</b>
        <div><i style={{ width: `${(r.value / top) * 100}%`, "--c": r.color }} /></div>
      </li>
    ))}</ol>
  );
}

// o valor alto é sempre o que mais se destaca do fundo
const RAMP = [[169, 203, 243], [42, 120, 214], [11, 42, 85]];
const RAMP_DARK = [[28, 70, 125], [57, 135, 229], [205, 226, 251]];
function rampColor(ramp, t) {
  const [a, b, k] = t < 0.5 ? [ramp[0], ramp[1], t * 2] : [ramp[1], ramp[2], t * 2 - 1];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`;
}

/** Traçado colorido por um valor. points: [{ x, y, value, tip }] */
export function TrackMap({ points, title, label }) {
  const ramp = useDark() ? RAMP_DARK : RAMP;
  const [over, setOver] = useState(null);
  const { shape, view, lo, hi, at, share } = useMemo(() => {
    const values = points.map((p) => p.value);
    const [min, max] = [Math.min(...values), Math.max(...values)];
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = 1000 / Math.max(x1 - x0, y1 - y0, 1);
    const place = (p) => [r1((p.x - x0) * k), r1((y1 - p.y) * k)];
    const part = (v) => (max > min ? (v - min) / (max - min) : 0.5);
    return {
      lo: min, hi: max, at: place, share: part, view: `-24 -24 ${r1((x1 - x0) * k) + 48} ${r1((y1 - y0) * k) + 48}`,
      shape: <>
        <path className="verge" d={`M${points.map((p) => place(p).join(" ")).join("L")}`} />
        {points.slice(1).map((p, i) => (
          <path key={i} d={`M${place(points[i]).join(" ")}L${place(p).join(" ")}`} data-i={i} data-tip={points[i].tip} stroke={rampColor(ramp, part(values[i]))} />
        ))}
      </>,
    };
  }, [points, ramp]);
  const read = (e) => setOver(e.target.dataset?.i === undefined ? null : Number(e.target.dataset.i));
  const spot = over === null ? null : points[over]; // some se a volta mudar e tiver menos pontos
  const color = spot && rampColor(ramp, share(spot.value));
  return (
    <div className="track">
      <svg viewBox={view} role="img" aria-label={label} fill="none" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round"
        onPointerMove={read} onPointerDown={read} onPointerLeave={() => setOver(null)}>
        {shape}
        {spot && <circle className="spot" cx={at(spot)[0]} cy={at(spot)[1]} r="15" fill={color} />}
      </svg>
      <div className="ramp"><span>{title}</span>
        <div className="scale"><i style={{ background: `linear-gradient(90deg, ${[0, 0.5, 1].map((t) => rampColor(ramp, t)).join()})` }} />
          {spot && <b style={{ left: `${share(spot.value) * 100}%`, "--c": color }} />}</div>
        <div><span>{Math.round(lo)}</span>{spot && <strong>{Math.round(spot.value)}</strong>}<span>{Math.round(hi)}</span></div></div>
    </div>
  );
}
