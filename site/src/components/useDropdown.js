// Abrir e fechar de "Menu with nested items", da comunidade do transitions.dev
// (https://transitions.dev/studio.html?id=cpue1TSUPYk): 250 ms para abrir, 150 ms para fechar. O visual fica em .drop, no CSS.
import { useEffect, useState } from "react";

const CLOSE_MS = 150; // o mesmo que --quick, em style.css

/** Estado "open", "closing" (animação de saída) ou "closed"; dá para reabrir no meio da saída. Fecha com Esc ou um toque fora. */
export function useDropdown(root, button) {
  const [state, setState] = useState("closed");
  const isOpen = state === "open";
  const close = () => setState((s) => (s === "open" ? "closing" : s));

  useEffect(() => {
    if (state !== "closing") return undefined;
    const timer = setTimeout(() => setState("closed"), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const outside = (e) => { if (!root.current.contains(e.target)) close(); };
    const escape = (e) => { if (e.key === "Escape") { close(); button.current.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [isOpen, root, button]);

  return { state, isOpen, open: () => setState("open"), close };
}
