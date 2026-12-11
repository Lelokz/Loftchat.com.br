import { Capacitor } from '@capacitor/core';
import { doc, serverTimestamp } from 'firebase/firestore';

import { loftDesktop } from './desktop';
import { setDoc, updateDoc } from './escrita';
import { db } from './firebase';

export type Sistema = 'android' | 'ios' | 'windows' | 'macos' | 'linux' | 'chromeos' | 'outro';
export type Jeito = 'app' | 'programa' | 'site';

const CHAVE_ID = 'loft:aparelho-id';
const CHAVE_DIA = 'loft:aparelho-dia';

function sistema(): Sistema {
  const ua = navigator.userAgent;
  if (/Android/.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (/Windows/.test(ua)) return 'windows';
  if (/Mac OS X/.test(ua)) return 'macos';
  if (/CrOS/.test(ua)) return 'chromeos';
  if (/Linux/.test(ua)) return 'linux';
  return 'outro';
}

function jeito(): Jeito {
  if (Capacitor.isNativePlatform()) return 'app';
  return loftDesktop() !== null ? 'programa' : 'site';
}

function idDoAparelho(): string {
  const guardado = localStorage.getItem(CHAVE_ID);
  if (guardado !== null && /^[a-z0-9]{8,40}$/.test(guardado)) return guardado;
  const id = crypto.randomUUID().replace(/-/g, '');
  localStorage.setItem(CHAVE_ID, id);
  return id;
}

export async function anotarAparelho(uid: string): Promise<void> {
  try {
    const hoje = new Date().toISOString().slice(0, 10);
    const marca = `${uid}:${hoje}`;
    if (localStorage.getItem(CHAVE_DIA) === marca) return;

    const id = idDoAparelho();
    const ref = doc(db, 'aparelhos', `${uid}_${id}`);
    const dados = { sistema: sistema(), jeito: jeito(), versao: __MAQUINA__.slice(0, 20), ultimaVez: serverTimestamp() };
    try {
      await updateDoc(ref, dados);
    } catch {
      await setDoc(ref, { ...dados, uid, aparelho: id, primeiraVez: serverTimestamp() });
    }
    localStorage.setItem(CHAVE_DIA, marca);
  } catch {
    // Anotar é só para a contagem: se falhar, tenta de novo na próxima vez.
  }
}
