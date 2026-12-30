import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';

import { CARTEIRO, pedirAoCarteiro } from './avisos';
import { auth, db, USING_EMULATOR } from './firebase';
import { diaDeBrasilia, diaNoEvento, eventoLigado, EVENTOS, missaoLiberada, recordesVazios, tiradoDoAr } from './eventos';
import type { Evento, JogoBase, JogoDoEvento, LancamentoDoEvento, MissaoDoEvento, Premio, Recordes } from './eventos';
export type { Recordes } from './eventos';
import { aoMudarTeste, emTeste } from './modo-teste';
import {
  abrirCaixaNoTeste,
  agoraDoTeste,
  comecarPartidaNoTeste,
  pagarNoTeste,
  resgatarNoTeste,
  eventoDoTeste,
  lembreteNoTeste,
  mandarPartidaNoTeste,
  meuEventoNoTeste,
  mudarLembreteNoTeste,
} from './modo-teste-dados';

/**
 * EVENTOS SAZONAIS — o lado do app (0.15.5; refeito na 0.19.5): qual está no
 * ar, o meu progresso (ao vivo), os recordes dos amigos e os pedidos ao
 * carteiro (caixinha, partidas, "me avise").
 *
 * 0.20 O EVENTO COMEÇA SOZINHO à 00:00 do primeiro dia (`eventoLigado`); em
 * Configurações → Criador dá para adiantar ou tirar do ar (`config/eventos`). No MODO DE TESTE vale o dia escolhido no painel e
 * tudo roda na memória (`modo-teste-dados.ts`).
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

/* ------------------------------- os lançamentos ------------------------------- */

const lancados = new Map<string, LancamentoDoEvento>();
const MUDOU = 'loft:privado-mudou';

/** Ouve `config/eventos` (o que o criador lançou). */
export function ligarLancamentos(): Unsubscribe {
  // Virou meia-noite com o Loft aberto: as telas se redesenham sozinhas.
  let era = eventoNoAr()?.id;
  const relogio = window.setInterval(() => {
    const agora = eventoNoAr()?.id;
    if (agora === era) return;
    era = agora;
    guardarEventoNoAr();
    window.dispatchEvent(new Event(MUDOU));
  }, 20_000);
  const parar = onSnapshot(
    doc(db, 'config', 'eventos'),
    (snap) => {
      lancados.clear();
      for (const [id, v] of Object.entries(snap.data() ?? {})) {
        if (typeof v === 'object' && v !== null) lancados.set(id, v as LancamentoDoEvento);
      }
      guardarEventoNoAr();
      window.dispatchEvent(new Event(MUDOU));
    },
    () => undefined,
  );
  return () => {
    window.clearInterval(relogio);
    parar();
  };
}

/**
 * 0.20: guarda no aparelho o evento no ar, para a TELA DE CARREGAMENTO da
 * próxima abertura já nascer com a cara dele (ela aparece antes do Firebase).
 */
function guardarEventoNoAr(): void {
  try {
    const e = eventoNoAr();
    if (e === null) localStorage.removeItem('loft:evento-no-ar');
    else localStorage.setItem('loft:evento-no-ar', e.id);
  } catch {
    /* sem armazenamento: a tela de carregamento fica a de sempre */
  }
}

/** O que o criador fez com o evento (adiantou, tirou do ar) — ou nada. */
export function lancamentoDe(id: string): LancamentoDoEvento | undefined {
  return lancados.get(id);
}

/**
 * O evento das datas (lançado ou não): o que está nos dias, senão o próximo.
 * 1.0 (Léo, 30/12): tirado do ar no meio das datas = ACABOU de vez. Some de tudo
 * (Início, Loja, Eventos, Missões e o cartão do Criador) e não volta a "começar em".
 */
export function eventoDasDatas(ms = Date.now()): Evento | null {
  const hoje = diaDeBrasilia(ms);
  return EVENTOS.filter((e) => hoje <= e.fim && !tiradoDoAr(e, lancados.get(e.id))).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] ?? null;
}

/** "Agora" para o evento (no teste, o dia escolhido no painel). */
export function agoraDoEvento(): number {
  return emTeste() ? agoraDoTeste() : Date.now();
}

export function eventoNoAr(): Evento | null {
  if (emTeste()) {
    const e = eventoDoTeste();
    const hoje = diaDeBrasilia(agoraDoTeste());
    return e !== null && hoje >= e.inicio && hoje <= e.fim ? e : null;
  }
  const e = eventoDasDatas();
  if (e === null) return null;
  if (forcado()) return e;
  return eventoLigado(e, lancados.get(e.id), diaDeBrasilia()) ? e : null;
}

