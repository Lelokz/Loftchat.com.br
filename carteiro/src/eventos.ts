/**
 * EVENTOS SAZONAIS — o lado do carteiro (o catálogo é src/lib/eventos.ts).
 * 0.19.5: o Natal refeito (flocos, trilha, 2 mini-jogos, recorde conferido).
 *
 *   POST /eventos { acao: 'ver' }                       confere a trilha (prêmio que ficou para trás)
 *   POST /eventos { acao: 'abrir', dia }                abre a caixinha de um dia (que já chegou)
 *   POST /eventos { acao: 'comecar', jogo }             vai começar uma partida (o carteiro marca a hora)
 *   POST /eventos { acao: 'partida', jogo, partida, pontos, segundos, parcial? }
 *                                                       o resultado (parcial = a Corrida chegou a 500 e continua)
 *   POST /eventos { acao: 'lembrar' | 'esquecer' }      "me avise quando começar" (antes do evento)
 *
 * As missões do evento contam sozinhas, junto das insígnias (mensagem com a
 * frase, reação com os emojis do evento, minutos de chamada, recordes), e
 * PAGAM sozinhas ao completar. Os flocos liberam a trilha sozinhos. Tudo em
 * `eventos/{uid}_{evento}`; cada prêmio é dado uma vez só (marcasDeConquista).
 *
 * O RECORDE É CONFERIDO: a partida começa no carteiro ('comecar'); no fim,
 * pontuação maior que o possível para o tempo que passou não vale.
 */

import { COSMETICO_POR_ID } from '../../src/lib/cosmeticos';
import { caixasDo, chaveDaCaixa, contadorDoEvento, diaDeBrasilia, eventoAtivo, ganhosDaPartida, maximoPossivel, proximoEvento } from '../../src/lib/eventos';
import type { Evento, JogoDoEvento, Premio } from '../../src/lib/eventos';
import { avisarPessoa, json, ler, quemChamou } from './index';
import type { Env } from './index';
import { consultar, contarPara, gravarTudo } from './insignias';
import type { Escrita } from './insignias';
import { escritaDeMoedas } from './moedas';

type Dados = Record<string, unknown>;

export interface EnvEventos {
  /** Só nos testes: qualquer evento está no ar e qualquer caixinha abre. */
  EVENTO_TESTE?: string;
}

function ativo(env: EnvEventos): Evento | null {
  return eventoAtivo(Date.now(), env.EVENTO_TESTE !== undefined);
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
 * Dá os degraus da trilha que os flocos já alcançaram e ainda não foram
 * dados (cada um com a própria marca: dois pedidos ao mesmo tempo não dão
 * duas vezes). Devolve os índices dados agora.
 */
async function conferirTrilha(env: Env, uid: string, e: Evento): Promise<number[]> {
  const doc = (await ler(env, caminho(uid, e))) ?? {};
  const flocos = Number(doc['flocos'] ?? 0);
  const dados = (doc['trilha'] ?? {}) as Dados;
  const novos: number[] = [];
  for (const [i, degrau] of e.trilha.entries()) {
    if (degrau.flocos > flocos || dados[`t${i}`] !== undefined) continue;
    const ok = await gravarTudo(env, [
      marca(`evt_${uid}_${e.id}_t${i}`),
      { caminho: caminho(uid, e), definir: { uid, evento: e.id, [`trilha.t${i}`]: new Date().toISOString() } },
      ...escritasDoPremio(uid, e, { ...degrau.premio, flocos: 0 }, `${e.nome}: ${degrau.nome}`),
    ]);
    if (!ok) continue;
    await darInsignia(env, uid, degrau.premio);
    novos.push(i);
  }
  return novos;
}

/** Paga as missões do evento que acabaram de completar (de `antes` para `depois`). */
async function pagarMissoes(env: Env, uid: string, e: Evento, antes: Dados, depois: (conta: string) => number): Promise<string[]> {
  const pagas: string[] = [];
  const jaPagas = (antes['pegas'] ?? {}) as Dados;
  for (const m of e.missoes) {
    if (jaPagas[m.id] !== undefined) continue;
    if (depois(m.conta) < m.alvo) continue;
    const ok = await gravarTudo(env, [
      marca(`evt_${uid}_${e.id}_m_${m.id}`),
      { caminho: caminho(uid, e), definir: { uid, evento: e.id, [`pegas.${m.id}`]: new Date().toISOString() } },
      ...escritasDoPremio(uid, e, m.premio, `${e.nome}: ${m.nome}`),
    ]);
    if (!ok) continue;
    await darInsignia(env, uid, m.premio);
    pagas.push(m.id);
  }
  if (pagas.length > 0) await conferirTrilha(env, uid, e);
  return pagas;
}

/**
 * Soma nos contadores das missões do evento (mensagem com a frase, reação,
 * minutos de chamada) e paga a missão que completar. Sem evento no ar: nada.
 */
export async function contarNoEvento(env: Env & EnvEventos, uid: string, somar: Record<string, number>): Promise<void> {
  const e = ativo(env);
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
  const doc = (await ler(env, caminho(uid, e))) ?? {};
  await pagarMissoes(env, uid, e, doc, (conta) => contadorDoEvento(doc as never, conta));
}

/** O que uma mensagem conta no evento ("feliz natal"). */
export function somaDaMensagem(env: EnvEventos, corpo: string): Record<string, number> | null {
  const e = ativo(env);
  return e !== null && e.frase.test(corpo) ? { felizNatal: 1 } : null;
}

/** O que uma reação conta no evento. */
export function somaDaReacao(env: EnvEventos, emoji: string): Record<string, number> | null {
  const e = ativo(env);
  return e !== null && e.emojis.includes(emoji) ? { reacoesNatal: 1 } : null;
}

/* ------------------------------- as ações ------------------------------- */

const JOGOS: JogoDoEvento[] = ['pega', 'corrida'];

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
  const recordeNovo = pontos > recordeAntes;
  const parcial = corpo['parcial'] === true;
  const definir: Dados = { uid, evento: e.id, ultimaPartida: new Date().toISOString() };
  if (recordeNovo) definir[`recordes.${jogo}`] = pontos;

  let moedas = 0;
  let flocos = 0;
  const hoje = diaDeBrasilia();
  const doDia = (doc['hoje'] ?? {}) as Dados;
  const jaMoedas = doDia['dia'] === hoje ? Number(doDia['moedas'] ?? 0) : 0;
  const jaFlocos = doDia['dia'] === hoje ? Number(doDia['flocos'] ?? 0) : 0;
  const escritas: Escrita[] = [];
  if (!parcial) {
    const g = ganhosDaPartida(jogo, pontos, recordeAntes);
    moedas = Math.max(0, Math.min(g.moedas, e.tetoMoedasDosJogos - jaMoedas));
    flocos = Math.max(0, Math.min(g.flocos, e.tetoFlocosDosJogos - jaFlocos));
    definir['partida'] = {};
    definir['hoje'] = { dia: hoje, moedas: jaMoedas + moedas, flocos: jaFlocos + flocos };
    if (moedas > 0) escritas.push(escritaDeMoedas(uid, moedas, `${e.nome}: ${jogo === 'pega' ? 'Pega-presente' : 'Corrida do Trenó'}`));
  }
  await gravarTudo(env, [{ caminho: caminho(uid, e), definir, somar: { ...(parcial ? {} : { partidas: 1 }), ...(flocos > 0 ? { flocos } : {}) } }, ...escritas]);
  const pagas = recordeNovo ? await pagarMissoes(env, uid, e, doc, (conta) => (conta === `recordes.${jogo}` ? pontos : contadorDoEvento(doc as never, conta))) : [];
  const trilha = flocos > 0 ? await conferirTrilha(env, uid, e) : [];
  return json({
    ok: true,
    recorde: Math.max(pontos, recordeAntes),
    novo: recordeNovo,
    moedas,
    flocos,
    moedasHoje: jaMoedas + moedas,
    tetoMoedas: e.tetoMoedasDosJogos,
    flocosTotal: Number(doc['flocos'] ?? 0) + flocos + pagas.reduce((s, id) => s + (e.missoes.find((m) => m.id === id)?.premio.flocos ?? 0), 0),
    missoes: pagas,
    trilha,
  });
}

