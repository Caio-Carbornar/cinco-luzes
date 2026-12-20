import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DAY } from "../lib/api.js";
import { currentSeason, googleCalendarUrl, loadPodium, loadSeason } from "../lib/calendar.js";
import AnimatedList from "../components/react-bits/AnimatedList.jsx";
import { Info, Loaded, SlidingNav, tipOf, useLoad } from "../components/ui.jsx";
import { SegmentedProgress } from "../components/ui/progress-bar.jsx";
import { href, setParams } from "../route.js";
import { useDark } from "../theme.jsx";

const TZ = "America/Sao_Paulo";
const FILTERS = [["todas", "Todas"], ["proximas", "Próximas"], ["passadas", "Encerradas"]];
const LABEL = { passed: "Encerrada", live: "Em andamento", next: "Próxima", upcoming: "Em breve" };
const placeOf = (e) => [e.circuit, e.country].filter(Boolean).join(" · ");
// a lista usa a paleta do site, nos dois modos: moldura igual à dos painéis e linhas em --tile
const LIST_COLORS = {
  "--al-frame": "var(--panel)", "--al-frame-edge": "var(--line)", "--al-frame-highlight": "transparent", "--al-frame-shadow": "none",
  "--al-tile": "var(--tile)", "--al-tile-edge": "var(--line)", "--al-tile-highlight": "transparent", "--al-tile-shadow": "none",
  "--al-ring-fill": "color-mix(in srgb, var(--red) 12%, transparent)", "--al-hover": "none", "--al-active": "none",
  "--al-ink": "var(--ink)", "--al-muted": "var(--ink-3)", "--al-thumb": "var(--edge)",
};
const choose = (key, fallback) => (value) => setParams({ [key]: value === fallback ? null : value });

const dayFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: TZ });
const rangeOf = (a, b) => {
  const from = dayFmt.format(new Date(a));
  const to = dayFmt.format(new Date(b));
  return from === to ? from : `${from} – ${to}`;
};
const whenOf = (iso) => timeFmt.format(new Date(iso));

/** Calendário da temporada em vigor ou da próxima. As escolhas ficam no endereço (ano=2027, etapas=passadas). */
export default function Calendar({ filter: asked, year }) {
  const now = currentSeason();
  return (
    <Loaded load={() => loadSeason(year)} deps={[year]}>
      {(season) => <Season key={season.year} season={season} asked={asked} coming={season.year > now} />}
    </Loaded>
  );
}

/** Temporada em vigor ou a próxima; fica ao lado das abas da página. */
export function YearNav({ year }) {
  const now = currentSeason();
  return <SlidingNav className="quiet" label="Temporada do calendário" active={year} onPick={choose("ano", now)} items={[now, now + 1].map((y) => ({ key: y, label: y }))} />;
}

function Season({ season, asked, coming }) {
  const { events, nextKey, nextEvent, year } = season;
  if (!events.length) return <Info>O calendário de {year} ainda não foi publicado.</Info>;

  const passed = events.filter((e) => e.status === "passed").length;
  // só há o que filtrar com a temporada em andamento; antes e depois dela, um dos filtros ficaria vazio
  const filterable = passed > 0 && passed < events.length;
  const filter = filterable && FILTERS.some(([k]) => k === asked) ? asked : "todas";
  const shown = events.filter((e) => (
    filter === "proximas" ? e.status !== "passed" : filter === "passadas" ? e.status === "passed" : true
  ));

  return (
    <section className="season">
      {coming ? (
        <div className="season-head">
          <p className="progress-line">
            <span><b>{events.length}</b> etapas previstas</span>
            <span>Abertura: <strong>{events[0].name}</strong> · <Countdown to={events[0].start} /></span>
          </p>
          <p className="note">As datas e os horários ainda podem mudar.</p>
        </div>
      ) : <div className="season-head">
        <p className="progress-line">
          <span><b>{passed}</b> de {events.length} etapas disputadas</span>
          {nextEvent ? (
            nextEvent.status === "live"
              ? <span>Em andamento: <strong>{nextEvent.name}</strong></span>
              : <span>Próxima: <strong>{nextEvent.name}</strong> · <Countdown to={nextEvent.start} /></span>
          ) : <span>Temporada encerrada</span>}
        </p>
        <SegmentedProgress label="Etapas disputadas" value={passed} segments={events.length}
          tips={events.map((e) => tipOf(e.name, [["Etapa", e.round], ["Data", rangeOf(e.start, e.end)], ["Situação", LABEL[e.status]]]))} />
      </div>}

      {filterable && <SlidingNav className="quiet" label="Filtrar etapas" active={filter} onPick={choose("etapas", "todas")}
        items={FILTERS.map(([key, label]) => ({ key, label }))} />}

      <Rounds key={filter} events={shown} nextKey={nextKey} labelOf={(e) => (coming && e.status === "next" ? "Abertura" : LABEL[e.status])} />
    </section>
  );
}

