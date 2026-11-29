/**
 * EVENTOS SAZONAIS DO LOFT. 0.15.5 criou; 0.19.5 refez o Natal do zero com o
 * Léo (maquete aprovada em 29/11/2026): datas do ano, mini-jogos e prêmios
 * com o ano marcado.
 *
 * Tudo vira FLOCOS ❄ (os pontos do evento): a caixinha do dia, as missões do
 * evento e as partidas dos mini-jogos. Os flocos liberam a TRILHA de prêmios
 * sozinhos (sem botão de pegar). As partidas também dão Loft Coins, com teto
 * por dia para não virar farm.
 *
 * O progresso mora em `eventos/{uid}_{evento}` (só o carteiro escreve, todo
 * mundo com conta lê — o placar dos amigos). Este arquivo é o mesmo nos dois
 * lados.
 */

export interface Premio {
  moedas?: number;
  cosmetico?: string;
  flocos?: number;
  /** Uma insígnia do evento: o contador e o nível (`insignias/{uid}.n`). */
  insignia?: { conta: string; nivel: number };
}

export type JogoDoEvento = 'pega' | 'corrida';

export interface MissaoDoEvento {
  id: string;
  icone: string;
  nome: string;
  /** O contador: `missoes.<conta>` do documento, ou `recordes.<jogo>`. */
  conta: string;
  alvo: number;
  unidade?: 'min';
  premio: Premio;
}

export interface DegrauDaTrilha {
  flocos: number;
  icone: string;
  nome: string;
  /** "Moldura animada", "Insígnia"… */
  tipo: string;
  premio: Premio;
}

export interface Evento {
  id: string;
  nome: string;
  ano: number;
  /** Primeiro e último dia (hora de Brasília), inclusive. */
  inicio: string;
  fim: string;
  emoji: string;
  /** As caixinhas, uma por dia (a última é "a grande"). */
  caixas: Record<string, Premio>;
  missoes: MissaoDoEvento[];
  trilha: DegrauDaTrilha[];
  jogos: Array<{ id: JogoDoEvento; nome: string; desc: string }>;
  /** Teto de flocos e de Loft Coins por dia vindos das partidas. */
  tetoFlocosDosJogos: number;
  tetoMoedasDosJogos: number;
  /** Os emojis que contam como "reação do evento". */
  emojis: string[];
  /** O texto que conta como "mensagem do evento". */
  frase: RegExp;
}

const CAIXA = 30;

export const NATAL_2026: Evento = {
  id: 'natal2026',
  nome: 'Natal no Loft',
  ano: 2026,
  inicio: '2026-12-15',
  fim: '2026-12-31',
  emoji: '🎄',
  caixas: {
    '2026-12-15': { flocos: CAIXA, moedas: 20 },
    '2026-12-16': { flocos: CAIXA, cosmetico: 'ad-boneco-2026' },
    '2026-12-17': { flocos: CAIXA, moedas: 30 },
    '2026-12-18': { flocos: CAIXA, cosmetico: 'ad-presente-2026' },
    '2026-12-19': { flocos: CAIXA, moedas: 40 },
    '2026-12-20': { flocos: CAIXA, cosmetico: 'aura-neve-2026' },
    '2026-12-21': { flocos: CAIXA, moedas: 40 },
    '2026-12-22': { flocos: CAIXA, cosmetico: 'ad-treno-2026' },
    '2026-12-23': { flocos: CAIXA, moedas: 50 },
    '2026-12-24': { flocos: CAIXA, cosmetico: 'ad-floco-2026' },
    '2026-12-25': { flocos: CAIXA * 2, cosmetico: 'aura-estrela-2026', moedas: 100 },
  },
  missoes: [
    { id: 'feliz', icone: '💬', nome: 'Mande "feliz natal" 5 vezes', conta: 'felizNatal', alvo: 5, premio: { flocos: 40 } },
    { id: 'clima', icone: '🎄', nome: 'Reaja 15 vezes com 🎄🎅🎁⛄', conta: 'reacoesNatal', alvo: 15, premio: { flocos: 40 } },
    { id: 'ceia', icone: '🎧', nome: 'Ceia em call: 1 hora com amigos', conta: 'minutosCall', alvo: 60, unidade: 'min', premio: { flocos: 80 } },
    { id: 'pega', icone: '🛷', nome: 'Faça 100 pontos no Pega-presente', conta: 'recordes.pega', alvo: 100, premio: { flocos: 60 } },
    {
      id: 'corrida',
      icone: '🏁',
      nome: 'Chegue a 500 na Corrida do Trenó',
      conta: 'recordes.corrida',
      alvo: 500,
      premio: { flocos: 150, moedas: 60, insignia: { conta: 'evt_treno2026', nivel: 1 } },
    },
  ],
  trilha: [
    { flocos: 50, icone: '🏅', nome: 'Insígnia Natal I', tipo: 'Insígnia', premio: { insignia: { conta: 'evt_natal2026', nivel: 1 } } },
    { flocos: 100, icone: '🎄', nome: 'Árvore 2026', tipo: 'Adesivo', premio: { cosmetico: 'ad-arvore-2026' } },
    { flocos: 200, icone: '🪙', nome: '150 Loft Coins', tipo: 'Moedas', premio: { moedas: 150 } },
    { flocos: 300, icone: '💡', nome: 'Pisca-pisca', tipo: 'Moldura animada', premio: { cosmetico: 'aro-pisca-2026' } },
    { flocos: 400, icone: '❄️', nome: 'Neve no nome', tipo: 'Efeito no nome', premio: { cosmetico: 'efeito-neve-2026' } },
    { flocos: 500, icone: '🏅', nome: 'Insígnia Natal II', tipo: 'Insígnia', premio: { insignia: { conta: 'evt_natal2026', nivel: 2 } } },
    { flocos: 650, icone: '🌌', nome: 'Noite de Natal', tipo: 'Fundo do cartão', premio: { cosmetico: 'fundo-noite-2026' } },
    { flocos: 800, icone: '🍭', nome: 'Bengala doce', tipo: 'Moldura animada', premio: { cosmetico: 'aro-bengala-2026' } },
    { flocos: 1000, icone: '🌙', nome: 'Tema de Natal', tipo: 'Tema do app', premio: { cosmetico: 'tema-natal-2026' } },
    { flocos: 1200, icone: '👑', nome: 'Insígnia Natal III', tipo: 'Insígnia', premio: { insignia: { conta: 'evt_natal2026', nivel: 3 } } },
  ],
  jogos: [
    { id: 'pega', nome: 'Pega-presente', desc: 'Pegue os coloridos, desvie dos pretos e não deixe nenhum cair. Fica mais rápido a cada marco.' },
    { id: 'corrida', nome: 'Corrida do Trenó', desc: 'Corrida sem fim: a sacola é a vida. Bateu, perde presentes. Chegue a 500 pra completar.' },
  ],
  tetoFlocosDosJogos: 200,
  tetoMoedasDosJogos: 60,
  emojis: ['🎄', '🎅', '🎁', '⛄', '☃️', '❄️', '⭐', '🌟', '🤶'],
  frase: /feliz\s+natal/i,
};

