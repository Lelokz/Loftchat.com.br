/*
 * PAINEL DO CRIADOR (Patch 10): os números do Loft, só para a conta do criador.
 *
 *   POST /criador { acao: 'painel' }
 *
 * Soma tudo aqui e devolve só os totais: o app nunca recebe o aparelho de
 * ninguém. O que vem do navegador (jeito 'site') não conta: não existe Loft
 * de navegador, só os testes.
 */

import { COSMETICOS } from '../../src/lib/cosmeticos';
import { criadorDe } from './especiais';
import { firestore, json, lerCampos, lerVarios, quemChamou, raiz } from './index';
import type { Env } from './index';

type Dados = Record<string, unknown>;
const DIA = 86_400_000;

/** Todos os documentos de uma coleção (só os campos pedidos), de página em página. */
export async function listar(env: Env, colecao: string, campos: string[]): Promise<Array<{ id: string; dados: Dados }>> {
  const saida: Array<{ id: string; dados: Dados }> = [];
  const mascara = campos.map((c) => `mask.fieldPaths=${encodeURIComponent(c)}`).join('&');
  let pagina = '';
  for (let vez = 0; vez < 50; vez += 1) {
    const r = await firestore(env, `${raiz(env)}/${colecao}?pageSize=300&${mascara}${pagina === '' ? '' : `&pageToken=${encodeURIComponent(pagina)}`}`);
    if (!r.ok) throw new Error(`Firestore ${r.status} listando ${colecao}`);
    const d = (await r.json()) as { documents?: Array<{ name: string; fields?: Dados }>; nextPageToken?: string };
    for (const doc of d.documents ?? []) saida.push({ id: doc.name.split('/').at(-1)!, dados: lerCampos(doc.fields ?? {}) });
    if (d.nextPageToken === undefined) break;
    pagina = d.nextPageToken;
  }
  return saida;
}

/** Ordem das versões, a mais nova primeiro ("2026.1211.0" > "2026.1210.0" > "0.20.0"). */
function maisNova(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pb[i] ?? 0) - (pa[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export async function rotaCriador(req: Request, env: Env): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const [eu] = await lerVarios(env, [`users/${uid}`]);
  const souCriador = typeof eu?.['username'] === 'string' && eu['username'].toLowerCase() === criadorDe(env);
  if (!souCriador) return json({ erro: 'Só o criador vê o painel.' }, 403);
  const corpo = ((await req.json().catch(() => null)) ?? {}) as Dados;
  if (corpo['acao'] !== 'painel') return json({ erro: 'pedido errado' }, 400);

  const [users, aparelhos, moedas, [vendasDoc], convidados, convites] = await Promise.all([
    listar(env, 'users', ['createdAt']),
    listar(env, 'aparelhos', ['uid', 'sistema', 'jeito', 'versao', 'ultimaVez']),
    listar(env, 'moedas', ['saldo']),
    lerVarios(env, ['loja/vendas']),
    // 1.0: convites pessoais.
    listar(env, 'convidados', ['pago']),
    listar(env, 'convites', ['extras', 'usados']),
  ]);
  const agora = Date.now();

  // Contas novas: 8 semanas, de 7 em 7 dias para trás (a última é a semana de agora).
  const novas = Array.from({ length: 8 }, () => 0);
  for (const u of users) {
    const t = Date.parse(String(u.dados['createdAt'] ?? ''));
    if (Number.isNaN(t)) continue;
    const semana = Math.floor((agora - t) / (7 * DIA));
    if (semana >= 0 && semana < 8) novas[7 - semana]! += 1;
  }

  // Aparelhos: por pessoa (sem o navegador). A versão é a do aparelho que ela usou por último.
  const porPessoa = new Map<string, { sistemas: Set<string>; jeitos: Set<string>; ultima: number; versao: string }>();
  for (const a of aparelhos) {
    const d = a.dados;
    if (d['jeito'] === 'site' || typeof d['uid'] !== 'string') continue;
    const t = Date.parse(String(d['ultimaVez'] ?? ''));
    const p = porPessoa.get(d['uid']) ?? { sistemas: new Set<string>(), jeitos: new Set<string>(), ultima: 0, versao: '' };
    p.sistemas.add(String(d['sistema']));
    p.jeitos.add(String(d['jeito']));
    if (!Number.isNaN(t) && t >= p.ultima) {
      p.ultima = t;
      p.versao = String(d['versao'] ?? '');
    }
    porPessoa.set(d['uid'], p);
  }
  const sistemas: Record<string, number> = {};
  const jeitos: Record<string, number> = {};
  const versoes = new Map<string, number>();
  let hoje = 0;
  let semana = 0;
  let mes = 0;
  const diaBr = (ms: number): string => new Date(ms - 3 * 3600_000).toISOString().slice(0, 10);
  for (const p of porPessoa.values()) {
    for (const s of p.sistemas) sistemas[s] = (sistemas[s] ?? 0) + 1;
    for (const j of p.jeitos) jeitos[j] = (jeitos[j] ?? 0) + 1;
    if (p.versao !== '') versoes.set(p.versao, (versoes.get(p.versao) ?? 0) + 1);
    if (diaBr(p.ultima) === diaBr(agora)) hoje += 1;
    if (agora - p.ultima < 7 * DIA) semana += 1;
    if (agora - p.ultima < 30 * DIA) mes += 1;
  }

  // Economia (sem o saldo do criador: o dele é de teste).
  const circulando = moedas.filter((m) => m.id !== uid).reduce((s, m) => s + Math.max(0, Number(m.dados['saldo'] ?? 0)), 0);
  const n = ((vendasDoc?.['n'] ?? {}) as Record<string, number>);
  const porChave = new Map(COSMETICOS.map((c) => [c.id.replace(/-/g, '_'), c]));
  let gastos = 0;
  let vendidos = 0;
  const maisVendidos: Array<{ id: string; vendas: number }> = [];
  for (const [chave, vezes] of Object.entries(n)) {
    const c = porChave.get(chave);
    const v = Number(vezes) || 0;
    vendidos += v;
    if (c !== undefined && c.como.tipo === 'loja') gastos += c.como.preco * v;
    maisVendidos.push({ id: c?.id ?? chave, vendas: v });
  }
  maisVendidos.sort((a, b) => b.vendas - a.vendas);

  // 1.0: de onde vieram as contas — convite de amigo, cadastro direto, ou de antes dos convites.
  const conviteSaiu = Date.parse('2026-12-31T00:00:00-03:00');
  const antes = users.filter((u) => {
    const t = Date.parse(String(u.dados['createdAt'] ?? ''));
    return !Number.isNaN(t) && t < conviteSaiu;
  }).length;
  const peloConvite = convidados.length;
  const origem = {
    convite: peloConvite,
    direto: Math.max(0, users.length - antes - peloConvite),
    antes,
    pagos: convidados.filter((c) => c.dados['pago'] === true).length,
    comprados: convites.reduce((s, c) => s + Math.max(0, Number(c.dados['extras'] ?? 0)), 0),
  };

  return json({
    origem,
    pessoas: { total: users.length, hoje, semana, mes, novas },
    aparelhos: { pessoas: porPessoa.size, sistemas, jeitos },
    versoes: [...versoes.entries()].sort((a, b) => maisNova(a[0], b[0])).map(([versao, pessoas]) => ({ versao, pessoas })),
    economia: { circulando, gastos, vendidos, maisVendidos: maisVendidos.slice(0, 8) },
  });
}
