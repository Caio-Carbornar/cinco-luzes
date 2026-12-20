import { useRef } from "react";

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

/**
 * Miniatura do gráfico com duas alças: escolhe o trecho ampliado, também no toque e no teclado.
 * domain: o eixo inteiro. view: o trecho à vista. children: a miniatura, em SVG.
 */
export default function ZoomSlider({ domain, view, min, fmt, onChange, style, children }) {
  const track = useRef(null);
  const grab = useRef(null);
  const [lo, hi] = domain;
  const span = hi - lo;
  const [a, b] = [clamp(view[0], lo, hi), clamp(view[1], lo, hi)];
  const left = ((a - lo) / span) * 100;
  const right = ((b - lo) / span) * 100;

  const move = (part, from, delta) => {
    if (part === "start") onChange([clamp(from[0] + delta, lo, from[1] - min), from[1]]);
    else if (part === "end") onChange([from[0], clamp(from[1] + delta, from[0] + min, hi)]);
    else {
      const d = clamp(delta, lo - from[0], hi - from[1]);
      onChange([from[0] + d, from[1] + d]);
    }
  };
  const drag = (part) => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      grab.current = { x: e.clientX, from: [a, b] };
    },
    onPointerMove: (e) => {
      if (grab.current) move(part, grab.current.from, ((e.clientX - grab.current.x) / track.current.clientWidth) * span);
    },
    onPointerUp: () => { grab.current = null; },
    onPointerCancel: () => { grab.current = null; },
  });
  const keys = (part) => (e) => {
    const by = { ArrowLeft: -0.01, ArrowDown: -0.01, ArrowRight: 0.01, ArrowUp: 0.01, PageDown: -0.1, PageUp: 0.1, Home: -1, End: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    move(part, [a, b], by * span);
  };
  const handle = (part, at, value, label) => (
    <div className="zoom-handle" role="slider" tabIndex={0} aria-label={label} aria-valuemin={Math.round(lo)} aria-valuemax={Math.round(hi)}
      aria-valuenow={Math.round(value)} aria-valuetext={fmt(Math.round(value))} style={{ left: `${at}%` }} onKeyDown={keys(part)} {...drag(part)}>
      <output aria-hidden="true">{fmt(Math.round(value))}</output>
    </div>
  );

  return (
    <div ref={track} className="zoom" style={style}>
      {children}
      <i className="zoom-off" style={{ left: 0, width: `${left}%` }} />
      <i className="zoom-off" style={{ left: `${right}%`, right: 0 }} />
      <div className="zoom-window" data-on={a > lo || b < hi} style={{ left: `${left}%`, width: `${right - left}%` }} {...drag("window")} />
      {handle("start", left, a, "Início do trecho")}
      {handle("end", right, b, "Fim do trecho")}
    </div>
  );
}
