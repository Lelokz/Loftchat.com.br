import PATCHES from '../../patches.json';

/*
 * PATCH SEM NÚMERO NA TELA (Léo, 10/12/2026). Por dentro, o patch precisa de
 * um número de versão (é por ele que o PC e o celular sabem que chegou coisa
 * nova): ele usa o último dígito entre as versões de 5 em 5 (0.20.0 → 0.20.1).
 * Na tela aparece sempre só a versão grande, e o patch pelo número dele
 * (patches.json): "Patch 8".
 */

export interface Patch {
  patch: number;
  versao: string;
  data: string;
  itens: string[];
}

export const LISTA_DE_PATCHES = PATCHES as Patch[];

/** "0.20.1" → "0.20.0"; "1.0.7" → "1.0.5". */
export function versaoNaTela(versao: string): string {
  const partes = versao.split('.').map(Number);
  if (partes.length !== 3 || partes.some((n) => !Number.isInteger(n))) return versao;
  const [x, y, z] = partes as [number, number, number];
  return `${x}.${y}.${z - (z % 5)}`;
}

/** A versão nova é só um patch da que a pessoa já tem? */
export function ehSoPatch(nova: string, atual: string): boolean {
  return versaoNaTela(nova) === versaoNaTela(atual);
}

/** "no Patch 8" ou "na 0.20.0" (para "Consertado …"). */
export function ondeFoiConsertado(versao: string): string {
  const patch = LISTA_DE_PATCHES.find((p) => p.versao === versao);
  return patch !== undefined ? `no Patch ${patch.patch}` : `na ${versaoNaTela(versao)}`;
}
