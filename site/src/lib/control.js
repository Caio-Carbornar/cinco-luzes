// Mensagens da direção de prova em português. A FIA escreve sempre com as mesmas fórmulas, então cada regra abaixo
// traduz uma delas. O que não se encaixa em nenhuma volta como null, e a tela mostra o texto original.

const REASONS = {
  "TRACK LIMITS": "limites de pista",
  "CAUSING A COLLISION": "causar uma colisão",
  IMPEDING: "atrapalhar outro piloto",
  "LEAVING THE TRACK AND GAINING AN ADVANTAGE": "sair da pista e ganhar vantagem",
  "LEAVING THE TRACK MULTIPLE TIMES AND GAINING AN ADVANTAGE": "sair da pista várias vezes e ganhar vantagem",
  "YELLOW FLAG INFRINGEMENT": "desrespeitar a bandeira amarela",
  "FAILING TO SLOW UNDER YELLOW FLAGS": "não reduzir em bandeira amarela",
  "OVERTAKING UNDER YELLOW FLAGS": "ultrapassar em bandeira amarela",
  "RED FLAG INFRINGEMENT": "desrespeitar a bandeira vermelha",
  "IGNORING BLUE FLAGS": "ignorar bandeiras azuis",
  "FORCING ANOTHER DRIVER OFF THE TRACK": "forçar outro piloto para fora da pista",
  "FORCING ANOTHER CAR OFF THE TRACK": "forçar outro carro para fora da pista",
  "UNSAFE RELEASE": "liberação insegura nos boxes",
  "RELEASING IN UNSAFE CONDITION": "liberar o carro em condição insegura",
  "SPEEDING IN THE PIT LANE": "excesso de velocidade no pit lane",
  "PIT LANE INFRINGEMENT": "infração no pit lane",
  "REVERSING IN THE PIT LANE": "dar ré no pit lane",
  "LEAVING PIT EXIT ON RED LIGHT": "sair dos boxes com luz vermelha",
  "ENTERING PIT LANE UNDER SAFETY CAR CONDITIONS": "entrar no pit lane durante o safety car",
  "CROSSING THE LINE AT PIT ENTRY": "cruzar a linha na entrada dos boxes",
  "CROSSING THE LINE AT PIT EXIT": "cruzar a linha na saída dos boxes",
  "DRIVING ERRATICALLY": "pilotagem errática",
  "DANGEROUS DRIVING": "pilotagem perigosa",
  "DRIVING UNNECESSARILY SLOWLY": "andar devagar sem necessidade",
  "DRIVING UNNECESSARILY SLOWLY IN PIT EXIT ROAD": "andar devagar sem necessidade na saída dos boxes",
  "DRIVING IN AN UNSAFE CONDITION": "pilotar em condição insegura",
  "UNSAFE CONDITION": "carro em condição insegura",
  "FALSE START": "queima de largada",
  "JUMP START": "queima de largada",
  "STARTING PROCEDURE INFRINGEMENT": "infração no procedimento de largada",
  "PRACTICE START INFRINGEMENT": "infração no treino de largada",
  "INCORRECT STARTING LOCATION": "posição de largada errada",
  "OUT OF POSITION": "fora de posição",
  "OUT OF POSITION AT SAFETY CAR LINE": "fora de posição na linha do safety car",
  "MOVING BEFORE SIGNAL": "movimento antes do sinal",
  "SAFETY CAR INFRINGEMENT": "infração durante o safety car",
  "VIRTUAL SAFETY CAR INFRINGEMENT": "infração durante o safety car virtual",
  "VSC INFRINGEMENT": "infração durante o safety car virtual",
  "MOVING UNDER BRAKING": "mudar de direção na freada",
  "MORE THAN ONE CHANGE OF DIRECTION": "mudar de direção mais de uma vez",
  "WEAVING ON STRAIGHT": "ziguezaguear na reta",
  "REJOINING UNSAFELY": "voltar à pista de forma insegura",
  "FAILING TO SERVE TIME PENALTY CORRECTLY": "não cumprir corretamente a punição de tempo",
  "FAILING TO FOLLOW RACE DIRECTORS INSTRUCTIONS": "não seguir as instruções da direção de prova",
  "MAXIMUM DELTA TIME": "tempo máximo de volta",
  "ESCAPE ROAD INSTRUCTIONS": "uso da área de escape",
  "KEEPING TO CORRECT SIDE OF THE BOLLARD": "passar pelo lado certo do balizador",
  "KEEPING TO CORRECT SIDE OF THE BOLLARD AT PIT ENTRY": "passar pelo lado certo do balizador na entrada dos boxes",
  "CONTINUING ON TRACK AFTER RECEIVING ASSISTANCE": "seguir na pista depois de receber ajuda",
  "ENTERING THE TRACK ON FOOT": "entrar na pista a pé",
  "CROSSING THE TRACK ON FOOT": "atravessar a pista a pé",
  "TYRE USAGE": "uso de pneus",
  "GENERAL SAFETY": "segurança geral",
  "CAR SAFETY LIGHTS": "luzes de segurança do carro",
  "MULTIPLE TRACK LIMITS": "limites de pista várias vezes",
  "MULTIPLE TRACK LIMIT INFRINGEMENTS": "limites de pista várias vezes",
  "UNSAFE REJOIN": "voltar à pista de forma insegura",
  "RELEASED IN UNSAFE CONDITION": "carro liberado em condição insegura",
  "RELEASED IN AN UNSAFE CONDITION": "carro liberado em condição insegura",
  "PIT STOP INFRINGEMENT": "infração no pit stop",
  "SERVING PENALTY INCORRECTLY": "cumprir a punição de forma errada",
  "SERVING TIME PENALTY INCORRECTLY": "cumprir a punição de tempo de forma errada",
  "FAILING TO SERVE PENALTY CORRECTLY": "não cumprir corretamente a punição",
  "INACCURATE GRID POSITION": "posição errada no grid",
  "OVERTAKING UNDER SAFETY CAR": "ultrapassar durante o safety car",
  "RACE CONTROL TEST": "teste da direção de prova",
};

