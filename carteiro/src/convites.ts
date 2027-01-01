/**
 * 1.0 CONVITES PESSOAIS (decidido 11/12/2026, OK do Léo em 29/12).
 *
 * O cadastro continua ABERTO. O convite pessoal é o link "Fulano te chamou
 * pro Loft": cada conta tem 5 grátis (o criador, sem limite) e compra mais com
 * Loft Coins na Loja (1 = 1000, 3 = 2500, 5 = 3500). Quando o convidado usa o
 * Loft em 3 dias diferentes, quem convidou ganha 500 Loft Coins (o convite
 * custa mais que o prêmio: não dá para "fabricar" moedas).
 *
 *   - `convites/{uid}`: { codigo, usados, extras, criadoEm } (a pessoa lê o dela)
 *   - `codigosDeConvite/{codigo}`: { dono } (só o carteiro)
 *   - `convidados/{uid}`: { dono, codigo, em, dias: { aaaa-mm-dd: true }, pago } (só o carteiro)
 *
 *   POST /convites { acao: 'meu' }                → o link, quantos restam e quem entrou
 *   POST /convites { acao: 'comprar', pacote }     → mais convites com Loft Coins
 *   POST /convites { acao: 'usar', codigo }        → a conta nova diz quem a chamou
 *   GET  /convite-amigo/{codigo}                   → o nome de quem chamou (página do site)
 */

import { criadorDe } from './especiais';
import { firestore, json, lerCampos, lerVarios, quemChamou, raiz } from './index';
import type { Env } from './index';
import { consultar, gravarTudo } from './insignias';
import { escritaDeMoedas } from './moedas';

type Dados = Record<string, unknown>;

export const CONVITES_GRATIS = 5;
export const PACOTES_DE_CONVITE: Record<number, number> = { 1: 1000, 3: 2500, 5: 3500 };
export const PREMIO_DO_CONVITE = 500;
export const DIAS_PARA_O_PREMIO = 3;
/** Conta criada há mais que isto não "usa" convite (o convite é para quem está chegando). */
const PRAZO_DA_CONTA_NOVA = 14 * 86_400_000;

const ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODIGO = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
const texto = (v: unknown): string => (typeof v === 'string' ? v : '');
const diaBr = (ms = Date.now()): string => new Date(ms - 3 * 3600_000).toISOString().slice(0, 10);

function novoCodigo(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => ALFABETO[b % ALFABETO.length]).join('');
}

async function lerComHora(env: Env, caminho: string): Promise<{ dados: Dados | null; hora: string | null }> {
  const r = await firestore(env, `${raiz(env)}/${caminho}`);
  if (r.status === 404) return { dados: null, hora: null };
  if (!r.ok) throw new Error(`Firestore ${r.status} lendo ${caminho.split('/')[0]}`);
  const doc = (await r.json()) as { fields?: Dados; updateTime?: string };
  return { dados: lerCampos(doc.fields ?? {}), hora: doc.updateTime ?? null };
}

const ehCriador = (env: Env, perfil: Dados | null): boolean => texto(perfil?.['username']).toLowerCase() === criadorDe(env);

/** O código da pessoa (cria na primeira vez). */
async function codigoDe(env: Env, uid: string, meu: Dados | null): Promise<string> {
  const ja = texto(meu?.['codigo']);
  if (ja !== '') return ja;
  for (let vez = 0; vez < 5; vez += 1) {
    const c = novoCodigo();
    const ok = await gravarTudo(env, [
      { caminho: `codigosDeConvite/${c}`, definir: { dono: uid }, soSeNaoExiste: true },
      { caminho: `convites/${uid}`, definir: { codigo: c, criadoEm: new Date().toISOString() } },
    ]);
    if (ok) return c;
  }
  throw new Error('Não deu para criar o código do convite.');
}

async function meu(env: Env, uid: string): Promise<Response> {
  const [{ dados }, [perfil]] = await Promise.all([lerComHora(env, `convites/${uid}`), lerVarios(env, [`users/${uid}`])]);
  const codigo = await codigoDe(env, uid, dados);
  const usados = Number(dados?.['usados'] ?? 0);
  const extras = Number(dados?.['extras'] ?? 0);
  const lista = await consultar(env, 'convidados', [['dono', 'EQUAL', uid]], ['dias', 'pago', 'em'], 200);
  lista.sort((a, b) => texto(b.dados['em']).localeCompare(texto(a.dados['em'])));
  const perfis = await lerVarios(env, lista.map((c) => `users/${c.id}`));
  return json({
    codigo,
    usados,
    extras,
    limite: ehCriador(env, perfil ?? null) ? null : CONVITES_GRATIS + extras,
    premio: PREMIO_DO_CONVITE,
    diasParaOPremio: DIAS_PARA_O_PREMIO,
    convidados: lista.map((c, i) => ({
      nome: texto(perfis[i]?.['displayName']) || 'Alguém',
      iniciais: texto(perfis[i]?.['initials']),
      dias: Math.min(DIAS_PARA_O_PREMIO, Object.keys((c.dados['dias'] ?? {}) as Dados).length),
      pago: c.dados['pago'] === true,
    })),
  });
}

