import { CATALOGO_DE_JOGOS, GENEROS } from './catalogo-de-jogos';
import type { Genero, JogoDasMissoes } from './catalogo-de-jogos';

/**
 * MISSÕES DO LOFT (refeitas em 29/11/2026, pedido do Léo: "no mínimo 1000,
 * variadas, sorteadas para cada um, como o Discord"). Quem conta e paga é o
 * CARTEIRO (carteiro/src/missoes.ts); o app só mostra. Este arquivo é o mesmo
 * nos dois lados (como lib/insignias.ts).
 *
 * O CATÁLOGO é gerado aqui, sempre na mesma ordem (mesmo id no app e no
 * carteiro), a partir de MODELOS:
 *   - do Loft: mensagens, grupo, privado, figurinhas, fotos, áudios, reações,
 *     respostas, encaminhar, enquetes, call, call com amigo, câmera, tela,
 *     ligações, foguinhos — cada uma em vários tamanhos (dia e semana);
 *   - de jogo: cada jogo do catálogo (lib/catalogo-de-jogos.ts: só jogos que
 *     JÁ SAÍRAM e existem no PC ou no Android, conferidos na Steam) em vários
 *     tempos; "com um amigo" SÓ nos que têm multiplayer ou cooperativo; mais
 *     as gerais (qualquer jogo, com amigo, gênero, jogos diferentes).
 *
 * O SORTEIO é por pessoa e por dia (ou semana): cada um tem as suas, como no
 * Discord — sem olhar o perfil. Duas pessoas podem cair na mesma, é sorte.
 *
 * O progresso mora em `missoes/{uid}_{dia}` e `missoes/{uid}_s{domingo}` (só
 * a pessoa lê; só o carteiro escreve). A missão completa paga sozinha.
 *
 * As missões dos EVENTOS são outra coisa (lib/eventos.ts), com o catálogo delas.
 */

export type TipoDeMissao = 'diaria' | 'semanal' | 'jogo';

export interface Missao {
  id: string;
  tipo: TipoDeMissao;
  /** Missão de jogo da semana (aparece em "De jogo", conta na semana). */
  semanal?: boolean;
  icone: string;
  nome: string;
  /** O contador em `n` do documento do dia (ou da semana). */
  conta: string;
  alvo: number;
  moedas: number;
  /** "12 de 20 min". */
  unidade?: 'min';
  /** Missão de um jogo do catálogo (para a tela dizer onde ele existe). */
  jogo?: string;
}

/* ------------------------------- os contadores ------------------------------- */

/** Minutos jogando aquele jogo (`j_<id>`), com um amigo nele (`ja_<id>`), no gênero (`g_<genero>`). */
export const contaDoJogo = (id: string): string => `j_${id.replace(/-/g, '_')}`;
export const contaDoJogoComAmigo = (id: string): string => `ja_${id.replace(/-/g, '_')}`;
export const contaDoGenero = (g: Genero): string => `g_${g}`;

/* --------------------------------- o catálogo --------------------------------- */

interface Modelo {
  base: string;
  icone: string;
  conta: string;
  unidade?: 'min';
  /** Os tamanhos do dia e da semana. */
  dia: number[];
  semana: number[];
  nome: (n: number) => string;
  /** Moedas por unidade (arredonda de 5 em 5, mínimo 10). */
  valor: number;
}

// 0.20: espaço que não quebra (\u00a0) — o "h" caía sozinho na linha de baixo.
const horas = (min: number): string => (min < 60 ? `${min}\u00a0min` : min % 60 === 0 ? `${min / 60}\u00a0h` : `${Math.floor(min / 60)}\u00a0h ${min % 60}\u00a0min`);

