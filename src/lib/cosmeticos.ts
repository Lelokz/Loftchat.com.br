/**
 * 0.15.0 COSMÉTICOS E MOEDAS (plano aprovado em 28/11/2026).
 *
 * Três tipos, que aparecem no seu cartão e no perfil completo:
 *   - MOLDURA: o aro em volta da foto;
 *   - AURA: a luz atrás da foto (a "luz de fundo" que o Arthur pediu);
 *   - ADESIVO: até 3 enfeites colados na capa do cartão (o Lucas pediu).
 *
 * Como se ganha cada um (`como`):
 *   - loja: compra com MOEDAS (nunca com dinheiro);
 *   - insignia: vem de graça para quem tem a insígnia (ideia 7 do Arthur:
 *     conquistas dão coisas para o perfil);
 *   - evento: só nos eventos sazonais (não se compra — continua especial).
 *
 * As moedas: só o CARTEIRO dá e tira (carteiro/src/moedas.ts). Este arquivo é
 * o mesmo nos dois lados (como lib/insignias.ts).
 */

import type { Raridade } from './insignias';
import { EVENTO_POR_ID } from './eventos';

/*
 * 0.19.5: mais três tipos — FUNDO (o fundo do cartão de perfil), EFEITO (no
 * nome, no cartão e no perfil) e SOM (o som de mensagem nova, só para você).
 */
export type TipoDeCosmetico = 'moldura' | 'aura' | 'adesivo' | 'tema' | 'fundo' | 'efeito' | 'som';

/** `ate`: a loja só vende até esse dia (os da coleção de um evento). */
export type ComoGanha = { tipo: 'loja'; preco: number; ate?: string } | { tipo: 'flocos'; preco: number; ate: string } | { tipo: 'insignia'; insignia: string } | { tipo: 'evento'; evento: string };

export interface Cosmetico {
  id: string;
  tipo: TipoDeCosmetico;
  nome: string;
  raridade: Raridade;
  como: ComoGanha;
  /** Adesivo: o emoji (desenhado com contorno de adesivo). */
  emoji?: string;
  /** Ano marcado (itens de evento). */
  ano?: number;
  /** 0.19.5: o desenho em pixel art (components/natal/colecao.ts): do adesivo (no lugar do emoji) ou da moldura (o anel). */
  arte?: string;
  /** 0.19.5: a coleção (a aba do evento na Loja): 'natal2026'. */
  colecao?: string;
  /** 0.19.5: uma linha sobre o item (a Loja mostra no destaque e na compra). */
  desc?: string;
}

/** O nome das moedas (o Léo ainda vai escolher um nome próprio). */
export const NOME_DA_MOEDA = { um: 'Loft Coin', varios: 'Loft Coins', simbolo: '🪙' };

