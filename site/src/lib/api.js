// Cliente da OpenF1 para o navegador: fila (a API limita pedidos por segundo),
// novas tentativas e cache local.

const BASE = "https://api.openf1.org/v1";
const STORE = "openf1-v1";
// Limites medidos da API gratuita: 3 pedidos por segundo e 30 por minuto, por conexão.
const GAP_MS = 350;
const PER_MINUTE = 28; // folga para outra aba ou aparelho na mesma rede
const PARALLEL = 3;
const ATTEMPTS = 4;

export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// ------------------------------------------------------------------ fila
const waiting = [];
const LOG = "openf1-pedidos"; // horário dos últimos pedidos; sobrevive a recarregar a página
let active = 0;
let timer = null;
let sent = [];
let resumeAt = 0; // quando a fila volta a andar, se estiver parada pelo limite
let pausedAt = 0; // quando essa parada começou

const listeners = new Set();
/** Para a interface avisar que a espera é pelo limite da API. */
export const pausedUntil = () => resumeAt;
export const pausedSince = () => pausedAt;
export function onPause(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function setResume(at) {
  if (at === resumeAt) return;
  if (!resumeAt) pausedAt = Date.now();
  resumeAt = at;
  listeners.forEach((l) => l());
}

function readLog() {
  try { sent = JSON.parse(localStorage.getItem(LOG)) ?? []; } catch { /* sem armazenamento: vale a lista em memória */ }
  sent = sent.filter((t) => t <= Date.now() && t > Date.now() - MINUTE);
}
function writeLog() {
  try { localStorage.setItem(LOG, JSON.stringify(sent)); } catch { /* idem */ }
}

function pump() {
  if (timer || !waiting.length || active >= PARALLEL) return;
  readLog();
  const now = Date.now();
  const full = sent.length >= PER_MINUTE ? sent.at(-PER_MINUTE) + MINUTE : 0;
  const blocked = Math.max(full, resumeAt);
  setResume(blocked > now ? blocked : 0);
  const at = Math.max(blocked, (sent.at(-1) ?? 0) + GAP_MS);
  timer = setTimeout(() => {
    timer = null;
    // outra aba pode ter usado a vez durante a espera
    readLog();
    if (resumeAt > Date.now() || sent.length >= PER_MINUTE) { pump(); return; }
    setResume(0);
    sent.push(Date.now());
    writeLog();
    active += 1;
    waiting.shift()();
    pump();
  }, Math.max(0, at - now));
}

/** A API recusou: para a fila inteira, em vez de cada pedido insistir sozinho. */
function pause(seconds) {
  setResume(Math.max(resumeAt, Date.now() + seconds * 1000));
}

async function queued(task) {
  await new Promise((resolve) => { waiting.push(resolve); pump(); });
  try {
    return await task();
  } finally {
    active -= 1;
    pump();
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --------------------------------------------------------------- pedidos
export function buildUrl(endpoint, params = {}, filters = []) {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  // filtros com operador: ["date", ">=", "2026-..."]
  for (const [key, op, value] of filters) {
    parts.push(`${key}${encodeURIComponent(op)}${encodeURIComponent(value)}`.replace("%3D", "="));
  }
  return `${BASE}/${endpoint}${parts.length ? `?${parts.join("&")}` : ""}`;
}

async function request(url) {
  for (let attempt = 1; ; attempt += 1) {
    let resp = null;
    try {
      resp = await queued(async () => {
        const r = await fetch(url, { headers: { Accept: "application/json" } });
        if (r.status === 429) pause(Math.min(60, Number(r.headers.get("retry-after")) || 20));
        return r;
      });
    } catch {
      if (attempt >= 3) throw new ApiError("Sem conexão com a OpenF1. Confira sua internet e tente de novo.");
    }
    if (resp) {
      if (resp.status === 404) return []; // a OpenF1 responde 404 quando não há dados
      if (resp.status === 401 || resp.status === 403) {
        throw new ApiError("Durante sessões ao vivo, a OpenF1 libera os dados só para assinantes. "
          + "Tente de novo cerca de 30 minutos depois do fim da sessão.", resp.status);
      }
      if (resp.ok) {
        const data = await resp.json();
        return Array.isArray(data) ? data : [];
      }
      if ((resp.status !== 429 && resp.status < 500) || attempt >= ATTEMPTS) {
        throw new ApiError(resp.status === 429
          ? "Muitos pedidos à OpenF1 em pouco tempo. Espere um minuto e tente de novo."
          : `A OpenF1 respondeu com erro ${resp.status}. Tente de novo em instantes.`, resp.status);
      }
      if (resp.status === 429) continue; // a fila já está em pausa
    }
    await sleep(1500 * 2 ** (attempt - 1));
  }
}

// ----------------------------------------------------------------- cache
const memory = new Map(); // url -> { until, promise }

async function openStore() {
  try {
    return "caches" in globalThis ? await caches.open(STORE) : null;
  } catch {
    return null; // navegação privada ou página sem HTTPS
  }
}

async function readStore(store, url) {
  const hit = await store?.match(url);
  if (!hit || Number(hit.headers.get("x-until")) < Date.now()) return null;
  return hit.json();
}

async function writeStore(store, url, rows, ttl) {
  try {
    await store?.put(url, new Response(JSON.stringify(rows), {
      headers: { "content-type": "application/json", "x-until": String(Date.now() + ttl) },
    }));
  } catch { /* sem espaço: segue só com o cache em memória */ }
}

/** Linhas de um endpoint. `ttl` é por quanto tempo a resposta vale, em ms. */
export function get(endpoint, params = {}, { ttl = DAY, filters = [] } = {}) {
  const url = buildUrl(endpoint, params, filters);
  const hit = memory.get(url);
  if (hit && hit.until > Date.now()) return hit.promise;

  const entry = { until: Date.now() + ttl, promise: null };
  entry.promise = (async () => {
    const store = ttl >= MINUTE ? await openStore() : null;
    const saved = await readStore(store, url);
    if (saved) return saved;
    const rows = await request(url);
    if (rows.length) await writeStore(store, url, rows, ttl);
    else entry.until = Math.min(entry.until, Date.now() + MINUTE); // pode aparecer logo
    return rows;
  })();
  entry.promise.catch(() => { if (memory.get(url) === entry) memory.delete(url); });
  memory.set(url, entry);
  return entry.promise;
}

export async function clearCache() {
  memory.clear();
  if ("caches" in globalThis) await caches.delete(STORE).catch(() => {});
}

/** Apaga do disco o que já venceu. */
export async function pruneCache() {
  const store = await openStore();
  if (!store) return;
  for (const req of await store.keys()) {
    const hit = await store.match(req);
    if (hit && Number(hit.headers.get("x-until")) < Date.now()) await store.delete(req);
  }
}
