/**
 * 0.16.0 ANIVERSÁRIOS — o lado do app. O dia e o mês ficam em
 * `users/{uid}.aniversario` ('MM-DD', sem o ano). No dia: 🎂 ao lado do nome,
 * a faixa "mande os parabéns" no privado e o aviso do carteiro às 9h.
 */

export const ANIVERSARIO_RE = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;

/** Hoje (dia de Brasília) em 'MM-DD'. */
export function hojeMmDd(ms = Date.now()): string {
  return new Date(ms - 3 * 3600_000).toISOString().slice(5, 10);
}

export function ehAniversarioHoje(aniversario: string | undefined, ms = Date.now()): boolean {
  return aniversario !== undefined && aniversario === hojeMmDd(ms);
}

/** Daqui a quantos dias (0 = hoje). */
export function diasAte(aniversario: string, ms = Date.now()): number {
  const hoje = new Date(ms - 3 * 3600_000);
  const ano = hoje.getUTCFullYear();
  const [mm, dd] = aniversario.split('-').map(Number) as [number, number];
  const base = Date.UTC(ano, hoje.getUTCMonth(), hoje.getUTCDate());
  let alvo = Date.UTC(ano, mm - 1, dd);
  if (alvo < base) alvo = Date.UTC(ano + 1, mm - 1, dd);
  return Math.round((alvo - base) / 86_400_000);
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "15 de março". */
export function textoDoAniversario(aniversario: string): string {
  const [mm, dd] = aniversario.split('-').map(Number) as [number, number];
  return `${dd} de ${MESES[mm - 1]}`;
}

/** O 🎂 ao lado do nome (só no dia). */
export function seloDeAniversario(aniversario: string | undefined): HTMLElement | null {
  if (!ehAniversarioHoje(aniversario)) return null;
  const s = document.createElement('span');
  s.className = 'aniversario-selo';
  s.textContent = '🎂';
  s.title = 'Hoje é aniversário!';
  s.setAttribute('aria-label', 'Hoje é aniversário');
  return s;
}