const DO_LOFT: Modelo[] = [
  { base: 'msg', icone: '💬', conta: 'mensagens', dia: [10, 20, 30, 40, 50], semana: [80, 100, 150, 200, 300], nome: (n) => `Mande ${n} mensagens`, valor: 0.8 },
  { base: 'grupo', icone: '👥', conta: 'grupo', dia: [5, 10, 15, 20, 25, 40], semana: [50, 75, 100, 150], nome: (n) => `Mande ${n} mensagens em servidores`, valor: 1 },
  { base: 'pv', icone: '✉️', conta: 'pv', dia: [3, 5, 8, 10, 15, 20], semana: [25, 40, 60, 100], nome: (n) => `Mande ${n} mensagens no privado`, valor: 1.2 },
  { base: 'fig', icone: '🖼️', conta: 'figurinhas', dia: [1, 2, 3, 5, 8, 10], semana: [10, 15, 20, 30], nome: (n) => (n === 1 ? 'Mande uma figurinha' : `Mande ${n} figurinhas`), valor: 4 },
  { base: 'midia', icone: '📸', conta: 'midia', dia: [1, 2, 3, 5], semana: [5, 8, 12, 20], nome: (n) => (n === 1 ? 'Mande uma foto ou um vídeo' : `Mande ${n} fotos ou vídeos`), valor: 8 },
  { base: 'audio', icone: '🎙️', conta: 'audios', dia: [1, 2, 3, 5], semana: [5, 8, 12], nome: (n) => (n === 1 ? 'Mande um áudio' : `Mande ${n} áudios`), valor: 8 },
  { base: 'reagir', icone: '😂', conta: 'reacoes', dia: [3, 5, 10, 15, 20], semana: [25, 30, 50, 80], nome: (n) => `Reaja a ${n} mensagens`, valor: 1 },
  { base: 'resp', icone: '↩️', conta: 'respostas', dia: [1, 2, 3, 5, 8], semana: [10, 15, 25], nome: (n) => (n === 1 ? 'Responda uma mensagem (com o Responder)' : `Responda ${n} mensagens (com o Responder)`), valor: 4 },
  { base: 'encam', icone: '📨', conta: 'encaminhadas', dia: [1, 2, 3], semana: [3, 5, 10], nome: (n) => (n === 1 ? 'Encaminhe uma mensagem' : `Encaminhe ${n} mensagens`), valor: 8 },
  { base: 'voto', icone: '📊', conta: 'votos', dia: [1, 2, 3], semana: [3, 5, 8], nome: (n) => (n === 1 ? 'Vote numa enquete' : `Vote em ${n} enquetes`), valor: 10 },
  { base: 'call', icone: '🎧', conta: 'minutosCall', unidade: 'min', dia: [10, 15, 20, 30, 45, 60, 90], semana: [60, 120, 180, 240, 300, 420], nome: (n) => `Fique ${horas(n)} em call`, valor: 0.9 },
  { base: 'callamigo', icone: '🗣️', conta: 'callAmigo', unidade: 'min', dia: [10, 15, 20, 30, 45, 60], semana: [60, 90, 120, 180, 240], nome: (n) => `${horas(n)} em call com um amigo`, valor: 1.1 },
  { base: 'camera', icone: '📷', conta: 'minutosCamera', unidade: 'min', dia: [5, 10, 15, 20, 30], semana: [30, 45, 60, 120], nome: (n) => `${horas(n)} com a câmera ligada numa call`, valor: 1.6 },
  { base: 'tela', icone: '🖥️', conta: 'telas', dia: [1, 2], semana: [2, 3, 5], nome: (n) => (n === 1 ? 'Compartilhe a tela numa call' : `Compartilhe a tela ${n} vezes`), valor: 15 },
  { base: 'ligar', icone: '📞', conta: 'ligacoes', dia: [1, 2, 3], semana: [3, 5, 8], nome: (n) => (n === 1 ? 'Ligue para um amigo no privado' : `Ligue ${n} vezes no privado`), valor: 12 },
  { base: 'boanoite', icone: '🌙', conta: 'boaNoite', dia: [1, 2, 3], semana: [3, 5, 7], nome: (n) => (n === 1 ? 'Dê boa noite para alguém' : `Dê boa noite ${n} vezes`), valor: 8 },
  { base: 'fogo', icone: '🔥', conta: 'foguinhos', dia: [], semana: [1, 2, 3, 4, 5], nome: (n) => (n === 1 ? 'Mantenha um foguinho aceso' : `Mantenha ${n} foguinhos acesos`), valor: 25 },
];

/** Moedas de uma missão: pelo tamanho, de 5 em 5, entre 10 e 200. */
function moedasDe(valor: number, n: number, semana: boolean): number {
  const bruto = valor * n * (semana ? 0.9 : 1);
  return Math.max(10, Math.min(200, Math.round(bruto / 5) * 5));
}

