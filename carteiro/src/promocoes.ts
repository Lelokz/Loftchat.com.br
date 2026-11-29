/**
 * 0.16.5 PROMOÇÃO E LANÇAMENTO DO "QUERO JOGAR" (aprovado 28/11/2026).
 *
 * Uma vez por dia (cron das 10h de Brasília) o carteiro:
 *   1. junta os jogos do "Quero jogar" de todo mundo (users.jogos.quero);
 *   2. descobre o número de cada um na Steam pela IGDB (guardado em
 *      `jogosCatalogo/{id}`, com a data de lançamento) — jogo digitado à mão
 *      ou só de console fica sem promoção (a Steam é a única loja com preço
 *      oficial grátis);
 *   3. pergunta o preço à Steam (vários jogos numa pergunta só, em R$);
 *   4. avisa cada pessoa: promoção nova ("Hollow Knight está 50% off:
 *      R$ 14,99 — o Lucas também quer") e lançamento ("lança amanhã",
 *      "saiu hoje"). Cada aviso uma vez só (marcasDeConquista).
 *   5. grava `promocoes/atual` (a faixa "Em promoção" do app).
 */

import { avisarPessoa, firestore, ler, lerVarios, raiz } from './index';
import type { Env } from './index';
import { diaDe, gravarTudo } from './insignias';
import type { Escrita } from './insignias';
import { tokenParaIgdb } from './jogos';

type Dados = Record<string, unknown>;

interface Querido {
  id: string;
  nome: string;
  capa?: string;
  quem: string[];
}

