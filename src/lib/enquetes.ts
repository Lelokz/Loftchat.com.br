/**
 * ENQUETES (0.18.5, maquete aprovada em 29/11).
 *
 * A enquete é uma mensagem (`kind: 'enquete'`, no grupo ou no PV): o `body` é
 * a pergunta e `enquete` traz as opções, se aceita várias respostas e quando
 * termina. Os votos ficam na própria mensagem, em `votos.<uid>` = os números
 * das opções escolhidas — cada pessoa só mexe no seu (a regra do banco cobra),
 * igual às reações. Quem criou (ou quem modera o grupo) encerra antes do prazo
 * com `encerrada: true`.
 */

export const MIN_OPCOES = 2;
export const MAX_OPCOES = 10;
export const MAX_PERGUNTA = 150;
export const MAX_OPCAO = 80;

/** Os prazos da janela de criar (0 = sem prazo). */
export const PRAZOS: { rotulo: string; ms: number }[] = [
  { rotulo: '1 hora', ms: 60 * 60_000 },
  { rotulo: '1 dia', ms: 24 * 60 * 60_000 },
  { rotulo: '3 dias', ms: 3 * 24 * 60 * 60_000 },
  { rotulo: '1 semana', ms: 7 * 24 * 60 * 60_000 },
  { rotulo: 'Sem prazo', ms: 0 },
];

/** Como a enquete chega na tela (já limpa). */
export interface Enquete {
  opcoes: string[];
  multipla: boolean;
  /** Quando termina (ms desde 1970); 0 = sem prazo. */
  fimMs: number;
  encerrada: boolean;
  /** uid → números das opções escolhidas. */
  votos: Record<string, number[]>;
}

/** O que vai para o banco ao criar. */
export interface EnqueteNova {
  opcoes: string[];
  multipla: boolean;
  fimMs: number;
}

/**
 * Lê a enquete do documento. O banco só confere o formato; aqui sai o que
 * vier estranho (opção que não é texto, voto em opção que não existe…).
 */
export function lerEnquete(data: Record<string, unknown>): Enquete | undefined {
  if (data['kind'] !== 'enquete') return undefined;
  const e = data['enquete'] as Record<string, unknown> | undefined;
  if (typeof e !== 'object' || e === null || !Array.isArray(e['opcoes'])) return undefined;
  const opcoes = (e['opcoes'] as unknown[])
    .filter((o): o is string => typeof o === 'string')
    .map((o) => o.slice(0, MAX_OPCAO))
    .slice(0, MAX_OPCOES);
  if (opcoes.length < MIN_OPCOES) return undefined;
  const multipla = e['multipla'] === true;
  const votos: Record<string, number[]> = {};
  const brutos = data['votos'];
  if (typeof brutos === 'object' && brutos !== null) {
    for (const [uid, lista] of Object.entries(brutos as Record<string, unknown>)) {
      if (!Array.isArray(lista)) continue;
      const nums = [...new Set(lista.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < opcoes.length))];
      const validos = multipla ? nums : nums.slice(0, 1);
      if (validos.length > 0) votos[uid] = validos;
    }
  }
  const fim = e['fimMs'];
  return {
    opcoes,
    multipla,
    fimMs: typeof fim === 'number' && Number.isFinite(fim) && fim > 0 ? fim : 0,
    encerrada: data['encerrada'] === true,
    votos,
  };
}

/** Já acabou (encerrada à mão ou passou do prazo)? */
export function terminou(e: Enquete, agora = Date.now()): boolean {
  return e.encerrada || (e.fimMs > 0 && agora >= e.fimMs);
}

/** Quantos votaram em cada opção, e quantas PESSOAS votaram no total. */
export function contar(e: Enquete): { porOpcao: string[][]; pessoas: number } {
  const porOpcao: string[][] = e.opcoes.map(() => []);
  for (const [uid, lista] of Object.entries(e.votos)) for (const n of lista) porOpcao[n]?.push(uid);
  return { porOpcao, pessoas: Object.keys(e.votos).length };
}

/** A porcentagem de uma opção (sobre as pessoas que votaram). */
export function porcentagem(votosDaOpcao: number, pessoas: number): number {
  return pessoas === 0 ? 0 : Math.round((votosDaOpcao / pessoas) * 100);
}

/** "termina em 1 dia", "termina em 40 min", "encerrou sábado 18:00"… */
export function textoDoPrazo(e: Enquete, agora = Date.now()): string {
  if (terminou(e, agora)) {
    if (e.encerrada || e.fimMs === 0) return 'encerrada';
    const fim = new Date(e.fimMs);
    const dia = fim.toLocaleDateString('pt-BR', { weekday: 'long' });
    return `encerrou ${dia} ${fim.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  }
  if (e.fimMs === 0) return 'sem prazo';
  const falta = e.fimMs - agora;
  const min = Math.ceil(falta / 60_000);
  if (min < 60) return `termina em ${min} min`;
  const horas = Math.round(min / 60);
  if (horas < 24) return `termina em ${horas} ${horas === 1 ? 'hora' : 'horas'}`;
  const dias = Math.round(horas / 24);
  return `termina em ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

/** As opções que ganharam (empate = todas as empatadas); nenhuma sem voto. */
export function vencedoras(e: Enquete): number[] {
  const { porOpcao } = contar(e);
  const maior = Math.max(0, ...porOpcao.map((l) => l.length));
  if (maior === 0) return [];
  return porOpcao.flatMap((l, i) => (l.length === maior ? [i] : []));
}
