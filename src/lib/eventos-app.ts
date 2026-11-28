import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';

import { CARTEIRO } from './avisos';
import { auth, db, USING_EMULATOR } from './firebase';
import { eventoAtivo } from './eventos';
import type { Evento, Premio } from './eventos';

/**
 * 0.15.5 O LADO DO APP DOS EVENTOS SAZONAIS: qual está no ar, o meu
 * progresso (ao vivo), o recorde dos amigos e os pedidos ao carteiro.
 */

/** Nos testes (emulador), `loft:evento-teste` liga o evento fora da data. */
function forcado(): boolean {
  if (!USING_EMULATOR) return false;
  try {
    return localStorage.getItem('loft:evento-teste') === '1';
  } catch {
    return false;
  }
}

export function eventoNoAr(): Evento | null {
  return eventoAtivo(Date.now(), forcado());
}

export function testeDeEvento(): boolean {
  return forcado();
}

export interface MeuEvento {
  caixas: Set<string>;
  missoes: Record<string, number>;
  recorde: number;
  resgatou: Set<string>;
  completou: boolean;
}

function lerMeuEvento(d: Record<string, unknown> | undefined): MeuEvento {
  const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
  const missoes: Record<string, number> = {};
  for (const [k, v] of Object.entries((d?.['missoes'] ?? {}) as Record<string, unknown>)) missoes[k] = num(v);
  return {
    caixas: new Set(Object.keys((d?.['caixas'] ?? {}) as Record<string, unknown>)),
    missoes,
    recorde: num(d?.['recorde']),
    resgatou: new Set(Object.keys((d?.['resgatou'] ?? {}) as Record<string, unknown>)),
    completou: typeof d?.['completou'] === 'string',
  };
}

export function ouvirMeuEvento(uid: string, e: Evento, aoMudar: (m: MeuEvento) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'eventos', `${uid}_${e.id}`),
    (snap) => aoMudar(lerMeuEvento(snap.data())),
    () => aoMudar(lerMeuEvento(undefined)),
  );
}

/** O recorde de cada amigo no mini-jogo (uma leitura por amigo, ao abrir). */
export async function recordesDe(uids: string[], e: Evento): Promise<Map<string, number>> {
  const lidos = await Promise.all(
    uids.slice(0, 50).map((u) =>
      getDoc(doc(db, 'eventos', `${u}_${e.id}`)).then(
        (s) => [u, typeof s.get('recorde') === 'number' ? (s.get('recorde') as number) : 0] as const,
        () => [u, 0] as const,
      ),
    ),
  );
  return new Map(lidos.filter(([, r]) => r > 0));
}

async function pedir(corpo: Record<string, unknown>): Promise<Record<string, unknown>> {
  const usuario = auth.currentUser;
  if (usuario === null) throw new Error('Entre de novo.');
  const token = await usuario.getIdToken();
  const r = await fetch(`${CARTEIRO}/eventos`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  }).catch(() => null);
  if (r === null) throw new Error('Sem internet. Tente de novo.');
  const resposta = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(typeof resposta['erro'] === 'string' ? resposta['erro'] : 'Não deu agora.');
  return resposta;
}

export async function abrirCaixa(dia: string): Promise<Premio> {
  return (await pedir({ acao: 'abrir', dia }))['premio'] as Premio;
}

export async function mandarPontos(pontos: number): Promise<{ recorde: number; novo: boolean }> {
  const r = await pedir({ acao: 'pontos', pontos });
  return { recorde: Number(r['recorde'] ?? 0), novo: r['novo'] === true };
}

export async function resgatarMissao(missao: string): Promise<Premio> {
  return (await pedir({ acao: 'resgatar', missao }))['premio'] as Premio;
}

export async function completarEvento(): Promise<void> {
  await pedir({ acao: 'final' });
}
