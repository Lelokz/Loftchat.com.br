import PATCHES from '../../patches.json';

/*
 * VERSÃO, PATCH E NÚMERO DE MÁQUINA (Léo, 10/12/2026).
 *  - O que as pessoas veem: a versão (0.20.0) e o patch ("Patch 8"). O patch
 *    tem número próprio, contado do primeiro ao último, e nunca mexe na versão.
 *  - Por dentro: o número de máquina, a data do lançamento (2026.1210.0). É por
 *    ele que o PC e o celular sabem que chegou coisa nova. Nunca aparece.
 * O mesmo nome em todo lugar: aviso, Sobre, reportes e a página do GitHub.
 */

export interface Lancamento {
  versao: string;
  patch: number | null;
}

export interface Patch {
  patch: number;
  versao: string;
  maquina: string;
  data: string;
  itens: string[];
}

export const LISTA_DE_PATCHES = PATCHES as Patch[];

/** Este Loft: a versão e o patch que ele é. */
export const ESTE: Lancamento = { versao: __VERSAO__, patch: __PATCH__ };

/** "Patch 8" ou "Versão 1.0.0" (no aviso de atualização). */
export function nomeDoLancamento(l: Lancamento): string {
  return l.patch === null ? `Versão ${l.versao}` : `Patch ${l.patch}`;
}

/** "Baixando o Patch 8" ou "Baixando a versão 1.0.0". */
export function baixandoO(l: Lancamento): string {
  return l.patch === null ? `Baixando a versão ${l.versao}` : `Baixando o Patch ${l.patch}`;
}

/** "0.20.0 (beta) · Patch 8": a versão que a pessoa tem, como aparece no Loft. */
export function versaoNoLoft(l: Lancamento): string {
  // A partir da 1.0 o Loft sai da beta: o "(beta)" só vale para as 0.x.
  const beta = l.versao.startsWith('0.') ? ' (beta)' : '';
  return l.patch === null ? `${l.versao}${beta}` : `${l.versao}${beta} · Patch ${l.patch}`;
}

/** "0.20.0 · Patch 8" ou "1.0.0" (onde aparece a versão que a pessoa tem). */
export function versaoComPatch(l: Lancamento): string {
  return l.patch === null ? l.versao : `${l.versao} · Patch ${l.patch}`;
}

/** "no Patch 8" ou "na 0.13.0" (para "Consertado …"). */
export function ondeFoiConsertado(onde: string): string {
  if (/^Patch \d+$/.test(onde)) return `no ${onde}`;
  const patch = LISTA_DE_PATCHES.find((p) => p.maquina === onde);
  return patch !== undefined ? `no Patch ${patch.patch}` : `na ${onde}`;
}
