/**
 * 0.15.5 EVENTOS SAZONAIS — o lado do carteiro (o catálogo é src/lib/eventos.ts).
 *
 *   POST /eventos { acao: 'abrir', dia }        abre a caixinha de um dia (que já chegou)
 *   POST /eventos { acao: 'pontos', pontos }    uma partida do mini-jogo (guarda o recorde)
 *   POST /eventos { acao: 'resgatar', missao }  pega o prêmio de uma missão completa
 *   POST /eventos { acao: 'final' }             todas resgatadas: a insígnia do evento
 *
 * As missões contam sozinhas, junto das insígnias (mensagem com a frase,
 * reação com os emojis do evento, minutos de chamada). Tudo em
 * `eventos/{uid}_{evento}`; cada prêmio é dado uma vez só (marcasDeConquista).
 */

import { COSMETICO_POR_ID } from '../../src/lib/cosmeticos';
import { caixasDo, chaveDaCaixa, diaDeBrasilia, eventoAtivo } from '../../src/lib/eventos';
import type { Evento, Premio } from '../../src/lib/eventos';
import { json, ler, quemChamou } from './index';
import type { Env } from './index';
import { contarPara, gravarTudo } from './insignias';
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

/** O progresso de uma missão (junto da escrita das insígnias). null = sem evento no ar. */
export function progressoDoEvento(env: EnvEventos, uid: string, somar: Record<string, number>): Escrita | null {
  const e = ativo(env);
  if (e === null) return null;
  const limpos: Record<string, number> = {};
  for (const [k, v] of Object.entries(somar)) if (v > 0) limpos[`missoes.${k}`] = v;
  if (Object.keys(limpos).length === 0) return null;
  return { caminho: caminho(uid, e), somar: limpos, definir: { uid, evento: e.id } };
}

/** O que uma mensagem conta no evento. */
export function eventoDaMensagem(env: EnvEventos, uid: string, corpo: string): Escrita | null {
  const e = ativo(env);
  if (e === null || !e.frase.test(corpo)) return null;
  return progressoDoEvento(env, uid, { felizNatal: 1 });
}

/** O que uma reação conta no evento. */
export function eventoDaReacao(env: EnvEventos, uid: string, emoji: string): Escrita | null {
  const e = ativo(env);
  if (e === null || !e.emojis.includes(emoji)) return null;
  return progressoDoEvento(env, uid, { reacoesNatal: 1 });
}

/** Os minutos de chamada no evento. */
export function eventoDaVoz(env: EnvEventos, uid: string, minutos: number): Escrita | null {
  return progressoDoEvento(env, uid, { minutosCall: minutos });
}

/** As escritas de um prêmio (moedas e/ou cosmético). */
function escritasDoPremio(uid: string, p: Premio, motivo: string): Escrita[] {
  const escritas: Escrita[] = [];
  if ((p.moedas ?? 0) > 0) escritas.push(escritaDeMoedas(uid, p.moedas!, motivo));
  if (p.cosmetico !== undefined && COSMETICO_POR_ID.has(p.cosmetico)) {
    escritas.push({ caminho: `cosmeticos/${uid}`, definir: { [`tem.${p.cosmetico}`]: new Date().toISOString() } });
  }
  return escritas;
}

