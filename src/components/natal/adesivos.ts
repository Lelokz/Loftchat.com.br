/**
 * 0.19.5 A COLEÇÃO DE NATAL desenhada (o Léo pediu desenhos de verdade, nada
 * de emoji): os adesivos e as molduras em pixel art, das grades geradas em
 * `colecao.ts`. Cada um vira uma imagem pequena que a tela amplia sem
 * suavizar; o contorno branco de adesivo vem do CSS (.cos-adesivo).
 */

import { contornar, deTexto } from './arte';
import { ADESIVOS_DO_NATAL, MOLDURAS_DO_NATAL, PALETA_DA_COLECAO } from './colecao';

/** Nomes antigos de arte (itens que já existiam) → o desenho novo. */
const NOVO_NOME: Record<string, string> = { presente: 'presentes' };

const cache = new Map<string, string>();

function guardar(chave: string, fazer: () => HTMLCanvasElement | null): string | null {
  const pronta = cache.get(chave);
  if (pronta !== undefined) return pronta;
  const d = fazer();
  if (d === null) return null;
  const url = d.toDataURL();
  cache.set(chave, url);
  return url;
}

/** A imagem do adesivo (data: URL), ou null se a arte não existe. */
export function imagemDoAdesivo(arte: string): string | null {
  const grade = ADESIVOS_DO_NATAL[NOVO_NOME[arte] ?? arte];
  return guardar(`a:${arte}`, () => (grade === undefined ? null : contornar(deTexto(grade, PALETA_DA_COLECAO))));
}

/** A imagem da moldura (o anel em volta da foto), ou null se não é desenhada. */
export function imagemDaMoldura(arte: string): string | null {
  const grade = MOLDURAS_DO_NATAL[arte];
  return guardar(`m:${arte}`, () => (grade === undefined ? null : contornar(deTexto(grade, PALETA_DA_COLECAO))));
}

/** Os nomes das artes de adesivo (para os testes e a Loja). */
export const ARTES_DE_ADESIVO: readonly string[] = Object.keys(ADESIVOS_DO_NATAL);
