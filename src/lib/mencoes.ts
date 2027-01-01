import type { Cargo, Member } from '../types/models';

/**
 * MENÇÕES (1.0). O texto da mensagem continua sendo texto ("@Ana fechou"),
 * então aviso, busca, resposta e fixada leem normal. Junto vai `mencoes`:
 * o trecho → quem é (`u:uid`, `c:cargo`, `todos` ou `aqui`). Na hora de
 * mostrar, o trecho vira o nome de AGORA (renomeou, a menção acompanha).
 */

export interface Mencionavel {
  alvo: string;
  /** O que aparece na lista e na mensagem, sem o "@". */
  nome: string;
  /** O que entra no texto, sem o "@" (duas pessoas com o mesmo nome: o @ delas). */
  escreve: string;
  /** Outros jeitos de achar e de escrever (o @ da pessoa). */
  tambem?: string;
  detalhe: string;
  pessoa?: Member;
  cargo?: Cargo;
}

/** Sem acento e minúsculo, com o MESMO tamanho (para comparar pedaço por pedaço). */
export function simples(texto: string): string {
  return [...texto]
    .map((l) => {
      const s = l.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
      return s.length === l.length ? s : l;
    })
    .join('');
}

/** Tudo que EU posso mencionar aqui, em ordem alfabética. */
export function mencionaveis(op: { eu: string; membros: Member[]; cargos: Cargo[]; pode: (perm: string) => boolean }): Mencionavel[] {
  const lista: Mencionavel[] = [];
  const cargos = op.cargos.filter((c) => c.todos !== true && (op.pode('mencionar-cargos') || (c.mencionavel && op.pode('mencionar-pessoas'))));
  if (op.pode('mencionar-pessoas')) {
    const vezes = new Map<string, number>();
    for (const nome of [...op.membros.map((m) => m.displayName), ...cargos.map((c) => c.nome), 'todos', 'aqui']) vezes.set(simples(nome), (vezes.get(simples(nome)) ?? 0) + 1);
    for (const m of op.membros) {
      if (m.id === op.eu) continue;
      const repetido = (vezes.get(simples(m.displayName)) ?? 0) > 1;
      lista.push({
        alvo: `u:${m.id}`,
        nome: m.displayName,
        escreve: repetido && m.username !== undefined ? m.username : m.displayName,
        ...(m.username === undefined ? {} : { tambem: m.username }),
        detalhe: m.username === undefined ? '' : `@${m.username}`,
        pessoa: m,
      });
    }
  }
  for (const c of cargos) {
    const n = op.membros.filter((m) => m.cargos?.includes(c.id)).length;
    lista.push({ alvo: `c:${c.id}`, nome: c.nome, escreve: c.nome, detalhe: `cargo · ${n === 0 ? 'ninguém ainda' : n === 1 ? '1 pessoa' : `${n} pessoas`}`, cargo: c });
  }
  if (op.pode('mencionar-todos')) {
    lista.push({ alvo: 'aqui', nome: 'aqui', escreve: 'aqui', detalhe: 'quem está online' });
    lista.push({ alvo: 'todos', nome: 'todos', escreve: 'todos', detalhe: 'o servidor inteiro' });
  }
  return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
}

/** A lista filtrada pelo que foi digitado depois do "@" (qualquer palavra do nome, ou o @ da pessoa). */
export function filtrar(lista: Mencionavel[], digitado: string): Mencionavel[] {
  const q = simples(digitado);
  return lista.filter((m) => {
    const nome = simples(m.nome);
    return nome.startsWith(q) || (q !== '' && (nome.includes(` ${q}`) || (m.tambem ?? '').startsWith(q)));
  });
}

/** O "@…" que a pessoa está digitando antes do cursor (null = não está mencionando). */
export function digitandoMencao(antesDoCursor: string): string | null {
  return /(?:^|[\s([{"'“,;:!*~>])@([^@\n]{0,60})$/.exec(antesDoCursor)?.[1] ?? null;
}

const LETRA = /[\p{L}\p{N}_]/u;
/** O que pode vir antes do "@" ("nome@site.com" e "youtube.com/@canal" não são menção). */
const ANTES = /[\s([{"'“,;:!*~>]/;

/** Acha as menções no texto que vai ser mandado (escolhidas na lista ou digitadas). */
export function acharMencoes(texto: string, lista: Mencionavel[]): Record<string, string> {
  if (!texto.includes('@')) return {};
  const plano = simples(texto);
  // O nome mais comprido primeiro: "João Pedro" antes de "João". O jeito que a lista escreve vence o apelido.
  const nomes = [
    ...lista.map((m) => ({ nome: simples(m.escreve), alvo: m.alvo, ordem: 0 })),
    ...lista.filter((m) => m.tambem !== undefined).map((m) => ({ nome: simples(m.tambem!), alvo: m.alvo, ordem: 1 })),
  ]
    .filter((n) => n.nome !== '')
    .sort((a, b) => b.nome.length - a.nome.length || a.ordem - b.ordem);
  const saida: Record<string, string> = {};
  for (let i = plano.indexOf('@'); i !== -1; i = plano.indexOf('@', i + 1)) {
    if (i > 0 && !ANTES.test(plano[i - 1]!)) continue;
    const achou = nomes.find((n) => plano.startsWith(n.nome, i + 1) && !LETRA.test(plano[i + 1 + n.nome.length] ?? ''));
    if (achou === undefined) continue;
    saida[texto.slice(i, i + 1 + achou.nome.length)] = achou.alvo;
    if (Object.keys(saida).length >= 30) break;
  }
  return saida;
}

/** Corta o texto nos trechos mencionados. */
export function separarMencoes(texto: string, mencoes: Record<string, string> | undefined): (string | { trecho: string; alvo: string })[] {
  const trechos = Object.keys(mencoes ?? {}).sort((a, b) => b.length - a.length);
  if (trechos.length === 0) return [texto];
  const saida: (string | { trecho: string; alvo: string })[] = [];
  let desde = 0;
  for (let i = texto.indexOf('@'); i !== -1; i = texto.indexOf('@', i + 1)) {
    if (i < desde || (i > 0 && !ANTES.test(texto[i - 1]!))) continue;
    const trecho = trechos.find((t) => texto.startsWith(t, i) && !LETRA.test(texto[i + t.length] ?? ''));
    if (trecho === undefined) continue;
    if (i > desde) saida.push(texto.slice(desde, i));
    saida.push({ trecho, alvo: mencoes![trecho]! });
    desde = i + trecho.length;
  }
  if (desde < texto.length) saida.push(texto.slice(desde));
  return saida;
}

/** Esta mensagem me chama? */
export function meMenciona(mencoes: Record<string, string> | undefined, eu: string, meusCargos: string[]): boolean {
  return Object.values(mencoes ?? {}).some((a) => a === 'todos' || a === 'aqui' || a === `u:${eu}` || (a.startsWith('c:') && meusCargos.includes(a.slice(2))));
}

/** O que o banco mandou, conferido (o que vier estranho é ignorado). */
export function lerMencoes(v: unknown): Record<string, string> | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const boas = Object.entries(v as Record<string, unknown>).filter(
    (e): e is [string, string] => e[0].startsWith('@') && e[0].length > 1 && typeof e[1] === 'string' && /^(todos|aqui|[uc]:[A-Za-z0-9_-]{1,80})$/.test(e[1]),
  );
  return boas.length === 0 ? undefined : Object.fromEntries(boas.slice(0, 30));
}
