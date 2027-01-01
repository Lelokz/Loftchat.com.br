import { doc, onSnapshot, serverTimestamp, Timestamp } from 'firebase/firestore';
import { deleteDoc, setDoc } from './escrita';
import type { Unsubscribe } from 'firebase/firestore';

import { Capacitor } from '@capacitor/core';

import { db } from './firebase';

/**
 * 0.14.5 BOLINHAS DE STATUS (ideia do Léo, 26/11; Lucas também pediu).
 *
 * O que EU escolho (`silencios/{uid}.status`, junto dos silêncios: o carteiro
 * já lê esse documento para cada aviso, então o status vale até com o app
 * fechado, sem leitura a mais):
 *   - online       verde: tudo normal;
 *   - ocupado      amarela: SÓ o importante avisa (privado, ligação e menção);
 *                  o resto do servidor não toca;
 *   - naoPerturbe  vermelha: nada avisa;
 *   - invisivel    cinza: recebe tudo, mas aparece offline para os outros.
 *
 * O que os OUTROS veem mora em `presenca/{uid}`: o estado, onde (pc ou
 * celular — o verde do celular tem o desenho do celular) e um `visto` que se
 * renova a cada 5 min enquanto o app está aberto. Quem lê ignora o que ficou
 * sem renovar por 12 min (app fechado, PC desligado, internet caiu) — o
 * Firestore não avisa quando alguém some, então é o relógio que decide.
 * Invisível não escreve nada (e apaga o que tinha).
 */

export type StatusEscolhido = 'online' | 'ocupado' | 'naoPerturbe' | 'invisivel';
export type EstadoVisto = 'online' | 'ocupado' | 'naoPerturbe' | 'offline';
export type Onde = 'pc' | 'celular';

export const STATUS_ESCOLHIDOS: StatusEscolhido[] = ['online', 'ocupado', 'naoPerturbe', 'invisivel'];

export const NOMES_DO_STATUS: Record<StatusEscolhido, { nome: string; desc: string }> = {
  online: { nome: 'Online', desc: 'Todo mundo vê que você está aqui. Tudo avisa.' },
  ocupado: { nome: 'Só importantes', desc: 'Avisa só o privado, as ligações e as menções a você.' },
  naoPerturbe: { nome: 'Não perturbe', desc: 'Nada avisa. As mensagens chegam em silêncio.' },
  invisivel: { nome: 'Invisível', desc: 'Você aparece offline, mas recebe tudo normal.' },
};

export const NOMES_DO_ESTADO: Record<EstadoVisto, string> = {
  online: 'Online',
  ocupado: 'Só importantes',
  naoPerturbe: 'Não perturbe',
  offline: 'Offline',
};

/*
 * A batida é espaçada de propósito (Firestore grátis): cada batida é uma
 * leitura para cada amigo olhando. Fechar o app normalmente apaga na hora;
 * fechado à força, some em até 12 min.
 */
const BATIDA_MS = 5 * 60_000;
const VENCE_MS = 12 * 60_000;
const EVENTO = 'loft:presenca-mudou';

function avisar(): void {
  window.dispatchEvent(new Event(EVENTO));
}

export function aoMudarPresenca(ouvinte: () => void): () => void {
  window.addEventListener(EVENTO, ouvinte);
  return () => window.removeEventListener(EVENTO, ouvinte);
}

export function lerStatus(v: unknown): StatusEscolhido {
  return STATUS_ESCOLHIDOS.includes(v as StatusEscolhido) ? (v as StatusEscolhido) : 'online';
}

/* -------------------------------- o meu -------------------------------- */

let eu = '';
let meuStatus: StatusEscolhido = 'online';
let batida: number | undefined;

function ondeEstou(): Onde {
  return Capacitor.isNativePlatform() || matchMedia('(pointer: coarse)').matches ? 'celular' : 'pc';
}

async function bater(): Promise<void> {
  if (eu === '') return;
  const ref = doc(db, 'presenca', eu);
  if (meuStatus === 'invisivel') {
    await deleteDoc(ref).catch(() => undefined);
    return;
  }
  await setDoc(ref, { estado: meuStatus, onde: ondeEstou(), visto: serverTimestamp() }).catch(() => undefined);
}

export function meuStatusAgora(): StatusEscolhido {
  return meuStatus;
}

/** Liga a minha presença (no login): ouve o status escolhido e bate a cada 90 s. */
export function ligarMinhaPresenca(uid: string): () => void {
  eu = uid;
  let primeiro = true;
  const parar: Unsubscribe = onSnapshot(
    doc(db, 'silencios', uid),
    (snap) => {
      const novo = lerStatus(snap.get('status'));
      if (novo === meuStatus && !primeiro) return;
      primeiro = false;
      meuStatus = novo;
      void bater();
      avisar();
    },
    () => undefined,
  );
  // A primeira batida sai quando o status chega (senão quem está invisível
  // apareceria online por um instante).
  batida = window.setInterval(() => {
    if (!primeiro) void bater();
  }, BATIDA_MS);
  // Voltou para o app (celular saiu do fundo): bate na hora.
  const voltou = (): void => {
    if (document.visibilityState === 'visible' && !primeiro) void bater();
  };
  document.addEventListener('visibilitychange', voltou);
  // Fechou a janela: tenta sair na hora (se não der, o relógio vence em 4 min).
  const saiu = (): void => {
    if (eu !== '') void deleteDoc(doc(db, 'presenca', eu)).catch(() => undefined);
  };
  window.addEventListener('pagehide', saiu);
  return () => {
    parar();
    window.clearInterval(batida);
    document.removeEventListener('visibilitychange', voltou);
    window.removeEventListener('pagehide', saiu);
    // Saindo da conta: some da lista dos outros.
    saiu();
    eu = '';
    meuStatus = 'online';
  };
}

