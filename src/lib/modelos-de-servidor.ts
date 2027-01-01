import type { ChannelKind, CorDoCargo } from '../types/models';

/**
 * 1.0 — MODELOS DE SERVIDOR (Léo, 29/12: criar servidor tem que ficar
 * perfeito). Quem cria escolhe o tipo e o servidor já nasce arrumado: canais,
 * categorias e cargos daquele jeito. "Do zero" é o servidor de sempre.
 *
 * Regra: o PRIMEIRO canal de texto na ordem da tela é sempre o #geral — quem
 * cria cai nele, e qualquer outra aba cai no primeiro de texto (ver
 * pickDefaultChannel). Os dois têm que bater.
 */

export type IdDoModelo = 'amigos' | 'jogos' | 'escola' | 'zero';

export interface CanalDoModelo {
  name: string;
  kind: ChannelKind;
  emoji?: string;
  /** Índice da categoria em `categorias` (sem = sem categoria). */
  categoria?: number;
}

export interface CargoDoModelo {
  nome: string;
  cor: CorDoCargo;
  icone: string;
  separado: boolean;
  permissoes: string[];
}

export interface ModeloDeServidor {
  id: IdDoModelo;
  titulo: string;
  descricao: string;
  categorias: string[];
  canais: CanalDoModelo[];
  cargos: CargoDoModelo[];
}

const MODERADOR: CargoDoModelo = {
  nome: 'Moderador',
  cor: { a: '#5cd6b0' },
  icone: '🛡️',
  separado: true,
  permissoes: [
    'criar-convites', 'expulsar', 'castigo', 'tirar-castigo', 'apelido-outros',
    'apagar-dos-outros', 'apagar-varias', 'fixar', 'desafixar', 'ignorar-lento', 'mencionar-todos',
    'silenciar-outros', 'parar-transmissao', 'mover', 'tirar-da-chamada',
  ],
};

export const MODELOS: ModeloDeServidor[] = [
  {
    id: 'amigos',
    titulo: 'Amigos',
    descricao: 'Para a turma conversar, mandar meme e entrar na call.',
    categorias: ['Conversa', 'Voz'],
    canais: [
      { name: 'geral', kind: 'text', emoji: '💬', categoria: 0 },
      { name: 'memes', kind: 'text', emoji: '😂', categoria: 0 },
      { name: 'fotos', kind: 'text', emoji: '📷', categoria: 0 },
      { name: 'Sala Principal', kind: 'voice', categoria: 1 },
      { name: 'Jogando', kind: 'voice', categoria: 1 },
    ],
    cargos: [MODERADOR],
  },
  {
    id: 'jogos',
    titulo: 'Jogos',
    descricao: 'Para jogar junto: clipes, procurar time e salas de partida.',
    categorias: ['Geral', 'Jogos', 'Salas de voz'],
    canais: [
      { name: 'geral', kind: 'text', emoji: '💬', categoria: 0 },
      { name: 'anúncios', kind: 'text', emoji: '📢', categoria: 0 },
      { name: 'regras', kind: 'text', emoji: '📌', categoria: 0 },
      { name: 'clipes', kind: 'text', emoji: '🎬', categoria: 1 },
      { name: 'procurando-time', kind: 'text', emoji: '🎮', categoria: 1 },
      { name: 'Sala Principal', kind: 'voice', categoria: 2 },
      { name: 'Partida 1', kind: 'voice', categoria: 2 },
      { name: 'Partida 2', kind: 'voice', categoria: 2 },
    ],
    cargos: [MODERADOR],
  },
  {
    id: 'escola',
    titulo: 'Escola',
    descricao: 'Para a turma: avisos, datas de prova, dúvidas e sala de estudo.',
    categorias: ['Turma', 'Estudos', 'Salas de voz'],
    canais: [
      { name: 'geral', kind: 'text', emoji: '💬', categoria: 0 },
      { name: 'anúncios', kind: 'text', emoji: '📢', categoria: 0 },
      { name: 'datas-de-prova', kind: 'text', emoji: '📅', categoria: 0 },
      { name: 'dúvidas', kind: 'text', emoji: '📚', categoria: 1 },
      { name: 'trabalhos', kind: 'text', emoji: '🛠️', categoria: 1 },
      { name: 'Sala de estudo', kind: 'voice', categoria: 2 },
      { name: 'Sala Principal', kind: 'voice', categoria: 2 },
    ],
    cargos: [{ ...MODERADOR, nome: 'Representante', icone: '📌' }],
  },
  {
    id: 'zero',
    titulo: 'Do zero',
    descricao: 'Só o básico: #geral, #anúncios e a Sala Principal. Você monta o resto.',
    categorias: [],
    canais: [
      { name: 'geral', kind: 'text' },
      { name: 'anúncios', kind: 'text' },
      { name: 'Sala Principal', kind: 'voice' },
    ],
    cargos: [],
  },
];

export function modeloPorId(id: IdDoModelo): ModeloDeServidor {
  return MODELOS.find((m) => m.id === id) ?? MODELOS[MODELOS.length - 1]!;
}
