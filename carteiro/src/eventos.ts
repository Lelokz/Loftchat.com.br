/**
 * EVENTOS SAZONAIS — o lado do carteiro (o catálogo é src/lib/eventos.ts).
 * 0.19.5: o Natal refeito (flocos, trilha, 2 mini-jogos, recorde conferido).
 *
 *   POST /eventos { acao: 'resgatar', degrau }          pega um prêmio da trilha (os flocos liberam; a pessoa clica)
 *   POST /eventos { acao: 'abrir', dia }                abre a caixinha de um dia (que já chegou)
 *   POST /eventos { acao: 'comecar', jogo }             vai começar uma partida (o carteiro marca a hora)
 *   POST /eventos { acao: 'partida', jogo, partida, pontos, segundos, parcial?, presentes? }
 *                                                       o resultado (parcial = a Corrida chegou a 500 e continua;
 *                                                       no Rumo à Vila os pontos são os metros e `presentes` desempata)
 *   POST /eventos { acao: 'lembrar' | 'esquecer' }      "me avise quando começar" (antes do evento)
 *   POST /eventos { acao: 'lancar' | 'tirar', evento }  SÓ O CRIADOR: lança o evento (ou tira do ar)
 *
 * 0.19.5 O EVENTO SÓ COMEÇA QUANDO O CRIADOR LANÇA: a data marcada não basta;
 * vale `config/eventos.{id}.lancadoEm` (o app lê o mesmo documento). Quem
 * pediu "me avise" é avisado quando ele de fato começar (o cron de toda hora
 * confere; e na hora do lançamento, se já for o dia).
 *
 * As missões do evento contam sozinhas, junto das insígnias (mensagem com a
 * frase, reação com os emojis do evento, minutos de chamada, recordes), e
 * PAGAM sozinhas ao completar. Os flocos LIBERAM os degraus da trilha; o prêmio vem quando a pessoa resgata. Tudo em
 * `eventos/{uid}_{evento}`; cada prêmio é dado uma vez só (marcasDeConquista).
 *
 * O RECORDE É CONFERIDO: a partida começa no carteiro ('comecar'); no fim,
 * pontuação maior que o possível para o tempo que passou não vale.
 */

import { COSMETICO_POR_ID } from '../../src/lib/cosmeticos';
import { baseDoJogo, bateuRecorde, caixasDo, chaveDaCaixa, contadorDoEvento, contaDoJogo, diaDeBrasilia, diaNoEvento, ehSemFim, eventoLigado, EVENTOS, ganhosDaPartida, JOGOS_EM_METROS, maximoPossivel, missaoLiberada, nomeDoJogo, PARA_ZERAR, presentesPossiveis } from '../../src/lib/eventos';
import type { Evento, JogoDoEvento, LancamentoDoEvento, Premio } from '../../src/lib/eventos';
import { avisarPessoa, json, ler, quemChamou } from './index';
import { criadorDe } from './especiais';
import type { Env } from './index';
import { consultar, contarPara, gravarTudo } from './insignias';
import type { Escrita } from './insignias';
import { escritaDeMoedas } from './moedas';

type Dados = Record<string, unknown>;

export interface EnvEventos {
  /** Só nos testes: qualquer evento está no ar e qualquer caixinha abre. */
  EVENTO_TESTE?: string;
}

/** O evento das datas (lançado ou não): o que está nos dias, senão o próximo. */
export function eventoDasDatas(ms = Date.now()): Evento | null {
  const hoje = diaDeBrasilia(ms);
  return EVENTOS.filter((e) => hoje <= e.fim).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] ?? null;
}

/** Nas datas (sem olhar `config/eventos`): só para os testes e o aviso forçado. */
function nasDatas(env: EnvEventos): Evento | null {
  const e = eventoDasDatas();
  if (e === null) return null;
  if (env.EVENTO_TESTE !== undefined) return e;
  const hoje = diaDeBrasilia();
  return hoje >= e.inicio && hoje <= e.fim ? e : null;
}

/** O que o criador lançou: `config/eventos` → { id: lancadoEm }. */
let guardado: { em: number; mapa: Map<string, LancamentoDoEvento> } | null = null;

export async function lancamentos(env: Env): Promise<Map<string, LancamentoDoEvento>> {
  // Guardado por 1 min (durante o evento, toda mensagem pergunta): lançar/tirar limpa.
  if (guardado !== null && Date.now() - guardado.em < 60_000) return guardado.mapa;
  const d = (await ler(env, 'config/eventos')) ?? {};
  const mapa = new Map<string, LancamentoDoEvento>();
  for (const [id, v] of Object.entries(d)) {
    if (typeof v === 'object' && v !== null) mapa.set(id, v as LancamentoDoEvento);
  }
  guardado = { em: Date.now(), mapa };
  return mapa;
}

