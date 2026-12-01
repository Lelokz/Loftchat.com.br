import { collection, doc, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';

import { db } from './firebase';
import { deleteDoc, setDoc } from './escrita';
import { pairId } from './friends';
import type { MemberId, MessageBase, MessageId } from '../types/models';

/**
 * 0.20 "VISTO" (pedido do Léo, maquete aprovada em 01/12).
 *
 * `lidas/{uid}` é só da pessoa (as regras não deixam ninguém mais ler), então
 * o que os OUTROS precisam ver mora à parte, em `vistos`: um documento por
 * pessoa por conversa, com até onde ela viu (`ate` = hora da última mensagem
 * vista) e quando (`em`).
 *
 *  - PV:    `vistos/p_<par>_<uid>`   { uid, par, ate, em }
 *  - canal: `vistos/c_<canal>_<uid>` { uid, canal, g, ate, em }
 *
 * Privacidade ("Mostrar quando eu vi", Conta e segurança): desligada, não
 * grava nada (e apaga o que já tinha) e também não mostra o dos outros, a
 * regra do WhatsApp. Ela mora em `lidas/{uid}.semVisto`, que o
 * `nao-lidas.ts` já escuta e repassa para cá.
 */

export interface Visto {
  ate: string;
  em: string;
}

export type ConversaDoVisto = { tipo: 'pv'; amigo: MemberId } | { tipo: 'canal'; canal: string; grupo: string };

let semVisto = false;
const ouvintesDaPrivacidade = new Set<() => void>();

/** Ligado = mostro e deixo verem (o padrão). */
export function mostrandoVisto(): boolean {
  return !semVisto;
}

/** Chamado por quem lê `lidas/{uid}` (o nao-lidas). */
export function guardarPrivacidadeDoVisto(desligado: boolean): void {
  if (desligado === semVisto) return;
  semVisto = desligado;
  for (const f of ouvintesDaPrivacidade) f();
}

export function aoMudarPrivacidadeDoVisto(f: () => void): () => void {
  ouvintesDaPrivacidade.add(f);
  return () => ouvintesDaPrivacidade.delete(f);
}

function idDoVisto(eu: MemberId, c: ConversaDoVisto): string {
  return c.tipo === 'pv' ? `p_${pairId(eu, c.amigo)}_${eu}` : `c_${c.canal}_${eu}`;
}

/** Eu vi até `ate` (a hora da última mensagem que estava na tela). */
export function escreverVisto(eu: MemberId, c: ConversaDoVisto, ate: string): Promise<void> {
  if (semVisto) return Promise.resolve();
  const em = new Date().toISOString();
  const dados =
    c.tipo === 'pv' ? { uid: eu, par: pairId(eu, c.amigo), ate, em } : { uid: eu, canal: c.canal, g: c.grupo, ate, em };
  return setDoc(doc(db, 'vistos', idDoVisto(eu, c)), dados);
}

/** Desligou a opção: o que eu já tinha deixado ver some. */
export async function apagarMeusVistos(eu: MemberId): Promise<void> {
  const meus = await getDocs(query(collection(db, 'vistos'), where('uid', '==', eu)));
  await Promise.all(meus.docs.map((d) => deleteDoc(d.ref)));
}

/** Quem viu a conversa aberta (menos eu), ao vivo. */
export function ouvirVistos(eu: MemberId, c: ConversaDoVisto, aoMudar: (vistos: Map<MemberId, Visto>) => void): Unsubscribe {
  const ler = (d: Record<string, unknown>): Visto | null =>
    typeof d['ate'] === 'string' && typeof d['em'] === 'string' ? { ate: d['ate'], em: d['em'] } : null;
  if (c.tipo === 'pv') {
    // No PV é um documento só: o do amigo.
    return onSnapshot(
      doc(db, 'vistos', `p_${pairId(eu, c.amigo)}_${c.amigo}`),
      (s) => {
        const v = s.exists() ? ler(s.data()) : null;
        aoMudar(v === null ? new Map() : new Map([[c.amigo, v]]));
      },
      () => aoMudar(new Map()),
    );
  }
  return onSnapshot(
    query(collection(db, 'vistos'), where('canal', '==', c.canal), where('g', '==', c.grupo)),
    (s) => {
      const mapa = new Map<MemberId, Visto>();
      for (const d of s.docs) {
        const dados = d.data();
        const v = ler(dados);
        if (v !== null && typeof dados['uid'] === 'string' && dados['uid'] !== eu) mapa.set(dados['uid'] as MemberId, v);
      }
      aoMudar(mapa);
    },
    () => aoMudar(new Map()),
  );
}

export interface VistosDaLista {
  /** Grupo: debaixo de qual mensagem fica a fotinha de cada pessoa. */
  porMensagem: Map<MessageId, MemberId[]>;
  /** PV: a mensagem (minha) que leva o "Visto" e o texto. */
  pv: { mensagem: MessageId; texto: string } | null;
}

/** "Visto às 21:42" (hoje), "Visto ontem às 21:42" ou "Visto em 28/11". */
export function textoDoVisto(em: string, agora = new Date()): string {
  const d = new Date(em);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dia = (x: Date): string => x.toDateString();
  if (dia(d) === dia(agora)) return `Visto às ${hora}`;
  const ontem = new Date(agora);
  ontem.setDate(agora.getDate() - 1);
  if (dia(d) === dia(ontem)) return `Visto ontem às ${hora}`;
  return `Visto em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
}

/**
 * Cada pessoa fica debaixo da ÚLTIMA mensagem que ela viu (a mais nova com
 * `sentAt <= ate`). No PV só aparece se essa mensagem for minha (se a última
 * vista é dela, a própria resposta já diz que viu).
 */
export function vistosDaLista(
  msgs: readonly MessageBase[],
  eu: MemberId,
  vistos: ReadonlyMap<MemberId, Visto>,
  pv: boolean,
): VistosDaLista {
  const porMensagem = new Map<MessageId, MemberId[]>();
  let noPv: VistosDaLista['pv'] = null;
  for (const [uid, v] of vistos) {
    if (uid === eu) continue;
    let i = msgs.length - 1;
    while (i >= 0 && msgs[i]!.sentAt > v.ate) i -= 1;
    if (i < 0) continue;
    const m = msgs[i]!;
    if (pv) {
      if (m.authorId === eu) noPv = { mensagem: m.id, texto: textoDoVisto(v.em) };
      continue;
    }
    porMensagem.set(m.id, [...(porMensagem.get(m.id) ?? []), uid]);
  }
  return { porMensagem, pv: noPv };
}
