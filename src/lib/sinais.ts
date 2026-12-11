/*
 * Os sinais de formatação sem nada de tela (o carteiro também usa, para o
 * texto das notificações). Ver lib/formatacao.ts.
 */

export type Estilo = 'negrito' | 'italico' | 'sublinhado' | 'riscado' | 'codigo';
export type Formato = 'discord' | 'whatsapp' | 'botoes';

/** Tem algum sinal de formatação? (para não gastar à toa) */
export function temSinal(texto: string): boolean {
  return /[*_~|`\\]/.test(texto);
}

/** O texto sem os sinais, para prévias (resposta, notificação, lista). */
export function semSinais(texto: string): string {
  if (!temSinal(texto)) return texto;
  return texto
    .replace(/```(?:[a-z0-9+#-]*\n)?([\s\S]+?)\n?```/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\*\*(?!\s)([\s\S]+?)(?<!\s)\*\*/g, '$1')
    .replace(/__(?!\s)([\s\S]+?)(?<!\s)__/g, '$1')
    .replace(/~~(?!\s)([\s\S]+?)(?<!\s)~~/g, '$1')
    .replace(/\|\|([\s\S]+?)\|\|/g, '▒▒▒')
    .replace(/\*(?![\s*])([^*]+?)(?<![\s\\])\*(?!\*)/g, '$1')
    .replace(/\\([*_~|`\\])/g, '$1');
}

/* --- Enviar ---------------------------------------------------------------- */

/** Separa os trechos de código (que não mudam) do resto. */
function foraDoCodigo(texto: string, mudar: (t: string) => string): string {
  return texto
    .split(/(```[\s\S]*?```|`[^`\n]+`)/)
    .map((parte, i) => (i % 2 === 1 ? parte : mudar(parte)))
    .join('');
}

/** Jeito do WhatsApp → canônico: *negrito* _itálico_ ~riscado~ (``` igual). */
export function doWhatsApp(texto: string): string {
  // Marca com caracteres de controle, protege os * e ~ que sobraram (são
  // literais no WhatsApp) e só então troca pelos sinais do canônico.
  return foraDoCodigo(texto, (t) =>
    t
      .replace(/(^|[^\p{L}\p{N}*\\])\*(?![\s*])([^*\n]+?)(?<![\s\\])\*(?![\p{L}\p{N}*])/gu, '$1\u0001$2\u0001')
      .replace(/(^|[^\p{L}\p{N}_\\])_(?![\s_])([^_\n]+?)(?<![\s\\])_(?![\p{L}\p{N}_])/gu, '$1\u0002$2\u0002')
      .replace(/(^|[^\p{L}\p{N}~\\])~(?![\s~])([^~\n]+?)(?<![\s\\])~(?![\p{L}\p{N}~])/gu, '$1\u0003$2\u0003')
      .replace(/(?<!\\)([*~])/g, '\\$1')
      .replace(/\u0001/g, '**')
      .replace(/\u0002/g, '*')
      .replace(/\u0003/g, '~~'),
  );
}

/**
 * "Sem sinais": todo sinal digitado vira literal (\*), menos os que os
 * botões puseram (as posições em `dosBotoes`).
 */
export function semSinaisDigitados(texto: string, dosBotoes: ReadonlySet<number>): string {
  let saida = '';
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!;
    const sinal = '*~|`\\'.includes(c) || (c === '_' && (texto[i + 1] === '_' || texto[i - 1] === '_'));
    saida += sinal && !dosBotoes.has(i) ? `\\${c}` : c;
  }
  return saida;
}

export function paraCanonico(texto: string, formato: Formato, dosBotoes: ReadonlySet<number>): string {
  if (formato === 'whatsapp') return doWhatsApp(texto);
  if (formato === 'botoes') return semSinaisDigitados(texto, dosBotoes);
  return texto;
}

/** Os sinais de cada estilo, no jeito de quem escreve. */
export function sinaisDe(estilo: Estilo, formato: Formato): [string, string] {
  if (formato === 'whatsapp') {
    const w: Record<Estilo, string> = { negrito: '*', italico: '_', sublinhado: '__', riscado: '~', codigo: '```' };
    return [w[estilo], w[estilo]];
  }
  const d: Record<Estilo, string> = { negrito: '**', italico: '*', sublinhado: '__', riscado: '~~', codigo: '`' };
  return [d[estilo], d[estilo]];
}
