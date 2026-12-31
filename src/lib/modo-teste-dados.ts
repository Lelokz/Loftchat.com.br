import { COSMETICO_POR_ID } from './cosmeticos';
import type { Visual } from './cosmeticos';
import { baseDoJogo, bateuRecorde, caixasDo, chaveDaCaixa, comecoDe, contadorDoEvento, contaDoJogo, diaDeBrasilia, EVENTO_POR_ID, EVENTOS, ganhosDaPartida, JOGOS_EM_METROS, maximoPossivel, missaoLiberada, PARA_ZERAR, ehSemFim, presentesPossiveis, recordesVazios } from './eventos';
import type { Evento, JogoDoEvento, Premio } from './eventos';
import type { MeuEvento, ResultadoDaPartida } from './eventos-app';
import { INSIGNIAS } from './insignias';
import type { Insignia } from './insignias';
import type { Missao, ProgressoDasMissoes } from './missoes';
import { aoMudarTeste, avisarTeste, emTeste } from './modo-teste';

/**
 * 0.19.5 O LOFT DE MENTIRA DO MODO DE TESTE — tudo na memória, nada no banco.
 *
 * Mesmas regras do carteiro (carteiro/src/eventos.ts): caixinha uma vez por
 * dia, recorde conferido pelo tempo de jogo, tetos de flocos e moedas por
 * dia, missões do evento pagando sozinhas, trilha liberando pelos flocos.
 * As Loft Coins são infinitas. "Resetar tudo" volta ao começo do teste.
 */

export type DiaDoTeste = 'antes' | 'fim' | string;

interface Partida {
  id: string;
  jogo: JogoDoEvento;
  em: number;
}

/** 1.0: as moedas do teste — infinitas (comprar tudo) ou zeradas (ver o "faltam moedas"). */
export type MoedasDoTeste = 'infinitas' | 'zero';

interface Estado {
  dia: DiaDoTeste;
  /** 1.0: o evento escolhido no painel (null = o das datas, senão o próximo). */
  eventoId: string | null;
  moedas: MoedasDoTeste;
  tem: Set<string>;
  visual: Visual;
  evento: MeuEvento & { partida: Partida | null; flocosHoje: number };
  missoes: ProgressoDasMissoes;
  lembrete: boolean;
}

/** O que eu tinha de verdade ao entrar (o reset volta para isso). */
let base: { tem: Set<string>; visual: Visual } = { tem: new Set(), visual: {} };
let estado: Estado | null = null;

/** O evento das datas, senão o próximo (null = nenhum marcado). */
function eventoDasDatas(ms = Date.now()): Evento | null {
  const hoje = diaDeBrasilia(ms);
  return EVENTOS.find((e) => hoje <= e.fim) ?? null;
}

/** O evento que o teste mostra: o escolhido no painel (até um que já acabou), senão o das datas. */
export function eventoDoTeste(ms = Date.now()): Evento | null {
  const escolhido = estado?.eventoId ?? null;
  if (escolhido !== null) return EVENTO_POR_ID.get(escolhido) ?? null;
  return eventoDasDatas(ms);
}

/** 1.0: todos os eventos que já existiram ou estão marcados, para escolher no painel. */
export function eventosParaTestar(): Evento[] {
  return [...EVENTOS].sort((a, b) => b.inicio.localeCompare(a.inicio));
}

function diaInicial(): DiaDoTeste {
  const e = eventoDoTeste();
  if (e === null) return 'fim';
  const hoje = diaDeBrasilia();
  return hoje >= e.inicio && hoje <= e.fim ? hoje : e.inicio;
}

function novo(dia: DiaDoTeste, eventoId: string | null = null, moedas: MoedasDoTeste = 'infinitas'): Estado {
  return {
    dia,
    eventoId,
    moedas,
    tem: new Set(base.tem),
    visual: { ...base.visual, ...(base.visual.adesivos === undefined ? {} : { adesivos: [...base.visual.adesivos] }) },
    evento: { flocos: 0, gastos: 0, caixas: new Set(), missoes: {}, recordes: recordesVazios(), pegas: new Set(), trilha: new Set(), bonusHoje: { pega: 0, corrida: 0, salto: 0 }, partida: null, flocosHoje: 0 },
    missoes: { dia: {}, semana: {}, pegoDia: new Set(), pegoSemana: new Set() },
    lembrete: false,
  };
}

