import { doc, onSnapshot } from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';

import { db } from './firebase';

/**
 * 0.16.5 PROMOÇÕES DO "QUERO JOGAR" — o lado do app. O carteiro confere a
 * Steam uma vez por dia e grava `promocoes/atual`; aqui se ouve essa lista
 * (uma leitura) e se mostra o selo "−50%" no jogo.
 */
export interface Promocao {
  id: string;
  nome: string;
  capa?: string;
  desconto: number;
  preco: string;
  de: string;
  steam: number;
}

let atual = new Map<string, Promocao>();
const EVENTO = 'loft:promocoes-mudou';

export function ligarPromocoes(): Unsubscribe {
  return onSnapshot(
    doc(db, 'promocoes', 'atual'),
    (snap) => {
      const lista = (snap.get('lista') as Record<string, unknown>[] | undefined) ?? [];
      const novo = new Map<string, Promocao>();
      for (const p of lista) {
        if (typeof p['id'] !== 'string' || typeof p['desconto'] !== 'number') continue;
        novo.set(p['id'], {
          id: p['id'],
          nome: String(p['nome'] ?? ''),
          ...(typeof p['capa'] === 'string' ? { capa: p['capa'] } : {}),
          desconto: p['desconto'],
          preco: String(p['preco'] ?? ''),
          de: String(p['de'] ?? ''),
          steam: Number(p['steam'] ?? 0),
        });
      }
      atual = novo;
      window.dispatchEvent(new Event(EVENTO));
    },
    () => undefined,
  );
}

export function promocaoDe(id: string | undefined): Promocao | undefined {
  return id === undefined ? undefined : atual.get(id);
}

export function aoMudarPromocoes(f: () => void): () => void {
  window.addEventListener(EVENTO, f);
  return () => window.removeEventListener(EVENTO, f);
}

/** O link da loja na Steam (para comprar). */
export function linkDaSteam(p: Promocao): string {
  return `https://store.steampowered.com/app/${p.steam}/`;
}
