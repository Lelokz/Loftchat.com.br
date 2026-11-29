import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';

import { CARTEIRO } from './avisos';
import { auth, db, USING_EMULATOR } from './firebase';
import { diaDeBrasilia, eventoAtivo, proximoEvento } from './eventos';
import type { Evento, JogoDoEvento, Premio } from './eventos';

/**
 * EVENTOS SAZONAIS — o lado do app (0.15.5; refeito na 0.19.5): qual está no
 * ar, o meu progresso (ao vivo), os recordes dos amigos e os pedidos ao
 * carteiro (caixinha, partidas, "me avise").
 */

/** Nos testes (emulador), `loft:evento-teste` liga o evento fora da data. */
function forcado(): boolean {
  if (!USING_EMULATOR) return false;
  try {
    return localStorage.getItem('loft:evento-teste') === '1';
  } catch {
    return false;
  }
}

export function eventoNoAr(): Evento | null {
  return eventoAtivo(Date.now(), forcado());
}

/** O que vem por aí (a contagem regressiva do Início), se nada estiver no ar. */
export function eventoChegando(): Evento | null {
  return eventoNoAr() === null ? proximoEvento() : null;
}

export function testeDeEvento(): boolean {
  return forcado();
}

/** O dia de hoje no evento (nos testes, fora da data, vale o primeiro dia). */
export function hojeNoEvento(e: Evento): string {
  const hoje = diaDeBrasilia();
  if (!forcado()) return hoje;
  return hoje < e.inicio ? e.inicio : hoje > e.fim ? e.fim : hoje;
}

export interface MeuEvento {
  flocos: number;
  caixas: Set<string>;
  missoes: Record<string, number>;
  recordes: Record<JogoDoEvento, number>;
  /** Missões do evento já pagas. */
  pegas: Set<string>;
  /** Degraus da trilha já dados ("t0", "t1"…). */
  trilha: Set<string>;
  /** As moedas que as partidas já deram hoje (o teto). */
  moedasHoje: number;
}

export const EVENTO_VAZIO: MeuEvento = {
  flocos: 0,
  caixas: new Set(),
  missoes: {},
  recordes: { pega: 0, corrida: 0 },
  pegas: new Set(),
  trilha: new Set(),
  moedasHoje: 0,
};

function lerMeuEvento(d: Record<string, unknown> | undefined): MeuEvento {
  const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
  const mapa = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
  const missoes: Record<string, number> = {};
  for (const [k, v] of Object.entries(mapa(d?.['missoes']))) missoes[k] = num(v);
  const recordes = mapa(d?.['recordes']);
  const hoje = mapa(d?.['hoje']);
  const dia = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  return {
    flocos: num(d?.['flocos']),
    caixas: new Set(Object.keys(mapa(d?.['caixas']))),
    missoes,
    recordes: { pega: num(recordes['pega']), corrida: num(recordes['corrida']) },
    pegas: new Set(Object.keys(mapa(d?.['pegas']))),
    trilha: new Set(Object.keys(mapa(d?.['trilha']))),
    moedasHoje: hoje['dia'] === dia ? num(hoje['moedas']) : 0,
  };
}

export function ouvirMeuEvento(uid: string, e: Evento, aoMudar: (m: MeuEvento) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'eventos', `${uid}_${e.id}`),
    (snap) => aoMudar(lerMeuEvento(snap.data())),
    () => aoMudar(lerMeuEvento(undefined)),
  );
}

/** Os recordes de cada amigo nos mini-jogos (uma leitura por amigo, ao abrir). */
export async function recordesDe(uids: string[], e: Evento): Promise<Map<string, Record<JogoDoEvento, number>>> {
  const lidos = await Promise.all(
    uids.slice(0, 50).map((u) =>
      getDoc(doc(db, 'eventos', `${u}_${e.id}`)).then(
        (s) => [u, lerMeuEvento(s.data()).recordes] as const,
        () => [u, { pega: 0, corrida: 0 }] as const,
      ),
    ),
  );
  return new Map(lidos.filter(([, r]) => r.pega > 0 || r.corrida > 0));
}

async function pedir(corpo: Record<string, unknown>): Promise<Record<string, unknown>> {
  const usuario = auth.currentUser;
  if (usuario === null) throw new Error('Entre de novo.');
  const token = await usuario.getIdToken();
  const r = await fetch(`${CARTEIRO}/eventos`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  }).catch(() => null);
  if (r === null) throw new Error('Sem internet. Tente de novo.');
  const resposta = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(typeof resposta['erro'] === 'string' ? resposta['erro'] : 'Não deu agora.');
  return resposta;
}

/** Ao abrir a tela do evento: algum prêmio da trilha ficou para trás? (o carteiro confere e dá) */
export function conferirTrilha(): void {
  void pedir({ acao: 'ver' }).catch(() => undefined);
}

export async function abrirCaixa(dia: string): Promise<Premio> {
  return (await pedir({ acao: 'abrir', dia }))['premio'] as Premio;
}

/** Começa uma partida (o carteiro marca a hora, para conferir o recorde). null = sem internet: joga sem valer. */
export async function comecarPartida(jogo: JogoDoEvento): Promise<string | null> {
  try {
    return String((await pedir({ acao: 'comecar', jogo }))['partida']);
  } catch {
    return null;
  }
}

export interface ResultadoDaPartida {
  recorde: number;
  novo: boolean;
  moedas: number;
  flocos: number;
  moedasHoje: number;
  tetoMoedas: number;
  flocosTotal: number;
  missoes: string[];
}

export async function mandarPartida(jogo: JogoDoEvento, partida: string, pontos: number, segundos: number, parcial = false): Promise<ResultadoDaPartida> {
  const r = await pedir({ acao: 'partida', jogo, partida, pontos, segundos, parcial });
  const n = (k: string): number => Number(r[k] ?? 0);
  return {
    recorde: n('recorde'),
    novo: r['novo'] === true,
    moedas: n('moedas'),
    flocos: n('flocos'),
    moedasHoje: n('moedasHoje'),
    tetoMoedas: n('tetoMoedas'),
    flocosTotal: n('flocosTotal'),
    missoes: Array.isArray(r['missoes']) ? (r['missoes'] as string[]) : [],
  };
}

/** "Me avise quando começar" (ou desfaz). */
export async function pedirLembrete(quer: boolean): Promise<void> {
  await pedir({ acao: quer ? 'lembrar' : 'esquecer' });
}

/** Já pedi para avisar? */
export async function pediLembrete(uid: string, e: Evento): Promise<boolean> {
  try {
    const s = await getDoc(doc(db, 'lembretes', `${e.id}_${uid}`));
    return s.get('quer') === true;
  } catch {
    return false;
  }
}