const marca = (chave: string): Escrita => ({ caminho: `marcasDeConquista/${chave}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true });

/** Uma partida por 15 s por pessoa (o jogo dura 30). */
const ultimaPartida = new Map<string, number>();

async function acao(env: Env & EnvEventos, uid: string, corpo: Dados): Promise<Response> {
  const e = ativo(env);
  if (e === null) return json({ erro: 'Nenhum evento no ar agora.' }, 404);
  const doc = (await ler(env, caminho(uid, e))) ?? {};
  const base: Dados = { uid, evento: e.id };

  if (corpo['acao'] === 'abrir') {
    const dia = String(corpo['dia'] ?? '');
    const caixa = caixasDo(e).find((c) => c.dia === dia);
    if (caixa === undefined) return json({ erro: 'Essa caixinha não existe.' }, 404);
    if (env.EVENTO_TESTE === undefined && dia > diaDeBrasilia()) return json({ erro: 'Ainda não chegou o dia dessa caixinha.' }, 403);
    const chave = chaveDaCaixa(dia);
    const ok = await gravarTudo(env, [
      marca(`evt_${uid}_${e.id}_${chave}`),
      { caminho: caminho(uid, e), definir: { ...base, [`caixas.${chave}`]: new Date().toISOString() } },
      ...escritasDoPremio(uid, caixa.premio, `${e.nome}: caixinha do dia ${dia.slice(8)}`),
    ]);
    return ok ? json({ ok: true, premio: caixa.premio }) : json({ erro: 'Essa você já abriu.' }, 409);
  }

  if (corpo['acao'] === 'pontos') {
    const pontos = Math.floor(Number(corpo['pontos']));
    if (!Number.isFinite(pontos) || pontos < 0 || pontos > e.jogo.maxPontos) return json({ erro: 'pontos' }, 400);
    const agora = Date.now();
    if (agora - (ultimaPartida.get(uid) ?? 0) < 15_000) return json({ erro: 'Calma: uma partida de cada vez.' }, 429);
    ultimaPartida.set(uid, agora);
    const recorde = Number(doc['recorde'] ?? 0);
    const definir: Dados = { ...base, ultimaPartida: new Date().toISOString() };
    if (pontos > recorde) definir['recorde'] = pontos;
    await gravarTudo(env, [{ caminho: caminho(uid, e), definir, somar: { partidas: 1 } }]);
    return json({ ok: true, recorde: Math.max(pontos, recorde), novo: pontos > recorde });
  }

  if (corpo['acao'] === 'resgatar') {
    const m = e.missoes.find((x) => x.id === corpo['missao']);
    if (m === undefined) return json({ erro: 'Essa missão não existe.' }, 404);
    const feito = m.conta === 'recorde' ? Number(doc['recorde'] ?? 0) : Number(((doc['missoes'] ?? {}) as Dados)[m.conta] ?? 0);
    if (feito < m.alvo) return json({ erro: `Falta: ${feito} de ${m.alvo}.` }, 403);
    const ok = await gravarTudo(env, [
      marca(`evt_${uid}_${e.id}_m_${m.id}`),
      { caminho: caminho(uid, e), definir: { ...base, [`resgatou.${m.id}`]: new Date().toISOString() } },
      ...escritasDoPremio(uid, m.premio, `${e.nome}: ${m.nome}`),
    ]);
    return ok ? json({ ok: true, premio: m.premio }) : json({ erro: 'Essa você já pegou.' }, 409);
  }

  if (corpo['acao'] === 'final') {
    const resgatou = (doc['resgatou'] ?? {}) as Dados;
    if (!e.missoes.every((m) => resgatou[m.id] !== undefined)) return json({ erro: 'Complete e pegue todas as missões antes.' }, 403);
    const extras = [
      marca(`evt_${uid}_${e.id}_final`),
      { caminho: caminho(uid, e), definir: { ...base, completou: new Date().toISOString() } },
      ...escritasDoPremio(uid, e.premioFinal, `${e.nome}: completou o evento`),
    ];
    const novas = await contarPara(env, uid, { maximo: { [`evt_${e.id}`]: 1 } }, undefined, extras);
    return novas === null ? json({ erro: 'Você já completou.' }, 409) : json({ ok: true, novas });
  }

  return json({ erro: 'pedido errado' }, 400);
}

export async function rotaEventos(req: Request, env: Env & EnvEventos): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const corpo = (await req.json().catch(() => null)) as Dados | null;
  if (corpo === null) return json({ erro: 'pedido errado' }, 400);
  return acao(env, uid, corpo);
}
