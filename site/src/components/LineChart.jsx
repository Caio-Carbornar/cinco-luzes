import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { areaPath, curvePath, missing, nearest, r1, runs, valueBetween } from "../lib/curves.js";
import { niceTicks } from "../lib/format.js";
import ZoomSlider from "./ZoomSlider.jsx";

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const MINI = 30; // altura da miniatura
const CATCH = 18; // distância, em pixels, para o ponteiro pegar uma linha
const ROOMY = 22; // espaço entre leituras, em pixels, para marcar cada uma

export function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    const read = () => setWidth(el.clientWidth);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}

const curveOf = (s) => (s.step ? "step" : s.curve);
const inkOf = (s) => s.accent ?? s.color;
const linePath = (s, X, Y) => runs(s.x, s.y, X, Y).map((run) => curvePath(run, curveOf(s))).join("");

const Swatch = ({ series }) => (
  <svg className="sw" width="22" height="8" aria-hidden="true">
    <line x1="1.5" y1="4" x2="20.5" y2="4" stroke={inkOf(series)} strokeWidth="3" strokeLinecap={series.dash ? "butt" : "round"} strokeDasharray={series.dash ? "6 4" : undefined} />
  </svg>
);

/**
 * Um ou mais painéis de linhas que dividem o eixo X.
 * panels: [{ title, height, series, domain, ticks, fmt, reverse, grid, zero, area }]
 * series: { name, color, accent, dash, width, x, y, step, curve, muted, tip }
 *   accent: cor quando uma série apagada (muted) é realçada.
 * ranked: a dica vem em ordem de valor e a linha sob o ponteiro se destaca das outras.
 * Arrastar com o mouse ou mover as alças amplia um trecho; as setas do teclado movem a leitura.
 */
