/**
 * 0.16.0 FOGUINHO DE AMIZADE (aprovado 28/11/2026).
 *
 * No privado, o dia conta quando OS DOIS mandam pelo menos uma mensagem
 * (dia de Brasília). `foguinhos/{par}` (par = os dois uids em ordem):
 *   { members, dias, ultimoDia, hoje, de: { u<uid>: true }, recorde, reacesoEm }
 *
 *   - cada mensagem do privado passa aqui (pelo /avisar);
 *   - fechou o dia: dias + 1 (ou volta a 1 se pulou um dia), +2 moedas para
 *     cada um, e as insígnias do foguinho (7, 30, 100, 365 dias);
 *   - às 20h (cron) avisa quem ainda não mandou, se o foguinho tem 3+ dias;
 *   - REACENDER: apagou ontem? Dá para reacender em até 24 h por 50 moedas,
 *     uma vez por mês por amizade (POST /foguinho { acao: 'reacender', amigo }).
 */

import { avisarPessoa, json, ler, quemChamou } from './index';
import type { Env } from './index';
import { consultar, contarPara, diaDe, gravarTudo, ontem } from './insignias';
import type { Escrita } from './insignias';
import { escritaDeMoedas } from './moedas';

type Dados = Record<string, unknown>;

export const PRECO_REACENDER = 50;
const MOEDAS_POR_DIA = 2;

export function parDe(a: string, b: string): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

/** Uma mensagem do privado (já conferida pelo /avisar). */
export async function contarFoguinho(env: Env, uid: string, threadId: string): Promise<void> {
  const membros = threadId.split('_');
  if (membros.length !== 2 || !membros.includes(uid)) return;
  const outro = membros.find((m) => m !== uid)!;
  const caminho = `foguinhos/${parDe(uid, outro)}`;
  const doc = (await ler(env, caminho)) ?? {};
  const hoje = diaDe();
  const de = doc['hoje'] === hoje ? { ...((doc['de'] ?? {}) as Dados) } : {};
  if (de[`u${uid}`] === true && doc['hoje'] === hoje) return; // já contou hoje
  de[`u${uid}`] = true;
  const definir: Dados = { members: [...membros].sort(), hoje, de };
  const escritas: Escrita[] = [];
  let dias = Number(doc['dias'] ?? 0);
  const fechou = de[`u${outro}`] === true && doc['ultimoDia'] !== hoje;
  if (fechou) {
    dias = doc['ultimoDia'] === ontem(hoje) ? dias + 1 : 1;
    definir['dias'] = dias;
    definir['ultimoDia'] = hoje;
    definir['recorde'] = Math.max(dias, Number(doc['recorde'] ?? 0));
    for (const p of membros) escritas.push(escritaDeMoedas(p, MOEDAS_POR_DIA, `Foguinho: ${dias} ${dias === 1 ? 'dia' : 'dias'}`));
  }
  escritas.push({ caminho, definir });
  await gravarTudo(env, escritas);
  // As insígnias do foguinho (o maior foguinho de cada um).
  if (fechou) for (const p of membros) await contarPara(env, p, { maximo: { maiorFoguinho: dias } });
}

/** POST /foguinho { acao: 'reacender', amigo } */
export async function rotaFoguinho(req: Request, env: Env): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const corpo = (await req.json().catch(() => null)) as Dados | null;
  const amigo = typeof corpo?.['amigo'] === 'string' ? corpo['amigo'] : '';
  if (corpo?.['acao'] !== 'reacender' || !/^[A-Za-z0-9]{1,40}$/.test(amigo)) return json({ erro: 'pedido errado' }, 400);
  const caminho = `foguinhos/${parDe(uid, amigo)}`;
  const [doc, moedas] = await Promise.all([ler(env, caminho), ler(env, `moedas/${uid}`)]);
  if (doc === null) return json({ erro: 'Vocês ainda não têm foguinho.' }, 404);
  const hoje = diaDe();
  const dias = Number(doc['dias'] ?? 0);
  // Apagou ontem: o último dia completo foi anteontem.
  if (doc['ultimoDia'] !== ontem(ontem(hoje)) || dias < 3) return json({ erro: 'Só dá para reacender no dia seguinte a ele apagar.' }, 409);
  const mes = hoje.slice(0, 7);
  if (String(doc['reacesoEm'] ?? '').slice(0, 7) === mes) return json({ erro: 'Esse foguinho já foi reacendido este mês.' }, 409);
  if (Number(moedas?.['saldo'] ?? 0) < PRECO_REACENDER) return json({ erro: `Precisa de ${PRECO_REACENDER} Loft Coins.` }, 402);
  // Volta a valer como se ontem tivesse contado: hoje os dois precisam conversar.
  await gravarTudo(env, [
    escritaDeMoedas(uid, -PRECO_REACENDER, 'Reacendeu um foguinho'),
    { caminho, definir: { ultimoDia: ontem(hoje), reacesoEm: hoje, reacesoPor: uid } },
  ]);
  return json({ ok: true, dias });
}

/** O cron das 20h: avisa quem ainda não mandou nos foguinhos que apagam hoje. */
export async function avisarFoguinhos(env: Env): Promise<number> {
  const hoje = diaDe();
  const emRisco = await consultar(env, 'foguinhos', [['ultimoDia', 'EQUAL', ontem(hoje)]], ['members', 'dias', 'hoje', 'de'], 500);
  let avisos = 0;
  for (const f of emRisco) {
    const dias = Number(f.dados['dias'] ?? 0);
    if (dias < 3) continue;
    const membros = (f.dados['members'] as string[] | undefined) ?? [];
    const de = f.dados['hoje'] === hoje ? ((f.dados['de'] ?? {}) as Dados) : {};
    const silencios = await Promise.all(membros.map((m) => ler(env, `silencios/${m}`).catch(() => null)));
    for (const [i, quem] of membros.entries()) {
      if (de[`u${quem}`] === true) continue;
      if (silencios[i]?.['avisoFoguinho'] === false) continue;
      const outro = membros.find((m) => m !== quem) ?? '';
      const perfil = await ler(env, `users/${outro}`).catch(() => null);
      const nome = typeof perfil?.['displayName'] === 'string' ? perfil['displayName'] : 'seu amigo';
      await avisarPessoa(env, quem, {
        mensagem: `foguinho-${f.id}-${hoje}`,
        de: 'Loftchat',
        onde: 'Foguinho',
        texto: `🔥 O foguinho de ${dias} dias com ${nome} apaga hoje! Mande uma mensagem.`,
        conversa: `pv:${outro}`,
        abrir: `pv/${outro}`,
      }).catch(() => undefined);
      avisos++;
    }
  }
  return avisos;
}
