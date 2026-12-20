import { useEffect, useState } from "react";
import { formatLaptime, lapWindow, stintsTable } from "../lib/data.js";
import { buildPath, progress, timeAt } from "../lib/track.js";
import { loadAll } from "../session.js";
import { racer, Scene } from "./Scene.jsx";
import { Heading, Info, Loaded, Note, Select } from "./ui.jsx";

const VIEWS = [["atras", "Atrás do carro"], ["bordo", "A bordo"], ["alto", "Pista inteira"]];
const RATES = [[0.5, "0,5×"], [1, "1×"], [2, "2×"], [4, "4×"]];

/** Última leitura do carro até o tempo t. */
function reading(car, t) {
  let [lo, hi] = [0, car.length - 1];
  while (lo < hi) { const c = (lo + hi + 1) >> 1; if (car[c].t <= t) lo = c; else hi = c - 1; }
  return car[lo];
}

function Player({ path, cars }) {
  const [scene, setScene] = useState(null);
  const [clock, setClock] = useState({ t: 0, playing: false });
  const [view, setView] = useState("atras");
  const [rate, setRate] = useState(1);
  const [follow, setFollow] = useState(0);
  const [failed, setFailed] = useState(false);
  const end = Math.max(...cars.map((c) => c.end));
  const mount = async (host) => (await import("../three/replay.js")).mountReplay(host, { path, onTick: setClock,
    cars: cars.map((c) => ({ driver: racer(c.driver), compound: c.compound, at: c.at, end: c.end })) });
  useEffect(() => { scene?.set({ view, rate, follow }); }, [scene, view, rate, follow]);

  // quem passou primeiro pelo ponto onde o outro está agora
  const now = cars.map((c) => ({ ...c, s: c.at(Math.min(clock.t, c.end)), car: reading(c.car, c.start + Math.min(clock.t, c.end) * 1000) }));
  const leader = now.reduce((a, b) => (b.s > a.s || (b.s === a.s && b.end < a.end) ? b : a));
  const done = clock.t >= end;
  const best = Math.min(...cars.map((c) => c.end));
  const gap = (c) => {
    if (done) return c.end === best ? formatLaptime(c.end) : `+${(c.end - best).toFixed(3)}`;
    if (c.number === leader.number) return cars.length > 1 ? "Na frente" : "";
    return `+${Math.max(0, Math.min(clock.t, c.end) - timeAt(leader.at, c.s, leader.end)).toFixed(2)} s`;
  };

  if (failed) return <Info>Este navegador não conseguiu abrir a cena 3D. As outras abas mostram a mesma volta em gráficos.</Info>;
  return (
    <>
      <div className="replay">
        <Scene mount={mount} onReady={setScene} className="film"
          onFail={() => setFailed(true)} label={`Replay em 3D da volta de ${cars.map((c) => c.driver.acronym).join(" e ")}`} />
        <div className="hud">
          {now.map((c, i) => (
            <button key={c.number} type="button" style={{ "--team": c.driver.teamRaw }} aria-pressed={i === follow} title={`Seguir ${c.driver.acronym}`} onClick={() => setFollow(i)}>
              <b>{c.driver.acronym}</b>
              <span className="kmh">{c.car.speed}<small> km/h</small></span>
              <span className="gear">{c.car.n_gear ? `${c.car.n_gear}ª` : "N"}</span>
              <span className="pedals" aria-hidden="true"><i style={{ scale: `${Math.min(100, c.car.throttle ?? 0) / 100} 1` }} /><i className="brk" style={{ scale: `${c.car.brake ? 1 : 0} 1` }} /></span>
              <em>{gap(c)}</em>
            </button>
          ))}
        </div>
      </div>
      <div className="player">
        <button type="button" className="play press" disabled={!scene} onClick={() => scene.set({ playing: !clock.playing })}
          aria-label={clock.playing ? "Pausar" : done ? "Rever a volta" : "Reproduzir"}>
          <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d={clock.playing ? "M4 2.5h3v11H4zM9 2.5h3v11H9z" : "M4 2l9.5 6L4 14z"} /></svg>
        </button>
        <input className="seek" type="range" min="0" max={end} step="0.1" value={clock.t} disabled={!scene} aria-label="Momento da volta" aria-valuetext={formatLaptime(clock.t)}
          style={{ "--done": `${(clock.t / end) * 100}%` }} onChange={(e) => scene.set({ t: Number(e.target.value), playing: false })} />
        <output>{formatLaptime(clock.t)}</output>
      </div>
      <div className="fields">
        <Select label="Câmera" value={view} onChange={setView} items={VIEWS} />
        {cars.length > 1 && <Select label="Seguir" value={follow} onChange={(v) => setFollow(Number(v))} items={cars.map((c, i) => [i, `${c.driver.acronym} · volta ${c.lap}`])} />}
        <Select label="Velocidade" value={rate} onChange={(v) => setRate(Number(v))} items={RATES} />
      </div>
    </>
  );
}

/** Volta em 3D: as voltas escolhidas largam juntas e correm com a posição e a velocidade medidas. */
export default function Replay({ ctx, laps, traces, fetchWindow }) {
  return (
    <>
      <Heading title="Volta em 3D" how={traces.length > 1 ? "As voltas escolhidas começam juntas, para ver onde um piloto abre do outro." : "Adicione outro piloto para os dois carros correrem juntos."} />
      <Loaded deps={[]} load={async () => {
        const [locations, [stints]] = await Promise.all([Promise.all(traces.map((t) => fetchWindow("location", t))), loadAll(ctx, ["stints"])]);
        const path = buildPath(locations.find((l) => l.length >= 20) ?? []);
        if (!path) return { cars: [] };
        const used = stintsTable(stints, laps);
        const cars = traces.map((t, i) => {
          const w = lapWindow(laps, t.number, t.lap);
          const p = progress(path, locations[i], w.start);
          const stint = used.find((s) => s.number === t.number && t.lap >= s.start && t.lap <= s.end);
          return p && { number: t.number, lap: t.lap, driver: t.driver, car: t.car, start: w.start, end: (w.end - w.start) / 1000, at: p.at,
            compound: (stint?.compound ?? "SOFT").toUpperCase() };
        }).filter(Boolean);
        return { path, cars };
      }}>
        {({ path, cars }) => (cars.length ? <Player path={path} cars={cars} /> : <Info>Sem dados de localização para essa volta.</Info>)}
      </Loaded>
      <Note>Traçado, altura, posição e velocidade vêm dos dados da sessão. Carros, largura da pista e cenário são ilustrativos, e os carros
        andam lado a lado para não se sobreporem.</Note>
    </>
  );
}
