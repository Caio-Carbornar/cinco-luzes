// Modo claro ou escuro. Segue o sistema até a pessoa escolher; escolher o mesmo que o sistema volta a segui-lo.
import { useSyncExternalStore } from "react";

const KEY = "tema"; // também lida em public/theme.js, que define o modo antes da primeira pintura
const system = window.matchMedia("(prefers-color-scheme: dark)");
const root = document.documentElement;
const listeners = new Set();

const fromSystem = () => (system.matches ? "dark" : "light");
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

function apply(theme) {
  if (root.dataset.theme === theme) return;
  root.dataset.switching = ""; // tudo muda de cor junto, sem cada botão atrasar no seu tempo
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#000000" : "#F7F7F7";
  listeners.forEach((f) => f());
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.switching));
}

system.addEventListener("change", () => { if (!saved()) apply(fromSystem()); });
window.addEventListener("storage", (e) => { if (e.key === KEY) apply(e.newValue ?? fromSystem()); }); // outra aba

const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const useDark = () => useSyncExternalStore(subscribe, () => root.dataset.theme === "dark");

// Heroicons (outline), licença MIT
const SUN = "M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z";
const MOON = "M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z";

export function ThemeToggle() {
  const dark = useDark();
  const text = dark ? "Usar modo claro" : "Usar modo escuro";
  const toggle = () => {
    const next = dark ? "light" : "dark";
    try {
      if (next === fromSystem()) localStorage.removeItem(KEY); else localStorage.setItem(KEY, next);
    } catch { /* vale até fechar a página */ }
    apply(next);
  };
  return (
    <button type="button" className="theme" onClick={toggle} aria-label={text} title={text}>
      {[[SUN, dark], [MOON, !dark]].map(([d, on]) => <svg key={d} data-shown={on} viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>)}
    </button>
  );
}
