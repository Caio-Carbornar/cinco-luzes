import { useEffect, useRef, useState } from "react";

/** Dados do piloto que os modelos usam. */
export const racer = (d) => ({ number: d.number, acronym: d.acronym, color: d.teamRaw, second: d.dash });

/**
 * Área de uma cena 3D. O código dela só é baixado quando a área aparece na página.
 * mount(host) devolve (uma promessa de) { dispose, ... }, entregue em onReady.
 */
export function Scene({ mount, onReady, onFail, className, label }) {
  const host = useRef(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let scene = null;
    let gone = false;
    mount(host.current).then((s) => {
      if (gone) { s.dispose(); return; }
      scene = s;
      setReady(true);
      onReady(s);
    }, (error) => { // sem WebGL ou sem conexão: a página segue sem o 3D
      console.warn("Cena 3D indisponível:", error);
      if (gone) return;
      setFailed(true);
      onFail?.();
    });
    return () => { gone = true; onReady(null); scene?.dispose(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (failed) return null;
  return <div ref={host} className={`scene ${className}`} data-ready={ready} role="img" aria-label={label} />;
}

const REST = -1.12;
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Capacete do piloto. Dá uma volta quando `spin` muda para verdadeiro ou o mouse passa. */
export function Helmet({ driver, spin = false }) {
  const canvas = useRef(null);
  const turn = useRef(() => {});
  const { number, acronym, color, second } = racer(driver);
  useEffect(() => {
    let request = 0;
    let gone = false;
    import("../three/portraits.js").then(({ portrait }) => portrait(canvas.current, { number, acronym, color, second })).then((draw) => {
      if (gone) return;
      draw(REST);
      canvas.current.dataset.ready = "true";
      turn.current = () => {
        if (request || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let start = null;
        const step = (now) => {
          start ??= now;
          const t = Math.min(1, (now - start) / 900);
          draw(REST + easeInOut(t) * Math.PI * 2);
          request = t < 1 ? requestAnimationFrame(step) : 0;
        };
        request = requestAnimationFrame(step);
      };
    }).catch((error) => console.warn("Capacete 3D indisponível:", error));
    return () => { gone = true; cancelAnimationFrame(request); turn.current = () => {}; };
  }, [number, acronym, color, second]);
  useEffect(() => { if (spin) turn.current(); }, [spin]);
  return <canvas ref={canvas} className="helmet" aria-hidden="true" onPointerEnter={(e) => e.pointerType === "mouse" && turn.current()} />;
}
