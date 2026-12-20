import { useLayoutEffect, useMemo, useRef, useState } from "react";

const empty = (v) => v === null || v === undefined || v === "" || Number.isNaN(v);

function order(rows, sort, col) {
  if (!sort) return rows;
  const value = col.sort ?? ((r) => r[col.key]);
  const dir = (col.desc ? -1 : 1) * (sort.flip ? -1 : 1);
  return [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    if (empty(x) || empty(y)) return empty(x) - empty(y); // sem valor fica no fim
    return (typeof x === "string" ? x.localeCompare(y, "pt-BR") : x - y) * dir;
  });
}

/**
 * Tabela padrão de pilotos (torre de cronometragem), usada em todas as páginas.
 * Clicar no título de uma coluna ordena; clicar de novo inverte.
 *
 * rows: [{ number, pos, id?, ...valores }]
 * cols: [{ key, label, width, fmt?, render?, best?: "min"|"max", desc?, sort?, left?, optional? }]
 *   best: destaca em roxo a melhor marca; desc: o maior valor vem primeiro;
 *   optional: some no celular; end: vai para o fim no celular; sort: valor usado para ordenar (false desliga).
 * ranked: a primeira coluna é a colocação na ordem atual, não um dado da linha.
 * minWidth: abaixo dessa largura a tabela rola na horizontal.
 */
export default function Tower({ ctx, rows, cols, label, posLabel = "Pos", ranked = false, minWidth = "0" }) {
  const [sort, setSort] = useState(null); // { key, flip }
  const body = useRef(null);
  const before = useRef(null);
  const scrolls = minWidth !== "0";

  const best = useMemo(() => Object.fromEntries(cols.filter((c) => c.best).map((c) => {
    const values = rows.map((r) => r[c.key]).filter((v) => !empty(v));
    return [c.key, values.length ? Math[c.best](...values) : null];
  })), [rows, cols]);
  const active = sort && cols.find((c) => c.key === sort.key);
  const sorted = order(rows, active ? sort : null, active);

  const sortBy = (key) => {
    // guarda onde cada linha está agora, mesmo no meio de um deslize
    before.current = new Map([...body.current.children].map((el) => [el.dataset.id, el.getBoundingClientRect().top]));
    setSort(key === null ? null : { key, flip: sort?.key === key ? !sort.flip : false });
  };

  // Reordenação com deslize (transitions.dev, "Table sort reorder").
  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (!from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const moving = [...body.current.children].map((el) => {
      el.getAnimations().forEach((a) => a.cancel());
      return [el, from.get(el.dataset.id) - el.getBoundingClientRect().top];
    });
    for (const [el, dy] of moving) {
      if (Math.abs(dy) >= 0.5) {
        el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }],
          { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      }
    }
  }, [sort]);

  const base = "2.2rem 4px minmax(7rem, 1fr)";
  const style = {
    "--cols": [base, ...cols.map((c) => c.width)].join(" "),
    "--cols-m": [scrolls ? base : "1.8rem 4px minmax(2.9rem, 1fr)", ...[...cols].sort((a, b) => Boolean(a.end) - Boolean(b.end)).filter((c) => !c.optional).map((c) => c.width)].join(" "),
    "--min": minWidth,
  };
  const cls = (c) => `c${c.left ? " l" : ""}${c.optional ? " opt" : ""}${c.end ? " end" : ""}`;
  const direction = (c) => (Boolean(c.desc) !== sort.flip ? "descending" : "ascending");

  return (
    <div className={`tower${scrolls ? " scrolls" : ""}`} role="table" aria-label={label} tabIndex={scrolls ? 0 : undefined} style={style}>
      <div className="r hd" role="row">
        <span className="pos" role="columnheader">
          {sort ? <button type="button" onClick={() => sortBy(null)} title="Voltar à ordem original">{posLabel}</button> : posLabel}
        </span>
        <span role="presentation" />
        <span role="columnheader">Piloto</span>
        {cols.map((c) => {
          const on = active?.key === c.key;
          return (
            <span key={c.key} className={cls(c)} role="columnheader" aria-sort={on ? direction(c) : undefined}>
              {c.sort === false ? c.label : (
                <button type="button" data-on={on || undefined} onClick={() => sortBy(c.key)}>
                  {c.label}
                  {on && <svg data-dir={direction(c)} viewBox="0 0 8 8" width="8" height="8" aria-hidden="true"><path d="M4 1.5 7 6.5H1z" /></svg>}
                </button>
              )}
            </span>
          );
        })}
      </div>
      <div ref={body} role="rowgroup">
        {sorted.map((r, i) => {
          const d = ctx.drivers.get(r.number);
          const id = String(r.id ?? r.number);
          return (
            <div key={id} data-id={id} className={`r${ctx.selected.includes(r.number) ? " me" : ""}`} role="row" title={d?.team}>
              <span className="pos" role="cell">{ranked ? i + 1 : r.pos ?? "—"}</span>
              <span className="bar" role="presentation" style={{ "--team": d?.teamRaw ?? "#888" }} />
              <span className="nm" role="cell"><b>{d?.acronym ?? `#${r.number}`}</b><span>{d?.lastName ?? "fora desta sessão"}</span></span>
              {cols.map((c) => {
                const v = r[c.key];
                const text = c.render ? c.render(r) : empty(v) ? "—" : c.fmt ? c.fmt(v) : v;
                return (
                  <span key={c.key} className={cls(c)} role="cell">
                    {c.best && !empty(v) && v === best[c.key] ? <span className="fl">{text}</span> : text}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