const FIXED = {
  "TRACK CLEAR": "Pista livre",
  "PIT LANE CLEAR": "Pit lane livre",
  "CHEQUERED FLAG": "Bandeira quadriculada",
  "RED FLAG": "Bandeira vermelha",
  "RED FLAG - RACE SUSPENDED": "Bandeira vermelha: corrida suspensa",
  "GREEN LIGHT - PIT EXIT OPEN": "Luz verde: saída dos boxes aberta",
  "PIT EXIT OPEN": "Saída dos boxes aberta",
  "PIT EXIT CLOSED": "Saída dos boxes fechada",
  "PIT LANE ENTRY OPEN": "Entrada dos boxes aberta",
  "PIT LANE ENTRY CLOSED": "Entrada dos boxes fechada",
  "YELLOW IN PIT LANE": "Bandeira amarela no pit lane",
  "SESSION STARTED": "Sessão iniciada",
  "SESSION FINISHED": "Sessão encerrada",
  "SESSION ABORTED": "Sessão interrompida",
  "RACE START": "Largada da corrida",
  "SPRINT START": "Largada da sprint",
  "STANDING START": "Largada parada",
  "STANDING START PROCEDURE": "Procedimento de largada parada",
  "ROLLING START": "Largada em movimento",
  "ROLLING START PROCEDURE": "Procedimento de largada em movimento",
  "DELAYED START": "Largada adiada",
  "ABORTED START": "Largada abortada",
  "STARTING PROCEDURE SUSPENDED": "Procedimento de largada suspenso",
  "FORMATION LAP WILL BE STARTED BEHIND THE SAFETY CAR": "Volta de apresentação começa atrás do safety car",
  "SAFETY CAR WILL ENTER PITS: ROLLING START PROCEDURE": "Safety car vai para os boxes: largada em movimento",
  "EXTRA FORMATION LAP": "Volta de apresentação extra",
  "START ABORTED - EXTRA FORMATION LAP": "Largada abortada: volta de apresentação extra",
  "FORMATION LAP(S) BEHIND SAFETY CAR": "Volta de apresentação atrás do safety car",
  "SAFETY CAR DEPLOYED": "Safety car na pista",
  "SAFETY CAR IN THIS LAP": "Safety car sai nesta volta",
  "SAFETY CAR THROUGH THE PIT LANE": "Safety car passa pelo pit lane",
  "SAFETY CAR LIGHTS ON": "Luzes do safety car acesas",
  "SAFETY CAR LIGHTS OFF": "Luzes do safety car apagadas",
  "SAFETY CAR WILL USE START/FINISH STRAIGHT": "Safety car vai usar a reta dos boxes",
  "VSC DEPLOYED": "Safety car virtual acionado",
  "VSC ENDING": "Safety car virtual terminando",
  "VIRTUAL SAFETY CAR DEPLOYED": "Safety car virtual acionado",
  "VIRTUAL SAFETY CAR ENDING": "Safety car virtual terminando",
  "MEDICAL CAR DEPLOYED": "Carro médico na pista",
  "ALL CARS MAY OVERTAKE THE SAFETY CAR": "Todos os carros podem ultrapassar o safety car",
  "ALL CARS THROUGH THE PIT LANE": "Todos os carros devem passar pelo pit lane",
  "ALL CARS USE START/FINISH STRAIGHT": "Todos os carros devem usar a reta dos boxes",
  "ALL PASS HOLDERS MAY ACCESS THE PIT LANE": "Acesso ao pit lane liberado para credenciados",
  "DRS ENABLED": "DRS liberado",
  "DRS DISABLED": "DRS desativado",
  "OVERTAKE ENABLED": "Modo de ultrapassagem liberado",
  "OVERTAKE DISABLED": "Modo de ultrapassagem desativado",
  "STRAIGHT MODE - DISABLED": "Modo reta desativado",
  "STRAIGHT MODE - NORMAL GRIP": "Modo reta: aderência normal",
  "STRAIGHT MODE - LOW GRIP": "Modo reta: baixa aderência",
  "LOW GRIP CONDITIONS": "Pista com baixa aderência",
  "NORMAL GRIP CONDITIONS": "Pista com aderência normal",
  "LOW GRIP DELTA ACTIVE": "Tempo de referência para baixa aderência ativo",
  "NORMAL GRIP DELTA ACTIVE": "Tempo de referência para aderência normal ativo",
  "WET TRACK": "Pista molhada",
  "CHANGE IN CLIMATIC CONDITIONS": "Mudança nas condições climáticas",
  "PINK HEAD PADDING MATERIAL MUST BE USED": "Uso obrigatório da proteção de cabeça rosa",
  "BLUE HEAD PADDING MATERIAL MUST BE USED": "Uso obrigatório da proteção de cabeça azul",
  "LIGHT BLUE HEAD PADDING MATERIAL MUST BE USED": "Uso obrigatório da proteção de cabeça azul-clara",
  "AWNINGS MAY BE USED": "Uso de toldos liberado",
  "TRACK TEST COMPLETED": "Teste de pista concluído",
};