/** O que vem por aí (a contagem regressiva do Início), se nada estiver no ar. */
export function eventoChegando(): Evento | null {
  if (eventoNoAr() !== null) return null;
  if (emTeste()) {
    const e = eventoDoTeste();
    return e !== null && diaDeBrasilia(agoraDoTeste()) < e.inicio ? e : null;
  }
  return eventoDasDatas();
}

/** Já passou da data marcada e o criador ainda não lançou: "começa em breve". */
export function esperandoLancar(e: Evento): boolean {
  return eventoNoAr() === null && agoraDoEvento() >= Date.parse(`${e.inicio}T03:00:00Z`);
}

export function testeDeEvento(): boolean {
  return forcado() || emTeste();
}

/** A missão do evento já liberou (pelo dia do evento)? No emulador forçado tudo libera (como o carteiro de teste); no modo de teste vale o dia escolhido. */
export function missaoLiberadaNoApp(m: MissaoDoEvento, e: Evento): boolean {
  return missaoLiberada(m, hojeNoEvento(e), forcado() && !emTeste());
}

/** Abriu a tela do evento: o carteiro paga as missões que liberaram hoje e já estavam completas. */
export function verEvento(): void {
  const e = eventoNoAr();
  if (e === null) return;
  if (emTeste()) {
    pagarNoTeste(e);
    return;
  }
  void pedir({ acao: 'ver' }).catch(() => undefined);
}

/** O dia de hoje no evento (nos testes, fora da data, vale o primeiro dia). */
export function hojeNoEvento(e: Evento): string {
  const hoje = diaDeBrasilia(agoraDoEvento());
  if (!forcado()) return eventoNoAr()?.id === e.id ? diaNoEvento(e, hoje) : hoje;
  return hoje < e.inicio ? e.inicio : hoje > e.fim ? e.fim : hoje;
}

export interface MeuEvento {
  /** Tudo que já juntou (a trilha conta por aqui). */
  flocos: number;
  /** 0.20: o que já gastou na Loja (o saldo é flocos - gastos; gastar não atrasa a trilha). */
  gastos: number;
  caixas: Set<string>;
  missoes: Record<string, number>;
  recordes: Recordes;
  /** Missões do evento já pagas. */
  pegas: Set<string>;
  /** Degraus da trilha já dados ("t0", "t1"…). */
  trilha: Set<string>;
  /** O bônus da melhor partida de hoje de cada jogo (só a melhor paga; melhorou, paga a diferença). */
  bonusHoje: Record<JogoBase, number>;
}

export const EVENTO_VAZIO: MeuEvento = {
  flocos: 0,
  gastos: 0,
  caixas: new Set(),
  missoes: {},
  recordes: recordesVazios(),
  pegas: new Set(),
  trilha: new Set(),
  bonusHoje: { pega: 0, corrida: 0, salto: 0 },
};

function lerMeuEvento(d: Record<string, unknown> | undefined): MeuEvento {
  const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
  const mapa = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
  const missoes: Record<string, number> = {};
  for (const [k, v] of Object.entries(mapa(d?.['missoes']))) missoes[k] = num(v);
  const recordes = mapa(d?.['recordes']);
  const presentes = mapa(d?.['recordesP']);
  const hoje = mapa(d?.['hoje']);
  const dia = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  return {
    flocos: num(d?.['flocos']),
    gastos: num(d?.['gastos']),
    caixas: new Set(Object.keys(mapa(d?.['caixas']))),
    missoes,
    recordes: {
      pega: num(recordes['pega']),
      corrida: num(recordes['corrida']),
      salto: num(recordes['salto']),
      semfim: num(recordes['semfim']),
      pegasemfim: num(recordes['pegasemfim']),
      corridasemfim: num(recordes['corridasemfim']),
      presentes: { salto: num(presentes['salto']), semfim: num(presentes['semfim']) },
    },
    pegas: new Set(Object.keys(mapa(d?.['pegas']))),
    trilha: new Set(Object.keys(mapa(d?.['trilha']))),
    bonusHoje: (() => {
      const b = hoje['dia'] === dia ? mapa(hoje['bonus']) : {};
      return { pega: num(b['pega']), corrida: num(b['corrida']), salto: num(b['salto']) };
    })(),
  };
}

export function ouvirMeuEvento(uid: string, e: Evento, aoMudar: (m: MeuEvento) => void): Unsubscribe {
  if (emTeste()) {
    aoMudar(meuEventoNoTeste());
    return aoMudarTeste(() => aoMudar(meuEventoNoTeste()));
  }
  return onSnapshot(
    doc(db, 'eventos', `${uid}_${e.id}`),
    (snap) => aoMudar(lerMeuEvento(snap.data())),
    () => aoMudar(lerMeuEvento(undefined)),
  );
}