const NOME_DO_GENERO: Record<Genero, string> = {
  tiro: 'de tiro',
  acao: 'de ação',
  aventura: 'de aventura',
  rpg: 'de RPG',
  estrategia: 'de estratégia',
  simulacao: 'de simulação',
  corrida: 'de corrida',
  esporte: 'de esporte',
  terror: 'de terror',
  luta: 'de luta',
  sobrevivencia: 'de sobrevivência',
  plataforma: 'de plataforma',
  casual: 'casual',
};

function montarCatalogo(): { dia: Missao[]; semana: Missao[]; jogoDia: Missao[]; jogoSemana: Missao[] } {
  const dia: Missao[] = [];
  const semana: Missao[] = [];
  for (const m of DO_LOFT) {
    for (const n of m.dia) dia.push({ id: `d-${m.base}-${n}`, tipo: 'diaria', icone: m.icone, nome: m.nome(n), conta: m.conta, alvo: n, moedas: moedasDe(m.valor, n, false), ...(m.unidade !== undefined ? { unidade: m.unidade } : {}) });
    for (const n of m.semana) semana.push({ id: `s-${m.base}-${n}`, tipo: 'semanal', icone: m.icone, nome: `${m.nome(n)} na semana`, conta: m.conta, alvo: n, moedas: moedasDe(m.valor, n, true), ...(m.unidade !== undefined ? { unidade: m.unidade } : {}) });
  }

  const jogoDia: Missao[] = [];
  const jogoSemana: Missao[] = [];
  const MIN = { unidade: 'min' as const };
  // Gerais (qualquer jogo).
  for (const n of [15, 20, 30, 45, 60, 90, 120]) jogoDia.push({ id: `j-qualquer-${n}`, tipo: 'jogo', icone: '🕹️', nome: `Jogue ${horas(n)} de qualquer jogo`, conta: 'jogoTotal', alvo: n, moedas: moedasDe(0.8, n, false), ...MIN });
  for (const n of [15, 20, 30, 45, 60, 90]) jogoDia.push({ id: `j-amigo-${n}`, tipo: 'jogo', icone: '🎮', nome: `Jogue ${horas(n)} com um amigo (qualquer jogo)`, conta: 'jogoAmigoTotal', alvo: n, moedas: moedasDe(1.1, n, false), ...MIN });
  for (const n of [180, 300, 420, 600]) jogoSemana.push({ id: `js-qualquer-${n}`, tipo: 'jogo', semanal: true, icone: '🕹️', nome: `Jogue ${horas(n)} na semana`, conta: 'jogoTotal', alvo: n, moedas: moedasDe(0.5, n, true), ...MIN });
  for (const n of [60, 120, 180, 300]) jogoSemana.push({ id: `js-amigo-${n}`, tipo: 'jogo', semanal: true, icone: '🎮', nome: `Jogue ${horas(n)} com amigos na semana`, conta: 'jogoAmigoTotal', alvo: n, moedas: moedasDe(0.8, n, true), ...MIN });
  for (const n of [2, 3, 4, 5]) jogoSemana.push({ id: `js-varios-${n}`, tipo: 'jogo', semanal: true, icone: '🗺️', nome: `Jogue ${n} jogos diferentes na semana`, conta: 'jogosDiferentes', alvo: n, moedas: 20 * n });
  // Por gênero.
  for (const g of GENEROS) {
    for (const n of [20, 30, 60]) jogoDia.push({ id: `j-g-${g}-${n}`, tipo: 'jogo', icone: '🎲', nome: `Jogue ${horas(n)} de um jogo ${NOME_DO_GENERO[g]}`, conta: contaDoGenero(g), alvo: n, moedas: moedasDe(0.9, n, false), ...MIN });
    for (const n of [120, 240]) jogoSemana.push({ id: `js-g-${g}-${n}`, tipo: 'jogo', semanal: true, icone: '🎲', nome: `Jogue ${horas(n)} de jogos ${NOME_DO_GENERO[g]} na semana`, conta: contaDoGenero(g), alvo: n, moedas: moedasDe(0.6, n, true), ...MIN });
  }
  // Cada jogo do catálogo.
  for (const j of CATALOGO_DE_JOGOS) {
    for (const n of [15, 30, 45, 60]) jogoDia.push({ id: `j-${j.id}-${n}`, tipo: 'jogo', icone: '🎯', nome: `Jogue ${j.nome} por ${horas(n)}`, conta: contaDoJogo(j.id), alvo: n, moedas: moedasDe(1, n, false), jogo: j.id, ...MIN });
    if (j.multi) for (const n of [15, 30, 45]) jogoDia.push({ id: `ja-${j.id}-${n}`, tipo: 'jogo', icone: '🤝', nome: `Jogue ${j.nome} com um amigo por ${horas(n)}`, conta: contaDoJogoComAmigo(j.id), alvo: n, moedas: moedasDe(1.4, n, false), jogo: j.id, ...MIN });
    for (const n of [120, 180]) jogoSemana.push({ id: `js-${j.id}-${n}`, tipo: 'jogo', semanal: true, icone: '🏆', nome: `Jogue ${j.nome} por ${horas(n)} na semana`, conta: contaDoJogo(j.id), alvo: n, moedas: moedasDe(0.7, n, true), jogo: j.id, ...MIN });
    if (j.multi) jogoSemana.push({ id: `jsa-${j.id}-120`, tipo: 'jogo', semanal: true, icone: '🤝', nome: `Jogue ${j.nome} com amigos por 2 h na semana`, conta: contaDoJogoComAmigo(j.id), alvo: 120, moedas: moedasDe(0.9, 120, true), jogo: j.id, ...MIN });
  }
  return { dia, semana, jogoDia, jogoSemana };
}

