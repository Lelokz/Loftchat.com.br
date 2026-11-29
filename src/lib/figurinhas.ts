import { doc, onSnapshot } from 'firebase/firestore';
import { setDoc } from './escrita';
import type { Unsubscribe } from 'firebase/firestore';

import { db } from './firebase';
import { arquivoDoLoft } from './midia';

/**
 * FIGURINHAS (0.5.0) de cada pessoa, em `figurinhas/{uid}`: as RECENTES
 * (as 10 últimas mandadas) e as FAVORITAS (criar uma já favorita). O
 * arquivo mora no R2 e figurinha nunca expira.
 */

export type FormaDaFigurinha = 'quadrado' | 'retangulo' | 'circulo' | 'original';
const FORMAS = new Set<unknown>(['quadrado', 'retangulo', 'circulo', 'original']);

export interface Figurinha {
  url: string;
  largura: number;
  altura: number;
  /** 0.19.0: ausente = imagem; 'video' = vídeo sem som; 'audio' = vídeo com som. */
  tipo?: 'video' | 'audio';
  /** 0.19.0 (vídeo): a capa (o quadro parado), a duração e o formato (o recorte). */
  capa?: string;
  duracaoMs?: number;
  forma?: FormaDaFigurinha;
  /** 0.19.0: o nome, para procurar no painel. */
  nome?: string;
}

/** O que vier estranho sai (o documento é escrito pelo app, mas não confiamos). */
export function limparFigurinha(f: unknown): Figurinha | null {
  if (typeof f !== 'object' || f === null) return null;
  const x = f as Record<string, unknown>;
  if (!arquivoDoLoft(x['url'])) return null;
  const tipo = x['tipo'] === 'video' || x['tipo'] === 'audio' ? x['tipo'] : undefined;
  if (tipo !== undefined && !arquivoDoLoft(x['capa'])) return null;
  const nome = typeof x['nome'] === 'string' ? x['nome'].trim().slice(0, MAX_NOME) : '';
  const duracao = Number(x['duracaoMs']);
  return {
    url: x['url'],
    largura: Number(x['largura']) || 512,
    altura: Number(x['altura']) || 512,
    ...(tipo === undefined ? {} : { tipo, capa: x['capa'] as string }),
    ...(tipo !== undefined && Number.isFinite(duracao) && duracao > 0 ? { duracaoMs: Math.round(duracao) } : {}),
    ...(FORMAS.has(x['forma']) ? { forma: x['forma'] as FormaDaFigurinha } : {}),
    ...(nome !== '' ? { nome } : {}),
  };
}

export const MAX_NOME = 40;
/** 0.19.0: vídeo/áudio — até 30 s e 5 MB (a de imagem continua 1 MB). */
export const MAX_SEGUNDOS = 30;
export const MAX_BYTES_VIDEO = 5 * 1024 * 1024;

export const MAX_RECENTES = 10;
export const MAX_FAVORITAS = 300;

interface Estado {
  uid: string | null;
  favoritas: Figurinha[];
  recentes: Figurinha[];
}

const estado: Estado = { uid: null, favoritas: [], recentes: [] };
const ouvintes = new Set<() => void>();
let pararDeOuvir: Unsubscribe | null = null;

function limpa(lista: unknown): Figurinha[] {
  if (!Array.isArray(lista)) return [];
  return lista.map(limparFigurinha).filter((f): f is Figurinha => f !== null);
}

/** 0.19.0: procurar pelo nome (sem ligar para acento nem maiúscula). */
export function procurarFigurinhas(lista: Figurinha[], texto: string): Figurinha[] {
  const tirar = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const q = tirar(texto.trim());
  if (q === '') return lista;
  return lista.filter((f) => f.nome !== undefined && tirar(f.nome).includes(q));
}

function avisar(): void {
  for (const ouvir of ouvintes) ouvir();
}

/** Liga as figurinhas desta conta (o app chama ao entrar). */
export function ligarFigurinhas(uid: string): () => void {
  pararDeOuvir?.();
  estado.uid = uid;
  pararDeOuvir = onSnapshot(
    doc(db, 'figurinhas', uid),
    (instantaneo) => {
      const dados = instantaneo.data() ?? {};
      estado.favoritas = limpa(dados['favoritas']);
      estado.recentes = limpa(dados['recentes']);
      avisar();
    },
    () => undefined,
  );
  return () => {
    pararDeOuvir?.();
    pararDeOuvir = null;
    estado.uid = null;
    estado.favoritas = [];
    estado.recentes = [];
  };
}

export function favoritas(): Figurinha[] {
  return estado.favoritas;
}

export function recentes(): Figurinha[] {
  return estado.recentes;
}

export function ehFavorita(url: string): boolean {
  return estado.favoritas.some((f) => f.url === url);
}

export function ouvirFigurinhas(ouvir: () => void): () => void {
  ouvintes.add(ouvir);
  return () => ouvintes.delete(ouvir);
}

async function gravar(): Promise<void> {
  if (estado.uid === null) return;
  avisar();
  await setDoc(doc(db, 'figurinhas', estado.uid), { favoritas: estado.favoritas, recentes: estado.recentes });
}

/** Nova favorita vai para o começo (logo depois do "+ Criar figurinha"). */
export function favoritar(f: Figurinha): Promise<void> {
  estado.favoritas = [f, ...estado.favoritas.filter((x) => x.url !== f.url)].slice(0, MAX_FAVORITAS);
  return gravar();
}

export function desfavoritar(url: string): Promise<void> {
  estado.favoritas = estado.favoritas.filter((x) => x.url !== url);
  return gravar();
}

/** Mandou: vai para o topo das recentes (só as 10 últimas). */
export function usouFigurinha(f: Figurinha): Promise<void> {
  estado.recentes = [f, ...estado.recentes.filter((x) => x.url !== f.url)].slice(0, MAX_RECENTES);
  return gravar();
}
