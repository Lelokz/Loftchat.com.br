import { collection, deleteField, doc, onSnapshot, query, where } from 'firebase/firestore';
import { addDoc, deleteDoc, updateDoc } from './escrita';
import type { Unsubscribe } from 'firebase/firestore';

import { CARTEIRO, pedirAoCarteiro } from './avisos';
import { auth, db } from './firebase';

/**
 * 0.17.5 EVENTOS DE GRUPO (ideia do Lucas — e o "marcar jogatina"): alguém
 * marca um evento no grupo (o que, quando, um jogo e a sala de voz, se
 * quiser); cada um responde Vou / Talvez / Não vou; o carteiro avisa o grupo
 * quando é marcado e lembra quem vai uma hora antes.
 *
 * `eventosDoGrupo/{id}`: { groupId, criador, titulo, quando (ISO), descricao,
 * jogo?, canal?, respostas: { <uid>: 'vou' | 'talvez' | 'nao' }, criadoEm }.
 */

export type Resposta = 'vou' | 'talvez' | 'nao';

export interface EventoDoGrupo {
  id: string;
  groupId: string;
  criador: string;
  titulo: string;
  quando: string;
  descricao: string;
  jogo: string;
  canal: string;
  respostas: Record<string, Resposta>;
}

export const MAX_TITULO = 60;
export const MAX_DESCRICAO = 300;

function lerEvento(id: string, d: Record<string, unknown>): EventoDoGrupo | null {
  if (typeof d['titulo'] !== 'string' || typeof d['quando'] !== 'string') return null;
  const respostas: Record<string, Resposta> = {};
  for (const [u, r] of Object.entries((d['respostas'] ?? {}) as Record<string, unknown>)) {
    if (r === 'vou' || r === 'talvez' || r === 'nao') respostas[u] = r;
  }
  return {
    id,
    groupId: String(d['groupId'] ?? ''),
    criador: String(d['criador'] ?? ''),
    titulo: d['titulo'],
    quando: d['quando'],
    descricao: typeof d['descricao'] === 'string' ? d['descricao'] : '',
    jogo: typeof d['jogo'] === 'string' ? d['jogo'] : '',
    canal: typeof d['canal'] === 'string' ? d['canal'] : '',
    respostas,
  };
}

/** Os eventos do grupo que ainda não passaram (até 3 h depois do começo), do mais perto ao mais longe. */
export function ouvirEventosDoGrupo(groupId: string, aoMudar: (lista: EventoDoGrupo[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'eventosDoGrupo'), where('groupId', '==', groupId)),
    (snap) => {
      const corte = Date.now() - 3 * 3600_000;
      aoMudar(
        snap.docs
          .map((d) => lerEvento(d.id, d.data()))
          .filter((e): e is EventoDoGrupo => e !== null && Date.parse(e.quando) > corte)
          .sort((a, b) => a.quando.localeCompare(b.quando)),
      );
    },
    () => aoMudar([]),
  );
}

export async function criarEvento(e: Omit<EventoDoGrupo, 'id' | 'respostas' | 'criador'>, uid: string): Promise<string> {
  const ref = await addDoc(collection(db, 'eventosDoGrupo'), {
    groupId: e.groupId,
    criador: uid,
    titulo: e.titulo.trim().slice(0, MAX_TITULO),
    quando: e.quando,
    descricao: e.descricao.trim().slice(0, MAX_DESCRICAO),
    ...(e.jogo.trim() === '' ? {} : { jogo: e.jogo.trim().slice(0, 80) }),
    ...(e.canal === '' ? {} : { canal: e.canal }),
    // Quem marca já vai.
    respostas: { [uid]: 'vou' },
    criadoEm: new Date().toISOString(),
  });
  // O carteiro avisa o grupo (não trava se falhar).
  void avisarGrupo(ref.id);
  return ref.id;
}

async function avisarGrupo(id: string): Promise<void> {
  const usuario = auth.currentUser;
  if (usuario === null) return;
  const token = await usuario.getIdToken().catch(() => null);
  if (token === null) return;
  await pedirAoCarteiro(`${CARTEIRO}/eventos-grupo`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ acao: 'marcou', id }),
  }).catch(() => undefined);
}

export async function responder(id: string, uid: string, r: Resposta | null): Promise<void> {
  await updateDoc(doc(db, 'eventosDoGrupo', id), { [`respostas.${uid}`]: r === null ? deleteField() : r });
}

export async function apagarEvento(id: string): Promise<void> {
  await deleteDoc(doc(db, 'eventosDoGrupo', id));
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "Hoje, 21:00" / "Amanhã, 20:30" / "sáb 6/12, 21:00". */
export function textoDoQuando(iso: string, agora = Date.now()): string {
  const d = new Date(iso);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const hoje = new Date(agora);
  const amanha = new Date(agora + 86_400_000);
  if (d.toDateString() === hoje.toDateString()) return `Hoje, ${hora}`;
  if (d.toDateString() === amanha.toDateString()) return `Amanhã, ${hora}`;
  return `${DIAS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}, ${hora}`;
}
