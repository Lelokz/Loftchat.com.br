import HISTORICO_BETA from '../../historico-beta.json';
import { NOVIDADES } from './atualizacao';
import { LISTA_DE_PATCHES } from './versao';

/**
 * 1.0 O HISTÓRICO DA TELA "SOBRE O LOFT" (PLANEJAMENTO, parte 1).
 *
 * Duas listas separadas: Atualizações (coisa nova) e Patches (consertos).
 * O que veio antes da 1.0 é a BETA: o histórico antigo refeito e aprovado em
 * 10/12 (historico-beta.json, vindo do HISTORICO-PROPOSTA.md). Da 1.0 em
 * diante, as atualizações vêm do novidades.json e os patches do patches.json.
 */

export interface Entrada {
  titulo: string;
  /** aaaa-mm-dd */
  data: string;
  itens: string[];
  /** Da 1.0 em diante. */
  oficial: boolean;
  /** A 1.0: o lançamento oficial. */
  marco: boolean;
  versao?: string;
  patch?: number;
}

/** O dia em que o Loft saiu da beta. */
export const DIA_DA_1_0 = NOVIDADES.find((v) => v.versao === '1.0.0')?.data ?? '2026-12-31';

const ehOficial = (versao: string): boolean => !versao.startsWith('0.');

export function atualizacoes(): Entrada[] {
  const oficiais = NOVIDADES.filter((v) => ehOficial(v.versao)).map((v) => ({
    titulo: `Atualização ${v.versao}`,
    data: v.data,
    itens: v.itens,
    oficial: true,
    marco: v.versao === '1.0.0',
    versao: v.versao,
  }));
  const beta = HISTORICO_BETA.atualizacoes.map((v) => ({
    titulo: `Atualização ${v.versao}`,
    data: v.data,
    itens: v.itens,
    oficial: false,
    marco: false,
    versao: v.versao,
  }));
  return [...oficiais, ...beta];
}

export function patches(): Entrada[] {
  const porNumero = new Map<number, { data: string; itens: string[] }>();
  // Os do patches.json valem mais (são os de verdade, com o texto completo).
  for (const p of HISTORICO_BETA.patches) porNumero.set(p.patch, { data: p.data, itens: p.itens });
  for (const p of LISTA_DE_PATCHES) porNumero.set(p.patch, { data: p.data, itens: p.itens });
  return [...porNumero.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([patch, p]) => ({
      titulo: `Patch ${patch}`,
      data: p.data,
      itens: p.itens,
      oficial: p.data >= DIA_DA_1_0,
      marco: false,
      patch,
    }));
}