export function textoDeMoedas(n: number): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? NOME_DA_MOEDA.um : NOME_DA_MOEDA.varios}`;
}

/** Quanto cada insígnia nova dá de moedas (pela raridade). */
export const MOEDAS_POR_RARIDADE: Record<Raridade, number> = {
  comum: 10,
  incomum: 20,
  rara: 40,
  epica: 80,
  lendaria: 150,
  mitica: 300,
  exclusiva: 0,
  especial: 0,
};

/** Bug confirmado pelo Reportar bug. */
export const MOEDAS_POR_BUG = 50;

const loja = (preco: number, ate?: string): ComoGanha => (ate === undefined ? { tipo: 'loja', preco } : { tipo: 'loja', preco, ate });
const insignia = (id: string): ComoGanha => ({ tipo: 'insignia', insignia: id });
/** 0.20: os do evento se compram com a moeda do evento. */
const flocos = (preco: number): ComoGanha => ({ tipo: 'flocos', preco, ate: '2026-12-30' });
const evento = (id: string): ComoGanha => ({ tipo: 'evento', evento: id });
/** Adesivos da coleção de Natal à venda (até 30/12): [id, nome, arte, emoji de reserva]. */
const natal = (tipo: 'adesivo', raridade: Raridade, preco: number, itens: Array<[string, string, string, string]>): Cosmetico[] =>
  itens.map(([id, nome, arte, emoji]) => ({ id, tipo, nome, raridade, como: flocos(preco), emoji, arte, ano: 2026, colecao: 'natal2026' }));

export const COSMETICOS: Cosmetico[] = [
  /* --- molduras ----------------------------------------------------------- */
  { id: 'aro-neon', tipo: 'moldura', nome: 'Neon roxo', raridade: 'comum', como: loja(60) },
  { id: 'aro-menta', tipo: 'moldura', nome: 'Menta', raridade: 'comum', como: loja(60) },
  { id: 'aro-pixel', tipo: 'moldura', nome: 'Pixel', raridade: 'incomum', como: loja(120) },
  { id: 'aro-folhas', tipo: 'moldura', nome: 'Folhagem', raridade: 'incomum', como: loja(120) },
  { id: 'aro-gelo', tipo: 'moldura', nome: 'Cristal de gelo', raridade: 'rara', como: loja(220) },
  { id: 'aro-ouro', tipo: 'moldura', nome: 'Ouro', raridade: 'rara', como: loja(220) },
  { id: 'aro-fogo', tipo: 'moldura', nome: 'Em chamas', raridade: 'epica', como: loja(400), desc: 'Um aro de fogo girando em volta da sua foto.' },
  { id: 'aro-arcoiris', tipo: 'moldura', nome: 'Arco-íris', raridade: 'lendaria', como: loja(800), desc: 'Todas as cores girando devagar em volta da sua foto — no cartão e no perfil.' },
  { id: 'aro-galaxia', tipo: 'moldura', nome: 'Galáxia', raridade: 'mitica', como: loja(1500), desc: 'Uma galáxia roxa e rosa girando com brilho em volta da foto. A mais rara da Loja.' },
  // Das insígnias.
  { id: 'aro-cacador', tipo: 'moldura', nome: 'Caçador de Bugs', raridade: 'rara', como: insignia('bug1') },
  { id: 'aro-lenda', tipo: 'moldura', nome: 'Lenda do Chat', raridade: 'mitica', como: insignia('tagarela5') },

  /* --- auras ---------------------------------------------------------------- */
  { id: 'aura-roxa', tipo: 'aura', nome: 'Luz roxa', raridade: 'comum', como: loja(80) },
  { id: 'aura-azul', tipo: 'aura', nome: 'Luz azul', raridade: 'comum', como: loja(80) },
  { id: 'aura-rosa', tipo: 'aura', nome: 'Luz rosa', raridade: 'comum', como: loja(80) },
  { id: 'aura-verde', tipo: 'aura', nome: 'Luz verde', raridade: 'comum', como: loja(80) },
  { id: 'aura-dourada', tipo: 'aura', nome: 'Luz dourada', raridade: 'rara', como: loja(260) },
  { id: 'aura-fogo', tipo: 'aura', nome: 'Fogueira', raridade: 'epica', como: loja(450), desc: 'Uma luz quente de fogueira atrás da sua foto.' },
  { id: 'aura-arcoiris', tipo: 'aura', nome: 'Aurora', raridade: 'lendaria', como: loja(900), desc: 'Uma aurora de todas as cores que gira devagar atrás da sua foto.' },
  // Das insígnias.
  { id: 'aura-amigos', tipo: 'aura', nome: 'Popular', raridade: 'epica', como: insignia('enturmado4') },
  { id: 'aura-gamer', tipo: 'aura', nome: 'Mil Horas', raridade: 'lendaria', como: insignia('horas4') },

  /* --- adesivos ------------------------------------------------------------- */
  { id: 'ad-controle', tipo: 'adesivo', nome: 'Controle', raridade: 'comum', como: loja(30), emoji: '🎮' },
  { id: 'ad-fogo', tipo: 'adesivo', nome: 'Foguinho', raridade: 'comum', como: loja(30), emoji: '🔥' },
  { id: 'ad-gato', tipo: 'adesivo', nome: 'Gato', raridade: 'comum', como: loja(30), emoji: '🐱' },
  { id: 'ad-pizza', tipo: 'adesivo', nome: 'Pizza', raridade: 'comum', como: loja(30), emoji: '🍕' },
  { id: 'ad-fone', tipo: 'adesivo', nome: 'Fone', raridade: 'comum', como: loja(30), emoji: '🎧' },
  { id: 'ad-estrela', tipo: 'adesivo', nome: 'Estrela', raridade: 'comum', como: loja(30), emoji: '⭐' },
  { id: 'ad-foguete', tipo: 'adesivo', nome: 'Foguete', raridade: 'incomum', como: loja(70), emoji: '🚀' },
  { id: 'ad-fantasma', tipo: 'adesivo', nome: 'Fantasma', raridade: 'incomum', como: loja(70), emoji: '👻' },
  { id: 'ad-arcoiris', tipo: 'adesivo', nome: 'Arco-íris', raridade: 'incomum', como: loja(70), emoji: '🌈' },
  { id: 'ad-caveira', tipo: 'adesivo', nome: 'Caveira', raridade: 'incomum', como: loja(70), emoji: '💀' },
  { id: 'ad-coroa', tipo: 'adesivo', nome: 'Coroa', raridade: 'rara', como: loja(160), emoji: '👑' },
  { id: 'ad-diamante', tipo: 'adesivo', nome: 'Diamante', raridade: 'rara', como: loja(160), emoji: '💎' },
  { id: 'ad-trofeu', tipo: 'adesivo', nome: 'Troféu', raridade: 'epica', como: loja(300), emoji: '🏆', desc: 'Um troféu dourado colado na capa do seu cartão.' },
  // Das insígnias.
  { id: 'ad-joaninha', tipo: 'adesivo', nome: 'Bug', raridade: 'rara', como: insignia('bug1'), emoji: '🐞' },
  { id: 'ad-coruja', tipo: 'adesivo', nome: 'Coruja', raridade: 'incomum', como: insignia('coruja'), emoji: '🦉' },
  { id: 'ad-microfone', tipo: 'adesivo', nome: 'Microfone', raridade: 'rara', como: insignia('vozativa3'), emoji: '🎤' },

  /* --- 0.19.5 fundos do cartão, efeitos no nome e sons de mensagem --------- */
  { id: 'fundo-por-do-sol', tipo: 'fundo', nome: 'Pôr do sol', raridade: 'rara', como: loja(300), desc: 'Um céu laranja e rosa atrás do seu cartão.' },
  { id: 'fundo-grade', tipo: 'fundo', nome: 'Retrô', raridade: 'epica', como: loja(500), desc: 'A grade neon dos anos 80 até o horizonte.' },
  { id: 'fundo-nebulosa', tipo: 'fundo', nome: 'Nebulosa', raridade: 'lendaria', como: loja(800), desc: 'Uma nebulosa rosa e azul cheia de estrelas que piscam.' },
  { id: 'efeito-brilho', tipo: 'efeito', nome: 'Brilhinhos', raridade: 'rara', como: loja(350), desc: 'Estrelinhas que piscam em volta do seu nome.' },
  { id: 'som-bolha', tipo: 'som', nome: 'Bolha', raridade: 'comum', como: loja(60), desc: 'Um "plop" curtinho quando chega mensagem.' },
  { id: 'som-moeda', tipo: 'som', nome: 'Moedinha', raridade: 'incomum', como: loja(120), desc: 'O som de moeda dos jogos antigos.' },

  /* --- 0.19.5 NATAL NO LOFT 2026 (o ano fica marcado) ------------------------ */
  // 29/11: a coleção desenhada (pixel art, nada de emoji): adesivos, molduras e fundos.
  // Só ganhando no evento (trilha de flocos e caixinhas).
  { id: 'ad-arvore-2026', tipo: 'adesivo', nome: 'Árvore 2026', raridade: 'incomum', como: evento('natal2026'), emoji: '🎄', arte: 'arvore', ano: 2026, colecao: 'natal2026' },
  { id: 'ad-boneco-2026', tipo: 'adesivo', nome: 'Boneco de neve 2026', raridade: 'incomum', como: evento('natal2026'), emoji: '⛄', arte: 'boneco', ano: 2026, colecao: 'natal2026' },
  { id: 'ad-presente-2026', tipo: 'adesivo', nome: 'Presentes 2026', raridade: 'rara', como: evento('natal2026'), emoji: '🎁', arte: 'presentes', ano: 2026, colecao: 'natal2026' },
  { id: 'ad-treno-2026', tipo: 'adesivo', nome: 'Trenó 2026', raridade: 'rara', como: evento('natal2026'), emoji: '🛷', arte: 'treno', ano: 2026, colecao: 'natal2026' },
  { id: 'ad-floco-2026', tipo: 'adesivo', nome: 'Floco de neve 2026', raridade: 'rara', como: evento('natal2026'), emoji: '❄️', arte: 'floco', ano: 2026, colecao: 'natal2026' },
  { id: 'aura-neve-2026', tipo: 'aura', nome: 'Neve 2026', raridade: 'epica', como: evento('natal2026'), ano: 2026, colecao: 'natal2026' },
  { id: 'aura-estrela-2026', tipo: 'aura', nome: 'Estrela de Natal 2026', raridade: 'lendaria', como: evento('natal2026'), ano: 2026, colecao: 'natal2026' },
  { id: 'aro-pisca-2026', tipo: 'moldura', nome: 'Pisca-pisca 2026', raridade: 'epica', como: evento('natal2026'), arte: 'pisca', ano: 2026, colecao: 'natal2026', desc: 'Luzinhas de Natal que piscam em volta da sua foto.' },
  { id: 'efeito-neve-2026', tipo: 'efeito', nome: 'Neve no nome 2026', raridade: 'epica', como: evento('natal2026'), ano: 2026, colecao: 'natal2026', desc: 'Neve caindo devagar em cima do seu nome.' },
  { id: 'fundo-noite-2026', tipo: 'fundo', nome: 'Noite de Natal 2026', raridade: 'lendaria', como: evento('natal2026'), ano: 2026, colecao: 'natal2026', desc: 'A lua, as estrelas e a vila nevada atrás do seu cartão.' },
  { id: 'aro-bengala-2026', tipo: 'moldura', nome: 'Bengala doce 2026', raridade: 'lendaria', como: evento('natal2026'), arte: 'bengala', ano: 2026, colecao: 'natal2026', desc: 'Listras de bengala doce em volta da foto.' },
  { id: 'tema-natal-2026', tipo: 'tema', nome: 'Tema de Natal 2026', raridade: 'lendaria', como: evento('natal2026'), ano: 2026, colecao: 'natal2026', desc: 'O Loft inteiro com as cores da noite de Natal.' },
  // Pra comprar (só até 30/12).
  ...natal('adesivo', 'incomum', 60, [['ad-gorro-2026', 'Gorro de Noel', 'gorro', '🎅'], ['ad-biscoito-2026', 'Biscoito de gengibre', 'biscoito', '🍪']]),
  ...natal('adesivo', 'rara', 90, [['ad-rena-2026', 'Rena', 'rena', '🦌'], ['ad-noel-2026', 'Papai Noel', 'noel', '🎅'], ['ad-casinha-2026', 'Casinha de gengibre', 'casinha', '🏠'], ['ad-globo-2026', 'Globo de neve', 'globo', '🔮']]),
  ...natal('adesivo', 'rara', 80, [['ad-coqueiro-2026', 'Natal na praia', 'coqueiro', '🌴'], ['ad-fogos-2026', 'Fogos de Réveillon', 'fogos', '🎆'], ['ad-pinguim-2026', 'Pinguim', 'pinguim', '🐧']]),
  ...natal('adesivo', 'incomum', 50, [['ad-bengala-2026', 'Bengala doce', 'bengala', '🍬'], ['ad-caneca-2026', 'Chocolate quente', 'caneca', '☕'], ['ad-guirlanda-2026', 'Guirlanda', 'guirlanda', '💚'], ['ad-panetone-2026', 'Panetone', 'panetone', '🍞'], ['ad-azevinho-2026', 'Azevinho', 'azevinho', '🌿']]),
  ...natal('adesivo', 'incomum', 40, [['ad-sino-2026', 'Sino', 'sino', '🔔'], ['ad-estrela-2026', 'Estrela', 'estrela', '⭐'], ['ad-meia-2026', 'Meia de Natal', 'meia', '🧦'], ['ad-vela-2026', 'Vela', 'vela', '🕯️'], ['ad-luva-2026', 'Luva', 'luva', '🧤']]),
  ...natal('adesivo', 'rara', 80, [['ad-gato-2026', 'Gato de gorro', 'gato', '🐱'], ['ad-cachorro-2026', 'Cachorro de gorro', 'cachorro', '🐶'], ['ad-controle-2026', 'Controle de presente', 'controle', '🎮']]),
  { id: 'ad-fone-2026', tipo: 'adesivo', nome: 'Fone de Natal', raridade: 'rara', como: evento('natal2026'), emoji: '🎧', arte: 'fone', ano: 2026, colecao: 'natal2026' },
  ...natal('adesivo', 'incomum', 50, [['ad-picole-2026', 'Picolé no calor', 'picole', '🍦'], ['ad-chinelo-2026', 'Chinelo de Natal', 'chinelo', '🩴'], ['ad-ursinho-2026', 'Ursinho', 'ursinho', '🧸'], ['ad-relogio-2026', 'Virada do ano', 'relogio', '🕛'], ['ad-chester-2026', 'Chester', 'chester', '🍗']]),
  ...natal('adesivo', 'comum', 30, [['ad-laco-2026', 'Laço', 'laco', '🎀']]),
  ...natal('adesivo', 'comum', 30, [['ad-bola-2026', 'Bola vermelha', 'bola', '🔴'], ['ad-bola-azul-2026', 'Bola azul', 'bola-azul', '🔵'], ['ad-bola-roxa-2026', 'Bola roxa', 'bola-roxa', '🟣']]),
  { id: 'aro-azevinho-2026', tipo: 'moldura', nome: 'Azevinho', raridade: 'rara', como: flocos(150), arte: 'azevinho', ano: 2026, colecao: 'natal2026', desc: 'Folhas de azevinho com frutinhas vermelhas em volta da foto.' },
  { id: 'aro-gelo-2026', tipo: 'moldura', nome: 'Gelo', raridade: 'rara', como: flocos(150), arte: 'gelo', ano: 2026, colecao: 'natal2026', desc: 'Um anel de gelo com flocos azuis.' },
  { id: 'aro-biscoito-2026', tipo: 'moldura', nome: 'Biscoito', raridade: 'rara', como: flocos(150), arte: 'biscoito', ano: 2026, colecao: 'natal2026', desc: 'Biscoito de gengibre com glacê e confeitos.' },
  { id: 'aro-pinheiro-2026', tipo: 'moldura', nome: 'Pinheiro', raridade: 'rara', como: flocos(170), arte: 'pinheiro', ano: 2026, colecao: 'natal2026', desc: 'Um ramo de pinheiro com bolinhas coloridas.' },
  { id: 'aro-fita-2026', tipo: 'moldura', nome: 'Fita de presente', raridade: 'epica', como: evento('natal2026'), arte: 'fita', ano: 2026, colecao: 'natal2026', desc: 'A sua foto embrulhada pra presente, com laço.' },
  { id: 'aro-estrelas-2026', tipo: 'moldura', nome: 'Estrelas douradas', raridade: 'epica', como: evento('natal2026'), arte: 'estrelas', ano: 2026, colecao: 'natal2026', desc: 'Oito estrelas douradas que cintilam em volta da foto.' },
  { id: 'fundo-lareira-2026', tipo: 'fundo', nome: 'Lareira', raridade: 'epica', como: evento('natal2026'), ano: 2026, colecao: 'natal2026', desc: 'O fogo da lareira e as meias penduradas atrás do seu cartão.' },
  { id: 'fundo-praia-2026', tipo: 'fundo', nome: 'Natal na praia', raridade: 'epica', como: flocos(240), ano: 2026, colecao: 'natal2026', desc: 'Pôr do sol no mar, coqueiros com pisca-pisca e um presente na areia.' },
  { id: 'fundo-floresta-2026', tipo: 'fundo', nome: 'Floresta nevada', raridade: 'rara', como: flocos(180), ano: 2026, colecao: 'natal2026', desc: 'Pinheiros cobertos de neve e um boneco de neve.' },
  { id: 'som-sinos-2026', tipo: 'som', nome: 'Sinos', raridade: 'rara', como: evento('natal2026'), ano: 2026, colecao: 'natal2026', desc: 'Sininhos de Natal quando chega mensagem.' },
];

export const COSMETICO_POR_ID: ReadonlyMap<string, Cosmetico> = new Map(COSMETICOS.map((c) => [c.id, c]));

export const MAX_ADESIVOS = 3;

/** O que a pessoa está usando (mora em `users/{uid}.visual`, todo mundo vê). */
export interface Visual {
  moldura?: string;
  aura?: string;
  adesivos?: string[];
  /** 0.19.5 */
  fundo?: string;
  efeito?: string;
  som?: string;
}

/** Os tipos que ficam num campo só do `Visual` (um de cada vez). */
export const TIPOS_DE_UM: ReadonlyArray<'moldura' | 'aura' | 'fundo' | 'efeito' | 'som'> = ['moldura', 'aura', 'fundo', 'efeito', 'som'];

/**
 * A loja vende este item hoje? O de coleção de evento só enquanto o evento
 * está no ar (do primeiro dia até `ate`). `forcar` = os testes (evento sempre no ar).
 */
export function aVenda(c: Cosmetico, hoje: string, forcar = false): boolean {
  if (c.como.tipo !== 'loja' && c.como.tipo !== 'flocos') return false;
  if (forcar) return true;
  const comeco = c.colecao === undefined ? undefined : EVENTO_POR_ID.get(c.colecao)?.inicio;
  return (comeco === undefined || hoje >= comeco) && (c.como.ate === undefined || hoje <= c.como.ate);
}

export function lerVisual(raw: unknown): Visual {
  if (typeof raw !== 'object' || raw === null) return {};
  const r = raw as Record<string, unknown>;
  const valido = (id: unknown, tipo: TipoDeCosmetico): id is string => typeof id === 'string' && COSMETICO_POR_ID.get(id)?.tipo === tipo;
  const adesivos = Array.isArray(r['adesivos']) ? r['adesivos'].filter((a): a is string => valido(a, 'adesivo')).slice(0, MAX_ADESIVOS) : [];
  return {
    ...(valido(r['moldura'], 'moldura') ? { moldura: r['moldura'] } : {}),
    ...(valido(r['aura'], 'aura') ? { aura: r['aura'] } : {}),
    ...(adesivos.length > 0 ? { adesivos } : {}),
    ...(valido(r['fundo'], 'fundo') ? { fundo: r['fundo'] } : {}),
    ...(valido(r['efeito'], 'efeito') ? { efeito: r['efeito'] } : {}),
    ...(valido(r['som'], 'som') ? { som: r['som'] } : {}),
  };
}
