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

export type TipoDeCosmetico = 'moldura' | 'aura' | 'adesivo' | 'tema';

export type ComoGanha = { tipo: 'loja'; preco: number } | { tipo: 'insignia'; insignia: string } | { tipo: 'evento'; evento: string };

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

const loja = (preco: number): ComoGanha => ({ tipo: 'loja', preco });
const insignia = (id: string): ComoGanha => ({ tipo: 'insignia', insignia: id });
const evento = (id: string): ComoGanha => ({ tipo: 'evento', evento: id });

export const COSMETICOS: Cosmetico[] = [
  /* --- molduras ----------------------------------------------------------- */
  { id: 'aro-neon', tipo: 'moldura', nome: 'Neon roxo', raridade: 'comum', como: loja(60) },
  { id: 'aro-menta', tipo: 'moldura', nome: 'Menta', raridade: 'comum', como: loja(60) },
  { id: 'aro-pixel', tipo: 'moldura', nome: 'Pixel', raridade: 'incomum', como: loja(120) },
  { id: 'aro-folhas', tipo: 'moldura', nome: 'Folhagem', raridade: 'incomum', como: loja(120) },
  { id: 'aro-gelo', tipo: 'moldura', nome: 'Cristal de gelo', raridade: 'rara', como: loja(220) },
  { id: 'aro-ouro', tipo: 'moldura', nome: 'Ouro', raridade: 'rara', como: loja(220) },
  { id: 'aro-fogo', tipo: 'moldura', nome: 'Em chamas', raridade: 'epica', como: loja(400) },
  { id: 'aro-arcoiris', tipo: 'moldura', nome: 'Arco-íris', raridade: 'lendaria', como: loja(800) },
  { id: 'aro-galaxia', tipo: 'moldura', nome: 'Galáxia', raridade: 'mitica', como: loja(1500) },
  // Das insígnias.
  { id: 'aro-cacador', tipo: 'moldura', nome: 'Caçador de Bugs', raridade: 'rara', como: insignia('bug1') },
  { id: 'aro-lenda', tipo: 'moldura', nome: 'Lenda do Chat', raridade: 'mitica', como: insignia('tagarela5') },

  /* --- auras ---------------------------------------------------------------- */
  { id: 'aura-roxa', tipo: 'aura', nome: 'Luz roxa', raridade: 'comum', como: loja(80) },
  { id: 'aura-azul', tipo: 'aura', nome: 'Luz azul', raridade: 'comum', como: loja(80) },
  { id: 'aura-rosa', tipo: 'aura', nome: 'Luz rosa', raridade: 'comum', como: loja(80) },
  { id: 'aura-verde', tipo: 'aura', nome: 'Luz verde', raridade: 'comum', como: loja(80) },
  { id: 'aura-dourada', tipo: 'aura', nome: 'Luz dourada', raridade: 'rara', como: loja(260) },
  { id: 'aura-fogo', tipo: 'aura', nome: 'Fogueira', raridade: 'epica', como: loja(450) },
  { id: 'aura-arcoiris', tipo: 'aura', nome: 'Aurora', raridade: 'lendaria', como: loja(900) },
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
  { id: 'ad-trofeu', tipo: 'adesivo', nome: 'Troféu', raridade: 'epica', como: loja(300), emoji: '🏆' },
  // Das insígnias.
  { id: 'ad-joaninha', tipo: 'adesivo', nome: 'Bug', raridade: 'rara', como: insignia('bug1'), emoji: '🐞' },
  { id: 'ad-coruja', tipo: 'adesivo', nome: 'Coruja', raridade: 'incomum', como: insignia('coruja'), emoji: '🦉' },
  { id: 'ad-microfone', tipo: 'adesivo', nome: 'Microfone', raridade: 'rara', como: insignia('vozativa3'), emoji: '🎤' },

  /* --- 0.15.5 NATAL NO LOFT 2026 (só no evento; o ano fica marcado) ---------- */
  { id: 'ad-arvore-2026', tipo: 'adesivo', nome: 'Árvore 2026', raridade: 'incomum', como: evento('natal2026'), emoji: '🎄', ano: 2026 },
  { id: 'ad-boneco-2026', tipo: 'adesivo', nome: 'Boneco de neve 2026', raridade: 'incomum', como: evento('natal2026'), emoji: '⛄', ano: 2026 },
  { id: 'ad-noel-2026', tipo: 'adesivo', nome: 'Noel 2026', raridade: 'rara', como: evento('natal2026'), emoji: '🎅', ano: 2026 },
  { id: 'ad-presente-2026', tipo: 'adesivo', nome: 'Presente 2026', raridade: 'rara', como: evento('natal2026'), emoji: '🎁', ano: 2026 },
  { id: 'ad-floco-2026', tipo: 'adesivo', nome: 'Floco de neve 2026', raridade: 'rara', como: evento('natal2026'), emoji: '❄️', ano: 2026 },
  { id: 'aura-neve-2026', tipo: 'aura', nome: 'Neve 2026', raridade: 'epica', como: evento('natal2026'), ano: 2026 },
  { id: 'aura-pisca-2026', tipo: 'aura', nome: 'Pisca-pisca 2026', raridade: 'epica', como: evento('natal2026'), ano: 2026 },
  { id: 'aro-bengala-2026', tipo: 'moldura', nome: 'Bengala doce 2026', raridade: 'lendaria', como: evento('natal2026'), ano: 2026 },
  { id: 'tema-natal-2026', tipo: 'tema', nome: 'Noite de Natal 2026', raridade: 'lendaria', como: evento('natal2026'), ano: 2026 },
];

export const COSMETICO_POR_ID: ReadonlyMap<string, Cosmetico> = new Map(COSMETICOS.map((c) => [c.id, c]));

export const MAX_ADESIVOS = 3;

/** O que a pessoa está usando (mora em `users/{uid}.visual`, todo mundo vê). */
export interface Visual {
  moldura?: string;
  aura?: string;
  adesivos?: string[];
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
  };
}
