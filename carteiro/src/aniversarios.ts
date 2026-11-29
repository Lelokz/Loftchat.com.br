/**
 * 0.16.0 ANIVERSÁRIOS (aprovado 28/11/2026).
 *
 * A pessoa põe o dia e o mês em Configurações → Perfil (`users/{uid}.aniversario`
 * = 'MM-DD'; o ano não entra). Às 9h do dia (cron), o carteiro:
 *   - avisa os amigos ("Hoje é aniversário do Lucas 🎂");
 *   - dá o presente do Loft para quem faz aniversário (100 moedas, uma vez por
 *     ano) e a insígnia "Parabéns pra você".
 * O app mostra o 🎂 ao lado do nome no dia e a faixa "mande os parabéns" no privado.
 */

import { avisarPessoa, ler } from './index';
import type { Env } from './index';
import { consultar, contarPara, diaDe } from './insignias';
import { escritaDeMoedas } from './moedas';

export const PRESENTE_DE_ANIVERSARIO = 100;

export async function avisarAniversarios(env: Env): Promise<number> {
  const hoje = diaDe();
  const mmdd = hoje.slice(5);
  const ano = hoje.slice(0, 4);
  const aniversariantes = await consultar(env, 'users', [['aniversario', 'EQUAL', mmdd]], ['displayName'], 200);
  let avisos = 0;
  for (const a of aniversariantes) {
    const nome = typeof a.dados['displayName'] === 'string' ? a.dados['displayName'] : 'Seu amigo';
    // O presente (uma vez por ano: a marca não deixa repetir).
    const novas = await contarPara(env, a.id, { maximo: { aniversarioNoLoft: 1 } }, undefined, [
      { caminho: `marcasDeConquista/aniv_${a.id}_${ano}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true },
      escritaDeMoedas(a.id, PRESENTE_DE_ANIVERSARIO, 'Presente de aniversário do Loft'),
    ]).catch(() => null);
    if (novas === null) continue; // já foi feito hoje
    await avisarPessoa(env, a.id, {
      mensagem: `aniversario-${a.id}-${ano}`,
      de: 'Loftchat',
      onde: 'Aniversário',
      texto: `🎂 Feliz aniversário, ${nome}! O Loft te deu ${PRESENTE_DE_ANIVERSARIO} Loft Coins de presente.`,
      conversa: '',
      abrir: '',
    }).catch(() => undefined);
    const amizades = await consultar(env, 'friendships', [['members', 'ARRAY_CONTAINS', a.id]], ['members', 'status'], 500);
    for (const f of amizades) {
      if (f.dados['status'] !== 'accepted') continue;
      const amigo = ((f.dados['members'] as string[] | undefined) ?? []).find((m) => m !== a.id);
      if (amigo === undefined) continue;
      const silencio = await ler(env, `silencios/${amigo}`).catch(() => null);
      if (silencio?.['avisoAniversario'] === false) continue;
      await avisarPessoa(env, amigo, {
        mensagem: `aniversario-${a.id}-${ano}-${amigo}`,
        de: 'Loftchat',
        onde: 'Aniversário',
        texto: `🎂 Hoje é aniversário de ${nome}! Mande os parabéns.`,
        conversa: `pv:${a.id}`,
        abrir: `pv/${a.id}`,
      }).catch(() => undefined);
      avisos++;
    }
  }
  return avisos;
}
