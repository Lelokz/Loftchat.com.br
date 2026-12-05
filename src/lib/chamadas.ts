import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { setDoc, updateDoc } from './escrita';
import type { Unsubscribe } from 'firebase/firestore';

import { avisarCarteiro } from './avisos';
import { db } from './firebase';
import { pairId } from './friends';
import { agora, agoraIso } from './relogio';

/**
 * LIGAÇÃO NO PV (0.9.5).
 *
 * A conversa em si usa a MESMA voz dos grupos (motor, presença, sinalização),
 * num "grupo" de mentira só dos dois: `pv_{a}_{b}`. O que é novo é o TOQUE:
 * um documento por par em `chamadas/{a}_{b}` diz quem liga, se é com câmera
 * e em que pé está (tocando → atendida/recusada/perdida → encerrada).
 */

export type EstadoDaChamada = 'tocando' | 'atendida' | 'recusada' | 'perdida' | 'encerrada' | 'cancelada';

export interface Chamada {
  par: string;
  de: string;
  para: string;
  comCamera: boolean;
  estado: EstadoDaChamada;
  criadaEm: string;
  atendidaEm?: string;
  fimEm?: string;
  /**
   * 0.20: quando ESTE aparelho viu a chamada começar a tocar (relógio dele).
   * Com isso o toque não depende do relógio de quem liga (05/12: o amigo
   * ligava e no Léo não tocava em nada).
   */
  chegouEm?: number;
}

/** Quanto tempo toca antes de virar "chamada perdida". */
export const TEMPO_DE_TOQUE_MS = 30_000;

/** O "grupo" (e canal) de voz da ligação com esta pessoa. */
export function grupoDoPv(eu: string, outro: string): string {
  return `pv_${pairId(eu, outro)}`;
}

/** É uma chamada de PV (e não um canal de grupo)? */
export function ehChamadaDePv(groupId: string): boolean {
  return groupId.startsWith('pv_');
}

function paraChamada(par: string, d: Record<string, unknown>): Chamada | null {
  const estados: EstadoDaChamada[] = ['tocando', 'atendida', 'recusada', 'perdida', 'encerrada', 'cancelada'];
  if (typeof d['de'] !== 'string' || typeof d['para'] !== 'string') return null;
  const estado = estados.includes(d['estado'] as EstadoDaChamada) ? (d['estado'] as EstadoDaChamada) : 'encerrada';
  return {
    par,
    de: d['de'],
    para: d['para'],
    comCamera: d['comCamera'] === true,
    estado,
    criadaEm: typeof d['criadaEm'] === 'string' ? d['criadaEm'] : '',
    ...(typeof d['atendidaEm'] === 'string' ? { atendidaEm: d['atendidaEm'] } : {}),
    ...(typeof d['fimEm'] === 'string' ? { fimEm: d['fimEm'] } : {}),
  };
}

/** Começa a tocar na outra pessoa. */
export async function ligar(eu: string, outro: string, comCamera: boolean): Promise<Chamada> {
  const par = pairId(eu, outro);
  const chamada: Chamada = { par, de: eu, para: outro, comCamera, estado: 'tocando', criadaEm: agoraIso() };
  await setDoc(doc(db, 'chamadas', par), {
    de: eu,
    para: outro,
    comCamera,
    estado: 'tocando',
    criadaEm: chamada.criadaEm,
  });
  return chamada;
}

export async function mudarEstado(par: string, estado: EstadoDaChamada): Promise<void> {
  const quando = agoraIso();
  await updateDoc(doc(db, 'chamadas', par), {
    estado,
    ...(estado === 'atendida' ? { atendidaEm: quando } : {}),
    ...(estado !== 'tocando' && estado !== 'atendida' ? { fimEm: quando } : {}),
  });
  // Saiu do "tocando": os outros aparelhos de quem recebia param de tocar (29/11).
  if (estado === 'atendida' || estado === 'recusada' || estado === 'cancelada' || estado === 'perdida') avisarCarteiro('chamada-parou', par);
}

/**
 * Chamadas que chegam para mim (o app mostra só as que estão tocando agora).
 *
 * 0.20: a chamada que COMEÇA a tocar enquanto o app está aberto ganha
 * `chegouEm` (relógio deste aparelho) e toca os 30 s inteiros, mesmo se o
 * relógio de quem ligou estiver errado. A primeira leitura (abrir o app) não
 * marca: ali só vale a hora da própria chamada, para documento velho não tocar.
 */
export function ouvirChamadasParaMim(eu: string, aoMudar: (chamadas: Chamada[]) => void): Unsubscribe {
  let primeira = true;
  const chegadas = new Map<string, number>();
  return onSnapshot(
    query(collection(db, 'chamadas'), where('para', '==', eu)),
    (snap) => {
      if (!primeira) {
        for (const m of snap.docChanges()) {
          if (m.type === 'removed') continue;
          const d = m.doc.data();
          if (d['estado'] === 'tocando') {
            const chave = `${m.doc.id}|${String(d['criadaEm'])}`;
            if (!chegadas.has(chave)) chegadas.set(chave, Date.now());
          }
        }
      }
      primeira = false;
      aoMudar(
        snap.docs
          .map((d) => {
            const c = paraChamada(d.id, d.data());
            if (c === null) return null;
            const chegou = chegadas.get(`${d.id}|${c.criadaEm}`);
            return chegou === undefined ? c : { ...c, chegouEm: chegou };
          })
          .filter((c): c is Chamada => c !== null),
      );
    },
    (erro) => console.error('[chamadas] não deu para ouvir as chamadas.', erro),
  );
}

/** Acompanha UMA chamada (quem ligou espera atenderem ou recusarem). */
export function ouvirChamada(par: string, aoMudar: (c: Chamada | null) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'chamadas', par),
    (snap) => aoMudar(snap.exists() ? paraChamada(snap.id, snap.data()) : null),
    (erro) => console.error('[chamadas] não deu para acompanhar a chamada.', erro),
  );
}

/** Ainda está tocando de verdade? (Documento velho de quem fechou o app no meio não conta.) */
export function tocandoAgora(c: Chamada): boolean {
  if (c.estado !== 'tocando') return false;
  const limite = TEMPO_DE_TOQUE_MS + 5_000;
  if (c.chegouEm !== undefined && Date.now() - c.chegouEm < limite) return true;
  return agora() - Date.parse(c.criadaEm) < limite;
}

/** "12 min", "1 h 05 min", "40 s". */
export function duracaoDaLigacao(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}
