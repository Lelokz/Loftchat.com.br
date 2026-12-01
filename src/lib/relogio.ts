import { USING_EMULATOR } from './firebase';
import { pedirAoCarteiro } from './avisos';

/**
 * 0.20 O RELÓGIO DO LOFT. O horário das mensagens (`sentAt`) é gerado no
 * aparelho (ver firestore.ts: com o do servidor a mensagem pulava para o topo
 * por um instante). Mas cada aparelho tem o seu relógio: com o do Léo
 * atrasado em relação ao do amigo, TODA resposta dele aparecia ACIMA da
 * mensagem do amigo (01/12). Agora o Loft pergunta a hora ao carteiro e
 * corrige o próprio relógio por esse desvio.
 */

const CARTEIRO = USING_EMULATOR ? 'http://127.0.0.1:8799' : 'https://loftchat-carteiro.bevonesileonardo.workers.dev';

/** Quanto somar ao relógio do aparelho para dar a hora do servidor (ms). */
let desvio = 0;

/** Agora, no relógio do servidor (ms). */
export function agora(): number {
  return Date.now() + desvio;
}

/** Agora, no relógio do servidor, em ISO. */
export function agoraIso(): string {
  return new Date(agora()).toISOString();
}

/**
 * Pergunta a hora ao carteiro 3 vezes e fica com a resposta mais rápida (a
 * mais precisa: o meio da ida e volta é quando o servidor leu o relógio). Sem
 * rede, o relógio fica como estava.
 */
export async function acertarRelogio(): Promise<void> {
  let melhor: { ida: number; d: number } | null = null;
  for (let i = 0; i < 3; i++) {
    try {
      const t0 = Date.now();
      const r = await pedirAoCarteiro(`${CARTEIRO}/hora`, { cache: 'no-store' });
      const t1 = Date.now();
      if (!r.ok) continue;
      const corpo = (await r.json()) as { agora?: unknown };
      if (typeof corpo.agora !== 'number' || !Number.isFinite(corpo.agora)) continue;
      const ida = t1 - t0;
      const d = corpo.agora + ida / 2 - t1;
      if (melhor === null || ida < melhor.ida) melhor = { ida, d };
    } catch {
      // Sem rede agora: tenta de novo na próxima.
    }
  }
  if (melhor !== null) desvio = Math.round(melhor.d);
}

let ligado = false;

/** Acerta ao abrir, a cada 30 min e quando a internet volta. */
export function ligarRelogio(): void {
  if (ligado) return;
  ligado = true;
  void acertarRelogio();
  setInterval(() => void acertarRelogio(), 30 * 60_000);
  addEventListener('online', () => void acertarRelogio());
}
