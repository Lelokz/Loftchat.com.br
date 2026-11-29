import { collection, onSnapshot, query, where } from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';

import { CARTEIRO, pedirAoCarteiro } from './avisos';
import { auth, db } from './firebase';

/**
 * 0.16.0 FOGUINHO DE AMIZADE — o lado do app. Quem conta é o carteiro
 * (carteiro/src/foguinho.ts); aqui se ouve os meus foguinhos (uma consulta
 * só) e se mostra o 🔥 com os dias ao lado do nome.
 *
 *   - aparece a partir de 3 dias;
 *   - "em risco" (⏳): ontem contou, hoje ainda não fechou e já passou das 20h;
 *   - apagou ontem: dá para reacender por 50 moedas.
 */

export const DIAS_PARA_APARECER = 3;
export const PRECO_REACENDER = 50;

interface Foguinho {
  dias: number;
  ultimoDia: string;
  hoje: string;
  de: Record<string, boolean>;
}

let meus = new Map<string, Foguinho>();
let eu = '';
const EVENTO = 'loft:foguinho-mudou';

/** Dia de Brasília (aaaa-mm-dd), com deslocamento em dias. */
function dia(deslocamento = 0): string {
  return new Date(Date.now() - 3 * 3600_000 + deslocamento * 86_400_000).toISOString().slice(0, 10);
}

export function ligarFoguinhos(uid: string): Unsubscribe {
  eu = uid;
  return onSnapshot(
    query(collection(db, 'foguinhos'), where('members', 'array-contains', uid)),
    (snap) => {
      const novo = new Map<string, Foguinho>();
      for (const d of snap.docs) {
        const membros = (d.get('members') as string[] | undefined) ?? [];
        const amigo = membros.find((m) => m !== uid);
        if (amigo === undefined) continue;
        novo.set(amigo, {
          dias: Number(d.get('dias') ?? 0),
          ultimoDia: String(d.get('ultimoDia') ?? ''),
          hoje: String(d.get('hoje') ?? ''),
          de: (d.get('de') as Record<string, boolean> | undefined) ?? {},
        });
      }
      meus = novo;
      window.dispatchEvent(new Event(EVENTO));
    },
    () => undefined,
  );
}

export function aoMudarFoguinho(f: () => void): () => void {
  window.addEventListener(EVENTO, f);
  return () => window.removeEventListener(EVENTO, f);
}

export type EstadoDoFoguinho =
  | { tipo: 'nada' }
  | { tipo: 'vivo'; dias: number; risco: boolean; hojeEu: boolean; hojeEle: boolean; apagaHoje: boolean }
  | { tipo: 'apagou'; dias: number };

export function foguinhoCom(amigo: string): EstadoDoFoguinho {
  const f = meus.get(amigo);
  if (f === undefined || f.dias < 1) return { tipo: 'nada' };
  const hoje = dia();
  const ontem = dia(-1);
  const hojeEu = f.hoje === hoje && f.de[`u${eu}`] === true;
  const hojeEle = f.hoje === hoje && f.de[`u${amigo}`] === true;
  if (f.ultimoDia === hoje || f.ultimoDia === ontem) {
    if (f.dias < DIAS_PARA_APARECER) return { tipo: 'nada' };
    const horaBrasilia = new Date(Date.now() - 3 * 3600_000).getUTCHours();
    const risco = f.ultimoDia === ontem && horaBrasilia >= 20;
    // 0.19.5: apagaHoje = ontem contou e hoje ainda não (o Início avisa a qualquer hora).
    return { tipo: 'vivo', dias: f.dias, risco, hojeEu, hojeEle, apagaHoje: f.ultimoDia === ontem };
  }
  if (f.ultimoDia === dia(-2) && f.dias >= DIAS_PARA_APARECER) return { tipo: 'apagou', dias: f.dias };
  return { tipo: 'nada' };
}

/** O selinho "🔥 12" (ou nada). */
export function seloDoFoguinho(amigo: string): HTMLElement | null {
  const f = foguinhoCom(amigo);
  if (f.tipo !== 'vivo') return null;
  const s = document.createElement('span');
  s.className = `foguinho${f.risco ? ' foguinho--risco' : ''}`;
  s.textContent = `🔥${f.dias}${f.risco ? '⏳' : ''}`;
  s.title = f.risco ? `Foguinho de ${f.dias} dias — apaga hoje se vocês não conversarem!` : `Foguinho: ${f.dias} dias seguidos conversando`;
  return s;
}

export async function reacender(amigo: string): Promise<void> {
  const usuario = auth.currentUser;
  if (usuario === null) throw new Error('Entre de novo.');
  const token = await usuario.getIdToken();
  const r = await pedirAoCarteiro(`${CARTEIRO}/foguinho`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ acao: 'reacender', amigo }),
  }).catch(() => null);
  if (r === null) throw new Error('Sem internet.');
  if (!r.ok) {
    const corpo = (await r.json().catch(() => ({}))) as { erro?: string };
    throw new Error(corpo.erro ?? 'Não deu para reacender.');
  }
}
