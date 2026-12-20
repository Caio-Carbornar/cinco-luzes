import { useId, useLayoutEffect, useRef, useState } from "react";
import { useDropdown } from "./useDropdown.js";

const MAX_HEIGHT = 352;
const EDGE = 8; // folga até a borda da janela
const plain = (text) => String(text).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Lista de escolha única. items: [[valor, texto]]; onChange recebe o valor como texto, igual ao <select>. */
export default function Select({ label, items, value, onChange }) {
  const id = useId();
  const root = useRef(null);
  const button = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: "", at: 0 });
  const { state, isOpen, open, close } = useDropdown(root, button);
  const [active, setActive] = useState(0);
  const [byKey, setByKey] = useState(false); // o teclado mostra um contorno; o mouse, só o fundo
  const chosen = items.findIndex(([v]) => String(v) === String(value));

  const show = (index = Math.max(chosen, 0), key = false) => {
    if (!items.length) return;
    setActive(index);
    setByKey(key);
    open();
    button.current.focus(); // o Safari não foca botões ao clicar
  };
  const pick = (index) => {
    close();
    if (index !== chosen && items[index]) onChange(String(items[index][0]));
  };

  // cabe na janela: abre para cima se faltar espaço embaixo e se afasta da borda, sempre crescendo a partir do campo
  useLayoutEffect(() => {
    if (!isOpen) return;
    const el = list.current;
    const at = button.current.getBoundingClientRect();
    const below = window.innerHeight - at.bottom - 2 * EDGE;
    const above = at.top - 2 * EDGE;
    el.style.maxHeight = "none";
    const up = below < Math.min(el.offsetHeight, MAX_HEIGHT) && above > below;
    el.style.maxHeight = `${Math.max(Math.min(MAX_HEIGHT, up ? above : below), 120)}px`;
    const limit = document.documentElement.clientWidth - el.offsetWidth - EDGE;
    const left = Math.max(Math.min(at.left, limit), EDGE) - at.left;
    el.dataset.up = up;
    el.style.left = `${left}px`;
    el.style.transformOrigin = `${-left}px ${up ? "100%" : "0"}`;
    const option = el.children[active];
    el.scrollTop = option.offsetTop - (el.clientHeight - option.offsetHeight) / 2;
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = (index) => {
    const el = list.current;
    const option = el.children[index];
    setActive(index);
    setByKey(true);
    if (option.offsetTop < el.scrollTop) el.scrollTop = option.offsetTop - 6;
    const end = option.offsetTop + option.offsetHeight - el.clientHeight;
    if (end > el.scrollTop) el.scrollTop = end + 6;
  };

  /** Digitar o começo do nome leva até ele; repetir a letra passa para o próximo. */
  const search = (key) => {
    const t = typed.current;
    const now = Date.now();
    t.text = now - t.at > 700 ? plain(key) : t.text + plain(key);
    t.at = now;
    const same = [...t.text].every((c) => c === t.text[0]);
    const find = same ? t.text[0] : t.text;
    const from = isOpen ? active : Math.max(chosen, 0);
    const order = items.map((_, i) => (from + i + (same ? 1 : 0)) % items.length);
    const hit = order.find((i) => plain(items[i][1]).startsWith(find));
    if (hit === undefined) return;
    if (isOpen) move(hit); else show(hit, true);
  };

  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey) return;
    const last = items.length - 1;
    const to = { ArrowDown: active + 1, ArrowUp: active - 1, PageDown: active + 8, PageUp: active - 8, Home: 0, End: last }[e.key];
    const typing = e.key === " " && typed.current.text && Date.now() - typed.current.at < 700;
    if (e.key === "Tab") { close(); return; }
    if (to !== undefined && !e.altKey) {
      if (isOpen) move(Math.min(Math.max(to, 0), last)); else show(undefined, true);
    } else if (e.key === "Enter" || (e.key === " " && !typing)) {
      if (isOpen) pick(active); else show(undefined, true);
    } else if (e.key.length === 1 && !e.altKey) search(e.key);
    else return;
    e.preventDefault();
  };

  return (
    <div className="field" ref={root}>
      <span id={`${id}-label`} onClick={() => button.current.focus()}>{label}</span>
      <button type="button" ref={button} role="combobox" aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={`${id}-list`}
        aria-labelledby={`${id}-label`} aria-activedescendant={isOpen ? `${id}-${active}` : undefined} onClick={() => (isOpen ? close() : show())}
        onKeyDown={onKeyDown} onKeyUp={(e) => { if (e.key === " ") e.preventDefault(); }} onBlur={close}>{items[chosen]?.[1] ?? ""}</button>
      {state !== "closed" && (
        // segurar o mousedown mantém o foco no campo
        <div ref={list} id={`${id}-list`} className="drop options" data-state={state} data-keys={byKey} role="listbox" aria-labelledby={`${id}-label`}
          onMouseDown={(e) => e.preventDefault()}>
          {items.map(([v, text], i) => (
            <div key={v} id={`${id}-${i}`} role="option" aria-selected={i === chosen} data-active={i === active} onClick={() => pick(i)}
              onPointerMove={(e) => { if (e.pointerType === "mouse" && (i !== active || byKey)) { setActive(i); setByKey(false); } }}>
              <span>{text}</span>
              {i === chosen && <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 4.8" /></svg>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