const SESSIONS = { RACE: "a corrida", "SPRINT RACE": "a sprint", SPRINT: "a sprint", SESSION: "a sessão", "SPRINT QUALIFYING": "a classificação da sprint",
  "SPRINT SHOOTOUT": "a classificação da sprint", QUALIFYING: "a classificação",
  "QUALIFYING SESSION": "a classificação", "FIRST PRACTICE SESSION": "o treino livre 1", "SECOND PRACTICE SESSION": "o treino livre 2",
  "THIRD PRACTICE SESSION": "o treino livre 3", "FORMATION LAP": "a volta de apresentação" };
const FLAGS = { CLEAR: "Pista livre", YELLOW: "Bandeira amarela", "DOUBLE YELLOW": "Bandeira amarela dupla", GREEN: "Bandeira verde" };
const PLACES = { "PIT LANE": "no pit lane", "PIT ENTRY": "na entrada dos boxes", "PIT EXIT": "na saída dos boxes",
  "START/FINISH STRAIGHT": "na reta dos boxes" };
const STATUS = { NOTED: "registrado", "UNDER INVESTIGATION": "sob investigação", "REVIEWED NO FURTHER INVESTIGATION": "analisado, sem investigação",
  "NO FURTHER ACTION": "encerrado sem punição" };

