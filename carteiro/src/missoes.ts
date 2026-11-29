/**
 * 0.19.5 MISSÕES DO LOFT — o lado do carteiro (o catálogo é src/lib/missoes.ts).
 *
 * Conta junto do que o carteiro já conta para as insígnias (mensagem, reação,
 * chamada, jogo aberto no PC, voto em enquete, foguinhos) e PAGA sozinho a
 * missão que completar: as Loft Coins, uma vez só (marcasDeConquista).
 *
 * Para não gastar leitura à toa: só conta o que alguma missão de HOJE (ou da
 * semana) dessa pessoa usa.
 */

import { deJogoDe, diaDeHoje, diariasDe, docDaSemana, docDoDia, domingoDe, jogosDasMissoes, semanaisDe } from '../../src/lib/missoes';
import type { JogosDasMissoes, Missao } from '../../src/lib/missoes';
import { ler, lerVarios } from './index';
import type { Env } from './index';
import { gravarTudo } from './insignias';
import type { Escrita } from './insignias';
import { escritaDeMoedas } from './moedas';

type Dados = Record<string, unknown>;

export interface Contagem {
  /** Soma nos contadores do dia e da semana. */
  somar?: Record<string, number>;
  /** Valor novo (só se for MAIOR): os foguinhos acesos. */
  maximo?: Record<string, number>;
  /** Um jogo novo na semana (a chave do jogo). */
  jogoDaSemana?: string;
  /** Os jogos do perfil já lidos (quem conta jogo lê `users/{uid}`). */
  jogos?: JogosDasMissoes;
}

const valorDe = (doc: Dados | null, conta: string): number => Number(((doc?.['n'] ?? {}) as Dados)[conta] ?? 0);

/**
 * Conta para as missões de hoje e da semana de alguém e paga as que fecharem.
 * Nunca derruba quem chamou (a mensagem, a reação…): erro só vai para o log.
 */
export async function contarMissoes(env: Env, uid: string, c: Contagem): Promise<void> {
  try {
    await contar(env, uid, c);
  } catch (e) {
    console.log('missões:', e instanceof Error ? e.message : String(e));
  }
}

async function contar(env: Env, uid: string, c: Contagem): Promise<void> {
  const dia = diaDeHoje();
  const domingo = domingoDe(dia);
  const jogos = c.jogos ?? {};
  const deJogo = deJogoDe(jogos);
  const doDia = [...diariasDe(uid, dia), ...deJogo.filter((m) => m.semanal !== true)];
  const daSemana = [...semanaisDe(uid, domingo), ...deJogo.filter((m) => m.semanal === true)];
  const usa = (lista: Missao[], conta: string): boolean => lista.some((m) => m.conta === conta);

  const somar = c.somar ?? {};
  const maximo = c.maximo ?? {};
  const somaDia = Object.fromEntries(Object.entries(somar).filter(([k, v]) => v > 0 && usa(doDia, k)));
  const somaSemana = Object.fromEntries(Object.entries(somar).filter(([k, v]) => v > 0 && usa(daSemana, k)));
  const maxSemana = Object.fromEntries(Object.entries(maximo).filter(([k]) => usa(daSemana, k)));
  const novoJogo = c.jogoDaSemana !== undefined && usa(daSemana, 'jogosDiferentes') ? c.jogoDaSemana : undefined;
  if (Object.keys(somaDia).length === 0 && Object.keys(somaSemana).length === 0 && Object.keys(maxSemana).length === 0 && novoJogo === undefined) return;

  const caminhoDia = `missoes/${docDoDia(uid, dia)}`;
  const caminhoSemana = `missoes/${docDaSemana(uid, domingo)}`;
  const [docSemana] = await lerVarios(env, [caminhoSemana]);

  const escritas: Escrita[] = [];
  if (Object.keys(somaDia).length > 0) {
    escritas.push({ caminho: caminhoDia, definir: { uid, dia }, somar: Object.fromEntries(Object.entries(somaDia).map(([k, v]) => [`n.${k}`, v])) });
  }
  const definirSemana: Dados = {};
  for (const [k, v] of Object.entries(maxSemana)) if (v > valorDe(docSemana, k)) definirSemana[`n.${k}`] = v;
  let jogosNaSemana = valorDe(docSemana, 'jogosDiferentes');
  if (novoJogo !== undefined) {
    const vistos = (docSemana?.['jogos'] ?? {}) as Dados;
    if (vistos[novoJogo] === undefined && Object.keys(vistos).length < 30) {
      jogosNaSemana = Object.keys(vistos).length + 1;
      definirSemana[`jogos.${novoJogo}`] = true;
      definirSemana['n.jogosDiferentes'] = jogosNaSemana;
    }
  }
  if (Object.keys(somaSemana).length > 0 || Object.keys(definirSemana).length > 0) {
    escritas.push({
      caminho: caminhoSemana,
      definir: { uid, semana: domingo, ...definirSemana },
      somar: Object.fromEntries(Object.entries(somaSemana).map(([k, v]) => [`n.${k}`, v])),
    });
  }
  if (escritas.length === 0) return;
  await gravarTudo(env, escritas);

  // As que fecharam: paga (cada uma com a própria marca). Lê DEPOIS de somar —
  // várias contagens ao mesmo tempo (mensagens seguidas) somam cada uma a sua, e
  // a última a ler vê o total.
  const [agoraDia, agoraSemana] = await lerVarios(env, [caminhoDia, caminhoSemana]);
  const depoisDia = (conta: string): number => valorDe(agoraDia, conta);
  const depoisSemana = (conta: string): number => Math.max(valorDe(agoraSemana, conta), conta === 'jogosDiferentes' ? jogosNaSemana : 0);
  const pagar = async (m: Missao, doc: Dados | null, chave: string, caminhoDoc: string, depois: number): Promise<void> => {
    if (depois < m.alvo) return;
    if (((doc?.['pego'] ?? {}) as Dados)[m.id] !== undefined) return;
    await gravarTudo(env, [
      { caminho: `marcasDeConquista/mis_${uid}_${chave}_${m.id}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true },
      { caminho: caminhoDoc, definir: { [`pego.${m.id}`]: new Date().toISOString() } },
      escritaDeMoedas(uid, m.moedas, `Missão: ${m.nome}`),
    ]);
  };
  for (const m of doDia) if (somaDia[m.conta] !== undefined) await pagar(m, agoraDia, dia, caminhoDia, depoisDia(m.conta));
  for (const m of daSemana) {
    const mexeu = somaSemana[m.conta] !== undefined || maxSemana[m.conta] !== undefined || (m.conta === 'jogosDiferentes' && novoJogo !== undefined);
    if (mexeu) await pagar(m, agoraSemana, `s${domingo}`, caminhoSemana, depoisSemana(m.conta));
  }
}

/** Os jogos do perfil para as missões de jogo (uma leitura, só quando está jogando). */
export async function jogosDoPerfil(env: Env, uid: string): Promise<JogosDasMissoes> {
  const usuario = await ler(env, `users/${uid}`).catch(() => null);
  return jogosDasMissoes(usuario?.['jogos']);
}
