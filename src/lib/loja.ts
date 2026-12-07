import { deleteField, doc, onSnapshot } from 'firebase/firestore';
import { updateDoc } from './escrita';
import type { Unsubscribe } from 'firebase/firestore';

import { CARTEIRO, pedirAoCarteiro } from './avisos';
import { auth, db } from './firebase';
import { COSMETICO_POR_ID } from './cosmeticos';
import type { Visual } from './cosmeticos';
import { emTeste } from './modo-teste';
import { pegarNoTeste, temNoTeste, usarNoTeste } from './modo-teste-dados';

/**
 * 0.15.0 O LADO DO APP DAS MOEDAS E DA LOJINHA. Quem dá e vende é o carteiro
 * (carteiro/src/moedas.ts); aqui só se ouve o saldo e o que tem, se pede a
 * compra e se escolhe o que usar (`users/{uid}.visual`, a regra confere).
 */

export interface MinhasMoedas {
  saldo: number;
  ultimo: { q: number; motivo: string; em: string } | null;
}

export function ouvirMoedas(uid: string, aoMudar: (m: MinhasMoedas) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'moedas', uid),
    (snap) => {
      const d = snap.data() ?? {};
      const u = d['ultimo'] as Record<string, unknown> | undefined;
      aoMudar({
        saldo: typeof d['saldo'] === 'number' ? d['saldo'] : 0,
        ultimo:
          u !== undefined && typeof u['q'] === 'number'
            ? { q: u['q'], motivo: String(u['motivo'] ?? ''), em: String(u['em'] ?? '') }
            : null,
      });
    },
    () => aoMudar({ saldo: 0, ultimo: null }),
  );
}

export function ouvirCosmeticos(uid: string, aoMudar: (tem: Set<string>) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'cosmeticos', uid),
    (snap) => aoMudar(new Set(Object.keys((snap.data()?.['tem'] ?? {}) as Record<string, unknown>))),
    () => aoMudar(new Set()),
  );
}

/* 0.15.5: o que EU tenho, à mão (o tema do evento só aparece para quem ganhou). */
let meus = new Set<string>();
export function ligarMeusCosmeticos(uid: string): Unsubscribe {
  return ouvirCosmeticos(uid, (t) => {
    meus = t;
  });
}

/* 0.19.5: o som de mensagem que EU uso (cosmético), para o app tocar. */
let meuSom: string | undefined;
export function mudarMeuSom(som: string | undefined): void {
  meuSom = som;
}
export function somQueEuUso(): string | undefined {
  return meuSom;
}

/** 0.19.5: quantas vezes cada item foi vendido ("Mais vendidos" na Loja). */
export function ouvirVendas(aoMudar: (n: Map<string, number>) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'loja', 'vendas'),
    (snap) => {
      const n = (snap.get('n') ?? {}) as Record<string, unknown>;
      aoMudar(new Map(Object.entries(n).map(([k, v]) => [k.replace(/_/g, '-'), typeof v === 'number' ? v : 0])));
    },
    () => aoMudar(new Map()),
  );
}
export function tenhoCosmetico(id: string): boolean {
  return emTeste() ? temNoTeste(id) : meus.has(id);
}

/** Compra (ou pega o de insígnia). Erro = a frase para mostrar. */
export async function comprar(item: string): Promise<number> {
  // No modo de teste: moedas infinitas, o item fica só na memória.
  if (emTeste()) {
    pegarNoTeste(item);
    return Number.POSITIVE_INFINITY;
  }
  const usuario = auth.currentUser;
  if (usuario === null) throw new Error('Entre de novo para comprar.');
  const token = await usuario.getIdToken();
  const r = await pedirAoCarteiro(`${CARTEIRO}/loja`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ acao: 'comprar', item, ...(COSMETICO_POR_ID.get(item)?.como.tipo === 'flocos' ? { moeda: 'flocos' } : {}) }),
  }).catch(() => null);
  if (r === null) throw new Error('Sem internet. Tente de novo.');
  const corpo = (await r.json().catch(() => ({}))) as { saldo?: number; erro?: string };
  if (!r.ok) throw new Error(corpo.erro ?? 'Não deu para comprar agora.');
  return corpo.saldo ?? 0;
}

/** O que usar (vazio = tira tudo). */
export async function usarVisual(uid: string, visual: Visual): Promise<void> {
  const limpo: Visual = {
    ...(visual.moldura === undefined ? {} : { moldura: visual.moldura }),
    ...(visual.aura === undefined ? {} : { aura: visual.aura }),
    ...((visual.adesivos?.length ?? 0) > 0 ? { adesivos: visual.adesivos!.slice(0, 3) } : {}),
    ...(visual.fundo === undefined ? {} : { fundo: visual.fundo }),
    ...(visual.efeito === undefined ? {} : { efeito: visual.efeito }),
    ...(visual.som === undefined ? {} : { som: visual.som }),
  };
  if (emTeste()) {
    usarNoTeste(limpo);
    return;
  }
  await updateDoc(doc(db, 'users', uid), { visual: Object.keys(limpo).length === 0 ? deleteField() : limpo });
}