async function acao(env: Env & EnvEventos, uid: string, corpo: Dados): Promise<Response> {
  // Antes do evento: só o "me avise".
  if (corpo['acao'] === 'lembrar' || corpo['acao'] === 'esquecer') {
    const e = proximoEvento();
    if (e === null) return json({ erro: 'Não tem evento chegando.' }, 404);
    await gravarTudo(env, [{ caminho: `lembretes/${e.id}_${uid}`, definir: { uid, evento: e.id, quer: corpo['acao'] === 'lembrar', em: new Date().toISOString() } }]);
    return json({ ok: true });
  }

  const e = ativo(env);
  if (e === null) return json({ erro: 'Nenhum evento no ar agora.' }, 404);
  const doc = (await ler(env, caminho(uid, e))) ?? {};
  const base: Dados = { uid, evento: e.id };

  if (corpo['acao'] === 'ver') {
    return json({ ok: true, trilha: await conferirTrilha(env, uid, e) });
  }

  if (corpo['acao'] === 'abrir') {
    const dia = String(corpo['dia'] ?? '');
    const caixa = caixasDo(e).find((c) => c.dia === dia);
    if (caixa === undefined) return json({ erro: 'Essa caixinha não existe.' }, 404);
    if (env.EVENTO_TESTE === undefined && dia > diaDeBrasilia()) return json({ erro: 'Ainda não chegou o dia dessa caixinha.' }, 403);
    const chave = chaveDaCaixa(dia);
    const ok = await gravarTudo(env, [
      marca(`evt_${uid}_${e.id}_${chave}`),
      { caminho: caminho(uid, e), definir: { ...base, [`caixas.${chave}`]: new Date().toISOString() } },
      ...escritasDoPremio(uid, e, caixa.premio, `${e.nome}: caixinha do dia ${dia.slice(8)}`),
    ]);
    if (!ok) return json({ erro: 'Essa você já abriu.' }, 409);
    await darInsignia(env, uid, caixa.premio);
    const trilha = await conferirTrilha(env, uid, e);
    return json({ ok: true, premio: caixa.premio, trilha });
  }

  if (corpo['acao'] === 'comecar') {
    const jogo = corpo['jogo'] as JogoDoEvento;
    if (!JOGOS.includes(jogo)) return json({ erro: 'jogo' }, 400);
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

/** O cron das 9h no primeiro dia do evento: avisa quem pediu "me avise quando começar". */
export async function avisarComecoDoEvento(env: Env & EnvEventos, forcar = false): Promise<number> {
  const hoje = diaDeBrasilia();
  const e = forcar ? ativo(env) : (eventoAtivo() ?? null);
  if (e === null || (!forcar && e.inicio !== hoje)) return 0;
  const pedidos = await consultar(env, 'lembretes', [['evento', 'EQUAL', e.id]], ['uid', 'quer'], 500);
  let avisos = 0;
  for (const p of pedidos) {
    if (p.dados['quer'] !== true) continue;
    const uid = String(p.dados['uid'] ?? '');
    if (uid === '') continue;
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
