// Tudo que define a tela fica no endereço (#/pagina/vista?s=sessao&p=pilotos),
// então qualquer tela pode ser compartilhada e o botão voltar funciona.

import { useEffect, useMemo, useSyncExternalStore } from "react";

const CHANGE = "routechange";

function subscribe(listener) {
  window.addEventListener("hashchange", listener);
  window.addEventListener(CHANGE, listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener(CHANGE, listener);
  };
}

// páginas e vistas que mudaram de lugar: os links antigos continuam valendo
const MOVED = {
  campeonato: "temporada/campeonato",
  calendario: "temporada/calendario",
  radio: "corrida/radio",
  "corrida/paradas": "corrida/pneus",
  "voltas/setores": "voltas/velocidade",
};

export function parse(hash) {
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?");
  const params = new URLSearchParams(query);
  const [from, rest = ""] = path.split("/");
  // o filtro do calendário era a vista (#/calendario/passadas)
  if (from === "calendario" && ["proximas", "passadas"].includes(rest)) params.set("etapas", rest);
  const [page = "", view = ""] = (MOVED[`${from}/${rest}`] ?? MOVED[from] ?? path).split("/");
  return { page, view, params, moved: Boolean(MOVED[`${from}/${rest}`] ?? MOVED[from]) };
}

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const route = useMemo(() => parse(hash), [hash]);
  useEffect(() => { if (route.moved) setParams({}); }, [route]); // troca o endereço antigo pelo novo
  return route;
}

export function href(page, view, params) {
  // vírgula e dois-pontos são válidos no endereço e deixam o link legível
  const query = params.toString().replaceAll("%2C", ",").replaceAll("%3A", ":");
  return `#/${page}${view ? `/${view}` : ""}${query ? `?${query}` : ""}`;
}

/** Muda parâmetros sem criar entrada no histórico. `null` remove. */
export function setParams(changes) {
  const { page, view, params } = parse(window.location.hash);
  for (const [k, v] of Object.entries(changes)) {
    if (v === null) params.delete(k); else params.set(k, String(v));
  }
  window.history.replaceState(null, "", href(page || "visao-geral", view, params));
  window.dispatchEvent(new Event(CHANGE));
}
