import { doc, onSnapshot } from 'firebase/firestore';

import { setDoc } from './escrita';
import { db } from './firebase';

/*
 * PREFERÊNCIAS DE MENSAGENS (1.0, aba Mensagens): o jeito de escrever é da
 * PESSOA, então vai com a conta (`userPrivate/{uid}.mensagens`) e vale no PC
 * e no celular. Uma cópia fica no aparelho para abrir já no jeito certo.
 */

export interface PrefMensagens {
  /** Como a pessoa marca o texto. Quem lê vê formatado, seja qual for o jeito dele. */
  formato: 'discord' | 'whatsapp' | 'botoes';
  /** Quando a barra de formatação aparece. */
  barra: 'selecao' | 'botao' | 'teclado';
  /** Enter envia (Shift+Enter pula linha) ou pula linha (Ctrl+Enter envia). Só no PC. */
  enter: 'envia' | 'pula';
  emojiSozinho: 'grande' | 'normal';
  /** As 5 reações rápidas. */
  reacoes: string[];
  links: 'grande' | 'pequena' | 'link';
  /** Vídeos e GIFs: tocam sozinhos, com o mouse em cima (PC) ou ao clicar/tocar. */
  videos: 'sozinhos' | 'mouse' | 'clique';
}

export const REACOES_PADRAO = ['❤️', '😂', '👍', '🔥', '😭'];

export const PADRAO_MENSAGENS: PrefMensagens = {
  formato: 'discord',
  barra: 'selecao',
  enter: 'envia',
  emojiSozinho: 'grande',
  reacoes: REACOES_PADRAO,
  links: 'grande',
  videos: 'sozinhos',
};

const VALORES = {
  formato: ['discord', 'whatsapp', 'botoes'],
  barra: ['selecao', 'botao', 'teclado'],
  enter: ['envia', 'pula'],
  emojiSozinho: ['grande', 'normal'],
  links: ['grande', 'pequena', 'link'],
  videos: ['sozinhos', 'mouse', 'clique'],
} as const;

const CHAVE = 'loft:mensagens';

function limpar(cru: unknown): PrefMensagens {
  const base: PrefMensagens = { ...PADRAO_MENSAGENS };
  if (typeof cru !== 'object' || cru === null) return base;
  const d = cru as Record<string, unknown>;
  for (const chave of Object.keys(VALORES) as (keyof typeof VALORES)[]) {
    if ((VALORES[chave] as readonly unknown[]).includes(d[chave])) (base as unknown as Record<string, unknown>)[chave] = d[chave];
  }
  const r = d['reacoes'];
  if (Array.isArray(r) && r.length === 5 && r.every((x) => typeof x === 'string' && x.length > 0 && x.length <= 16)) base.reacoes = r as string[];
  return base;
}

let atual: PrefMensagens = (() => {
  try {
    return limpar(JSON.parse(localStorage.getItem(CHAVE) ?? 'null'));
  } catch {
    return { ...PADRAO_MENSAGENS };
  }
})();
let dono: string | null = null;
const ouvintes = new Set<(p: PrefMensagens) => void>();

function trocar(nova: PrefMensagens): void {
  atual = nova;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(nova));
  } catch {
    // Sem espaço: fica só na memória.
  }
  for (const o of ouvintes) o(atual);
}

export function prefMensagens(): PrefMensagens {
  return atual;
}

export function aoMudarPrefMensagens(ouvinte: (p: PrefMensagens) => void): () => void {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export function mudarPrefMensagens<K extends keyof PrefMensagens>(chave: K, valor: PrefMensagens[K]): void {
  trocar({ ...atual, [chave]: valor });
  if (dono !== null) void setDoc(doc(db, 'userPrivate', dono), { mensagens: atual }, { merge: true }).catch(() => {});
}

/** Escuta a conta: mudar no PC aparece no celular. */
export function ligarPrefMensagens(uid: string): () => void {
  dono = uid;
  return onSnapshot(
    doc(db, 'userPrivate', uid),
    (snap) => {
      const cru = snap.data()?.['mensagens'];
      if (cru !== undefined) trocar(limpar(cru));
    },
    () => {},
  );
}
