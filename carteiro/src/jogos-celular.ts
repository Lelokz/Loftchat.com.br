/**
 * JOGANDO NO CELULAR (29/11/2026) — o lado do carteiro.
 *
 * O celular não fica mandando "estou jogando" (o Loft nem está aberto
 * enquanto a pessoa joga): ele lê o HISTÓRICO de uso do Android depois e manda
 * as sessões de jogo ({ nome, inicio, fim }). Aqui:
 *
 *   - só conta a parte de HOJE (Brasília) que ainda não foi contada (a mesma
 *     sessão chega de novo quando o app abre outra vez);
 *   - guarda as sessões do dia em `sessoesDeJogo/{uid}_{dia}` (PC e celular),
 *     para saber quem jogou o mesmo jogo AO MESMO TEMPO;
 *   - "com um amigo": os minutos em que a sessão cruza com a de um amigo no
 *     mesmo jogo. Cada par conta UMA vez só (a sessão guarda com quem já
 *     contou): quem manda primeiro conta para os dois.
 *
 * O PC continua pelo "Jogando agora" (insignias.ts → jogo), e também anota as
 * sessões dele aqui (`anotarSessaoDoPc`).
 */

import { contaDoGenero, contaDoJogo, contaDoJogoComAmigo, diaDeHoje, JOGO_POR_ID, jogoDoCatalogo, normalizar } from '../../src/lib/missoes';
import { lerVarios } from './index';
import type { Env } from './index';
import { consultar, gravarTudo } from './insignias';
import { contarMissoes } from './missoes';

type Dados = Record<string, unknown>;
const MINUTO = 60_000;
const DIA_MS = 86_400_000;
/** Quanto de jogo por dia o carteiro aceita contar (ninguém joga mais que isso). */
const TETO_DO_DIA_MIN = 16 * 60;
const MAX_SESSOES = 60;

export interface Sessao {
  /** O jogo: o id do catálogo, ou "x:<nome normalizado>". */
  j: string;
  de: number;
  ate: number;
  /** Com quem (amigos) essa sessão já contou "com um amigo". */
  com: string[];
}

/** O começo do dia de hoje em Brasília (ms). */
function inicioDeHoje(): number {
  return Date.parse(`${diaDeHoje()}T03:00:00Z`);
}

export function chaveDoJogo(nome: string): string {
  const c = jogoDoCatalogo(nome);
  return c !== null ? c.id : `x:${normalizar(nome).slice(0, 40)}`;
}

function lerSessoes(doc: Dados | null): Sessao[] {
  const s = doc?.['s'];
  if (!Array.isArray(s)) return [];
  return s
    .filter((x): x is Dados => typeof x === 'object' && x !== null)
    .map((x) => ({ j: String(x['j'] ?? ''), de: Number(x['de'] ?? 0), ate: Number(x['ate'] ?? 0), com: Array.isArray(x['com']) ? (x['com'] as unknown[]).map(String).slice(0, 20) : [] }))
    .filter((x) => x.j !== '' && x.ate > x.de);
}

const caminhoDoDia = (uid: string): string => `sessoesDeJogo/${uid}_${diaDeHoje()}`;

/** Quanto de [de, ate] ainda NÃO está coberto pelas sessões guardadas desse jogo (ms). */
function novo(guardadas: Sessao[], j: string, de: number, ate: number): number {
  const cobertas = guardadas.filter((s) => s.j === j).map((s) => [Math.max(de, s.de), Math.min(ate, s.ate)] as const).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let livre = 0;
  let cursor = de;
  for (const [a, b] of cobertas) {
    if (a > cursor) livre += a - cursor;
    cursor = Math.max(cursor, b);
  }
  if (ate > cursor) livre += ate - cursor;
  return livre;
}

/** Junta a sessão nas guardadas (estende a que encosta, senão acrescenta). */
function juntar(guardadas: Sessao[], nova: Sessao): Sessao {
  const perto = guardadas.find((s) => s.j === nova.j && nova.de <= s.ate + 2 * MINUTO && nova.ate >= s.de - 2 * MINUTO);
  if (perto !== undefined) {
    perto.de = Math.min(perto.de, nova.de);
    perto.ate = Math.max(perto.ate, nova.ate);
    perto.com = [...new Set([...perto.com, ...nova.com])].slice(0, 20);
    return perto;
  }
  guardadas.push(nova);
  guardadas.sort((a, b) => a.de - b.de);
  while (guardadas.length > MAX_SESSOES) guardadas.shift();
  return nova;
}

async function amigosDe(env: Env, uid: string): Promise<string[]> {
  const amizades = await consultar(env, 'friendships', [['members', 'ARRAY_CONTAINS', uid]], ['members', 'status'], 500);
  return [...new Set(amizades.filter((a) => a.dados['status'] === 'accepted').flatMap((a) => ((a.dados['members'] as string[]) ?? []).filter((m) => m !== uid)))];
}