const CAR = String.raw`(?:CARS? \d+(?: \([A-Z]{3}\))?(?:(?:,? AND |, ?)\d+(?: \([A-Z]{3}\))?)*|ALL CARS)`;
const TURN = String.raw`TURNS? \d+(?: TO \d+)?`;

/** "CARS 1 (NOR) AND 81 (PIA)" vira "NOR e PIA"; sem a sigla, fica o número do carro. */
function cars(text) {
  if (text === "ALL CARS") return "todos os carros";
  const names = [...text.matchAll(/(\d+)(?: \(([A-Z]{3})\))?/g)].map(([, number, code]) => code ?? `o carro ${number}`);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names.at(-1)}` : names[0];
}

function place(text) {
  if (PLACES[text]) return PLACES[text];
  const lap = text.match(/^LAP (\d+) (.+)$/);
  if (lap) return `${place(lap[2])}, volta ${lap[1]},`;
  const [, from, to] = text.match(/^TURNS? (\d+)(?: TO (\d+))?$/) ?? [];
  if (from) return to ? `entre as curvas ${from} e ${to}` : `na curva ${from}`;
  return `no ${text}`; // Q1, SQ2
}

function session(text) {
  if (SESSIONS[text]) return SESSIONS[text];
  const practice = text.match(/^(?:FREE )?PRACTICE (\d)$/);
  if (practice) return `o treino livre ${practice[1]}`;
  return /^S?Q\d$/.test(text) ? `o ${text}` : null;
}

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const lower = (text) => (/^[A-Z]{2}/.test(text) ? text : text[0].toLowerCase() + text.slice(1)); // siglas (VER, DRS) ficam como estão

/** Motivo de uma punição ou investigação. Pode vir em partes: "FALSE START - OUT OF POSITION (2ND OFFENCE)". */
function reason(text) {
  const [, body, offence] = text.match(/^(.*?)(?: \((\d+)(?:ST|ND|RD|TH) OFFENCE\))?$/);
  const parts = body.split(" - ").map((p) => REASONS[p]);
  if (parts.some((p) => !p)) return null;
  return parts[0] + (parts.length > 1 ? ` (${parts.slice(1).join(", ")})` : "") + (offence ? `, ${offence}ª infração` : "");
}

/** Junta o motivo, se houver. Motivo desconhecido derruba a tradução inteira, para não esconder informação. */
function because(text, why) {
  if (!why) return text;
  const r = reason(why);
  return r && `${text}: ${r}`;
}

const rule = (pattern, write) => [new RegExp(`^${pattern}$`), write];
const RULES = [
  rule(String.raw`(CLEAR|YELLOW|DOUBLE YELLOW|GREEN) IN TRACK SECTOR (\d+)`, (flag, n) => `${FLAGS[flag]} no setor ${n} da pista`),
  rule(`WAVED BLUE FLAG FOR (${CAR})(?: TIMED AT)?`, (c) => `Bandeira azul para ${cars(c)}`),
  rule(`BLACK AND WHITE FLAG FOR (${CAR})(?: - (.+))?`, (c, why) => because(`Bandeira preta e branca para ${cars(c)}`, why)),
  rule(String.raw`(${CAR}) (?:TIME ([\d:.]+)|LAP) DELETED - (TRACK LIMITS|DOUBLE YELLOW|YELLOW)(?: AT (${TURN}|PIT ENTRY|PIT EXIT))?(?: LAP (\d+))?(?: \((NEXT LAP|NEXT LAP PIT|PIT)\))?`,
    (c, time, why, where, lap, next) => `${time ? `Tempo de ${cars(c)} (${time}) anulado` : `Volta de ${cars(c)} anulada`}: `
      + (why === "TRACK LIMITS" ? "limites de pista" : FLAGS[why].toLowerCase()) + (where ? ` ${place(where)}` : "") + (lap ? `, volta ${lap}` : "")
      + (next?.startsWith("NEXT") ? ", vale para a volta seguinte" : "") + (next?.endsWith("PIT") ? " (entrou nos boxes)" : "")),
  rule(String.raw`(${CAR}) (?:TIME ([\d:.]+)|LAP (\d+)) WILL BE REINSTATED`,
    (c, time, lap) => (time ? `Tempo de ${cars(c)} (${time}) será devolvido` : `Volta ${lap} de ${cars(c)} será devolvida`)),
  rule(`(?:((?:LAP \\d+ )?${TURN}|PIT LANE|PIT ENTRY|PIT EXIT|START/FINISH STRAIGHT|S?Q\\d) )?INCIDENT(?: INVOLVING (${CAR}))? (${Object.keys(STATUS).join("|")}|WILL BE INVESTIGATED AFTER THE (?:RACE|SPRINT|SESSION))(?: - (.+))?`,
    (where, c, status, why) => because(`Incidente${where ? ` ${place(where)}` : ""}${c ? ` com ${cars(c)}` : ""} `
      + (STATUS[status] ?? `será investigado após ${SESSIONS[status.split(" ").at(-1)]}`), why)),
  rule(String.raw`(\d+) SECOND (TIME|STOP\/GO|STOP-AND-GO) PENALTY FOR (${CAR})(?: - (.+))?`,
    (s, kind, c, why) => because(`${kind === "TIME" ? "Punição" : "Stop and go"} de ${s} segundos para ${cars(c)}`, why)),
  rule(`(DRIVE THROUGH|STOP-AND-GO|STOP/GO) PENALTY FOR (${CAR})(?: - (.+))?`,
    (kind, c, why) => because(`${kind === "DRIVE THROUGH" ? "Passagem obrigatória pelos boxes" : "Stop and go"} para ${cars(c)}`, why)),
  rule(String.raw`(WARNING|REPRIMAND(?: \(DRIVING\))?) FOR (${CAR})(?: - (.+))?`,
    (kind, c, why) => because(`${kind === "WARNING" ? "Advertência" : "Repreensão"} para ${cars(c)}`, why)),
  rule(`FIRST CAR TO TAKE THE FLAG - (${CAR})`, (c) => `Primeiro a receber a bandeirada: ${cars(c)}`),
  rule(String.raw`LAPPED CARS? MAY NOW OVERTAKE THE SAFETY CAR: ([\d, ]+)`, (list) => `Retardatários podem ultrapassar o safety car: carros ${list}`),
  rule(String.raw`(?:RESUMPTION ORDER|ORDER FOR RESTART): ([\d, ]+)`, (list) => `Ordem da relargada: carros ${list}`),
  rule(String.raw`TRACK SURFACE SLIPPERY IN TRACK SECTOR (\d+)`, (n) => `Pista escorregadia no setor ${n} da pista`),
  rule(String.raw`DRS (ENABLED|DISABLED) IN ZONE (\d+)`, (on, n) => `DRS ${on === "ENABLED" ? "liberado" : "desativado"} na zona ${n}`),
  rule(`(MARSHALS|RECOVERY VEHICLE) ON TRACK AT (${TURN}|PIT LANE|PIT ENTRY|PIT EXIT)`,
    (who, where) => `${who === "MARSHALS" ? "Fiscais" : "Veículo de resgate"} na pista ${place(where)}`),
  rule(`(${CAR}) (OFF TRACK AND CONTINUED|SPUN AND CONTINUED|STOPPED|MISSED THE APEX) (?:AT|OF) (${TURN})`,
    (c, what, where) => capital(`${cars(c)} ${{ "OFF TRACK AND CONTINUED": "saiu da pista e continuou", "SPUN AND CONTINUED": "rodou e continuou",
      STOPPED: / AND |,/.test(c) ? "pararam" : "parou", "MISSED THE APEX": "errou a tangência" }[what]} ${place(where)}`)),
  rule(String.raw`RISK OF RAIN FOR (?:THE )?(F\d) (.+) IS (\d+) ?%`, (series, what, n) => {
    const s = session(what);
    return s && `Risco de chuva para ${s} da ${series}: ${n}%`;
  }),
  rule(String.raw`RISK OF RAIN FOR THIS SESSION IS (\d+) ?%`, (n) => `Risco de chuva para esta sessão: ${n}%`),
  rule(String.raw`SESSION TEMPERATURES: AIR = ([\d.]+), TRACK = ([\d.]+)`, (air, track) => `Temperaturas da sessão: ar ${air} °C, pista ${track} °C`),
  rule(String.raw`(.+) WILL (START|RESUME) AT (\d+:\d+)(?:(?: -)? (TBC|STANDING START PROCEDURE|ROLLING START PROCEDURE))?`, (what, verb, at, extra) => {
    const s = session(what);
    return s && `${capital(s)} ${verb === "START" ? "começa" : "recomeça"} às ${at}, hora do circuito`
      + (extra ? ` (${extra === "TBC" ? "a confirmar" : extra.startsWith("STANDING") ? "largada parada" : "largada em movimento"})` : "");
  }),
  rule("(.+) WILL NOT BE RESUMED", (what) => { const s = session(what); return s && `${capital(s)} não será ${s.startsWith("a ") ? "retomada" : "retomado"}`; }),
  rule("START OF (.+) WILL BE DELAYED", (what) => { const s = session(what); return s && `Início d${s} será adiado`; }),
];

/** Texto em português, ou null quando a mensagem não segue nenhuma fórmula conhecida. */
export function translateControl(message) {
  let text = String(message ?? "").toUpperCase().replaceAll("–", "-").replace(/\s+/g, " ").trim();
  // a hora do circuito repetida no fim ("18:28:59") confunde, porque a tela já mostra o horário de Brasília
  text = text.replace(/ \(\d+:\d\d:\d\d\)/g, "").replace(/ \d+:\d\d:\d\d(?= \([A-Z]{3}\)$|$)/, "");
  text = text.replace(/ \d+:\d\d:\d\d(?= \(PIT\)$)/, "");
  // às vezes a sigla do piloto vem só no fim: "CAR 4 LAP DELETED - ... (NOR)"
  text = text.replace(/^(CAR \d+)( (?:TIME|LAP) .*) (\((?!PIT)[A-Z]{3}\))$/, "$1 $3$2");

  // e a situação, depois do motivo: "... - CAUSING A COLLISION - UNDER INVESTIGATION"
  text = text.replace(/^(.*INCIDENT INVOLVING [^-]+) - (.+) - (UNDER INVESTIGATION|NOTED|NO FURTHER ACTION)$/, "$1 $3 - $2");

  let before = "";
  for (const [label, shown] of [["FIA STEWARDS: ", "Comissários: "], ["CORRECTION: ", "Correção: "], ["UPDATE: ", "Atualização: "], ["PENALTY SERVED - ", "Punição cumprida: "]]) {
    if (text.startsWith(label)) { text = text.slice(label.length); before += before ? lower(shown) : shown; }
  }
  const finish = (out) => out && (before + (before ? lower(out) : out)).replaceAll("de o carro", "do carro");
  if (Object.hasOwn(FIXED, text)) return finish(FIXED[text]);
  for (const [pattern, write] of RULES) {
    const found = text.match(pattern);
    if (found) return finish(write(...found.slice(1))) || null;
  }
  return null;
}