/** Todos os usuários com "Quero jogar" (o Loft é pequeno: uma consulta). */
async function osQueQuerem(env: Env): Promise<{ jogos: Map<string, Querido>; nomes: Map<string, string> }> {
  const r = await firestore(env, `${raiz(env)}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'users' }], select: { fields: [{ fieldPath: 'jogos' }, { fieldPath: 'displayName' }] }, limit: 2000 } }),
  });
  const jogos = new Map<string, Querido>();
  const nomes = new Map<string, string>();
  if (!r.ok) return { jogos, nomes };
  const linhas = (await r.json()) as { document?: { name: string; fields?: Dados } }[];
  for (const l of linhas) {
    if (l.document === undefined) continue;
    const uid = l.document.name.split('/').at(-1)!;
    const f = l.document.fields ?? {};
    const nome = (f['displayName'] as { stringValue?: string } | undefined)?.stringValue ?? 'Alguém';
    nomes.set(uid, nome);
    const quero = (((f['jogos'] as Dados | undefined)?.['mapValue'] as Dados | undefined)?.['fields'] as Dados | undefined)?.['quero'] as Dados | undefined;
    const valores = ((quero?.['arrayValue'] as Dados | undefined)?.['values'] as Dados[] | undefined) ?? [];
    for (const v of valores) {
      const c = ((v['mapValue'] as Dados | undefined)?.['fields'] ?? {}) as Record<string, { stringValue?: string }>;
      const id = c['id']?.stringValue;
      if (id === undefined || !/^(igdb|steam):\d+$/.test(id)) continue;
      // O mesmo cuidado do app ao ler: nome curto, capa só das lojas conhecidas.
      const capa = c['capa']?.stringValue;
      const capaBoa = capa !== undefined && capa.length <= 200 && /^https:\/\/(cdn\.cloudflare\.steamstatic\.com|images\.igdb\.com|tr\.rbxcdn\.com)\//.test(capa);
      const j = jogos.get(id) ?? { id, nome: (c['nome']?.stringValue ?? 'Jogo').slice(0, 80), ...(capaBoa ? { capa } : {}), quem: [] };
      if (!j.quem.includes(uid)) j.quem.push(uid);
      jogos.set(id, j);
    }
  }
  return { jogos, nomes };
}

interface NoCatalogo {
  steam: number | null;
  lancamento: string;
}

/** Steam e data de lançamento de cada jogo (guardado; a IGDB só para os novos). */
async function catalogo(env: Env, ids: string[]): Promise<Map<string, NoCatalogo>> {
  const saida = new Map<string, NoCatalogo>();
  const guardados = await lerVarios(env, ids.map((id) => `jogosCatalogo/${id.replace(':', '_')}`));
  const faltam: number[] = [];
  ids.forEach((id, i) => {
    const g = guardados[i];
    const visto = Date.parse(String(g?.['visto'] ?? ''));
    // Lançamento muda (adiamento): refaz a cada 7 dias.
    if (g !== null && g !== undefined && Date.now() - visto < 7 * 86_400_000) {
      saida.set(id, { steam: typeof g['steam'] === 'number' ? g['steam'] : null, lancamento: String(g['lancamento'] ?? '') });
      return;
    }
    if (id.startsWith('steam:')) saida.set(id, { steam: Number(id.slice(6)), lancamento: '' });
    else faltam.push(Number(id.slice(5)));
  });
  const token = env.IGDB_ID && env.IGDB_SEGREDO ? await tokenParaIgdb(env).catch(() => null) : null;
  if (token !== null && faltam.length > 0) {
    for (let i = 0; i < faltam.length; i += 100) {
      const lote = faltam.slice(i, i + 100);
      const r = await fetch('https://api.igdb.com/v4/games', {
        method: 'POST',
        headers: { 'Client-ID': env.IGDB_ID!, authorization: `Bearer ${token}`, 'content-type': 'text/plain' },
        body: `fields id,first_release_date,external_games.uid,external_games.external_game_source; where id = (${lote.join(',')}); limit 100;`,
      }).catch(() => null);
      if (r === null || !r.ok) continue;
      const lista = (await r.json()) as { id: number; first_release_date?: number; external_games?: { uid?: string; external_game_source?: number }[] }[];
      for (const g of lista) {
        const steam = g.external_games?.find((e) => e.external_game_source === 1 && /^\d+$/.test(e.uid ?? ''));
        const lancamento = g.first_release_date ? new Date(g.first_release_date * 1000 - 3 * 3600_000).toISOString().slice(0, 10) : '';
        saida.set(`igdb:${g.id}`, { steam: steam ? Number(steam.uid) : null, lancamento });
      }
    }
  }
  const escritas: Escrita[] = [];
  for (const [id, c] of saida) escritas.push({ caminho: `jogosCatalogo/${id.replace(':', '_')}`, definir: { steam: c.steam, lancamento: c.lancamento, visto: new Date().toISOString() } });
  for (let i = 0; i < escritas.length; i += 200) await gravarTudo(env, escritas.slice(i, i + 200)).catch(() => undefined);
  return saida;
}

interface Preco {
  desconto: number;
  final: string;
  inicial: string;
}

/** O preço na Steam (R$), vários jogos por pergunta. */
async function precosNaSteam(appids: number[]): Promise<Map<number, Preco>> {
  const saida = new Map<number, Preco>();
  for (let i = 0; i < appids.length; i += 80) {
    const lote = appids.slice(i, i + 80);
    const r = await fetch(`https://store.steampowered.com/api/appdetails?appids=${lote.join(',')}&cc=br&filters=price_overview`).catch(() => null);
    if (r === null || !r.ok) continue;
    const d = (await r.json().catch(() => ({}))) as Record<string, { success?: boolean; data?: { price_overview?: { discount_percent?: number; final_formatted?: string; initial_formatted?: string } } }>;
    for (const [id, v] of Object.entries(d)) {
      const p = v.data?.price_overview;
      if (v.success && p !== undefined) saida.set(Number(id), { desconto: p.discount_percent ?? 0, final: p.final_formatted ?? '', inicial: p.initial_formatted ?? '' });
    }
  }
  return saida;
}