/** Os recordes de cada amigo nos mini-jogos (uma leitura por amigo, ao abrir). */
export async function recordesDe(uids: string[], e: Evento): Promise<Map<string, Recordes>> {
  const lidos = await Promise.all(
    uids.slice(0, 50).map((u) =>
      getDoc(doc(db, 'eventos', `${u}_${e.id}`)).then(
        (s): readonly [string, Recordes] => [u, lerMeuEvento(s.data()).recordes],
        (): readonly [string, Recordes] => [u, recordesVazios()],
      ),
    ),
  );
  return new Map(lidos.filter(([, r]) => r.pega > 0 || r.corrida > 0 || r.salto > 0 || r.semfim > 0));
}

async function pedir(corpo: Record<string, unknown>): Promise<Record<string, unknown>> {
  const usuario = auth.currentUser;
  if (usuario === null) throw new Error('Entre de novo.');
  const token = await usuario.getIdToken();
  const r = await pedirAoCarteiro(`${CARTEIRO}/eventos`, {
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
/** Resgata o degrau `i` da trilha (os flocos já liberaram; a pessoa clicou). */
export async function resgatarDegrau(i: number): Promise<Premio> {
  const e = eventoNoAr();
  if (emTeste()) {
    if (e === null) throw new Error('Nenhum evento no ar agora.');
    return resgatarNoTeste(e, i);
  }
  return (await pedir({ acao: 'resgatar', degrau: i }))['premio'] as Premio;
}

export async function abrirCaixa(dia: string): Promise<Premio> {
  const e = eventoNoAr();
  if (emTeste()) {
    if (e === null) throw new Error('Nenhum evento no ar agora.');
    return abrirCaixaNoTeste(e, dia);
  }
  return (await pedir({ acao: 'abrir', dia }))['premio'] as Premio;
}

/** Começa uma partida (o carteiro marca a hora, para conferir o recorde). null = sem internet: joga sem valer. */
export async function comecarPartida(jogo: JogoDoEvento): Promise<string | null> {
  if (emTeste()) return comecarPartidaNoTeste(jogo);
  try {
    return String((await pedir({ acao: 'comecar', jogo }))['partida']);
  } catch {
    return null;
  }
}

export interface ResultadoDaPartida {
  recorde: number;
  novo: boolean;
  /** As moedas pagas agora (a diferença para a melhor partida de hoje). */
  moedas: number;
  flocos: number;
  /** O bônus desta partida e o da melhor de hoje (depois desta). */
  bonus: number;
  melhorHoje: number;
  flocosTotal: number;
  missoes: string[];
}

/** O fim da partida. `presentes` e `bonus` (a conta dos gorros): só no Rumo à Vila (os pontos lá são os metros). */
export async function mandarPartida(jogo: JogoDoEvento, partida: string, pontos: number, segundos: number, parcial = false, presentes = 0, bonus = 0): Promise<ResultadoDaPartida> {
  if (emTeste()) {
    const e = eventoNoAr();
    if (e === null) throw new Error('Nenhum evento no ar agora.');
    return mandarPartidaNoTeste(e, jogo, partida, pontos, segundos, parcial, presentes, bonus);
  }
  const r = await pedir({ acao: 'partida', jogo, partida, pontos, segundos, parcial, presentes, bonus });
  const n = (k: string): number => Number(r[k] ?? 0);
  return {
    recorde: n('recorde'),
    novo: r['novo'] === true,
    moedas: n('moedas'),
    flocos: n('flocos'),
    bonus: n('bonus'),
    melhorHoje: n('melhorHoje'),
    flocosTotal: n('flocosTotal'),
    missoes: Array.isArray(r['missoes']) ? (r['missoes'] as string[]) : [],
  };
}

/** "Me avise quando começar" (ou desfaz). */
export async function pedirLembrete(quer: boolean): Promise<void> {
  if (emTeste()) {
    mudarLembreteNoTeste(quer);
    return;
  }
  await pedir({ acao: quer ? 'lembrar' : 'esquecer' });
}

/** Já pedi para avisar? */
export async function pediLembrete(uid: string, e: Evento): Promise<boolean> {
  if (emTeste()) return lembreteNoTeste();
  try {
    const s = await getDoc(doc(db, 'lembretes', `${e.id}_${uid}`));
    return s.get('quer') === true;
  } catch {
    return false;
  }
}

/** O criador lança o evento (ou tira do ar). Só a conta do criador; o carteiro confere. */
export async function lancarEvento(id: string, lancar: boolean): Promise<void> {
  await pedir({ acao: lancar ? 'lancar' : 'tirar', evento: id });
}