/** Ao entrar no teste: guarda o que eu tinha de verdade e começa do zero no evento. */
export function comecarTeste(tem: ReadonlySet<string>, visual: Visual): void {
  base = { tem: new Set(tem), visual: { ...visual } };
  estado = novo(diaInicial());
  avisarTeste();
}

function e(): Estado {
  if (estado === null) estado = novo(diaInicial());
  return estado;
}

export function resetarTeste(): void {
  estado = novo(e().dia, e().eventoId, e().moedas);
  avisarTeste();
}

/** 1.0: testar outro evento (começa do zero nele, no primeiro dia). */
export function escolherEventoNoTeste(id: string): void {
  const ev = EVENTO_POR_ID.get(id);
  if (ev === undefined) return;
  const atual = e();
  estado = { ...novo(ev.inicio, id, atual.moedas), tem: atual.tem, visual: atual.visual, missoes: atual.missoes };
  avisarTeste();
}

export const moedasDoTeste = (): MoedasDoTeste => e().moedas;

export function escolherMoedasNoTeste(m: MoedasDoTeste): void {
  e().moedas = m;
  avisarTeste();
}

/** O saldo que as telas mostram no teste. */
export const saldoDoTeste = (): number => (e().moedas === 'zero' ? 0 : Number.POSITIVE_INFINITY);

/* -------------------------------- o dia do evento -------------------------------- */

export function diaDoTeste(): DiaDoTeste {
  return e().dia;
}

export function escolherDia(dia: DiaDoTeste): void {
  e().dia = dia;
  // Outro dia: as partidas de hoje (os tetos) recomeçam.
  e().evento.bonusHoje = { pega: 0, corrida: 0, salto: 0 };
  e().evento.flocosHoje = 0;
  // As missões que liberaram nesse dia e já estavam completas pagam.
  const ev = eventoDoTeste();
  if (ev !== null) pagarMissoesAqui(ev);
  avisarTeste();
}

/** "Agora", para o evento: o meio-dia do dia escolhido (antes = 3 dias antes; acabou = 2 dias depois). */
export function agoraDoTeste(): number {
  const ev = eventoDoTeste();
  const dia = e().dia;
  if (ev === null) return Date.now();
  if (dia === 'antes') return Math.min(Date.now(), comecoDe(ev) - 3 * 86_400_000 + 9 * 3_600_000);
  if (dia === 'fim') return Date.parse(`${ev.fim}T15:00:00Z`) + 2 * 86_400_000;
  return Date.parse(`${dia}T15:00:00Z`);
}

/* --------------------------------- moedas e itens --------------------------------- */

export const temNoTeste = (id: string): boolean => e().tem.has(id);
export const itensDoTeste = (): ReadonlySet<string> => e().tem;
export const visualDoTeste = (): Visual => e().visual;

export function pegarNoTeste(id: string): void {
  const c = COSMETICO_POR_ID.get(id);
  if (c === undefined) throw new Error('Esse item não existe.');
  if (c.como.tipo === 'flocos' && !e().tem.has(id)) {
    const meu = e().evento;
    if (meu.flocos - meu.gastos < c.como.preco) throw new Error(`Faltam ${c.como.preco - (meu.flocos - meu.gastos)} flocos.`);
    meu.gastos += c.como.preco;
  }
  e().tem.add(id);
  avisarTeste();
}

export function usarNoTeste(visual: Visual): void {
  e().visual = visual;
  avisarTeste();
}

/* ----------------------------------- o evento ----------------------------------- */

export function meuEventoNoTeste(): MeuEvento {
  return e().evento;
}

export const lembreteNoTeste = (): boolean => e().lembrete;
export function mudarLembreteNoTeste(quer: boolean): void {
  e().lembrete = quer;
  avisarTeste();
}

