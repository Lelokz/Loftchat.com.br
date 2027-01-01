import { collection, deleteField, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';

import { CARTEIRO, pedirAoCarteiro } from './avisos';
import { updateDoc, writeBatch } from './escrita';
import { DURACAO_MS, proximaVez } from './eventos-datas';
import { auth, db } from './firebase';
import { safeImage } from './images';

/**
 * 1.0 EVENTOS DO SERVIDOR. `eventosDoGrupo/{id}`: { groupId, criador, titulo,
 * quando (ISO), avisado, descricao, tipo, canal, lugar, semanal, capa,
 * respostas: { <uid>: 'vou' }, criadoEm }. A imagem da capa mora em
 * `capasDeEvento/{id}`; `capa` aqui é só a versão dela ('' = sem capa).
 */

export type TipoDeLugar = 'voz' | 'texto' | 'fora';

export interface CamposDoEvento {
  titulo: string;
  quando: string;
  descricao: string;
  tipo: TipoDeLugar;
  /** O canal (voz e texto). */
  canal: string;
  /** O lugar escrito (fora do Loft). */
  lugar: string;
  semanal: boolean;
}

export interface EventoDoGrupo extends CamposDoEvento {
  id: string;
  groupId: string;
  criador: string;
  capa: string;
  /** Quem marcou "Eu vou". */
  vao: string[];
}

export const MAX_TITULO = 60;
export const MAX_DESCRICAO = 300;
export const MAX_LUGAR = 60;

function lerEvento(id: string, d: Record<string, unknown>): EventoDoGrupo | null {
  if (typeof d['titulo'] !== 'string' || typeof d['quando'] !== 'string' || Number.isNaN(Date.parse(d['quando']))) return null;
  const texto = (campo: string): string => (typeof d[campo] === 'string' ? d[campo] : '');
  const canal = texto('canal');
  const tipo = d['tipo'];
  return {
    id,
    groupId: texto('groupId'),
    criador: texto('criador'),
    titulo: d['titulo'],
    quando: d['quando'],
    descricao: texto('descricao'),
    tipo: tipo === 'voz' || tipo === 'texto' || tipo === 'fora' ? tipo : canal === '' ? 'fora' : 'voz',
    canal,
    lugar: texto('lugar'),
    semanal: d['semanal'] === true,
    capa: texto('capa'),
    vao: Object.entries((d['respostas'] ?? {}) as Record<string, unknown>).flatMap(([u, r]) => (r === 'vou' ? [u] : [])),
  };
}

/** Os que valem agora, do mais perto ao mais longe (o de toda semana já na próxima vez). */
export function eventosQueValem(lista: EventoDoGrupo[], agora = Date.now()): EventoDoGrupo[] {
  return lista
    .map((e) => ({ ...e, quando: proximaVez(e.quando, e.semanal, agora) }))
    .filter((e) => Date.parse(e.quando) + DURACAO_MS > agora)
    .sort((a, b) => a.quando.localeCompare(b.quando) || a.id.localeCompare(b.id));
}

export function ouvirEventosDoGrupo(groupId: string, aoMudar: (lista: EventoDoGrupo[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'eventosDoGrupo'), where('groupId', '==', groupId)),
    (snap) => aoMudar(snap.docs.map((d) => lerEvento(d.id, d.data())).filter((e): e is EventoDoGrupo => e !== null)),
    () => aoMudar([]),
  );
}

const capas = new Map<string, Promise<string>>();

/** A imagem da capa ('' = não tem). Uma leitura por versão. */
export function capaDoEvento(e: Pick<EventoDoGrupo, 'id' | 'capa'>): Promise<string> {
  if (e.capa === '') return Promise.resolve('');
  const chave = `${e.id}/${e.capa}`;
  let capa = capas.get(chave);
  if (capa === undefined) {
    capa = getDoc(doc(db, 'capasDeEvento', e.id)).then((s) => safeImage(s.get('imagem'), 'banner') ?? '');
    capas.set(chave, capa);
    capa.catch(() => capas.delete(chave));
  }
  return capa.catch(() => '');
}

/**
 * Cria (`antes` null) ou edita. `imagem`: undefined = a capa não mudou,
 * '' = sem capa.
 */
export async function salvarEvento(groupId: string, uid: string, antes: EventoDoGrupo | null, campos: CamposDoEvento, imagem?: string): Promise<void> {
  const ref = antes === null ? doc(collection(db, 'eventosDoGrupo')) : doc(db, 'eventosDoGrupo', antes.id);
  const agora = new Date().toISOString();
  const capa = imagem === undefined ? (antes?.capa ?? '') : imagem === '' ? '' : agora;
  const batch = writeBatch(db);
  if (antes === null) {
    // Quem marca já vai.
    batch.set(ref, { ...campos, capa, groupId, criador: uid, avisado: campos.quando, respostas: { [uid]: 'vou' }, criadoEm: agora });
  } else batch.update(ref, { ...campos, capa });
  const arte = doc(db, 'capasDeEvento', ref.id);
  if (imagem !== undefined && imagem !== '') {
    batch.set(arte, { groupId, imagem });
    // O evento aparece aqui antes de chegar ao banco: a tela usa a imagem que já está no aparelho.
    capas.set(`${ref.id}/${capa}`, Promise.resolve(imagem));
  } else if (imagem === '' && antes !== null && antes.capa !== '') batch.delete(arte);
  await batch.commit();
  // Quem vai fica sabendo da hora nova. O evento já está salvo, com ou sem aviso.
  if (antes !== null && antes.quando !== campos.quando) await noCarteiro('mudou', ref.id).catch(() => undefined);
}

async function noCarteiro(acao: 'mudou' | 'cancelar', id: string): Promise<void> {
  const usuario = auth.currentUser;
  if (usuario === null) throw new Error('Entre de novo para continuar.');
  const token = await usuario.getIdToken();
  let r: Response;
  try {
    r = await pedirAoCarteiro(`${CARTEIRO}/eventos-grupo`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ acao, id }),
    });
  } catch {
    throw new Error('Sem conexão com o Loftchat. Tente de novo.');
  }
  if (r.ok) return;
  const corpo = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  throw new Error(r.status === 403 && typeof corpo['erro'] === 'string' ? corpo['erro'] : 'Não deu para cancelar. Tente de novo.');
}

/** Apaga o evento e avisa quem ia. */
export const cancelarEvento = (id: string): Promise<void> => noCarteiro('cancelar', id);

export async function marcarQueVou(id: string, uid: string, vou: boolean): Promise<void> {
  await updateDoc(doc(db, 'eventosDoGrupo', id), { [`respostas.${uid}`]: vou ? 'vou' : deleteField() });
}
