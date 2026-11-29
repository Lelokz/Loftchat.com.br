import * as fs from 'firebase/firestore';
import type { DocumentReference, WriteBatch } from 'firebase/firestore';

import { conferirEscrita, ErroDoTeste } from './modo-teste';

/**
 * 0.19.5 TODA GRAVAÇÃO NO BANCO PASSA POR AQUI (as mesmas funções do
 * Firestore, com a trava do modo de teste na frente). No modo de teste a
 * gravação não sai: falha com "No modo de teste nada é salvo." — e quem
 * chamou mostra a frase como mostraria qualquer outro erro.
 *
 * Os arquivos importam setDoc/addDoc/updateDoc/deleteDoc/writeBatch/
 * runTransaction DAQUI, nunca de 'firebase/firestore'.
 */

const caminho = (ref: { path: string }): string => ref.path;

/** A trava como promessa recusada (quem usa `.catch()` também pega). */
function travado(caminhos: readonly string[]): Promise<never> | null {
  try {
    conferirEscrita(caminhos);
    return null;
  } catch (e) {
    return Promise.reject(e instanceof ErroDoTeste ? e : new ErroDoTeste());
  }
}

export const setDoc = ((ref: DocumentReference, ...resto: unknown[]) => {
  return travado([caminho(ref)]) ?? (fs.setDoc as (...a: unknown[]) => Promise<void>)(ref, ...resto);
}) as typeof fs.setDoc;

export const updateDoc = ((ref: DocumentReference, ...resto: unknown[]) => {
  return travado([caminho(ref)]) ?? (fs.updateDoc as (...a: unknown[]) => Promise<void>)(ref, ...resto);
}) as typeof fs.updateDoc;

export const deleteDoc = ((ref: DocumentReference) => {
  return travado([caminho(ref)]) ?? fs.deleteDoc(ref);
}) as typeof fs.deleteDoc;

export const addDoc = ((ref: { path: string }, dados: unknown) => {
  return travado([`${caminho(ref)}/`]) ?? (fs.addDoc as (...a: unknown[]) => Promise<unknown>)(ref, dados);
}) as typeof fs.addDoc;

/** A batch anota cada caminho e confere tudo no `commit`. */
export const writeBatch = ((firestore: fs.Firestore): WriteBatch => {
  const batch = fs.writeBatch(firestore);
  const caminhos: string[] = [];
  for (const nome of ['set', 'update', 'delete'] as const) {
    const original = (batch[nome] as (...a: unknown[]) => WriteBatch).bind(batch);
    (batch as unknown as Record<string, unknown>)[nome] = (ref: DocumentReference, ...resto: unknown[]): WriteBatch => {
      caminhos.push(caminho(ref));
      original(ref, ...resto);
      return batch;
    };
  }
  const commit = batch.commit.bind(batch);
  batch.commit = () => travado(caminhos) ?? commit();
  return batch;
}) as typeof fs.writeBatch;

/** Transação: no teste não roda (não dá para saber antes o que ela grava). */
export const runTransaction = ((...a: unknown[]) => {
  return travado([]) ?? (fs.runTransaction as (...a: unknown[]) => Promise<unknown>)(...a);
}) as typeof fs.runTransaction;
