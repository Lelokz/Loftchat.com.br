/**
 * 0.15.0 MOEDAS E LOJINHA — quem dá, tira e vende é o CARTEIRO.
 *
 *   - `moedas/{uid}`: { saldo, ganho, ultimo: { q, motivo, em }, inicial }
 *     (a pessoa lê; ninguém escreve pelo app);
 *   - `cosmeticos/{uid}`: { tem: { <id>: quando } } (todo mundo lê; só o
 *     carteiro escreve). O que a pessoa USA mora em `users/{uid}.visual` e
 *     a regra confere que ela tem.
 *
 *   POST /loja { acao: 'comprar', item }  → compra com moedas (ou pega o de
 *                                            insígnia, de graça)
 *
 * Moeda nunca se compra com dinheiro e não passa de uma pessoa para outra.
 */

import { aVenda, COSMETICO_POR_ID, MOEDAS_POR_RARIDADE } from '../../src/lib/cosmeticos';
import { ativo } from './eventos';
import { diaDeHoje } from '../../src/lib/missoes';
import { POR_ID } from '../../src/lib/insignias';
import { firestore, json, lerCampos, quemChamou, raiz } from './index';
import type { Env } from './index';
import { gravarTudo } from './insignias';
import type { Escrita } from './insignias';

type Dados = Record<string, unknown>;

/** A escrita que dá (ou tira, com q negativo) moedas. */
export function escritaDeMoedas(uid: string, q: number, motivo: string, extra: Dados = {}): Escrita {
  return {
    caminho: `moedas/${uid}`,
    somar: q > 0 ? { saldo: q, ganho: q } : { saldo: q },
    definir: { ultimo: { q, motivo: motivo.slice(0, 80), em: new Date().toISOString() }, ...extra },
  };
}

/** As moedas das insígnias novas (uma escrita só para todas). */
export function moedasDasInsignias(uid: string, novas: string[]): Escrita | null {
  let total = 0;
  for (const id of novas) {
    const ins = POR_ID.get(id);
    if (ins !== undefined) total += MOEDAS_POR_RARIDADE[ins.raridade];
  }
  if (total <= 0) return null;
  const nome = novas.length === 1 ? (POR_ID.get(novas[0]!)?.nome ?? 'insígnia') : `${novas.length} insígnias`;
  return escritaDeMoedas(uid, total, `Insígnia: ${nome}`);
}

/**
 * Primeira vez que o carteiro vê a pessoa depois da 0.15.0: ela ganha as
 * moedas das insígnias que JÁ tinha (ninguém começa do zero).
 */
export function moedasIniciais(uid: string, temAntes: Iterable<string>, docDeMoedas: Dados | null): Escrita | null {
  if (docDeMoedas?.['inicial'] === true || docDeMoedas?.['inicial'] === 1) return null;
  let total = 0;
  for (const id of temAntes) {
    const ins = POR_ID.get(id);
    if (ins !== undefined) total += MOEDAS_POR_RARIDADE[ins.raridade];
  }
  return escritaDeMoedas(uid, total, 'Loft Coins das insígnias que você já tinha', { inicial: true });
}

/** Lê um documento com a hora da última mudança (para comprar sem gastar duas vezes). */
async function lerComHora(env: Env, caminho: string): Promise<{ dados: Dados | null; hora: string | null }> {
  const r = await firestore(env, `${raiz(env)}/${caminho}`);
  if (r.status === 404) return { dados: null, hora: null };
  if (!r.ok) throw new Error(`Firestore ${r.status} lendo ${caminho.split('/')[0]}`);
  const doc = (await r.json()) as { fields?: Dados; updateTime?: string };
  return { dados: lerCampos(doc.fields ?? {}), hora: doc.updateTime ?? null };
}

async function comprar(env: Env, uid: string, item: string, comFlocos: boolean): Promise<Response> {
  const c = COSMETICO_POR_ID.get(item);
  if (c === undefined) return json({ erro: 'Esse item não existe.' }, 404);
  const [moedas, cosmeticos, insignias] = await Promise.all([
    lerComHora(env, `moedas/${uid}`),
    lerComHora(env, `cosmeticos/${uid}`),
    lerComHora(env, `insignias/${uid}`),
  ]);
  const tem = (cosmeticos.dados?.['tem'] ?? {}) as Dados;
  const saldo = Number(moedas.dados?.['saldo'] ?? 0);
  if (tem[item] !== undefined) return json({ ok: true, saldo, jaTinha: true });
  const agora = new Date().toISOString();
  const ganhar: Escrita = { caminho: `cosmeticos/${uid}`, definir: { [`tem.${item}`]: agora } };

  if (c.como.tipo === 'evento') return json({ erro: 'Esse só se ganha no evento.' }, 403);
  if (c.como.tipo === 'insignia') {
    const minhas = (insignias.dados?.['tem'] ?? {}) as Dados;
    if (minhas[c.como.insignia] === undefined) return json({ erro: `Precisa da insígnia ${POR_ID.get(c.como.insignia)?.nome ?? ''}.` }, 403);
    await gravarTudo(env, [ganhar]);
    return json({ ok: true, saldo });
  }
  const teste = (env as { EVENTO_TESTE?: string }).EVENTO_TESTE !== undefined;
  // 0.20: os do evento se pagam com flocos, só com o evento no ar. `gastos` sobe e `flocos` não desce (a trilha não volta).
  if (c.como.tipo === 'flocos') {
    if ((await ativo(env))?.id !== c.colecao) return json({ erro: 'Esse item não está na loja agora.' }, 403);
    if (!comFlocos) return json({ erro: 'Atualize o Loft: os itens do evento agora se compram com flocos.' }, 409);
    const onde = `eventos/${uid}_${c.colecao}`;
    const meu = await lerComHora(env, onde);
    const tenho = Number(meu.dados?.['flocos'] ?? 0) - Number(meu.dados?.['gastos'] ?? 0);
    if (meu.hora === null || tenho < c.como.preco) return json({ erro: `Faltam ${c.como.preco - tenho} flocos.` }, 402);
    const pagou = await gravarTudo(env, [{ caminho: onde, somar: { gastos: c.como.preco }, precondicao: meu.hora }, ganhar]);
    return pagou ? json({ ok: true, saldo }) : json({ erro: 'Tente de novo.' }, 409);
  }
  if (!aVenda(c, diaDeHoje(), teste)) return json({ erro: 'Esse item não está na loja agora.' }, 403);
  const preco = c.como.preco;
  if (saldo < preco) return json({ erro: `Faltam ${preco - saldo} Loft Coins.` }, 402);
  // A compra só passa se o saldo não mudou desde a leitura (dois cliques = uma compra).
  const pagar: Escrita = { ...escritaDeMoedas(uid, -preco, `Comprou: ${c.nome}`), ...(moedas.hora === null ? {} : { precondicao: moedas.hora }) };
  // 0.19.5: a contagem de vendas ("Mais vendidos" na Loja).
  const ok = await gravarTudo(env, [pagar, ganhar, { caminho: 'loja/vendas', somar: { [`n.${item.replace(/-/g, '_')}`]: 1 } }]);
  if (!ok) return json({ erro: 'Tente de novo.' }, 409);
  return json({ ok: true, saldo: saldo - preco });
}

export async function rotaLoja(req: Request, env: Env): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const corpo = (await req.json().catch(() => null)) as Dados | null;
  if (corpo === null || corpo['acao'] !== 'comprar' || typeof corpo['item'] !== 'string') return json({ erro: 'pedido errado' }, 400);
  return comprar(env, uid, corpo['item'], corpo['moeda'] === 'flocos');
}