const CATALOGO = montarCatalogo();

/** Todas as missões (para a tela, os testes e a contagem). */
export const TODAS_AS_MISSOES: readonly Missao[] = [...CATALOGO.dia, ...CATALOGO.semana, ...CATALOGO.jogoDia, ...CATALOGO.jogoSemana];
export const MISSAO_POR_ID = new Map(TODAS_AS_MISSOES.map((m) => [m.id, m]));
export const JOGO_POR_ID = new Map<string, JogoDasMissoes>(CATALOGO_DE_JOGOS.map((j) => [j.id, j]));

/** Quantas de cada por vez. */
export const POR_DIA = 4;
/** 12/12/2026: 4 de cada (diárias, semanais e de jogo), pra ficarem na mesma linha. */
export const POR_SEMANA = 4;
/** De jogo: 3 do dia e 1 da semana. */
export const DE_JOGO_POR_DIA = 3;

/* --------------------------------- os dias --------------------------------- */

/** Dia de Brasília (aaaa-mm-dd). */
export function diaDeHoje(ms = Date.now()): string {
  return new Date(ms - 3 * 3600_000).toISOString().slice(0, 10);
}

/** O domingo que abre a semana do dia (aaaa-mm-dd). */
export function domingoDe(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`);
  return new Date(d.getTime() - d.getUTCDay() * 86_400_000).toISOString().slice(0, 10);
}

/** Os ids dos documentos de progresso. */
export const docDoDia = (uid: string, dia: string): string => `${uid}_${dia}`;
export const docDaSemana = (uid: string, domingo: string): string => `${uid}_s${domingo}`;

/* -------------------------------- o sorteio -------------------------------- */

/** Um número de 32 bits a partir de um texto (o sorteio é o mesmo no app e no carteiro). */
function hash(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Sorteia `quantos` sem repetir o mesmo CONTADOR (duas de "mensagens" no mesmo dia não). */
function sortear(lista: readonly Missao[], quantos: number, semente: string): Missao[] {
  const ordem = lista.map((m, i) => ({ m, k: hash(`${semente}|${m.id}|${i}`) })).sort((a, b) => a.k - b.k);
  const escolhidas: Missao[] = [];
  const contas = new Set<string>();
  for (const { m } of ordem) {
    if (contas.has(m.conta)) continue;
    escolhidas.push(m);
    contas.add(m.conta);
    if (escolhidas.length === quantos) break;
  }
  return escolhidas;
}

export function diariasDe(uid: string, dia: string): Missao[] {
  return sortear(CATALOGO.dia, POR_DIA, `${uid}|${dia}`);
}

export function semanaisDe(uid: string, domingo: string): Missao[] {
  return sortear(CATALOGO.semana, POR_SEMANA, `${uid}|s|${domingo}`);
}

/**
 * As de jogo: 3 do dia e 1 da semana, sorteadas do catálogo inteiro (como no
 * Discord: não olha se a pessoa tem o jogo). Uma das do dia sempre é de um
 * jogo específico; a outra pode ser geral, de gênero ou de outro jogo.
 */
export function deJogoDe(uid: string, dia: string): Missao[] {
  const domingo = domingoDe(dia);
  const deUmJogo = CATALOGO.jogoDia.filter((m) => m.jogo !== undefined);
  const primeira = sortear(deUmJogo, 1, `${uid}|j1|${dia}`);
  const segunda = sortear(
    CATALOGO.jogoDia.filter((m) => m.conta !== primeira[0]?.conta),
    1,
    `${uid}|j2|${dia}`,
  );
  // 12/12/2026: a terceira do dia (outra conta que as duas de cima; semente nova, as outras não mudam).
  const terceira = sortear(
    CATALOGO.jogoDia.filter((m) => m.conta !== primeira[0]?.conta && m.conta !== segunda[0]?.conta),
    1,
    `${uid}|j3|${dia}`,
  );
  const daSemana = sortear(CATALOGO.jogoSemana, 1, `${uid}|js|${domingo}`);
  return [...primeira, ...segunda, ...terceira, ...daSemana];
}

/* ------------------------------ o jogo aberto ------------------------------ */

/** "Minecraft: Java Edition" → "minecraftjavaedition" (para comparar nomes de jogos). */
export function normalizar(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Dois nomes são o mesmo jogo? (um contém o outro: "Minecraft" ↔ "Minecraft Launcher"). */
export function mesmoJogo(a0: string, b0: string | undefined): boolean {
  if (b0 === undefined) return false;
  const a = normalizar(a0);
  const b = normalizar(b0);
  return a !== '' && b !== '' && (a === b || (b.length >= 4 && a.includes(b)) || (a.length >= 4 && b.includes(a)));
}

const POR_NOME = new Map<string, JogoDasMissoes>();
for (const j of CATALOGO_DE_JOGOS) for (const n of [j.nome, ...j.nomes]) POR_NOME.set(normalizar(n), j);

/** O jogo do catálogo pelo nome que o PC (ou o celular) viu aberto. null = não está no catálogo. */
export function jogoDoCatalogo(nome: string): JogoDasMissoes | null {
  const n = normalizar(nome.replace(/[™®©]/g, ''));
  if (n === '') return null;
  const exato = POR_NOME.get(n);
  if (exato !== undefined) return exato;
  // "Counter-Strike 2" ↔ "Counter-Strike 2 (Beta)": o maior nome do catálogo contido no visto.
  let melhor: JogoDasMissoes | null = null;
  let tamanho = 0;
  for (const [chave, j] of POR_NOME) {
    if (chave.length >= 5 && n.startsWith(chave) && chave.length > tamanho) {
      melhor = j;
      tamanho = chave.length;
    }
  }
  return melhor;
}

/* ------------------------------- o progresso ------------------------------- */

/** O progresso como o app lê (`n` do dia e da semana, e o que já foi pago). */
export interface ProgressoDasMissoes {
  dia: Record<string, number>;
  semana: Record<string, number>;
  pegoDia: Set<string>;
  pegoSemana: Set<string>;
}

export function feitoDe(m: Missao, p: ProgressoDasMissoes): number {
  const n = m.tipo === 'semanal' || m.semanal === true ? p.semana : p.dia;
  return Math.min(m.alvo, n[m.conta] ?? 0);
}

export function pega(m: Missao, p: ProgressoDasMissoes): boolean {
  return (m.tipo === 'semanal' || m.semanal === true ? p.pegoSemana : p.pegoDia).has(m.id);
}

/** "2 de 3", "12 de 20 min", "1 h 21 de 3 h". */
export function textoDoProgresso(m: Missao, feito: number): string {
  if (m.unidade !== 'min') return `${feito} de ${m.alvo}`;
  const t = (min: number): string => (min < 60 ? `${min}` : min % 60 === 0 ? `${min / 60}\u00a0h` : `${Math.floor(min / 60)}\u00a0h ${String(min % 60).padStart(2, '0')}`);
  const alvo = t(m.alvo);
  return `${t(feito)} de ${alvo}${alvo.endsWith('h') ? '' : '\u00a0min'}`;
}

/** Onde dá para jogar (a nota da missão de um jogo do catálogo). */
export function ondeJoga(m: Missao): string | null {
  if (m.jogo === undefined) return null;
  const j = JOGO_POR_ID.get(m.jogo);
  if (j === undefined) return null;
  const pc = j.plataformas.includes('pc');
  const cel = j.plataformas.includes('android');
  return pc && cel ? 'no PC ou no celular' : pc ? 'no PC' : 'no celular';
}