export default function LineChart({ label, panels: given, xDomain, xTitle, xTip, xFmt = String, endLabels = [],
  legend = true, ranked = false, padLeft = 48, padRight = 12, reach = 1, minZoom = 2 }) {
  const id = useId();
  const [ref, width] = useWidth();
  const [zoom, setZoom] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [brush, setBrush] = useState(null);
  const [hidden, setHidden] = useState([]);
  const [near, setNear] = useState(null); // linha sob o ponteiro
  const [picked, setPicked] = useState(null); // item da legenda sob o ponteiro ou em foco
  const drag = useRef(null);
  const view = zoom ?? xDomain;
  const inner = Math.max(1, width - padLeft - padRight);
  const X = (v) => padLeft + ((v - view[0]) / (view[1] - view[0])) * inner;

  const named = useMemo(() => [...new Map(given.flatMap((p) => p.series).filter((s) => !s.muted && s.x.length).map((s) => [s.name, s])).values()], [given]);
  const panels = useMemo(() => given.map((p) => ({ ...p, series: p.series.filter((s) => !hidden.includes(s.name)) })), [given, hidden]);

  const layout = useMemo(() => {
    let y = 0;
    return panels.map((p, i) => {
      const top = y + (p.title ? 32 : 10);
      const bottom = top + p.height;
      y = bottom + (i < panels.length - 1 ? 12 : 0);
      const [lo, hi] = p.domain;
      const Y = (v) => (p.reverse ? top + ((v - lo) / (hi - lo)) * p.height : bottom - ((v - lo) / (hi - lo)) * p.height);
      return { p, top, bottom, Y };
    });
  }, [panels]);
  const top = layout[0].top;
  const bottom = layout.at(-1).bottom;
  const height = bottom + 50;

  const visible = useMemo(() => panels.flatMap((p) => p.series).filter((s) => s.x.length), [panels]);
  // a leitura segue a série mais longa (quem abandonou tem menos voltas)
  const lead = visible.reduce((a, b) => (!a || b.x.length > a.x.length ? b : a), null);
  const wanted = picked ?? near;
  const active = visible.some((s) => s.name === wanted) ? wanted : null;

  // Os caminhos só são refeitos quando mudam dados, largura ou trecho, não a cada movimento do ponteiro.
  const shapes = useMemo(() => width > 0 && layout.map(({ p, top: t, bottom: b, Y }) => {
    // vale a série com mais leituras à vista: ou todas ganham marcas ou nenhuma
    const inView = Math.max(1, ...p.series.map((s) => s.x.filter((v) => v >= view[0] && v <= view[1]).length));
    const roomy = ranked && inner / inView >= ROOMY;
    return p.series.map((s) => ({
      line: linePath(s, X, Y),
      // duas áreas sobrepostas se confundem: só com uma série à vista
      area: p.area && p.series.length === 1 ? runs(s.x, s.y, X, Y).map((run) => areaPath(run, curveOf(s), p.zero ? Y(0) : p.reverse ? t : b)).join("") : "",
      marks: !s.muted && (roomy || s.x.length === 1) ? s.x.flatMap((v, i) => (missing(s.y[i]) || v < view[0] || v > view[1] ? [] : [[r1(X(v)), r1(Y(s.y[i]))]])) : [],
    }));
  }), [layout, width, view[0], view[1], ranked]); // eslint-disable-line react-hooks/exhaustive-deps

  const mini = useMemo(() => {
    const { p } = layout[0];
    const [lo, hi] = p.domain;
    const mx = (v) => ((v - xDomain[0]) / (xDomain[1] - xDomain[0])) * inner;
    const my = (v) => { const k = ((v - lo) / (hi - lo)) * (MINI - 6); return p.reverse ? 3 + k : MINI - 3 - k; };
    return p.series.filter((s) => !s.muted).map((s) => ({ name: s.name, color: s.color, d: linePath({ ...s, curve: undefined }, mx, my) }));
  }, [layout, inner, xDomain[0], xDomain[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const at = (e) => {
    const box = ref.current.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  const valueAt = (p) => clamp(view[0] + ((p - padLeft) / inner) * (view[1] - view[0]), view[0], view[1]);
  const read = (e) => {
    if (!lead) return;
    const [x, y] = at(e);
    const v = valueAt(x);
    setCursor(clamp(lead.x[nearest(lead.x, v)], view[0], view[1]));
    if (!ranked) return;
    const panel = layout.find((l) => y >= l.top - CATCH && y <= l.bottom + CATCH);
    let best = null;
    for (const s of panel?.p.series ?? []) {
      const value = valueBetween(s, v);
      if (value === null) continue;
      const far = Math.abs(panel.Y(value) - y);
      // em empate vence o piloto em destaque, desenhado por último
      if (far <= CATCH && (!best || far <= best.far)) best = { far, name: s.name };
    }
    setNear(best?.name ?? null);
  };
  const leave = () => { setCursor(null); setNear(null); };

  const applyZoom = ([a, b]) => {
    const full = xDomain[1] - xDomain[0];
    const size = clamp(b - a, Math.min(minZoom, full), full);
    const start = clamp(a, xDomain[0], xDomain[1] - size);
    setZoom(size >= full * 0.999 ? null : [start, start + size]);
  };
  const scale = (k) => {
    const center = cursor ?? (view[0] + view[1]) / 2;
    applyZoom([center - (center - view[0]) * k, center + (view[1] - center) * k]);
  };

  const onPointerDown = (e) => {
    if (e.pointerType === "mouse" && e.button === 0) {
      [drag.current] = at(e);
      e.currentTarget.setPointerCapture(e.pointerId);
    } else read(e);
  };
  const onPointerMove = (e) => {
    const [x] = at(e);
    if (drag.current !== null && Math.abs(x - drag.current) > 6) {
      setBrush([drag.current, x].map((v) => clamp(v, padLeft, width - padRight)).sort((m, n) => m - n));
      leave();
    } else read(e);
  };
  const endDrag = (apply) => {
    if (apply && brush) {
      const [a, b] = brush.map(valueAt);
      if (b - a >= minZoom) applyZoom([a, b]);
    }
    drag.current = null;
    setBrush(null);
  };
  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // o zoom da página continua do navegador
    if (e.key === "Escape" || e.key === "0") { setZoom(null); leave(); return; }
    if (e.key === "+" || e.key === "=") { scale(0.7); return; }
    if (e.key === "-") { scale(1 / 0.7); return; }
    if (!lead || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    if (e.shiftKey) {
      const by = (view[1] - view[0]) * 0.15 * dir;
      applyZoom([view[0] + by, view[1] + by]);
      return;
    }
    const jump = Math.max(1, Math.round(lead.x.length / 60));
    const from = cursor === null ? (dir > 0 ? nearest(lead.x, view[0]) - jump : nearest(lead.x, view[1]) + jump) : nearest(lead.x, cursor);
    setCursor(clamp(lead.x[clamp(from + dir * jump, 0, lead.x.length - 1)], view[0], view[1]));
  };

  const toggle = (name) => {
    const next = hidden.includes(name) ? hidden.filter((n) => n !== name) : [...hidden, name];
    // esconder a última linha deixaria o gráfico vazio: volta tudo
    setHidden(named.every((s) => next.includes(s.name)) ? [] : next);
  };

  const reading = cursor !== null && width > 0 ? layout.map(({ p, Y }) => {
    const items = p.series.filter((s) => (!s.muted || s.name === active) && s.x.length).map((s) => {
      const i = nearest(s.x, cursor);
      return { s, v: s.y[i], far: Math.abs(s.x[i] - cursor) > reach, Y, text: s.tip ?? p.fmt ?? String };
    }).filter((r) => !r.far && !missing(r.v));
    return { title: p.title, items: ranked ? items.sort((a, b) => a.v - b.v) : items };
  }).filter((g) => g.items.length) : null;
  const cx = reading ? r1(X(cursor)) : 0;
  const cursorText = reading ? xFmt(cursor) : "";
  const pill = cursorText.length * 7 + 14;
  const fade = (s) => (active && s.name !== active ? (s.muted ? 0.45 : 0.22) : 1);

  return (
    <div className="chart">
      {legend && (
        <div className="legend">
          {named.length > 1 ? named.map((s) => {
            const off = hidden.includes(s.name);
            return (
              <button key={s.name} type="button" className="key press" aria-pressed={!off} title={off ? `Mostrar ${s.name}` : `Esconder ${s.name}`}
                onClick={() => toggle(s.name)} onPointerEnter={(e) => e.pointerType === "mouse" && setPicked(s.name)} onPointerLeave={() => setPicked(null)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && setPicked(s.name)} onBlur={() => setPicked(null)}>
                <Swatch series={s} />{s.name}
              </button>
            );
          }) : named.map((s) => <span key={s.name}><Swatch series={s} />{s.name}</span>)}
        </div>
      )}
      <div ref={ref} className="plot" tabIndex={0} role="group"
        aria-label={`Gráfico: ${label}. Use as setas para ler os valores, mais e menos para ampliar e zero para ver tudo.`}
        style={{ height }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => endDrag(true)}
        onPointerCancel={() => endDrag(false)} onPointerLeave={(e) => e.pointerType === "mouse" && drag.current === null && leave()}
        onDoubleClick={() => setZoom(null)} onKeyDown={onKeyDown} onBlur={leave}>
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            {layout.map(({ p, top: t, bottom: b, Y }, i) => (
              <g key={i}>
                {p.title && <text className="ptitle" x={padLeft} y={t - 13}>{p.title}</text>}
                {p.ticks.map((v) => (
                  <g key={v}>
                    {p.grid !== false && <line className="grid" x1={padLeft} x2={width - padRight} y1={r1(Y(v))} y2={r1(Y(v))} />}
                    <text className="tick" x={padLeft - 8} y={r1(Y(v)) + 4} textAnchor="end">{(p.fmt ?? String)(v)}</text>
                  </g>
                ))}
                <line className="base" x1={padLeft} x2={width - padRight} y1={b} y2={b} />
                {p.zero && <line className="zero" x1={padLeft} x2={width - padRight} y1={r1(Y(0))} y2={r1(Y(0))} />}
                <clipPath id={`${id}${i}`}><rect x={padLeft - 5} y={t - 5} width={inner + 10} height={b - t + 10} /></clipPath>
                <g clipPath={`url(#${id}${i})`}>
                  <g className="lines" fill="none" strokeLinejoin="round" strokeLinecap="round">
                    {p.series.map((s, k) => {
                      const { line, area, marks } = shapes[i][k];
                      const on = s.name === active;
                      const dash = s.dash ? "7 5" : undefined;
                      return (
                        <g key={`${s.name}${k}`} style={{ opacity: fade(s) }}>
                          {area && <>
                            <linearGradient id={`${id}${i}a`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={t} y2={b}>
                              <stop offset="0" stopColor={s.color} stopOpacity={p.zero ? 0.16 : 0.3} />
                              <stop offset="1" stopColor={s.color} stopOpacity={p.zero ? 0.16 : 0.03} />
                            </linearGradient>
                            <path d={area} fill={`url(#${id}${i}a)`} />
                          </>}
                          <path d={line} stroke={s.color} strokeWidth={s.width ?? 2.2} strokeDasharray={dash} strokeLinecap={dash ? "butt" : undefined} />
                          {marks.map(([x, y]) => <circle key={x} className="mark" cx={x} cy={y} r={on ? 4.5 : 3.5} stroke={s.color} />)}
                        </g>
                      );
                    })}
                    {/* a linha realçada é redesenhada por cima das outras */}
                    {p.series.map((s, k) => s.name === active && (
                      <g key={k}>
                        <path d={shapes[i][k].line} className="halo" strokeWidth={(s.muted ? 3 : s.width ?? 2.2) + 4} />
                        <path d={shapes[i][k].line} stroke={inkOf(s)} strokeWidth={s.muted ? 3 : (s.width ?? 2.2) + 0.8} strokeDasharray={s.dash ? "7 5" : undefined} strokeLinecap={s.dash ? "butt" : undefined} />
                        {shapes[i][k].marks.map(([x, y]) => <circle key={x} className="mark" cx={x} cy={y} r="4" stroke={inkOf(s)} />)}
                      </g>
                    ))}
                  </g>
                </g>
              </g>
            ))}
            {endLabels.filter((l) => l.x >= view[0] && l.x <= view[1]).map((l) => (
              <text key={`${l.x}|${l.y}`} className="end" x={r1(X(l.x)) + 8} y={r1(layout[0].Y(l.y)) + 4}
                style={{ opacity: active && !l.parts.some((t) => t.text === active) ? 0.45 : 1 }}>
                {l.parts.map((t, i) => <tspan key={t.text} className={t.strong || t.text === active ? "strong" : undefined} dx={i ? 4 : 0}>{t.text}</tspan>)}
              </text>
            ))}
            {niceTicks(view[0], view[1], Math.max(3, Math.floor(inner / 90))).map((v) => (
              <g key={v}>
                <line className="base" x1={r1(X(v))} x2={r1(X(v))} y1={bottom} y2={bottom + 5} />
                <text className="tick" x={r1(X(v))} y={bottom + 20} textAnchor="middle">{xFmt(v)}</text>
              </g>
            ))}
            <text className="axis" x={padLeft + inner / 2} y={bottom + 42} textAnchor="middle">{xTitle}</text>
            {reading && (
              <g className="cross">
                <line x1={cx} x2={cx} y1={top} y2={bottom} />
                {reading.flatMap((g, i) => g.items.map(({ s, v, Y }) => (
                  <circle key={`${i}${s.name}`} cx={cx} cy={r1(Y(v))} r={s.name === active ? 6 : 4.5} fill={inkOf(s)} style={{ opacity: active && s.name !== active ? 0.5 : 1 }} />)))}
                <g transform={`translate(${clamp(cx, pill / 2, width - pill / 2)} ${bottom + 6})`}>
                  <rect x={-pill / 2} width={pill} height="20" rx="5" />
                  <text y="14" textAnchor="middle">{cursorText}</text>
                </g>
              </g>
            )}
            {brush && <rect className="brush" x={brush[0]} y={top} width={brush[1] - brush[0]} height={bottom - top} />}
          </svg>
        )}
        {reading?.length > 0 && (
          <div className="tip" aria-live="polite" style={cx > width * 0.6 ? { right: width - cx + 14, top } : { left: cx + 14, top }}>
            <strong>{xTip(cursor)}</strong>
            {reading.map((g, i) => (
              <div key={i}>
                {panels.length > 1 && <b>{g.title}</b>}
                {g.items.map(({ s, v, text }) => <span key={s.name} data-on={s.name === active}><Swatch series={s} />{s.name}<em>{text(v)}</em></span>)}
              </div>
            ))}
          </div>
        )}
      </div>
      {width > 0 && xDomain[1] - xDomain[0] > minZoom && <>
        <ZoomSlider domain={xDomain} view={view} min={minZoom} fmt={xFmt} onChange={applyZoom} style={{ marginLeft: padLeft, marginRight: padRight, height: MINI }}>
          <svg width={inner} height={MINI} fill="none" aria-hidden="true">
            {mini.map((s) => <path key={s.name} d={s.d} stroke={s.color} strokeWidth="1.2" />)}
          </svg>
        </ZoomSlider>
        <div className="zoom-foot" style={{ marginLeft: padLeft, marginRight: padRight }}>
          <span>Arraste as alças<span className="mouse"> ou o próprio gráfico</span> para ampliar um trecho.</span>
          <button type="button" className="zoom-out press" style={{ visibility: zoom ? "visible" : "hidden" }} onClick={() => setZoom(null)}>Ver tudo</button>
        </div>
      </>}
    </div>
  );
}
