import { collection, doc, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { deleteDoc, setDoc, updateDoc } from './escrita';
import type { Unsubscribe } from 'firebase/firestore';

import { db } from './firebase';

/**
 * 0.17.0 SALA DE ESPERA DA CALL (aprovado 28/11/2026).
 *
 * Num canal de voz com a sala de espera ligada (botão direito no canal →
 * "Ligar sala de espera"), quem chega com gente dentro ESPERA: aparece para
 * quem está na call "Fulano quer entrar · Deixar entrar · Agora não". Sala
 * vazia: entra direto (ninguém para deixar).
 *
 * `esperas/{canal}_{uid}`: { groupId, canal, uid, nome, em, liberado?, por? }.
 */

export interface Esperando {
  uid: string;
  nome: string;
}

/** Peço para entrar; `aoResponder(true)` = deixaram, `false` = não deixaram. Devolve como cancelar. */
export function pedirParaEntrar(groupId: string, canal: string, uid: string, nome: string, aoResponder: (deixou: boolean) => void): () => void {
  const ref = doc(db, 'esperas', `${canal}_${uid}`);
  let respondido = false;
  let parar: Unsubscribe | null = null;
  let existiu = false;
  void setDoc(ref, { groupId, canal, uid, nome: nome.slice(0, 40), em: serverTimestamp() }).then(() => {
    parar = onSnapshot(
      ref,
      (snap) => {
        if (respondido) return;
        if (snap.exists()) {
          existiu = true;
          if (snap.get('liberado') === true) {
            respondido = true;
            parar?.();
            void deleteDoc(ref).catch(() => undefined);
            aoResponder(true);
          }
          return;
        }
        // Apagaram o pedido: não deixaram.
        if (existiu) {
          respondido = true;
          parar?.();
          aoResponder(false);
        }
      },
      () => undefined,
    );
  }, () => {
    respondido = true;
    aoResponder(false);
  });
  return () => {
    respondido = true;
    parar?.();
    void deleteDoc(ref).catch(() => undefined);
  };
}

/** Quem está esperando para entrar nesta sala (para quem está dentro). */
export function ouvirQuemEspera(groupId: string, canal: string, aoMudar: (lista: Esperando[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'esperas'), where('groupId', '==', groupId), where('canal', '==', canal)),
    (snap) =>
      aoMudar(
        snap.docs
          .filter((d) => d.get('liberado') !== true)
          .map((d) => ({ uid: String(d.get('uid') ?? ''), nome: String(d.get('nome') ?? 'Alguém') })),
      ),
    () => aoMudar([]),
  );
}

export async function deixarEntrar(canal: string, quem: string, eu: string): Promise<void> {
  await updateDoc(doc(db, 'esperas', `${canal}_${quem}`), { liberado: true, por: eu });
}

export async function recusarEntrada(canal: string, quem: string): Promise<void> {
  await deleteDoc(doc(db, 'esperas', `${canal}_${quem}`));
}
