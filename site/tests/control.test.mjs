// Confere a tradução das mensagens da direção de prova com textos reais da OpenF1.
import assert from "node:assert/strict";
import test from "node:test";
import { translateControl } from "../src/lib/control.js";

const check = (pairs) => pairs.forEach(([message, wanted]) => assert.equal(translateControl(message), wanted));

test("bandeiras e safety car", () => check([
  ["DOUBLE YELLOW IN TRACK SECTOR 8", "Bandeira amarela dupla no setor 8 da pista"],
  ["WAVED BLUE FLAG FOR CAR 55 (SAI) TIMED AT 18:29:29", "Bandeira azul para SAI"],
  ["BLACK AND WHITE FLAG FOR CAR 63 (RUS) - TRACK LIMITS", "Bandeira preta e branca para RUS: limites de pista"],
  ["WAVED BLUE FLAG FOR CAR 43 TIMED AT 14:32:51", "Bandeira azul para o carro 43"],
  ["CORRECTION: CAR 1 (VER) OFF TRACK AND CONTINUED AT TURN 11", "Correção: VER saiu da pista e continuou na curva 11"],
  ["VSC DEPLOYED", "Safety car virtual acionado"],
]));

test("voltas anuladas", () => check([
  ["CAR 1 (NOR) TIME 1:30.111 DELETED - TRACK LIMITS AT TURN 7 LAP 57 18:28:59", "Tempo de NOR (1:30.111) anulado: limites de pista na curva 7, volta 57"],
  ["CAR 14 (ALO) LAP DELETED - TRACK LIMITS AT TURN 4 LAP 34 18:58:59 (PIT)", "Volta de ALO anulada: limites de pista na curva 4, volta 34 (entrou nos boxes)"],
  ["CAR 43 (COL) LAP 13 WILL BE REINSTATED", "Volta 13 de COL será devolvida"],
]));

test("incidentes e punições", () => check([
  ["FIA STEWARDS: TURN 6 INCIDENT INVOLVING CAR 1 (NOR) WILL BE INVESTIGATED AFTER THE RACE - LEAVING THE TRACK AND GAINING AN ADVANTAGE (18:28:59)",
    "Comissários: incidente na curva 6 com NOR será investigado após a corrida: sair da pista e ganhar vantagem"],
  ["LAP 1 TURN 1 INCIDENT INVOLVING CARS 4 (NOR) AND 21 (DEV) NOTED - CAUSING A COLLISION",
    "Incidente na curva 1, volta 1, com NOR e DEV registrado: causar uma colisão"],
  ["FIA STEWARDS: TURN 6 INCIDENT INVOLVING CARS 41 (LIN) AND 10 (GAS) - CAUSING A COLLISION - UNDER INVESTIGATION (17:04:14)",
    "Comissários: incidente na curva 6 com LIN e GAS sob investigação: causar uma colisão"],
  ["FIA STEWARDS: PENALTY SERVED - 10 SECOND TIME PENALTY FOR CAR 81 (PIA) - CAUSING A COLLISION (16:25:37)",
    "Comissários: punição cumprida: punição de 10 segundos para PIA: causar uma colisão"],
  ["FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 18 (STR) - TRACK LIMITS (5TH OFFENCE)",
    "Comissários: punição de 5 segundos para STR: limites de pista, 5ª infração"],
]));

test("sem fórmula conhecida, fica o original", () => {
  for (const message of ["THIS IS A TEST MESSAGE ", "", null, "constructor",
    "FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 4 (NOR) - A BRAND NEW REASON"]) assert.equal(translateControl(message), null);
});
