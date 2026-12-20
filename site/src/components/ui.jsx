import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { onPause, pausedSince, pausedUntil } from "../lib/api.js";
import { COMPOUND_COLORS } from "../lib/data.js";
import { tyreName } from "../lib/format.js";

export function Heading({ title, how }) {
  return <><h2>{title}</h2>{how && <p className="how">{how}</p>}</>;
}

export const Info = ({ children }) => <p className="info">{children}</p>;
export const Note = ({ children, className = "" }) => <p className={`note ${className}`}>{children}</p>;

export { default as Select } from "./Select.jsx";

/** Executa `load` quando `deps` muda e guarda o último resultado enquanto o novo não chega. */
export function useLoad(load, deps) {
  const [state, setState] = useState({ data: null, error: null, pending: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setState((s) => ({ ...s, error: null, pending: true }));
    load().then(
      (data) => current && setState({ data, error: null, pending: false }),
      (error) => {
        if (error.name !== "ApiError") console.error(error);
        if (current) setState({ data: null, error, pending: false });
      });
    return () => { current = false; };
  }, [...deps, attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

export function ErrorBox({ error, retry }) {
  return (
    <div className="error" role="alert">
      <p>{error.message}</p>
      {retry && <button type="button" className="press" onClick={retry}>Tentar de novo</button>}
    </div>
  );
}

/** Espera pelo limite da API: segundos que faltam (0 se a fila está andando) e quanto já passou, de 0 a 1. */
function useWait() {
  const until = useSyncExternalStore(onPause, pausedUntil);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!until) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);
  const left = Math.ceil((until - now) / 1000);
  // esperas de até 1 s passam sem aviso
  return left > 1 ? { left, done: Math.max(0, (now - pausedSince()) / (until - pausedSince())) } : { left: 0, done: 0 };
}

const SLOW_MS = 8000;

/**
 * Tela de carregamento, com as cinco luzes da largada. Só aparece se a espera passar de um instante (atraso no CSS).
 * Carregando, as luzes acendem em sequência; no limite da API, cada uma vale um quinto da espera.
 */
export function Loading() {
  const { left, done } = useWait();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (left) { setSlow(false); return undefined; }
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [left > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="loading">
      <div className="start" data-waiting={left > 0} style={left ? { "--lit": Math.min(5, Math.floor(done * 5) + 1) } : undefined} aria-hidden="true"><i /></div>
      <div role="status">
        <strong>{left ? "Aguardando a vez" : "Carregando os dados"}</strong>
        {left > 0 && <p>A OpenF1 aceita 30 consultas por minuto, e esse limite foi atingido.</p>}
        {!left && slow && <p>Está demorando mais que o normal. A OpenF1 ou a sua conexão pode estar lenta.</p>}
      </div>
      {left > 0 && <p className="left">Continua sozinho em {left} s</p>}
    </div>
  );
}

/** Aviso de espera para quando o conteúdo anterior continua na tela. */
export function WaitNotice() {
  const { left } = useWait();
  return left > 0 && <p className="wait-notice"><span role="status">Limite de consultas da OpenF1 atingido.</span> Continua em {left} s</p>;
}

/** Estados de carregamento em volta de um conteúdo. */
export function Loaded({ load, deps, children }) {
  const { data, error, pending, retry } = useLoad(load, deps);
  if (error) return <ErrorBox error={error} retry={retry} />;
  if (!data) return <Loading />;
  return <>{pending && <WaitNotice />}<div className="reveal" data-pending={pending} aria-busy={pending}>{children(data)}</div></>;
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Opções com um marcador que desliza até a ativa (transitions.dev, "Tabs sliding").
 * items: [{ key, label, href }]. Com onPick, são botões: a escolha muda algo na própria tela, sem virar página no histórico.
 */
export function SlidingNav({ items, active, label, className, onPick }) {
  const Bar = onPick ? "div" : "nav";
  const bar = useRef(null);
  const pill = useRef(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const link = bar.current.querySelector("[aria-current]");
    if (!link) return undefined;
    let at = ""; // onde o marcador está
    const place = (animate) => {
      const el = pill.current;
      const to = `${link.offsetLeft} ${link.offsetWidth}`;
      if (!el || to === at) return;
      at = to;
      if (!animate) el.style.transition = "none";
      el.style.transform = `translateX(${link.offsetLeft}px)`;
      el.style.width = `${link.offsetWidth}px`;
      if (!animate) { void el.offsetWidth; el.style.transition = ""; }
    };
    place(placed.current);
    placed.current = true;
    // no celular a barra rola: mantém o item ativo à vista
    const { clientWidth, scrollWidth } = bar.current;
    if (scrollWidth > clientWidth) {
      bar.current.scrollTo({ left: link.offsetLeft - (clientWidth - link.offsetWidth) / 2, behavior: reduced() ? "auto" : "smooth" });
    }
    // a fonte pode chegar depois da primeira medida, e o espaçamento muda com o tamanho da tela
    const watch = new ResizeObserver(() => place(false));
    watch.observe(link, { box: "border-box" });
    return () => watch.disconnect();
  }, [active, items.length]);

  return (
    <Bar ref={bar} className={`sliding ${className}`} role={onPick ? "group" : undefined} aria-label={label}>
      <span ref={pill} className="marker" aria-hidden="true" />
      {items.map((i) => (onPick
        ? <button key={i.key} type="button" aria-current={i.key === active || undefined} onClick={() => onPick(i.key)}>{i.label}</button>
        : <a key={i.key} href={i.href} aria-current={i.key === active ? "page" : undefined}>{i.label}</a>))}
    </Bar>
  );
}

const LETTERS = { SOFT: "S", MEDIUM: "M", HARD: "H", INTERMEDIATE: "I", WET: "W" };

export function Tyre({ compound }) {
  const c = (compound ?? "").toUpperCase();
  if (!c) return null;
  const name = `Pneu ${tyreName(c).toLowerCase()}`;
  return <span className="tyre" style={{ "--c": COMPOUND_COLORS[c] ?? "#888" }} role="img" title={name} aria-label={name}>{LETTERS[c] ?? "?"}</span>;
}

/** Texto de data-tip com título e linhas de nome e valor. */
export const tipOf = (title, rows) => [title, ...rows.map(([k, v]) => `${k}\t${v}`)].join("\n");

/** Monta a dica com textContent: nome e valor em colunas quando a linha tem os dois. */
function fillTip(tip, text, color) {
  const lines = text.split("\n").map((line, i) => {
    const el = document.createElement(i ? "div" : "strong");
    if (!i && color) {
      const mark = document.createElement("i");
      mark.style.background = color;
      el.append(mark);
    }
    const [name, value] = line.split("\t");
    el.append(name);
    if (value !== undefined) {
      const em = document.createElement("em");
      em.textContent = value;
      el.append(em);
    }
    return el;
  });
  tip.replaceChildren(...lines);
}

/** Dica que segue o ponteiro sobre qualquer elemento com data-tip (e data-tip-color, para a marca de cor). */
export function FloatingTip() {
  const ref = useRef(null);
  useEffect(() => {
    const tip = ref.current;
    let shown = "";
    const move = (e) => {
      const target = e.target.closest?.("[data-tip]");
      tip.hidden = !target;
      if (!target) return;
      const { tip: text, tipColor = "" } = target.dataset;
      if (shown !== text + tipColor) { fillTip(tip, text, tipColor); shown = text + tipColor; }
      const x = Math.max(8, Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8));
      tip.style.transform = `translate(${x}px, ${Math.max(8, e.clientY - tip.offsetHeight - 12)}px)`;
    };
    const hide = () => { tip.hidden = true; };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerdown", move);
    document.addEventListener("scroll", hide, { passive: true, capture: true });
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerdown", move);
      document.removeEventListener("scroll", hide, { capture: true });
    };
  }, []);
  return <div ref={ref} className="float-tip" hidden />;
}
