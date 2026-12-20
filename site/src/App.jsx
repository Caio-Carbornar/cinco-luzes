import { useEffect, useMemo, useRef, useState } from "react";
import DriverPicker from "./components/DriverPicker.jsx";
import PillNav from "./components/react-bits/PillNav.jsx";
import { ErrorBox, FloatingTip, Info, Loading, Select, SlidingNav, useLoad } from "./components/ui.jsx";
import Wordmark from "./components/Wordmark.jsx";
import { clearCache } from "./lib/api.js";
import { seasonOf } from "./lib/calendar.js";
import { inDark } from "./lib/data.js";
import { formatDate } from "./lib/format.js";
import Calendar, { YearNav } from "./pages/Calendar.jsx";
import Championship from "./pages/Championship.jsx";
import Laps, { views as lapsViews } from "./pages/Laps.jsx";
import Overview from "./pages/Overview.jsx";
import Race, { views as raceViews } from "./pages/Race.jsx";
import Telemetry, { views as telemetryViews } from "./pages/Telemetry.jsx";
import { href, setParams, useRoute } from "./route.js";
import { FIRST_SEASON, loadSession, selectedDrivers, sessionName, sessionOfMeeting, sessionOfYear } from "./session.js";
import { ThemeToggle, useDark } from "./theme.jsx";

const PAGES = {
  "visao-geral": { title: "Visão geral", Page: Overview },
  corrida: { title: "Corrida", Page: Race, views: raceViews },
  voltas: { title: "Voltas", Page: Laps, views: lapsViews },
  telemetria: { title: "Telemetria", Page: Telemetry, views: telemetryViews, ownTabs: true }, // mostra o seletor junto do gráfico
  temporada: { title: "Temporada", Page: Championship, views: () => [["calendario", "Calendário"], ["campeonato", "Campeonato"]] },
};

const NAV_STYLE = { "--pn-mark": "42px", "--pn-text": "var(--ink-2)", "--pn-strong": "var(--ink)", "--pn-dot": "var(--red)", "--pn-ring": "var(--red)", "--pn-row-hover": "var(--active)",
  "--pn-pill": "var(--active)", "--pn-pill-ink": "var(--ink)", "--pn-pill-shadow": "none" }; // destaque igual ao das abas

function weatherText(weather) {
  const w = [...weather].sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).at(-1);
  if (!w) return "";
  return ` · ar ${Math.round(w.air_temperature)} °C, pista ${Math.round(w.track_temperature)} °C, umidade ${Math.round(w.humidity)}%, `
    + (w.rainfall ? "chovendo" : "pista seca");
}

function SessionBar({ ctx, onError, onOpening }) {
  const { session, meetings, sessions } = ctx;
  const years = [];
  for (let y = Math.max(new Date().getFullYear(), session.year); y >= FIRST_SEASON; y -= 1) years.push([y, y]);
  const last = useRef(0);
  const open = async (find) => {
    const turn = ++last.current; // escolher de novo durante a espera cancela a escolha anterior
    onError(null);
    onOpening(true);
    try {
      const key = await find();
      if (turn === last.current) setParams({ s: key, t: null });
    } catch (error) {
      if (turn === last.current) onError(error);
    }
    if (turn === last.current) onOpening(false);
  };
  return (
    <div className="choose">
      <Select label="Temporada" value={session.year} items={years} onChange={(v) => open(() => sessionOfYear(Number(v)))} />
      <Select label="Grande Prêmio" value={session.meeting_key} onChange={(v) => open(() => sessionOfMeeting(v))}
        items={meetings.map((m) => [m.meeting_key, `${m.meeting_name} (${m.location})`])} />
      <Select label="Sessão" value={session.session_key} onChange={(v) => open(async () => v)}
        items={sessions.map((s) => [s.session_key, sessionName(s)])} />
      <DriverPicker ctx={ctx} />
    </div>
  );
}