/** Lista de etapas; a escolhida abre ao lado (abaixo dela, no celular). */
function Rounds({ events, nextKey, labelOf }) {
  // começa na etapa em andamento ou na próxima; sem nenhuma, na última
  const [open, setOpen] = useState(() => { const i = events.findIndex((e) => e.key === nextKey); return i < 0 ? events.length - 1 : i; });
  const list = useRef(null);
  const detail = useRef(null);
  const dark = useDark();
  const event = events[open];

  // a etapa aberta já aparece na lista, sem mexer na rolagem da página
  useLayoutEffect(() => {
    const view = list.current.querySelector('[role="listbox"]');
    const row = view.querySelector('[aria-selected="true"]');
    view.scrollTop = row.offsetTop - (view.clientHeight - row.offsetHeight) / 2;
  }, []);

  const pick = (_, index) => {
    setOpen(index);
    // com os detalhes abaixo da lista, leva até eles
    if (detail.current.offsetTop > list.current.offsetTop) {
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      detail.current.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
    }
  };

  return (
    <div className="rounds">
      <div ref={list}>
        <AnimatedList label="Etapas da temporada" items={events} initialSelectedIndex={open} onItemSelect={pick} selectOnHover={false}
          animation="slide" theme={dark ? "dark" : "light"} accentColor="var(--red)" radius={10} gap={6} width="100%" maxHeight="var(--rounds-h)"
          style={LIST_COLORS} itemClassName="gp"
          renderItem={(e, index) => (
            <>
              <span className="round" data-open={index === open || undefined}>{String(e.round).padStart(2, "0")}</span>
              <span className="gp-name">
                <strong>{e.name}</strong>
                <small>{placeOf(e)}</small>
              </span>
              <span className="gp-meta">
                <span className="gp-date">{rangeOf(e.start, e.end)}</span>
                <span className="badge" data-status={e.status}>{labelOf(e)}</span>
              </span>
            </>
          )} />
      </div>
      <section ref={detail} className="gp-detail" aria-labelledby="gp-title">
        <header aria-live="polite">
          <h2 id="gp-title">{event.name}</h2>
          <p>Etapa {event.round} · {placeOf(event)} · {rangeOf(event.start, event.end)}</p>
        </header>
        <div key={event.key} className="gp-body">
          <ol className="sessions">
            {event.sessions.map((s, i) => <SessionRow key={s.key} s={s} event={event} order={i + 1} />)}
          </ol>
          {event.status === "passed" && <Podium raceKey={event.raceKey} />}
        </div>
      </section>
    </div>
  );
}

function SessionRow({ s, event, order }) {
  const started = Date.parse(s.start) <= Date.now();
  return (
    <li>
      <span className="s-name">{s.name}</span>
      <time dateTime={s.start}>{whenOf(s.start)}</time>
      {started
        ? <LightsLink to={href(s.isRace ? "corrida" : "visao-geral", "", new URLSearchParams({ s: s.key }))} name={s.name} lit={order} total={event.sessions.length} />
        : (
          <a className="agenda press" href={googleCalendarUrl(event, s)} target="_blank" rel="noopener noreferrer"
            aria-label={`Adicionar ao Google Agenda: ${s.name}, ${event.name} (abre em outra aba)`}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6.5h11M5.5 1.5v3M10.5 1.5v3M8 8.4v3.8M6.1 10.3h3.8M3.5 3h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" /></svg>
            Google Agenda
          </a>
        )}
    </li>
  );
}

/**
 * Semáforo da largada: uma luz por sessão do fim de semana, acesas até a desta linha (na corrida, todas).
 * Sob o mouse, as que faltam acendem uma a uma, todas se apagam e o botão "larga" (style.css, ".go-link").
 */
function LightsLink({ to, name, lit, total }) {
  return (
    <a className="go-link" href={to} aria-label={`Abrir ${name} no painel`} style={{ "--left": total - lit }}>
      <span className="lamps" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <i key={i} data-lit={i < lit || undefined} style={{ "--wait": Math.max(0, i - lit + 1) }} />)}
      </span>
      Abrir
    </a>
  );
}

function Podium({ raceKey }) {
  const { data, error, pending } = useLoad(() => loadPodium(raceKey), [raceKey]);
  const dark = useDark();
  let body;
  if (error) body = "Não foi possível carregar o pódio.";
  else if (pending) body = "Carregando o pódio…";
  else if (!data.length) body = "Resultado ainda não disponível.";
  if (body) return <p className="note">{body}</p>;
  return (
    <div className="podium-wrap">
      <h3>Pódio</h3>
      <ol className="podium">
        {data.map(({ position, driver }) => (
          <li key={position} style={{ "--team": driver ? (dark ? driver.dark.teamColor : driver.teamColor) : "#888888" }}>
            <b>{position}º</b>
            <strong>{driver?.acronym ?? "—"}</strong>
            <span>{driver?.fullName ?? ""}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Contagem até o início, atualizada a cada 30 s. */
function Countdown({ to }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const left = Date.parse(to) - now;
  if (left <= 0) return <span>começa agora</span>;
  const days = Math.floor(left / DAY);
  const hours = Math.floor((left % DAY) / 3_600_000);
  const minutes = Math.floor((left % 3_600_000) / 60_000);
  return <span className="countdown">faltam <b>{days}</b> dias <b>{hours}</b> h <b>{minutes}</b> min</span>;
}
