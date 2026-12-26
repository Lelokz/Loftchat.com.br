import { collection, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { addDoc, deleteDoc } from './escrita';
import type { Unsubscribe } from 'firebase/firestore';

import { db } from './firebase';
import aplausos from './sons-mesa/aplausos.ogg';
import badumtss from './sons-mesa/badumtss.ogg';
import boing from './sons-mesa/boing.ogg';
import buzina from './sons-mesa/buzina.ogg';
import errou from './sons-mesa/errou.ogg';
import grilos from './sons-mesa/grilos.ogg';
import laser from './sons-mesa/laser.ogg';
import plim from './sons-mesa/plim.ogg';
import suspense from './sons-mesa/suspense.ogg';
import tambor from './sons-mesa/tambor.ogg';
import triste from './sons-mesa/triste.ogg';
import vitoria from './sons-mesa/vitoria.ogg';

/**
 * 0.17.0 MESA DE SONS NA CALL (aprovado 28/11/2026).
 *
 * Quem toca um som manda um AVISO pela sala (`sonsDaSala`) e CADA UM toca o
 * som na própria máquina — o microfone não é mexido (a voz continua igual) e
 * todo mundo ouve com a mesma qualidade. Os sons são gravações CC0 que vêm
 * junto com o Loft (sons-mesa/), tocadas pelo Web Audio.
 *
 * Um som a cada 3 s por pessoa; o aviso some sozinho depois de 30 s.
 * Dá para baixar o volume ou desligar a mesa (Configurações → Voz e vídeo).
 */

export const SONS = [
  { id: 'buzina', nome: 'Buzina', emoji: '📯' },
  { id: 'badumtss', nome: 'Ba-dum-tss', emoji: '🥁' },
  { id: 'triste', nome: 'Trombone triste', emoji: '🎺' },
  { id: 'boing', nome: 'Boing', emoji: '🦘' },
  { id: 'plim', nome: 'Plim', emoji: '✨' },
  { id: 'aplausos', nome: 'Aplausos', emoji: '👏' },
  { id: 'suspense', nome: 'Suspense', emoji: '😱' },
  { id: 'vitoria', nome: 'Vitória', emoji: '🏆' },
  { id: 'grilos', nome: 'Grilos', emoji: '🦗' },
  { id: 'tambor', nome: 'Rufar', emoji: '🪘' },
  { id: 'laser', nome: 'Laser', emoji: '🔫' },
  { id: 'errou', nome: 'Errou!', emoji: '❌' },
] as const;

export type SomId = (typeof SONS)[number]['id'];
export const SOM_IDS = SONS.map((s) => s.id) as SomId[];

const CHAVE_VOLUME = 'loft:volume-sons';
const ESPERA_MS = 3000;

export function volumeDosSons(): number {
  try {
    const v = Number(localStorage.getItem(CHAVE_VOLUME) ?? '70');
    return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 70;
  } catch {
    return 70;
  }
}

export function mudarVolumeDosSons(v: number): void {
  try {
    localStorage.setItem(CHAVE_VOLUME, String(Math.round(Math.max(0, Math.min(100, v)))));
  } catch {
    // sem localStorage: vale até fechar
  }
}

/* ------------------------------- os sons ------------------------------- */

// 1.0 (25/12/2026): gravações de verdade (Freesound, todas CC0, escolhidas na
// rodada de 12/12) no lugar dos sons sintetizados, que o Léo achou "8-bit".
// Os créditos ficam em sons-mesa/CREDITOS.txt.
const ARQUIVOS: Record<SomId, string> = { buzina, badumtss, triste, boing, plim, aplausos, suspense, vitoria, grilos, tambor, laser, errou };

let ctx: AudioContext | null = null;
const buffers = new Map<SomId, Promise<AudioBuffer | null>>();

function audio(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

function carregar(id: SomId): Promise<AudioBuffer | null> {
  let p = buffers.get(id);
  if (p === undefined) {
    const c = audio();
    p = fetch(ARQUIVOS[id])
      .then((r) => r.arrayBuffer())
      .then((b) => c.decodeAudioData(b))
      .catch(() => null);
    buffers.set(id, p);
  }
  return p;
}

/** Toca um som aqui (no volume da mesa). */
export function tocarSom(id: SomId, volume = volumeDosSons()): void {
  if (volume <= 0) return;
  const c = audio();
  void carregar(id).then((b) => {
    if (b === null) return;
    const g = c.createGain();
    g.gain.value = (volume / 100) * 0.9;
    g.connect(c.destination);
    const s = c.createBufferSource();
    s.buffer = b;
    s.connect(g);
    s.start();
  });
}

/* --------------------------- o aviso pela sala --------------------------- */

let ultimo = 0;

/** Toca para a sala inteira. Devolve false se for cedo demais (3 s). */
export async function tocarNaSala(groupId: string, canal: string, uid: string, som: SomId): Promise<boolean> {
  const agora = Date.now();
  if (agora - ultimo < ESPERA_MS) return false;
  ultimo = agora;
  const ref = await addDoc(collection(db, 'sonsDaSala'), { groupId, canal, uid, som, em: serverTimestamp() });
  window.setTimeout(() => void deleteDoc(ref).catch(() => undefined), 30_000);
  return true;
}

/** Ouve os sons da sala (só os que chegam DEPOIS de entrar). */
export function ouvirSonsDaSala(groupId: string, canal: string, aoTocar: (uid: string, som: SomId) => void): Unsubscribe {
  let primeira = true;
  return onSnapshot(
    query(collection(db, 'sonsDaSala'), where('groupId', '==', groupId), where('canal', '==', canal)),
    (snap) => {
      if (primeira) {
        primeira = false;
        return;
      }
      for (const m of snap.docChanges()) {
        if (m.type !== 'added') continue;
        const som = m.doc.get('som') as SomId;
        if (!SOM_IDS.includes(som)) continue;
        aoTocar(String(m.doc.get('uid') ?? ''), som);
      }
    },
    () => undefined,
  );
}