export default function App() {
  const { page: asked, view: askedView, params } = useRoute();
  const page = PAGES[asked] ? asked : "visao-geral";
  const { title, Page, views, ownTabs } = PAGES[page];
  const season = page === "temporada";
  const standalone = season && askedView !== "campeonato"; // o calendário não depende de sessão escolhida
  const [version, setVersion] = useState(0);
  const [pickError, setPickError] = useState(null);
  const [opening, setOpening] = useState(false); // procurando a sessão escolhida no topo
  const key = params.get("s");
  const { data: base, error, pending, retry } = useLoad(
    () => (standalone ? Promise.resolve(null) : loadSession(key)), [key, version, standalone]);
  useEffect(() => setPickError(null), [key, page]);

  const dark = useDark();
  const drivers = useMemo(() => (base && dark ? inDark(base.drivers) : base?.drivers), [base, dark]);
  const ctx = base && { ...base, drivers, params, selected: selectedDrivers(base, params) };
  const name = ctx ? `${sessionName(ctx.session)} · ${ctx.session.circuit_short_name ?? ctx.session.country_name ?? ""}` : "";
  useEffect(() => { document.title = [name.startsWith(`${title} ·`) ? "" : title, name, "Cinco Luzes"].filter(Boolean).join(" · "); }, [title, name]);
  const opened = useRef(page);
  useEffect(() => {
    if (opened.current !== page) window.scrollTo(0, 0);
    opened.current = page;
  }, [page]);

  const shared = new URLSearchParams(params);
  for (const own of ["etapas", "ano"]) shared.delete(own); // as escolhas do calendário não acompanham as outras páginas
  const list = views && (ctx || season) ? views(ctx) : [];
  const view = (list.find(([v]) => v === askedView) ?? list[0])?.[0];
  const tabs = list.length > 0 && (
    <SlidingNav className="views" label={`Assuntos de ${title}`} active={view} items={list.map(([v, label]) => ({ key: v, label, href: href(page, v, shared) }))} />
  );

  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="menu">
            <PillNav logo="./favicon.svg" brand={<Wordmark />} logoAlt="Cinco Luzes, visão geral" logoHref={href("visao-geral", "", shared)}
              items={Object.entries(PAGES).map(([k, p]) => ({ label: p.title, href: href(k, "", shared) }))} activeHref={href(page, "", shared)}
              theme={dark ? "dark" : "light"} itemStyle="plain" hoverEffect="glide" indicator="dot" surface="none" ariaLabel="Páginas"
              style={NAV_STYLE} />
            <span className="here" aria-hidden="true">{title}</span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="wrap">
        {season ? (
          <>
            <h1>Temporada {standalone ? seasonOf(params.get("ano")) : ctx?.session.year}</h1>
            <p id="subtitle">{standalone ? "Etapas e horários, no fuso de Brasília" : !ctx ? "Buscando a sessão" : ctx.isRace ? `Pontos atualizados até: ${name}` : name}</p>
            <div className="season-top">{tabs}{standalone && <YearNav year={seasonOf(params.get("ano"))} />}</div>
            {!standalone && ctx && <SessionBar ctx={ctx} onError={setPickError} onOpening={setOpening} />}
          </>
        ) : ctx ? (
          <>
            <h1>{name}</h1>
            <p id="subtitle">{formatDate(ctx.session.date_start)} (Brasília){weatherText(ctx.weather)}{ctx.live && <b className="live"> · ao vivo</b>}</p>
            <SessionBar ctx={ctx} onError={setPickError} onOpening={setOpening} />
          </>
        ) : !error && <><h1>Cinco Luzes</h1><p id="subtitle">Buscando a sessão</p></>}

        {standalone ? <Calendar key={version} filter={params.get("etapas")} year={seasonOf(params.get("ano"))} />
          : error || pickError ? <ErrorBox error={error ?? pickError} retry={error ? retry : undefined} />
          : !ctx || pending || opening ? <Loading />
            : !ctx.drivers.size ? <Info>Ainda não há dados para essa sessão.</Info> : (
              <>
                {!ownTabs && !season && tabs}
                {/* trocar de sessão ou de assunto recomeça a página; trocar de piloto só redesenha */}
                <Page key={`${ctx.session.session_key}/${page}/${ownTabs ? "" : view}/${version}`} ctx={ctx} view={view} tabs={tabs} />
              </>
            )}
      </main>

      <footer className="wrap">
        <p>Dados da <a href="https://openf1.org">OpenF1</a>, desde {FIRST_SEASON}. Projeto independente, sem ligação com a Fórmula 1, a FIA ou as equipes.</p>
        <button type="button" className="plain" onClick={async () => { await clearCache(); setVersion(version + 1); }}>Buscar dados de novo</button>
      </footer>
      <FloatingTip />
    </>
  );
}