export const EVENTOS: Evento[] = [NATAL_2026];
export const EVENTO_POR_ID: ReadonlyMap<string, Evento> = new Map(EVENTOS.map((e) => [e.id, e]));

/** Dia de Brasília (aaaa-mm-dd). */
export function diaDeBrasilia(ms = Date.now()): string {
  return new Date(ms - 3 * 3600_000).toISOString().slice(0, 10);
}

/** O evento no ar hoje (ou null). `forcar` = os testes (qualquer dia vale). */
export function eventoAtivo(ms = Date.now(), forcar = false): Evento | null {
  const hoje = diaDeBrasilia(ms);
  return EVENTOS.find((e) => forcar || (hoje >= e.inicio && hoje <= e.fim)) ?? null;
}

/** O próximo evento que ainda vai começar (para a contagem regressiva), ou null. */
export function proximoEvento(ms = Date.now()): Evento | null {
  const hoje = diaDeBrasilia(ms);
  return EVENTOS.filter((e) => e.inicio > hoje).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] ?? null;
}

/** O começo do evento em ms (meia-noite de Brasília do primeiro dia). */
export function comecoDe(e: Evento): number {
  return Date.parse(`${e.inicio}T03:00:00Z`);
}

/** Dia N de M do evento (1 = o primeiro). */
export function diaDoEvento(e: Evento, ms = Date.now()): { n: number; total: number } {
  const um = (dia: string): number => Date.parse(`${dia}T12:00:00Z`) / 86_400_000;
  const total = um(e.fim) - um(e.inicio) + 1;
  const n = Math.max(1, Math.min(total, um(diaDeBrasilia(ms)) - um(e.inicio) + 1));
  return { n, total };
}

/** As caixinhas do evento, na ordem (dia, prêmio). */
export function caixasDo(e: Evento): Array<{ dia: string; premio: Premio }> {
  return Object.entries(e.caixas)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dia, premio]) => ({ dia, premio }));
}

/** A chave da caixinha no documento ("c1215"). */
export function chaveDaCaixa(dia: string): string {
  return `c${dia.slice(5, 7)}${dia.slice(8, 10)}`;
}

/** O valor de um contador de missão no documento do evento. */
export function contadorDoEvento(doc: { missoes?: Record<string, number>; recordes?: Record<string, number> }, conta: string): number {
  if (conta.startsWith('recordes.')) return Number(doc.recordes?.[conta.slice(9)] ?? 0);
  return Number(doc.missoes?.[conta] ?? 0);
}

/* ------------------------------ os mini-jogos ------------------------------ */

/**
 * O que uma partida dá (antes dos tetos do dia). `pontos`: os presentes do
 * Pega-presente, ou o máximo da sacola na Corrida.
 */
export function ganhosDaPartida(jogo: JogoDoEvento, pontos: number, recordeAntes: number): { moedas: number; flocos: number; recordeNovo: boolean } {
  const recordeNovo = pontos > recordeAntes && pontos > 0;
  const moedas = jogo === 'pega' ? Math.min(15, Math.floor(pontos / 4)) : Math.min(15, Math.floor(pontos / 20));
  const flocos = (jogo === 'pega' ? Math.min(20, Math.floor(pontos / 3)) : Math.min(20, Math.floor(pontos / 15))) + (recordeNovo ? 10 : 0);
  return { moedas, flocos, recordeNovo };
}

/**
 * O máximo possível em `segundos` de jogo (o carteiro recusa o que passar):
 * o Pega-presente solta no máximo ~4 presentes por segundo; a Corrida, no
 * ritmo mais rápido, uns 12 por segundo (com folga).
 */
export function maximoPossivel(jogo: JogoDoEvento, segundos: number): number {
  return jogo === 'pega' ? Math.ceil(6 + segundos * 4.2) : Math.ceil(12 + segundos * 14);
}
