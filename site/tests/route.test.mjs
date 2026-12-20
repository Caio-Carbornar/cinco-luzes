// Links antigos precisam continuar abrindo o lugar certo.
import assert from "node:assert/strict";
import test from "node:test";
import { href, parse } from "../src/route.js";

const to = (hash) => { const { page, view, params } = parse(hash); return href(page, view, params); };

test("páginas que mudaram de lugar", () => {
  assert.equal(to("#/campeonato?s=9"), "#/temporada/campeonato?s=9");
  assert.equal(to("#/calendario"), "#/temporada/calendario");
  assert.equal(to("#/calendario/passadas?s=9"), "#/temporada/calendario?s=9&etapas=passadas");
  assert.equal(to("#/radio?s=9&p=1,4"), "#/corrida/radio?s=9&p=1,4");
  assert.equal(to("#/corrida/paradas"), "#/corrida/pneus");
  assert.equal(to("#/voltas/setores"), "#/voltas/velocidade");
});
test("endereços atuais não mudam", () => {
  for (const h of ["#/visao-geral", "#/corrida/posicoes?p=", "#/corrida/radio", "#/voltas/velocidade", "#/telemetria/mapa?t=1:36,81:37", "#/temporada/campeonato"]) {
    assert.equal(to(h), h);
    assert.equal(parse(h).moved, false);
  }
  assert.deepEqual([parse("").page, parse("").view], ["", ""]);
});