/** O evento no ar: liga sozinho no primeiro dia, ou antes se o criador adiantou (0.20). */
export async function ativo(env: Env & EnvEventos): Promise<Evento | null> {
  const e = eventoDasDatas();
  if (e === null || env.EVENTO_TESTE !== undefined) return e;
  return eventoLigado(e, (await lancamentos(env)).get(e.id), diaDeBrasilia()) ? e : null;
}

const caminho = (uid: string, e: Evento): string => `eventos/${uid}_${e.id}`;
const marca = (chave: string): Escrita => ({ caminho: `marcasDeConquista/${chave}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true });

/** As escritas de um prêmio (moedas, cosmético e flocos; a insígnia vai à parte). */
function escritasDoPremio(uid: string, e: Evento, p: Premio, motivo: string): Escrita[] {
  const escritas: Escrita[] = [];
  if ((p.moedas ?? 0) > 0) escritas.push(escritaDeMoedas(uid, p.moedas!, motivo));
  if (p.cosmetico !== undefined && COSMETICO_POR_ID.has(p.cosmetico)) {
    escritas.push({ caminho: `cosmeticos/${uid}`, definir: { [`tem.${p.cosmetico}`]: new Date().toISOString() } });
  }
  if ((p.flocos ?? 0) > 0) escritas.push({ caminho: caminho(uid, e), definir: { uid, evento: e.id }, somar: { flocos: p.flocos! } });
  return escritas;
}

async function darInsignia(env: Env, uid: string, p: Premio): Promise<string[]> {
  if (p.insignia === undefined) return [];
  return (await contarPara(env, uid, { maximo: { [p.insignia.conta]: p.insignia.nivel } })) ?? [];
}

/**
 * RESGATA um degrau da trilha (29/11: o prêmio não vem mais sozinho — os
 * flocos LIBERAM o degrau e a pessoa clica para pegar). Só com flocos
 * suficientes e uma vez só (a marca garante, mesmo com dois cliques juntos).
 */
async function resgatarDegrau(env: Env, uid: string, e: Evento, i: number): Promise<Response> {
  const degrau = e.trilha[i];
  if (degrau === undefined) return json({ erro: 'Esse prêmio não existe.' }, 404);
  const doc = (await ler(env, caminho(uid, e))) ?? {};
  const flocos = Number(doc['flocos'] ?? 0);
  if (flocos < degrau.flocos) return json({ erro: `Faltam ${degrau.flocos - flocos} flocos para esse prêmio.` }, 403);
  const ok = await gravarTudo(env, [
    marca(`evt_${uid}_${e.id}_t${i}`),
    { caminho: caminho(uid, e), definir: { uid, evento: e.id, [`trilha.t${i}`]: new Date().toISOString() } },
    ...escritasDoPremio(uid, e, { ...degrau.premio, flocos: 0 }, `${e.nome}: ${degrau.nome}`),
  ]);
  if (!ok) return json({ erro: 'Esse você já pegou.' }, 409);
  await darInsignia(env, uid, degrau.premio);
  await pagarTudo(env, uid, e);
  return json({ ok: true, premio: degrau.premio });
}

/** Paga as missões do evento que acabaram de completar (de `antes` para `depois`). */
/**
 * Paga TODAS as missões do evento já LIBERADAS (pelo dia) que completaram e
 * ainda não foram pagas. Lê o documento na hora (depois das somas): várias
 * coisas chegando juntas somam cada uma a sua e quem ler por último paga.
 * Uma vez só por missão (a marca garante).
 */
async function pagarTudo(env: Env & EnvEventos, uid: string, e: Evento): Promise<string[]> {
  const doc = ((await ler(env, caminho(uid, e))) ?? {}) as Dados;
  const jaPagas = (doc['pegas'] ?? {}) as Dados;
  const hoje = diaNoEvento(e);
  const pagas: string[] = [];
  for (const m of e.missoes) {
    if (jaPagas[m.id] !== undefined || !missaoLiberada(m, hoje, env.EVENTO_TESTE !== undefined)) continue;
    if (contadorDoEvento(doc as never, m.conta) < m.alvo) continue;
    const ok = await gravarTudo(env, [
      marca(`evt_${uid}_${e.id}_m_${m.id}`),
      { caminho: caminho(uid, e), definir: { uid, evento: e.id, [`pegas.${m.id}`]: new Date().toISOString() } },
      ...escritasDoPremio(uid, e, m.premio, `${e.nome}: ${m.nome}`),
    ]);
    if (!ok) continue;
    await darInsignia(env, uid, m.premio);
    pagas.push(m.id);
  }
  return pagas;
}

/**
 * Soma nos contadores das missões do evento (mensagem com a frase, reação,
 * minutos de chamada) e paga a missão que completar. Sem evento no ar: nada.
 */
export async function contarNoEvento(env: Env & EnvEventos, uid: string, somar: Record<string, number>): Promise<void> {
  const e = await ativo(env);
  if (e === null) return;
  const limpos = Object.fromEntries(Object.entries(somar).filter(([, v]) => v > 0));
  if (Object.keys(limpos).length === 0) return;
  await gravarTudo(env, [
    {
      caminho: caminho(uid, e),
      definir: { uid, evento: e.id },
      somar: Object.fromEntries(Object.entries(limpos).map(([k, v]) => [`missoes.${k}`, v])),
    },
  ]);
  // Lê DEPOIS de somar: várias mensagens chegando juntas somam cada uma a sua, e
  // a última a ler vê o total (ler antes deixava a missão sem pagar).
  await pagarTudo(env, uid, e);
}

/** O que uma mensagem conta no evento ("feliz natal"). */
export function somaDaMensagem(env: EnvEventos, corpo: string): Record<string, number> | null {
  const e = eventoDasDatas();
  return e !== null && e.frase.test(corpo) ? { felizNatal: 1 } : null;
}

/** O que uma reação conta no evento. */
export function somaDaReacao(env: EnvEventos, emoji: string): Record<string, number> | null {
  const e = eventoDasDatas();
  return e !== null && e.emojis.includes(emoji) ? { reacoesNatal: 1 } : null;
}

/* ------------------------------- as ações ------------------------------- */

const JOGOS: JogoDoEvento[] = ['pega', 'corrida', 'salto', 'semfim', 'pegasemfim', 'corridasemfim'];

async function partida(env: Env & EnvEventos, uid: string, e: Evento, doc: Dados, corpo: Dados): Promise<Response> {
  const jogo = corpo['jogo'] as JogoDoEvento;
  if (!JOGOS.includes(jogo)) return json({ erro: 'jogo' }, 400);
  const aberta = (doc['partida'] ?? {}) as Dados;
  if (aberta['id'] !== corpo['partida'] || aberta['jogo'] !== jogo) return json({ erro: 'Essa partida não começou aqui. Jogue de novo.' }, 409);
  const pontos = Math.floor(Number(corpo['pontos']));
  const segundos = Math.floor(Number(corpo['segundos']));
  const passou = (Date.now() - Number(aberta['em'] ?? Date.now())) / 1000;
  if (!Number.isFinite(pontos) || pontos < 0 || !Number.isFinite(segundos) || segundos < 0) return json({ erro: 'pontos' }, 400);
  // A conferência: o tempo de jogo não pode ser maior que o tempo que passou, nem os pontos maiores que o possível.
  if (segundos > passou + 5 || pontos > maximoPossivel(jogo, passou + 2)) {
    await gravarTudo(env, [{ caminho: caminho(uid, e), definir: { uid, evento: e.id, partida: {} } }]);
    return json({ erro: 'Essa pontuação não bate com o tempo de jogo, então não valeu.' }, 422);
  }

  const recordes = (doc['recordes'] ?? {}) as Dados;
  const recordeAntes = Number(recordes[jogo] ?? 0);
  // Rumo à Vila: os pontos são os metros; os presentes (com teto do que o caminho tem) desempatam.
  const emMetros = JOGOS_EM_METROS.includes(jogo);
  const presentes = emMetros ? Math.max(0, Math.min(Math.floor(Number(corpo['presentes'] ?? 0)) || 0, presentesPossiveis(pontos))) : 0;
  const presentesAntes = Number(((doc['recordesP'] ?? {}) as Dados)[jogo] ?? 0);
  const recordeNovo = bateuRecorde(jogo, pontos, presentes, recordeAntes, presentesAntes);
  const parcial = corpo['parcial'] === true;
  const definir: Dados = { uid, evento: e.id, ultimaPartida: new Date().toISOString() };
  if (recordeNovo) {
    definir[`recordes.${jogo}`] = pontos;
    if (emMetros) definir[`recordesP.${jogo}`] = presentes;
  }

  let moedas = 0;
  let flocos = 0;
  let bonus = 0;
  const hoje = diaDeBrasilia();
  const doDia = (doc['hoje'] ?? {}) as Dados;
  const deHoje = doDia['dia'] === hoje;
  const jaMoedas = deHoje ? Number(doDia['moedas'] ?? 0) : 0;
  const jaFlocos = deHoje ? Number(doDia['flocos'] ?? 0) : 0;
  // 30/11: só a MELHOR partida do dia de cada jogo paga moedas (melhorou: paga a diferença).
  const base = baseDoJogo(jogo);
  const bonusDeHoje = { pega: 0, corrida: 0, salto: 0, ...(deHoje ? ((doDia['bonus'] ?? {}) as Record<string, number>) : {}) };
  const jaBonus = Number(bonusDeHoje[base] ?? 0);
  const escritas: Escrita[] = [];
  if (!parcial) {
    const g = ganhosDaPartida(jogo, pontos, recordeAntes, recordeNovo, presentes, Number(corpo['bonus'] ?? 0) || 0);
    bonus = g.moedas;
    moedas = Math.max(0, bonus - jaBonus);
    flocos = Math.max(0, Math.min(g.flocos, e.tetoFlocosDosJogos - jaFlocos));
    definir['partida'] = {};
    definir['hoje'] = { dia: hoje, moedas: jaMoedas + moedas, flocos: jaFlocos + flocos, bonus: { ...bonusDeHoje, [base]: Math.max(jaBonus, bonus) } };
    if (moedas > 0) escritas.push(escritaDeMoedas(uid, moedas, `${e.nome}: ${nomeDoJogo(jogo)}`));
  }
  const conta = contaDoJogo(jogo);
  const somados = emMetros ? presentes : pontos;
  await gravarTudo(env, [
    {
      caminho: caminho(uid, e),
      definir,
      somar: { ...(parcial ? {} : { partidas: 1, [`missoes.partidas${conta}`]: 1, ...(somados > 0 ? { [`missoes.presentes${conta}`]: somados } : {}) }), ...(flocos > 0 ? { flocos } : {}) },
    },
    ...escritas,
  ]);
  const pagas = await pagarTudo(env, uid, e);
  return json({
    ok: true,
    recorde: Math.max(pontos, recordeAntes),
    novo: recordeNovo,
    moedas,
    flocos,
    bonus,
    melhorHoje: Math.max(jaBonus, bonus),
    flocosTotal: Number(doc['flocos'] ?? 0) + flocos + pagas.reduce((s, id) => s + (e.missoes.find((m) => m.id === id)?.premio.flocos ?? 0), 0),
    missoes: pagas,
  });
}

async function acao(env: Env & EnvEventos, uid: string, corpo: Dados): Promise<Response> {
  // O criador lança (ou tira do ar).
  if (corpo['acao'] === 'lancar' || corpo['acao'] === 'tirar') return lancar(env, uid, corpo);

  // Antes do evento: só o "me avise".
  if (corpo['acao'] === 'lembrar' || corpo['acao'] === 'esquecer') {
    const e = eventoDasDatas();
    if (e === null || (env.EVENTO_TESTE === undefined && (await ativo(env)) !== null)) return json({ erro: 'Não tem evento chegando.' }, 404);
    await gravarTudo(env, [{ caminho: `lembretes/${e.id}_${uid}`, definir: { uid, evento: e.id, quer: corpo['acao'] === 'lembrar', em: new Date().toISOString() } }]);
    return json({ ok: true });
  }

  const e = await ativo(env);
  if (e === null) return json({ erro: 'Nenhum evento no ar agora.' }, 404);
  const doc = (await ler(env, caminho(uid, e))) ?? {};
  const base: Dados = { uid, evento: e.id };

  // Abriu a tela do evento: paga as missões que liberaram hoje e já estavam completas.
  if (corpo['acao'] === 'ver') return json({ ok: true, missoes: await pagarTudo(env, uid, e) });

  if (corpo['acao'] === 'resgatar') return resgatarDegrau(env, uid, e, Number(corpo['degrau']));

  if (corpo['acao'] === 'abrir') {
    const dia = String(corpo['dia'] ?? '');
    const caixa = caixasDo(e).find((c) => c.dia === dia);
    if (caixa === undefined) return json({ erro: 'Essa caixinha não existe.' }, 404);
    if (env.EVENTO_TESTE === undefined && dia > diaNoEvento(e)) return json({ erro: 'Ainda não chegou o dia dessa caixinha.' }, 403);
    const chave = chaveDaCaixa(dia);
    const ok = await gravarTudo(env, [
      marca(`evt_${uid}_${e.id}_${chave}`),
      { caminho: caminho(uid, e), definir: { ...base, [`caixas.${chave}`]: new Date().toISOString() }, somar: { 'missoes.caixas': 1 } },
      ...escritasDoPremio(uid, e, caixa.premio, `${e.nome}: caixinha do dia ${dia.slice(8)}`),
    ]);
    if (!ok) return json({ erro: 'Essa você já abriu.' }, 409);
    await darInsignia(env, uid, caixa.premio);
    await pagarTudo(env, uid, e);
    return json({ ok: true, premio: caixa.premio });
  }

  if (corpo['acao'] === 'comecar') {
    const jogo = corpo['jogo'] as JogoDoEvento;
    if (!JOGOS.includes(jogo)) return json({ erro: 'jogo' }, 400);
    // O modo sem fim de cada jogo: só para quem já zerou o jogo.
    const b = baseDoJogo(jogo);
    if (ehSemFim(jogo) && Number(((doc['recordes'] ?? {}) as Dados)[b] ?? 0) < PARA_ZERAR[b]) return json({ erro: b === 'salto' ? 'Chegue na Vila primeiro.' : 'Zere o jogo primeiro.' }, 403);
    const id = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    await gravarTudo(env, [{ caminho: caminho(uid, e), definir: { ...base, partida: { id, jogo, em: Date.now() } } }]);
    return json({ ok: true, partida: id });
  }

  if (corpo['acao'] === 'partida') return partida(env, uid, e, doc, corpo);

  return json({ erro: 'pedido errado' }, 400);
}

export async function rotaEventos(req: Request, env: Env & EnvEventos): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const corpo = (await req.json().catch(() => null)) as Dados | null;
  if (corpo === null) return json({ erro: 'pedido errado' }, 400);
  return acao(env, uid, corpo);
}

/** SÓ O CRIADOR: lança o evento (ou tira do ar). Lançado no dia: avisa quem pediu na hora. */
async function lancar(env: Env & EnvEventos, uid: string, corpo: Dados): Promise<Response> {
  const eu = await ler(env, `users/${uid}`);
  if (String(eu?.['username'] ?? '').toLowerCase() !== criadorDe(env)) return json({ erro: 'Só o criador do Loft lança eventos.' }, 403);
  const e = EVENTOS.find((x) => x.id === corpo['evento']);
  if (e === undefined) return json({ erro: 'Esse evento não existe.' }, 404);
  const lancando = corpo['acao'] === 'lancar';
  guardado = null;
  await gravarTudo(env, [{ caminho: 'config/eventos', definir: { [e.id]: lancando ? { lancadoEm: new Date().toISOString(), adiantado: true, por: uid } : { lancadoEm: '', tiradoEm: new Date().toISOString(), por: uid } } }]);
  const avisos = lancando ? await avisarComecoDoEvento(env) : 0;
  return json({ ok: true, avisos });
}

/**
 * Quem pediu "me avise quando começar": avisa UMA vez, quando o evento de
 * fato está no ar (nas datas e lançado). Roda no cron de toda hora e no
 * lançamento; a marca `evt_aviso_{evento}_{uid}` impede aviso repetido.
 */
export async function avisarComecoDoEvento(env: Env & EnvEventos, forcar = false): Promise<number> {
  const e = forcar ? nasDatas(env) : await ativo(env);
  if (e === null) return 0;
  // Ligou sozinho: marca também o `lancadoEm`, que é o que o Loft 0.19.5 (sem atualizar) olha.
  if (!forcar && env.EVENTO_TESTE === undefined && ((await lancamentos(env)).get(e.id)?.lancadoEm ?? '') === '') {
    guardado = null;
    await gravarTudo(env, [{ caminho: 'config/eventos', definir: { [e.id]: { lancadoEm: new Date().toISOString(), por: 'data' } } }]);
  }
  const pedidos = await consultar(env, 'lembretes', [['evento', 'EQUAL', e.id]], ['uid', 'quer'], 500);
  let avisos = 0;
  for (const p of pedidos) {
    if (p.dados['quer'] !== true) continue;
    const uid = String(p.dados['uid'] ?? '');
    if (uid === '') continue;
    // Uma vez só por pessoa (o cron passa toda hora).
    if (!(await gravarTudo(env, [marca(`evt_aviso_${e.id}_${uid}`)]))) continue;
    await avisarPessoa(env, uid, {
      mensagem: `evento-${e.id}-${uid}`,
      de: 'Loftchat',
      onde: e.nome,
      texto: `${e.emoji} Começou o ${e.nome}! A primeira caixinha já está esperando você.`,
      conversa: '',
      abrir: 'eventos',
    }).catch(() => undefined);
    avisos++;
  }
  return avisos;
}