/** A insígnia de um prêmio (o contador e o nível → a insígnia). */
function insigniaDo(p: Premio): Insignia | undefined {
  return p.insignia === undefined ? undefined : INSIGNIAS.find((i) => i.conta === p.insignia!.conta && i.alvo === p.insignia!.nivel);
}

/** As insígnias que o teste "deu" (a tela mostra o aviso). */
let aoGanharInsignia: (ins: Insignia) => void = () => undefined;
export function quandoGanharInsigniaNoTeste(f: (ins: Insignia) => void): void {
  aoGanharInsignia = f;
}

function darPremio(p: Premio): void {
  const ev = e().evento;
  if (p.cosmetico !== undefined && COSMETICO_POR_ID.has(p.cosmetico)) e().tem.add(p.cosmetico);
  if ((p.flocos ?? 0) > 0) ev.flocos += p.flocos!;
  const ins = insigniaDo(p);
  if (ins !== undefined) aoGanharInsignia(ins);
}

/** Resgata um degrau da trilha (os flocos liberam; a pessoa clica) — a mesma regra do carteiro. */
export function resgatarNoTeste(ev: Evento, i: number): Premio {
  const degrau = ev.trilha[i];
  if (degrau === undefined) throw new Error('Esse prêmio não existe.');
  const meu = e().evento;
  if (meu.flocos < degrau.flocos) throw new Error(`Faltam ${degrau.flocos - meu.flocos} flocos para esse prêmio.`);
  if (meu.trilha.has(`t${i}`)) throw new Error('Esse você já pegou.');
  meu.trilha.add(`t${i}`);
  darPremio({ ...degrau.premio, flocos: 0 });
  pagarMissoesAqui(ev);
  avisarTeste();
  return degrau.premio;
}

/** As missões do evento JÁ LIBERADAS (pelo dia do teste) que completaram e ainda não foram pagas. */
function pagarMissoesAqui(ev: Evento): string[] {
  const meu = e().evento;
  const pagas: string[] = [];
  const dia = e().dia;
  for (const m of ev.missoes) {
    if (dia === 'antes' || !missaoLiberada(m, dia === 'fim' ? ev.fim : dia)) continue;
    if (meu.pegas.has(m.id) || contadorDoEvento(meu, m.conta) < m.alvo) continue;
    meu.pegas.add(m.id);
    darPremio(m.premio);
    pagas.push(m.id);
  }
  return pagas;
}


/** Abriu a tela do evento (ou mudou algo): paga as liberadas completas. */
export function pagarNoTeste(ev: Evento): void {
  if (pagarMissoesAqui(ev).length > 0) avisarTeste();
}

export function abrirCaixaNoTeste(ev: Evento, dia: string): Premio {
  const caixa = caixasDo(ev).find((c) => c.dia === dia);
  if (caixa === undefined) throw new Error('Essa caixinha não existe.');
  const escolhido = e().dia;
  if (escolhido === 'antes' || (escolhido !== 'fim' && dia > escolhido)) throw new Error('Ainda não chegou o dia dessa caixinha.');
  const chave = chaveDaCaixa(dia);
  if (e().evento.caixas.has(chave)) throw new Error('Essa você já abriu.');
  e().evento.caixas.add(chave);
  e().evento.missoes['caixas'] = (e().evento.missoes['caixas'] ?? 0) + 1;
  darPremio(caixa.premio);
  pagarMissoesAqui(ev);
  avisarTeste();
  return caixa.premio;
}

export function flocosNoTeste(n: number): void {
  e().evento.flocos += n;
  const ev = eventoDoTeste();
  if (ev !== null) pagarMissoesAqui(ev);
  avisarTeste();
}

export function comecarPartidaNoTeste(jogo: JogoDoEvento): string {
  // O modo sem fim só para quem já zerou o jogo (igual ao carteiro).
  const base = baseDoJogo(jogo);
  if (ehSemFim(jogo) && e().evento.recordes[base] < PARA_ZERAR[base]) throw new Error(base === 'salto' ? 'Chegue na Vila primeiro.' : 'Zere o jogo primeiro.');
  const id = Math.random().toString(36).slice(2, 12);
  e().evento.partida = { id, jogo, em: Date.now() };
  return id;
}

