/** 1.0: as contas de data dos eventos do servidor (o app e o carteiro usam as mesmas). */

export const SEMANA_MS = 7 * 86_400_000;
/** Um evento fica "acontecendo agora" por 3 horas. */
export const DURACAO_MS = 3 * 3600_000;

/** A hora que vale agora: o de toda semana que já acabou pula para a próxima. */
export function proximaVez(quando: string, semanal: boolean, agora = Date.now()): string {
  const passou = agora - DURACAO_MS - Date.parse(quando);
  if (!semanal || !(passou >= 0)) return quando;
  return new Date(Date.parse(quando) + (Math.floor(passou / SEMANA_MS) + 1) * SEMANA_MS).toISOString();
}

const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Em Brasília no carteiro (que roda em UTC); no app, o fuso do aparelho. */
function noFuso(iso: string, fusoMin: number): Date {
  return new Date(Date.parse(iso) - fusoMin * 60_000);
}

export function horaDe(iso: string, fusoMin = 180): string {
  return noFuso(iso, fusoMin).toISOString().slice(11, 16);
}

/** "sexta, 11 de dezembro, às 20:00". */
export function diaPorExtenso(iso: string, fusoMin = 180): string {
  const d = noFuso(iso, fusoMin);
  return `${SEMANA[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}, às ${horaDe(iso, fusoMin)}`;
}

export function diaDaSemana(iso: string, fusoMin = 180): string {
  return SEMANA[noFuso(iso, fusoMin).getUTCDay()]!;
}