async function comprar(env: Env, uid: string, pacote: number): Promise<Response> {
  const preco = PACOTES_DE_CONVITE[pacote];
  if (preco === undefined) return json({ erro: 'Esse pacote não existe.' }, 404);
  const moedas = await lerComHora(env, `moedas/${uid}`);
  const saldo = Number(moedas.dados?.['saldo'] ?? 0);
  if (saldo < preco) return json({ erro: `Faltam ${preco - saldo} Loft Coins.` }, 402);
  const { dados } = await lerComHora(env, `convites/${uid}`);
  await codigoDe(env, uid, dados);
  // A compra só passa se o saldo não mudou desde a leitura (dois cliques = uma compra).
  const ok = await gravarTudo(env, [
    { ...escritaDeMoedas(uid, -preco, pacote === 1 ? 'Comprou: 1 convite' : `Comprou: ${pacote} convites`), ...(moedas.hora === null ? {} : { precondicao: moedas.hora }) },
    { caminho: `convites/${uid}`, somar: { extras: pacote } },
  ]);
  if (!ok) return json({ erro: 'Tente de novo.' }, 409);
  return json({ ok: true, saldo: saldo - preco, extras: Number(dados?.['extras'] ?? 0) + pacote });
}

async function usar(env: Env, uid: string, bruto: string): Promise<Response> {
  const codigo = bruto.trim().toUpperCase();
  if (!CODIGO.test(codigo)) return json({ erro: 'Esse código não parece certo.' }, 400);
  const [eu, dono] = await lerVarios(env, [`users/${uid}`, `codigosDeConvite/${codigo}`]);
  const donoUid = texto(dono?.['dono']);
  if (donoUid === '') return json({ erro: 'Esse código de convite não existe.' }, 404);
  if (donoUid === uid) return json({ erro: 'Esse convite é seu.' }, 400);
  const criada = Date.parse(texto(eu?.['createdAt']));
  if (Number.isNaN(criada) || Date.now() - criada > PRAZO_DA_CONTA_NOVA) return json({ erro: 'O convite é para contas novas.' }, 403);

  for (let vez = 0; vez < 3; vez += 1) {
    const [[perfilDono], conv] = await Promise.all([lerVarios(env, [`users/${donoUid}`]), lerComHora(env, `convites/${donoUid}`)]);
    const limite = ehCriador(env, perfilDono ?? null) ? Infinity : CONVITES_GRATIS + Number(conv.dados?.['extras'] ?? 0);
    if (Number(conv.dados?.['usados'] ?? 0) >= limite) {
      return json({ erro: `Os convites de ${texto(perfilDono?.['displayName']) || 'quem te chamou'} acabaram.` }, 403);
    }
    const ok = await gravarTudo(env, [
      { caminho: `convidados/${uid}`, definir: { dono: donoUid, codigo, em: new Date().toISOString(), pago: false }, soSeNaoExiste: true },
      { caminho: `convites/${donoUid}`, somar: { usados: 1 }, ...(conv.hora === null ? {} : { precondicao: conv.hora }) },
    ]);
    if (ok) return json({ ok: true, quem: texto(perfilDono?.['displayName']) });
    // Falhou: ou já usei um convite, ou outro convidado entrou junto (tenta de novo).
    const [ja] = await lerVarios(env, [`convidados/${uid}`]);
    if (ja !== null) return json({ erro: 'Você já entrou pelo convite de alguém.' }, 409);
  }
  return json({ erro: 'Tente de novo.' }, 409);
}

export async function rotaConvites(req: Request, env: Env): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const corpo = ((await req.json().catch(() => null)) ?? {}) as Dados;
  if (corpo['acao'] === 'meu') return meu(env, uid);
  if (corpo['acao'] === 'comprar') return comprar(env, uid, Number(corpo['pacote']));
  if (corpo['acao'] === 'usar' && typeof corpo['codigo'] === 'string') return usar(env, uid, corpo['codigo']);
  return json({ erro: 'pedido errado' }, 400);
}

/** A página do site: só o nome e as iniciais de quem chamou, e se ainda tem convite. */
export async function rotaConviteDeAmigo(env: Env, bruto: string): Promise<Response> {
  const codigo = bruto.trim().toUpperCase();
  if (!CODIGO.test(codigo)) return json({ erro: 'codigo' }, 400);
  const [dono] = await lerVarios(env, [`codigosDeConvite/${codigo}`]);
  const donoUid = texto(dono?.['dono']);
  if (donoUid === '') return json({ erro: 'sumiu' }, 404);
  const [perfil, conv] = await lerVarios(env, [`users/${donoUid}`, `convites/${donoUid}`]);
  const limite = ehCriador(env, perfil ?? null) ? Infinity : CONVITES_GRATIS + Number(conv?.['extras'] ?? 0);
  return json({
    nome: texto(perfil?.['displayName']) || 'Alguém',
    iniciais: texto(perfil?.['initials']),
    restam: Number(conv?.['usados'] ?? 0) < limite,
  });
}

/**
 * Chamado quando o app abre (evento 'conferir'): conta o dia do convidado e,
 * no 3º dia diferente, paga quem convidou. Nunca atrapalha o resto.
 */
export async function diaDoConvidado(env: Env, uid: string): Promise<void> {
  const { dados, hora } = await lerComHora(env, `convidados/${uid}`);
  if (dados === null || hora === null || dados['pago'] === true) return;
  const hoje = diaBr();
  const dias = (dados['dias'] ?? {}) as Dados;
  if (dias[hoje] !== undefined) return;
  const total = Object.keys(dias).length + 1;
  const marcar = { [`dias.${hoje}`]: true };
  if (total < DIAS_PARA_O_PREMIO) {
    await gravarTudo(env, [{ caminho: `convidados/${uid}`, definir: marcar, precondicao: hora }]);
    return;
  }
  const [eu] = await lerVarios(env, [`users/${uid}`]);
  const nome = texto(eu?.['displayName']) || 'Seu convidado';
  await gravarTudo(env, [
    { caminho: `convidados/${uid}`, definir: { ...marcar, pago: true, pagoEm: new Date().toISOString() }, precondicao: hora },
    escritaDeMoedas(texto(dados['dono']), PREMIO_DO_CONVITE, `Convite: ${nome} já usa o Loft`),
  ]);
}