/** O fim (ou o parcial) de uma partida — a mesma conta do carteiro. */
export function mandarPartidaNoTeste(ev: Evento, jogo: JogoDoEvento, partida: string, pontos: number, segundos: number, parcial: boolean, presentes = 0, bonusDoJogo = 0): ResultadoDaPartida {
  const meu = e().evento;
  const aberta = meu.partida;
  if (aberta === null || aberta.id !== partida || aberta.jogo !== jogo) throw new Error('Essa partida não começou aqui. Jogue de novo.');
  const passou = (Date.now() - aberta.em) / 1000;
  if (segundos > passou + 5 || pontos > maximoPossivel(jogo, passou + 2)) {
    meu.partida = null;
    avisarTeste();
    throw new Error('Essa pontuação não bate com o tempo de jogo, então não valeu.');
  }
  const emMetros = JOGOS_EM_METROS.includes(jogo);
  const pegou = emMetros ? Math.max(0, Math.min(Math.floor(presentes), presentesPossiveis(pontos))) : 0;
  const antes = meu.recordes[jogo];
  const novoRecorde = bateuRecorde(jogo, pontos, pegou, antes, meu.recordes.presentes[jogo] ?? 0);
  if (novoRecorde) {
    meu.recordes[jogo] = pontos;
    if (emMetros) meu.recordes.presentes[jogo] = pegou;
  }
  let moedas = 0;
  let flocos = 0;
  let bonus = 0;
  const base = baseDoJogo(jogo);
  if (!parcial) {
    // Só a melhor partida do dia de cada jogo paga (melhorou: paga a diferença).
    const g = ganhosDaPartida(jogo, pontos, antes, novoRecorde, pegou, bonusDoJogo);
    bonus = g.moedas;
    moedas = Math.max(0, bonus - meu.bonusHoje[base]);
    meu.bonusHoje[base] = Math.max(meu.bonusHoje[base], bonus);
    flocos = Math.max(0, Math.min(g.flocos, ev.tetoFlocosDosJogos - meu.flocosHoje));
    meu.flocosHoje += flocos;
    meu.flocos += flocos;
    meu.partida = null;
    const qual = contaDoJogo(jogo);
    const somar = emMetros ? pegou : pontos;
    meu.missoes[`partidas${qual}`] = (meu.missoes[`partidas${qual}`] ?? 0) + 1;
    if (somar > 0) meu.missoes[`presentes${qual}`] = (meu.missoes[`presentes${qual}`] ?? 0) + somar;
  }
  const missoes = pagarMissoesAqui(ev);
  avisarTeste();
  return { recorde: Math.max(pontos, antes), novo: novoRecorde, moedas, flocos, bonus, melhorHoje: meu.bonusHoje[base], flocosTotal: meu.flocos, missoes };
}

/** Completa uma missão do evento (o painel de teste). */
export function completarMissaoDoEventoNoTeste(ev: Evento, id: string): void {
  const m = ev.missoes.find((x) => x.id === id);
  if (m === undefined) return;
  const meu = e().evento;
  if (m.conta.startsWith('recordes.')) {
    const jogo = m.conta.slice(9) as JogoDoEvento;
    meu.recordes[jogo] = Math.max(meu.recordes[jogo], m.alvo);
  } else {
    meu.missoes[m.conta] = Math.max(meu.missoes[m.conta] ?? 0, m.alvo);
  }
  pagarMissoesAqui(ev);
  avisarTeste();
}

/* ----------------------------------- as missões ----------------------------------- */

export const missoesNoTeste = (): ProgressoDasMissoes => e().missoes;

export function completarMissaoNoTeste(m: Missao): void {
  const p = e().missoes;
  const semanal = m.tipo === 'semanal' || m.semanal === true;
  const n = semanal ? p.semana : p.dia;
  n[m.conta] = Math.max(n[m.conta] ?? 0, m.alvo);
  (semanal ? p.pegoSemana : p.pegoDia).add(m.id);
  avisarTeste();
}

/** Ao sair do teste a página recarrega; isto só limpa a memória se alguém chamar. */
aoMudarTeste(() => {
  if (!emTeste()) estado = null;
});
