import { useRef } from "react";
import { setParams } from "../route.js";
import { resultOrder } from "../session.js";
import { useDropdown } from "./useDropdown.js";

/** Menu de pilotos acompanhados. */
export default function DriverPicker({ ctx }) {
  const root = useRef(null);
  const button = useRef(null);
  const { state, isOpen, open, close } = useDropdown(root, button);

  const { selected, drivers } = ctx;
  const teams = new Map();
  for (const d of drivers.values()) teams.set(d.team, [...(teams.get(d.team) ?? []), d]);
  const toggle = (n) => setParams({ t: null, p: (selected.includes(n) ? selected.filter((x) => x !== n) : [...selected, n]).join(",") });
  const all = selected.length === drivers.size;
  // quem já estava marcado continua na frente; os outros entram na ordem do resultado
  const toggleAll = () => setParams({ t: null, p: all ? "" : [...new Set([...selected, ...resultOrder(ctx)])].join(",") });
  const names = selected.slice(0, 3).map((n) => drivers.get(n).acronym).join(", ");
  const extra = selected.length > 3 ? ` +${selected.length - 3}` : "";

  return (
    <div className="picker" ref={root}>
      <span id="picker-label">Pilotos em destaque</span>
      <button type="button" ref={button} aria-expanded={isOpen} aria-controls="drivers-panel"
        aria-describedby="picker-label" onClick={isOpen ? close : open}>{names ? names + extra : "Escolher pilotos"}</button>
      <div id="drivers-panel" className="drop" data-state={state} inert={!isOpen}>
        <div role="group" aria-labelledby="picker-label" className="drivers">
          {[...teams.values()].flat().map((d) => (
            <label key={d.number} style={{ "--team": d.teamColor }} title={d.team}>
              <input type="checkbox" checked={selected.includes(d.number)} onChange={() => toggle(d.number)} />
              <b>{d.acronym}</b> {d.lastName}
            </label>
          ))}
        </div>
        <div className="bulk">
          <button type="button" className="plain" onClick={toggleAll}>{all ? "Desmarcar todos" : "Marcar todos"}</button>
          <button type="button" className="plain" onClick={() => setParams({ p: null, t: null })}>Voltar aos três primeiros</button>
        </div>
      </div>
    </div>
  );
}