const somarJogo = (j: string, minutos: number, comAmigo: number): Record<string, number> => {
  const somar: Record<string, number> = { jogoTotal: minutos, jogoAmigoTotal: comAmigo };
  const c = JOGO_POR_ID.get(j);
  if (c !== undefined) {
    if (minutos > 0) somar[contaDoJogo(c.id)] = minutos;
    if (comAmigo > 0) somar[contaDoJogoComAmigo(c.id)] = comAmigo;
    if (minutos > 0) somar[contaDoGenero(c.genero)] = minutos;
  }
  return somar;
};

/**
 * POST /conquistas { evento: 'sessoes', sessoes: [{ nome, inicio, fim }] } (do celular).
 */
export async function sessoesDoCelular(env: Env, uid: string, corpo: Dados): Promise<string[]> {
  const brutas = Array.isArray(corpo['sessoes']) ? (corpo['sessoes'] as Dados[]).slice(0, 40) : [];
  const agora = Date.now();
  const hoje = inicioDeHoje();
  const recebidas = brutas
    .map((s) => ({ nome: String(s['nome'] ?? '').slice(0, 80), de: Math.max(hoje, Number(s['inicio'])), ate: Math.min(agora, Number(s['fim'])) }))
    .filter((s) => s.nome !== '' && Number.isFinite(s.de) && Number.isFinite(s.ate) && s.ate - s.de >= MINUTO && s.ate - s.de <= DIA_MS);
  if (recebidas.length === 0) return [];

  const caminho = caminhoDoDia(uid);
  const [doc] = await lerVarios(env, [caminho]);
  const guardadas = lerSessoes(doc);
  const jaHoje = guardadas.reduce((t, s) => t + (s.ate - s.de), 0) / MINUTO;
  let sobra = Math.max(0, TETO_DO_DIA_MIN - jaHoje);

  // As sessões dos amigos hoje (para o "com um amigo").
  const amigos = await amigosDe(env, uid);
  const docsDosAmigos = amigos.length === 0 ? [] : await lerVarios(env, amigos.slice(0, 80).map(caminhoDoDia));
  const sessoesDosAmigos = new Map<string, { caminho: string; lista: Sessao[]; mudou: boolean }>();
  docsDosAmigos.forEach((d, i) => {
    if (d !== null) sessoesDosAmigos.set(amigos[i]!, { caminho: caminhoDoDia(amigos[i]!), lista: lerSessoes(d), mudou: false });
  });

  const contagens = new Map<string, Record<string, number>>(); // uid → somar
  const somarEm = (quem: string, s: Record<string, number>): void => {
    const atual = contagens.get(quem) ?? {};
    for (const [k, v] of Object.entries(s)) atual[k] = (atual[k] ?? 0) + v;
    contagens.set(quem, atual);
  };

  for (const r of recebidas) {
    if (sobra <= 0) break;
    const j = chaveDoJogo(r.nome);
    const minutos = Math.min(sobra, Math.floor(novo(guardadas, j, r.de, r.ate) / MINUTO));
    const minha = juntar(guardadas, { j, de: r.de, ate: r.ate, com: [] });
    // Com amigos: os minutos que cruzam com a sessão de um amigo no mesmo jogo (uma vez por par).
    let comAmigo = 0;
    for (const [amigo, dele] of sessoesDosAmigos) {
      for (const s of dele.lista) {
        if (s.j !== j || s.com.includes(uid) || minha.com.includes(amigo)) continue;
        const juntos = Math.floor((Math.min(s.ate, r.ate) - Math.max(s.de, r.de)) / MINUTO);
        if (juntos < 1) continue;
        comAmigo = Math.max(comAmigo, juntos);
        s.com.push(uid);
        dele.mudou = true;
        minha.com.push(amigo);
        // O amigo também ganha os minutos com amigo (ele jogou junto e ainda não contou).
        somarEm(amigo, somarJogo(j, 0, juntos));
      }
    }
    sobra -= minutos;
    if (minutos > 0 || comAmigo > 0) somarEm(uid, somarJogo(j, minutos, comAmigo));
  }

  const escritas = [{ caminho, definir: { uid, s: guardadas } }];
  for (const dele of sessoesDosAmigos.values()) if (dele.mudou) escritas.push({ caminho: dele.caminho, definir: { s: dele.lista } as never });
  await gravarTudo(env, escritas as never);
  for (const [quem, somar] of contagens) {
    const jogo = quem === uid ? recebidas.map((r) => chaveDoJogo(r.nome)).find((j) => !j.startsWith('x:')) : undefined;
    await contarMissoes(env, quem, { somar, ...(jogo !== undefined ? { jogoDaSemana: jogo } : {}) });
  }
  return [];
}

/** O PC anota a sessão dele também (para cruzar com quem joga no celular). `com`: amigos vistos jogando junto agora. */
export async function anotarSessaoDoPc(env: Env, uid: string, nome: string, de: number, ate: number, com: string[]): Promise<void> {
  if (ate - de < 1) return;
  const caminho = caminhoDoDia(uid);
  const [doc] = await lerVarios(env, [caminho]);
  const guardadas = lerSessoes(doc);
  juntar(guardadas, { j: chaveDoJogo(nome), de: Math.max(inicioDeHoje(), de), ate, com });
  await gravarTudo(env, [{ caminho, definir: { uid, s: guardadas } }] as never);
}