/** Só no teste: preços de mentira (nada sai para a internet). */
function precosDeTeste(env: Env, appids: number[]): Map<number, Preco> | null {
  const teste = env.PROMO_TESTE;
  if (teste === undefined) return null;
  return new Map(appids.map((a) => [a, { desconto: 50, final: 'R$ 14,99', inicial: 'R$ 29,99' }]));
}

/** "o Lucas também quer" / "o Lucas e o Arthur também querem". */
function tambem(nomes: string[]): string {
  if (nomes.length === 0) return '';
  if (nomes.length === 1) return ` ${nomes[0]} também quer.`;
  return ` ${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)} também querem.`;
}

export async function conferirPromocoes(env: Env): Promise<number> {
  const { jogos, nomes } = await osQueQuerem(env);
  if (jogos.size === 0) return 0;
  const cat = await catalogo(env, [...jogos.keys()]);
  const appids = [...new Set([...cat.values()].map((c) => c.steam).filter((s): s is number => s !== null))];
  const precos = precosDeTeste(env, appids) ?? (await precosNaSteam(appids));
  const hoje = diaDe();
  const amanha = new Date(Date.parse(`${hoje}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const atual: Dados[] = [];
  let avisos = 0;
  const silencios = new Map<string, Dados | null>();
  const silencioDe = async (uid: string): Promise<Dados | null> => {
    if (!silencios.has(uid)) silencios.set(uid, await ler(env, `silencios/${uid}`).catch(() => null));
    return silencios.get(uid) ?? null;
  };

  for (const j of jogos.values()) {
    const c = cat.get(j.id);
    const preco = c?.steam == null ? undefined : precos.get(c.steam);
    if (preco !== undefined && preco.desconto > 0) {
      atual.push({ id: j.id, nome: j.nome, ...(j.capa ? { capa: j.capa } : {}), desconto: preco.desconto, preco: preco.final, de: preco.inicial, steam: c!.steam });
    }
    for (const uid of j.quem) {
      const outros = j.quem.filter((u) => u !== uid).map((u) => nomes.get(u) ?? 'Alguém').slice(0, 3);
      const s = await silencioDe(uid);
      if (preco !== undefined && preco.desconto > 0 && s?.['avisoPromocao'] !== false) {
        const chave = `promo_${uid}_${j.id.replace(':', '_')}_${preco.final.replace(/\D/g, '')}`;
        const nova = await gravarTudo(env, [{ caminho: `marcasDeConquista/${chave}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true }]);
        if (nova) {
          await avisarPessoa(env, uid, {
            mensagem: chave,
            de: 'Loftchat',
            onde: 'Quero jogar',
            texto: `🎮 ${j.nome} está ${preco.desconto}% off na Steam: ${preco.final}.${tambem(outros)}`,
            conversa: '',
            abrir: '',
          }).catch(() => undefined);
          avisos++;
        }
      }
      const lanca = c?.lancamento ?? '';
      if ((lanca === hoje || lanca === amanha) && s?.['avisoLancamento'] !== false) {
        const chave = `lanca_${uid}_${j.id.replace(':', '_')}_${lanca === hoje ? 'hoje' : 'amanha'}`;
        const nova = await gravarTudo(env, [{ caminho: `marcasDeConquista/${chave}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true }]);
        if (nova) {
          await avisarPessoa(env, uid, {
            mensagem: chave,
            de: 'Loftchat',
            onde: 'Quero jogar',
            texto: lanca === hoje ? `🚀 ${j.nome} saiu hoje!${tambem(outros)}` : `⏰ ${j.nome} lança amanhã!${tambem(outros)}`,
            conversa: '',
            abrir: '',
          }).catch(() => undefined);
          avisos++;
        }
      }
    }
  }
  await gravarTudo(env, [{ caminho: 'promocoes/atual', definir: { lista: atual.slice(0, 300), em: new Date().toISOString() } }]);
  return avisos;
}
