/**
 * 0.14.5 RETROSPECTIVA — os CONTADORES (a tela só aparece em dez/2027).
 *
 * Aprovado pelo Léo em 28/11/2026: a retrospectiva conta a partir de
 * 1º/jan/2027 (hora de Brasília), um documento por pessoa por ano:
 * `retrospectiva/{uid}_{ano}`. Só o carteiro escreve; a pessoa lê o dela.
 *
 * Conta junto das insígnias (mesma escrita, sem leitura a mais): mensagens
 * (por tipo, por hora do dia, por mês, por dia), com quem mais conversou no
 * privado, em que grupo, emojis, reações, minutos de chamada e de câmera, e
 * minutos por jogo. As chaves de pessoa/grupo levam uma letra na frente
 * (`u…`, `g…`) porque um uid pode começar com número e o caminho do campo
 * não aceita.
 */

import type { Escrita } from './insignias';

type Dados = Record<string, unknown>;

/** O primeiro dia que conta. No teste, `RETRO_DESDE` antecipa. */
const DESDE_PADRAO = '2027-01-01';
const MINUTO = 60_000;

export interface EnvRetro {
  RETRO_DESDE?: string;
}

/** Hora de Brasília (UTC−3). */
function local(ms: number): Date {
  return new Date(ms - 3 * 60 * MINUTO);
}

/** O ano da retrospectiva deste momento, ou null se ainda não começou a contar. */
export function anoDaRetro(env: EnvRetro, ms = Date.now()): string | null {
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(env.RETRO_DESDE ?? '') ? env.RETRO_DESDE! : DESDE_PADRAO;
  const dia = local(ms).toISOString().slice(0, 10);
  if (dia < desde) return null;
  return dia.slice(0, 4);
}

/** Uma chave curta (para emoji e nome de jogo, que não valem como campo). */
export function chaveCurta(texto: string): string {
  let h = 5381;
  for (const c of texto) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0;
  return `k${h.toString(36)}`;
}

const SEGURO = /^[A-Za-z0-9]{1,40}$/;

/** A escrita da retrospectiva (null = antes de 2027: não conta nada). */
export function escritaDaRetro(env: EnvRetro, uid: string, ms: number, somar: Record<string, number>, definir: Dados = {}): Escrita | null {
  const ano = anoDaRetro(env, ms);
  if (ano === null || !SEGURO.test(uid)) return null;
  const limpos: Record<string, number> = {};
  for (const [k, v] of Object.entries(somar)) if (v !== 0 && Number.isFinite(v)) limpos[k] = v;
  if (Object.keys(limpos).length === 0 && Object.keys(definir).length === 0) return null;
  return { caminho: `retrospectiva/${uid}_${ano}`, somar: limpos, definir: { ...definir, ano: Number(ano), uid, atualizadoEm: new Date().toISOString() } };
}

const EMOJI = /\p{Extended_Pictographic}/gu;
const TIPOS: Record<string, string> = { image: 'fotos', video: 'videos', audio: 'audios', file: 'arquivos', sticker: 'figurinhas', gif: 'gifs' };

/** Uma mensagem mandada (o /avisar já conferiu que é dessa pessoa e é nova). */
export function retroDaMensagem(env: EnvRetro, uid: string, tipo: 'grupo' | 'pv', msg: Dados): Escrita | null {
  const ms = Date.parse(String(msg['sentAt'])) || Date.now();
  const quando = local(ms);
  const hora = String(quando.getUTCHours()).padStart(2, '0');
  const mes = String(quando.getUTCMonth() + 1).padStart(2, '0');
  const dia = quando.toISOString().slice(5, 10).replace('-', '');
  const somar: Record<string, number> = { mensagens: 1, [`horas.h${hora}`]: 1, [`meses.m${mes}`]: 1 };
  const definir: Dados = { [`dias.d${dia}`]: true };
  const midia = TIPOS[String(msg['kind'])];
  if (midia !== undefined) somar[`porTipo.${midia}`] = 1;
  if (tipo === 'pv') {
    somar['noPrivado'] = 1;
    const outro = String(msg['threadId'] ?? '').split('_').find((u) => u !== uid) ?? '';
    if (SEGURO.test(outro)) somar[`porAmigo.u${outro}`] = 1;
    const chamada = msg['chamada'] as Dados | undefined;
    if (chamada !== undefined && chamada['perdida'] !== true) somar['ligacoes'] = 1;
  } else {
    somar['emGrupo'] = 1;
    const grupo = String(msg['groupId'] ?? '');
    if (SEGURO.test(grupo)) somar[`porGrupo.g${grupo}`] = 1;
  }
  const corpo = String(msg['body'] ?? '');
  const emojis = (corpo.match(EMOJI) ?? []).slice(0, 20);
  for (const e of emojis) {
    const k = chaveCurta(e);
    somar[`emojis.${k}`] = (somar[`emojis.${k}`] ?? 0) + 1;
    definir[`emojiDe.${k}`] = e;
  }
  if ((corpo.match(/k/gi)?.length ?? 0) >= 6) somar['risadas'] = 1;
  return escritaDaRetro(env, uid, ms, somar, definir);
}

/** Uma reação dada (e a recebida vai para o autor). */
export function retroDaReacao(env: EnvRetro, uid: string, emoji: string, recebeu: boolean): Escrita | null {
  const k = chaveCurta(emoji);
  const somar: Record<string, number> = recebeu ? { reacoesRecebidas: 1 } : { reacoesDadas: 1, [`reacoes.${k}`]: 1 };
  return escritaDaRetro(env, uid, Date.now(), somar, recebeu ? {} : { [`emojiDe.${k}`]: emoji });
}

/** Minutos de chamada (a batida de 5 em 5 min do app). */
export function retroDaVoz(env: EnvRetro, uid: string, minutos: number, camera: number, grupo: string): Escrita | null {
  if (minutos <= 0) return null;
  const somar: Record<string, number> = { minutosVoz: minutos };
  if (camera > 0) somar['minutosCamera'] = camera;
  if (SEGURO.test(grupo)) somar[`vozPorGrupo.g${grupo}`] = minutos;
  return escritaDaRetro(env, uid, Date.now(), somar);
}

/** Minutos de jogo (a batida do "Jogando agora"). */
export function retroDoJogo(env: EnvRetro, uid: string, nome: string, minutos: number): Escrita | null {
  if (minutos <= 0 || nome === '') return null;
  const k = chaveCurta(nome.toLowerCase());
  return escritaDaRetro(env, uid, Date.now(), { minutosJogo: minutos, [`jogos.${k}`]: minutos }, { [`jogoNome.${k}`]: nome.slice(0, 80) });
}
