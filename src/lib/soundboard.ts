import { collection, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { addDoc, deleteDoc } from './escrita';
import type { Unsubscribe } from 'firebase/firestore';

import { db } from './firebase';

/**
 * 0.17.0 MESA DE SONS NA CALL (aprovado 28/11/2026).
 *
 * Quem toca um som manda um AVISO pela sala (`sonsDaSala`) e CADA UM toca o
 * som na própria máquina — o microfone não é mexido (a voz continua igual) e
 * todo mundo ouve com a mesma qualidade. Os sons são feitos pelo próprio
 * Loft (sintetizados na hora com o Web Audio): nada de áudio de terceiros.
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

let ctx: AudioContext | null = null;
function audio(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function nota(c: AudioContext, saida: AudioNode, tipo: OscillatorType, freq: number, inicio: number, dur: number, vol = 0.3, ate?: number): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, inicio);
  if (ate !== undefined) o.frequency.exponentialRampToValueAtTime(ate, inicio + dur);
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  o.connect(g).connect(saida);
  o.start(inicio);
  o.stop(inicio + dur + 0.05);
}

function ruido(c: AudioContext, saida: AudioNode, inicio: number, dur: number, vol = 0.3, filtro?: { tipo: BiquadFilterType; freq: number }): void {
  const tam = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, tam, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < tam; i++) d[i] = Math.random() * 2 - 1;
  const fonte = c.createBufferSource();
  fonte.buffer = buf;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, inicio);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  let no: AudioNode = fonte;
  if (filtro !== undefined) {
    const f = c.createBiquadFilter();
    f.type = filtro.tipo;
    f.frequency.value = filtro.freq;
    no.connect(f);
    no = f;
  }
  no.connect(g).connect(saida);
  fonte.start(inicio);
}

/** Toca um som aqui (no volume da mesa). */
export function tocarSom(id: SomId, volume = volumeDosSons()): void {
  if (volume <= 0) return;
  const c = audio();
  const saida = c.createGain();
  saida.gain.value = (volume / 100) * 0.9;
  saida.connect(c.destination);
  const t = c.currentTime + 0.02;
  switch (id) {
    case 'buzina':
      for (let i = 0; i < 3; i++) for (const f of [440, 554, 659]) nota(c, saida, 'sawtooth', f, t + i * 0.28, i === 2 ? 0.7 : 0.22, 0.12);
      break;
    case 'badumtss':
      nota(c, saida, 'sine', 150, t, 0.18, 0.6, 50);
      ruido(c, saida, t + 0.22, 0.12, 0.35, { tipo: 'bandpass', freq: 1800 });
      nota(c, saida, 'sine', 120, t + 0.22, 0.15, 0.4, 60);
      ruido(c, saida, t + 0.45, 0.9, 0.25, { tipo: 'highpass', freq: 6000 });
      break;
    case 'triste':
      [392, 370, 349, 330].forEach((f, i) => nota(c, saida, 'sawtooth', f, t + i * 0.42, i === 3 ? 1.1 : 0.4, 0.14, i === 3 ? 300 : undefined));
      break;
    case 'boing':
      nota(c, saida, 'sine', 180, t, 0.5, 0.5, 700);
      nota(c, saida, 'triangle', 700, t + 0.18, 0.35, 0.15, 220);
      break;
    case 'plim':
      nota(c, saida, 'sine', 1568, t, 0.9, 0.3);
      nota(c, saida, 'sine', 2349, t + 0.08, 0.9, 0.18);
      break;
    case 'aplausos':
      for (let i = 0; i < 28; i++) ruido(c, saida, t + i * 0.06 + Math.random() * 0.04, 0.08, 0.22 - i * 0.005, { tipo: 'bandpass', freq: 1500 + Math.random() * 1500 });
      break;
    case 'suspense':
      [0, 0.5, 1].forEach((d, i) => nota(c, saida, 'sawtooth', [196, 185, 175][i]!, t + d, 0.5, 0.16));
      nota(c, saida, 'square', 98, t + 1.5, 1.1, 0.12, 92);
      break;
    case 'vitoria':
      [523, 659, 784, 1047].forEach((f, i) => nota(c, saida, 'square', f, t + i * 0.12, i === 3 ? 0.6 : 0.14, 0.12));
      nota(c, saida, 'square', 784, t + 0.62, 0.12, 0.1);
      nota(c, saida, 'square', 1047, t + 0.76, 0.7, 0.12);
      break;
    case 'grilos':
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) nota(c, saida, 'sine', 4200, t + i * 0.45 + j * 0.05, 0.035, 0.12);
      break;
    case 'tambor':
      for (let i = 0; i < 26; i++) ruido(c, saida, t + i * 0.055, 0.06, 0.1 + i * 0.008, { tipo: 'bandpass', freq: 900 });
      nota(c, saida, 'sine', 110, t + 1.45, 0.4, 0.6, 60);
      ruido(c, saida, t + 1.45, 0.9, 0.3, { tipo: 'highpass', freq: 5000 });
      break;
    case 'laser':
      nota(c, saida, 'square', 1800, t, 0.25, 0.15, 120);
      nota(c, saida, 'square', 1800, t + 0.28, 0.25, 0.12, 120);
      break;
    case 'errou':
      nota(c, saida, 'square', 160, t, 0.25, 0.18);
      nota(c, saida, 'square', 120, t + 0.27, 0.55, 0.18);
      break;
  }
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