/** Escolhe o status (fica na conta: vale no PC e no celular). */
export async function mudarMeuStatus(status: StatusEscolhido): Promise<void> {
  if (eu === '') return;
  meuStatus = status;
  avisar();
  void bater();
  await setDoc(doc(db, 'silencios', eu), { status }, { merge: true });
}

/* ------------------------------- os outros ------------------------------- */

interface Visto {
  estado: EstadoVisto;
  onde: Onde;
  visto: number;
  parar: Unsubscribe;
}

const vistos = new Map<string, Visto>();
let relogioVencer: number | undefined;

function lerPresenca(raw: Record<string, unknown> | undefined): { estado: EstadoVisto; onde: Onde; visto: number } {
  if (raw === undefined) return { estado: 'offline', onde: 'pc', visto: 0 };
  const estado = ['online', 'ocupado', 'naoPerturbe'].includes(String(raw['estado'])) ? (raw['estado'] as EstadoVisto) : 'offline';
  // Sem `visto` ainda (a escrita acabou de sair, o servidor não carimbou): agora.
  const visto = raw['visto'] instanceof Timestamp ? raw['visto'].toMillis() : Date.now();
  return { estado, onde: raw['onde'] === 'celular' ? 'celular' : 'pc', visto };
}

/** O que os outros veem de uma pessoa (eu mesmo: o meu status, invisível = offline). */
export function presencaDe(uid: string): { estado: EstadoVisto; onde: Onde } {
  if (uid !== '' && uid === eu) {
    return { estado: meuStatus === 'invisivel' ? 'offline' : meuStatus, onde: ondeEstou() };
  }
  const v = vistos.get(uid);
  if (v === undefined || v.estado === 'offline' || Date.now() - v.visto > VENCE_MS) return { estado: 'offline', onde: 'pc' };
  return { estado: v.estado, onde: v.onde };
}

/** Acompanha a presença destas pessoas (a lista inteira, a cada chamada). */
export function acompanharPresenca(uids: Iterable<string>): void {
  const quero = new Set(uids);
  for (const [uid, v] of vistos) {
    if (!quero.has(uid)) {
      v.parar();
      vistos.delete(uid);
    }
  }
  for (const uid of quero) {
    if (uid === '' || uid === eu || vistos.has(uid)) continue;
    const item: Visto = { estado: 'offline', onde: 'pc', visto: 0, parar: () => {} };
    vistos.set(uid, item);
    item.parar = onSnapshot(
      doc(db, 'presenca', uid),
      (snap) => {
        const antes = presencaDe(uid);
        const lido = lerPresenca(snap.data());
        item.estado = lido.estado;
        item.onde = lido.onde;
        item.visto = lido.visto;
        const agora = presencaDe(uid);
        // Só a TROCA redesenha (a batida não mexe na tela).
        if (antes.estado !== agora.estado || antes.onde !== agora.onde) avisar();
      },
      () => undefined,
    );
  }
  if (relogioVencer === undefined) {
    relogioVencer = window.setInterval(() => {
      let venceu = false;
      for (const v of vistos.values()) {
        if (v.estado !== 'offline' && Date.now() - v.visto > VENCE_MS) {
          v.estado = 'offline';
          venceu = true;
        }
      }
      if (venceu) avisar();
    }, 30_000);
  }
}

export function pararPresenca(): void {
  for (const v of vistos.values()) v.parar();
  vistos.clear();
  window.clearInterval(relogioVencer);
  relogioVencer = undefined;
}

/* ------------------------------- a bolinha ------------------------------- */

/**
 * A bolinha no canto da foto. Cada estado tem COR e FORMA (dá para ler sem
 * ver cor — modo daltônico): verde cheia (no celular, o desenho do celular),
 * amarela com a lua, vermelha com o traço, cinza vazada.
 */
export function bolinhaDePresenca(uid: string, tamanho: 'sm' | 'md' | 'lg' = 'sm'): HTMLElement {
  const { estado, onde } = presencaDe(uid);
  const b = document.createElement('span');
  b.className = `presenca presenca--${tamanho} presenca--${estado}${estado === 'online' && onde === 'celular' ? ' presenca--celular' : ''}`;
  b.dataset['presencaUid'] = uid;
  const rotulo = estado === 'online' && onde === 'celular' ? 'Online no celular' : NOMES_DO_ESTADO[estado];
  b.title = rotulo;
  b.setAttribute('role', 'img');
  b.setAttribute('aria-label', rotulo);
  return b;
}

/** A bolinha de um status escolhido, sem foto (o seletor). */
export function bolinhaDoStatus(s: StatusEscolhido): HTMLElement {
  const estado: EstadoVisto = s === 'invisivel' ? 'offline' : s;
  const b = document.createElement('span');
  b.className = `presenca presenca--sm presenca--solta presenca--${estado}`;
  b.setAttribute('aria-hidden', 'true');
  return b;
}

/** A foto com a bolinha no canto (o avatar continua o mesmo elemento, dentro de uma caixa). */
export function comPresenca(avatar: HTMLElement, uid: string, tamanho: 'sm' | 'md' | 'lg' = 'sm'): HTMLElement {
  const caixa = document.createElement('span');
  caixa.className = 'presenca-caixa';
  caixa.append(avatar, bolinhaDePresenca(uid, tamanho));
  return caixa;
}
