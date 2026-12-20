import { useEffect, useState } from "react";
import { isNum } from "../lib/data.js";
import { tyreName } from "../lib/format.js";
import { Helmet, racer, Scene } from "./Scene.jsx";
import { Tyre } from "./ui.jsx";

const mount = async (host) => (await import("../three/showroom.js")).mountShowroom(host);

/** Vitrine da página inicial: o carro do piloto escolhido e os capacetes dos pilotos em destaque. */
export default function Showroom({ ctx, rows }) {
  const numbers = ctx.selected.length ? ctx.selected : rows.slice(0, 1).map((r) => r.number);
  const [asked, setAsked] = useState(null);
  const number = numbers.includes(asked) ? asked : numbers[0];
  const [scene, setScene] = useState(null);
  const driver = ctx.drivers.get(number);
  const row = rows.find((r) => r.number === number);
  const compound = (row?.tyre ?? "SOFT").toUpperCase();

  useEffect(() => { if (driver) scene?.show(racer(driver), compound); }, [scene, number, compound]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!driver) return null;
  return (
    <section className="showroom" style={{ "--team": driver.teamRaw }} aria-label="Carro do piloto">
      <span className="bignum" aria-hidden="true">{driver.number}</span>
      <Scene mount={mount} onReady={setScene} className="car" label={`Carro ilustrativo em 3D, nas cores da ${driver.team || "equipe"}, número ${driver.number}`} />
      <div className="who" key={number}>
        <b>{isNum(row?.position) ? `P${row.position}` : row?.status ?? ""}</b>
        <h2>{driver.fullName.split(" ").slice(0, -1).join(" ")} <strong>{driver.lastName}</strong></h2>
        <p>{driver.team}</p>
        {row?.tyre && <p className="with"><Tyre compound={row.tyre} /> Pneu {tyreName(compound).toLowerCase()}</p>}
      </div>
      {numbers.length > 1 && (
        <div className="helmets" role="group" aria-label="Escolher o carro">
          {numbers.map((n) => {
            const d = ctx.drivers.get(n);
            return (
              <button key={n} type="button" className="press" aria-pressed={n === number} style={{ "--team": d.teamRaw }} onClick={() => setAsked(n)}>
                <Helmet driver={d} spin={n === number} /><span>{d.acronym}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
