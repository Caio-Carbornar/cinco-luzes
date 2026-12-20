// Adaptado do MP3 Player da Delta Components (https://www.deltacomponents.dev/docs/mp3-player), licença MIT.
// Mudanças: sem Tailwind nem Base UI, textos em português, duração buscada só quando o player aparece na tela.
import { useEffect, useRef, useState } from "react";

const RATES = [1, 1.25, 1.5, 2];
const ACTIONS = ["play", "pause", "seekto"];
const ICONS = { play: "M4.5 2.5 13 8l-8.5 5.5z", pause: "M4 2.5h3v11H4zM9 2.5h3v11H9z" };

const formatTime = (s) => {
  const whole = Number.isFinite(s) && s > 0 ? Math.floor(s) : 0;
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

let current = null; // só um áudio toca por vez na página

/** title e artist também aparecem na tela de bloqueio e nos controles de mídia do sistema. */
export default function MP3Player({ src, title, artist, className = "" }) {
  const box = useRef(null);
  const audio = useRef(null);
  const [near, setNear] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [paused, setPaused] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [rate, setRate] = useState(1);

  // a lista pode ter dezenas de rádios: cada um só busca a duração quando aparece
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); seen.disconnect(); } });
    seen.observe(box.current);
    return () => seen.disconnect();
  }, []);

  // timeupdate só avisa umas quatro vezes por segundo; assim a barra desliza
  useEffect(() => {
    if (paused) return undefined;
    let frame = requestAnimationFrame(function tick() {
      if (audio.current) setTime(audio.current.currentTime);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [paused]);

  useEffect(() => {
    const el = audio.current;
    return () => {
      el.pause();
      if (current !== el) return;
      current = null;
      if (!("mediaSession" in navigator)) return;
      navigator.mediaSession.metadata = null;
      ACTIONS.forEach((a) => navigator.mediaSession.setActionHandler(a, null));
    };
  }, []);

  const toggle = () => {
    if (audio.current.paused) audio.current.play().catch(() => {}); // a falha chega por onError
    else audio.current.pause();
  };
  const seek = (t) => {
    const to = Math.min(Math.max(t, 0), audio.current.duration || 0);
    audio.current.currentTime = to;
    setTime(to);
  };
  const started = () => {
    const el = audio.current;
    if (current && current !== el) current.pause();
    current = el;
    setPaused(false);
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist });
    const run = { play: () => el.play().catch(() => {}), pause: () => el.pause(), seekto: (d) => seek(d.seekTime ?? 0) };
    ACTIONS.forEach((a) => navigator.mediaSession.setActionHandler(a, run[a]));
  };
  const onKeyDown = (e) => {
    // rádios duram poucos segundos, então os passos são curtos
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key];
    if (step) seek(time + step);
    else if (e.key === " ") toggle();
    else return;
    e.preventDefault();
  };
  const nextRate = () => { audio.current.playbackRate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; };

  const loading = waiting && !paused;
  const shown = loading ? "loading" : paused ? "play" : "pause";
  return (
    <div ref={box} className={`mp3 ${className}`} role="group" aria-label={title}>
      <button type="button" className="go press" onClick={toggle} disabled={failed} aria-label={paused ? "Reproduzir" : "Pausar"}>
        {Object.entries(ICONS).map(([k, d]) => <svg key={k} data-shown={shown === k} viewBox="0 0 16 16" aria-hidden="true"><path d={d} /></svg>)}
        <i data-shown={loading} />
      </button>
      {failed ? <span className="off" role="status">Áudio indisponível</span> : (
        <>
          <span className="at">{formatTime(time)}</span>
          <input className="seek" type="range" min="0" max={duration || 1} step="0.01" value={time} disabled={!duration} aria-label="Posição no áudio"
            aria-valuetext={`${formatTime(time)} de ${formatTime(duration)}`} style={{ "--done": `${(time / (duration || 1)) * 100}%` }}
            onChange={(e) => seek(Number(e.target.value))} onKeyDown={onKeyDown} />
          <span className="at">{duration ? `-${formatTime(Math.ceil(duration - time))}` : "-:--"}</span>
          <button type="button" className="rate press" onClick={nextRate} aria-label={`Velocidade ${rate.toLocaleString("pt-BR")}×`}>{rate.toLocaleString("pt-BR")}×</button>
        </>
      )}
      {/* o servidor dos áudios é outro, e nesse caso o navegador abre o arquivo em vez de salvá-lo */}
      <a className="icon press" href={src} download target="_blank" rel="noreferrer" aria-label="Abrir o arquivo para baixar" title="Abrir o arquivo para baixar">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 2v7.5M4.8 6.5 8 9.7l3.2-3.2M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" /></svg>
      </a>
      <audio ref={audio} src={src} preload={near ? "metadata" : "none"} hidden
        onDurationChange={(e) => setDuration(Number.isFinite(e.target.duration) ? e.target.duration : 0)}
        onPlay={started} onPause={() => setPaused(true)} onEnded={() => setPaused(true)} onTimeUpdate={(e) => setTime(e.target.currentTime)}
        onWaiting={() => setWaiting(true)} onPlaying={() => setWaiting(false)} onCanPlay={() => setWaiting(false)}
        onRateChange={(e) => setRate(e.target.playbackRate)} onError={() => { setFailed(true); setPaused(true); }} />
    </div>
  );
}
