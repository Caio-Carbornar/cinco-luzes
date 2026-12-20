import { useState } from "react";
import MP3Player from "../components/delta/MP3Player.jsx";
import { Heading, Info, Loaded } from "../components/ui.jsx";
import { isNum } from "../lib/data.js";
import { translateControl } from "../lib/control.js";
import { formatClock } from "../lib/format.js";
import { loadAll } from "../session.js";

const FLAGS = { GREEN: "#43B02A", YELLOW: "#FFD12E", "DOUBLE YELLOW": "#FFD12E", RED: "#E8002D", BLUE: "#0067AD", CLEAR: "#43B02A" };
const CATEGORIES = { Flag: "Bandeiras", SafetyCar: "Safety car", Drs: "DRS", CarEvent: "Carros", SessionStatus: "Sessão", Other: "Outros" };
const newest = (a, b) => Date.parse(b.date) - Date.parse(a.date);

function Control({ messages }) {
  const [hidden, setHidden] = useState([]);
  const [original, setOriginal] = useState(false);
  const categories = [...new Set(messages.map((m) => m.category).filter(Boolean))].sort();
  const shown = messages.filter((m) => !hidden.includes(m.category));
  const toggle = (c) => setHidden(hidden.includes(c) ? hidden.filter((x) => x !== c) : [...hidden, c]);
  return (
    <>
      <div className="chips" role="group" aria-label="Categorias">
        {categories.map((c) => <button key={c} type="button" className="press" aria-pressed={!hidden.includes(c)} onClick={() => toggle(c)}>{CATEGORIES[c] ?? c}</button>)}
      </div>
      <label className="toggle">
        <input type="checkbox" role="switch" checked={original} onChange={(e) => setOriginal(e.target.checked)} />
        <span />Mostrar o texto original, em inglês
      </label>
      {shown.length ? (
        <ul className="control">{shown.map((m, i) => {
          const text = original ? null : translateControl(m.message);
          return (<li key={`${m.date}${i}`}>
            <time>{formatClock(m.date)}</time>
            <span className="lap">{isNum(m.lap_number) ? `Volta ${m.lap_number}` : ""}</span>
            <span className="msg" lang={text ? undefined : "en"}>{FLAGS[m.flag] && <i style={{ "--c": FLAGS[m.flag] }} />}{text ?? m.message}</span>
          </li>);
        })}</ul>
      ) : <Info>Nenhuma mensagem nas categorias marcadas.</Info>}
    </>
  );
}

export default function Radio({ ctx }) {
  return (
    <Loaded load={() => loadAll(ctx, ["race_control", "team_radio"])} deps={[]}>
      {([control, radios]) => {
        const mine = radios.filter((r) => !ctx.selected.length || ctx.selected.includes(r.driver_number))
          .filter((r) => /^https:\/\//.test(r.recording_url ?? "")).sort(newest).slice(0, 30);
        return (
          <div className="split even">
            <section>
              <Heading title="Direção de prova" />
              {control.length ? <Control messages={[...control].sort(newest)} /> : <Info>Sem mensagens.</Info>}
            </section>
            <section>
              <Heading title="Rádio das equipes" how={ctx.selected.length ? "Dos pilotos em destaque, do mais recente ao mais antigo." : undefined} />
              {mine.length ? <ul className="radios">{mine.map((r) => {
                const d = ctx.drivers.get(r.driver_number);
                return (
                  <li key={r.recording_url} style={{ "--team": d?.teamColor ?? "#888" }}>
                    <div><b>{d?.acronym ?? r.driver_number}</b> <time>{formatClock(r.date)}</time></div>
                    <MP3Player src={r.recording_url} title={`Rádio de ${d?.acronym ?? r.driver_number}, ${formatClock(r.date)}`} artist={d?.team ?? ""} />
                  </li>
                );
              })}</ul> : <Info>Sem rádios publicados para esses pilotos nesta sessão.</Info>}
            </section>
          </div>
        );
      }}
    </Loaded>
  );
}
