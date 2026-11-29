/**
 * 0.17.5 SONS ORIGINAIS DO LOFT (ideia do Lucas): os sons de ligação,
 * de alguém entrando e saindo da chamada e de mensagem nova — feitos pelo
 * próprio Loft (sintetizados com o Web Audio, sem arquivo de ninguém), em
 * PACOTES que a pessoa escolhe em Configurações → Notificações:
 *
 *   - Loft: o som da casa (sininho em duas notas, roxinho);
 *   - Clássico: os bipes de antes;
 *   - Retrô: 8-bit, de videogame;
 *   - Suave: madeirinha (marimba), baixinho.
 *
 * Vale neste aparelho (localStorage).
 */

export type Pacote = 'loft' | 'classico' | 'retro' | 'suave';
export type Momento = 'ligacao' | 'entrou' | 'saiu' | 'mensagem';

export const PACOTES: Record<Pacote, string> = { loft: 'Loft', classico: 'Clássico', retro: 'Retrô 8-bit', suave: 'Suave' };
export const PACOTE_IDS = Object.keys(PACOTES) as Pacote[];

const CHAVE = 'loft:sons';

interface Ajustes {
  pacote: Pacote;
  entrouSaiu: boolean;
  mensagem: boolean;
}

export function ajustesDosSons(): Ajustes {
  try {
    const r = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<Ajustes>;
    return {
      pacote: PACOTE_IDS.includes(r.pacote as Pacote) ? (r.pacote as Pacote) : 'loft',
      entrouSaiu: r.entrouSaiu !== false,
      mensagem: r.mensagem === true,
    };
  } catch {
    return { pacote: 'loft', entrouSaiu: true, mensagem: false };
  }
}

export function mudarAjustesDosSons(m: Partial<Ajustes>): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...ajustesDosSons(), ...m }));
  } catch {
    // sem localStorage: vale até fechar
  }
}

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tom(c: AudioContext, tipo: OscillatorType, freq: number, inicio: number, dur: number, vol: number, ate?: number): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, inicio);
  if (ate !== undefined) o.frequency.exponentialRampToValueAtTime(ate, inicio + dur);
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(vol, inicio + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
  o.connect(g).connect(c.destination);
  o.start(inicio);
  o.stop(inicio + dur + 0.05);
}

/** As notas de cada pacote em cada momento: [tipo, frequência, atraso, duração, volume, glissando?]. */
type Nota = [OscillatorType, number, number, number, number, number?];
const NOTAS: Record<Pacote, Record<Momento, Nota[]>> = {
  loft: {
    ligacao: [['sine', 784, 0, 0.35, 0.16], ['sine', 1175, 0.18, 0.5, 0.14], ['sine', 988, 0.75, 0.35, 0.12], ['sine', 1319, 0.93, 0.55, 0.12]],
    entrou: [['sine', 660, 0, 0.18, 0.12], ['sine', 990, 0.1, 0.28, 0.12]],
    saiu: [['sine', 990, 0, 0.18, 0.11], ['sine', 620, 0.1, 0.3, 0.11]],
    mensagem: [['sine', 1046, 0, 0.18, 0.1], ['sine', 1568, 0.07, 0.3, 0.08]],
  },
  classico: {
    ligacao: [['sine', 660, 0, 0.3, 0.12], ['sine', 660, 0.4, 0.3, 0.12]],
    entrou: [['sine', 520, 0, 0.15, 0.1], ['sine', 780, 0.12, 0.2, 0.1]],
    saiu: [['sine', 780, 0, 0.15, 0.1], ['sine', 520, 0.12, 0.2, 0.1]],
    mensagem: [['sine', 880, 0, 0.18, 0.09]],
  },
  retro: {
    ligacao: [['square', 523, 0, 0.12, 0.08], ['square', 659, 0.13, 0.12, 0.08], ['square', 784, 0.26, 0.12, 0.08], ['square', 1047, 0.39, 0.3, 0.08]],
    entrou: [['square', 440, 0, 0.08, 0.07], ['square', 880, 0.09, 0.14, 0.07]],
    saiu: [['square', 880, 0, 0.08, 0.07], ['square', 440, 0.09, 0.14, 0.07]],
    mensagem: [['square', 1319, 0, 0.06, 0.06], ['square', 1760, 0.07, 0.1, 0.06]],
  },
  suave: {
    ligacao: [['triangle', 523, 0, 0.5, 0.18], ['triangle', 659, 0.25, 0.5, 0.16], ['triangle', 784, 0.5, 0.7, 0.14]],
    entrou: [['triangle', 587, 0, 0.35, 0.14], ['triangle', 880, 0.12, 0.45, 0.12]],
    saiu: [['triangle', 880, 0, 0.35, 0.12], ['triangle', 587, 0.12, 0.45, 0.12]],
    mensagem: [['triangle', 988, 0, 0.4, 0.12]],
  },
};

/** Toca o som do momento no pacote escolhido (ou num pacote dado, para ouvir). */
export function tocarSomDoLoft(momento: Momento, pacote: Pacote = ajustesDosSons().pacote): void {
  const c = audio();
  if (c === null) return;
  const t = c.currentTime + 0.02;
  for (const [tipo, freq, atraso, dur, vol, ate] of NOTAS[pacote][momento]) tom(c, tipo, freq, t + atraso, dur, vol, ate);
}

/** 0.19.5: os sons de mensagem da Loja (cosmético "som"). */
const SONS_DA_LOJA: Record<string, Nota[]> = {
  'som-bolha': [['sine', 420, 0, 0.12, 0.16, 980]],
  'som-moeda': [['square', 988, 0, 0.08, 0.06], ['square', 1319, 0.08, 0.32, 0.06]],
  'som-sinos-2026': [
    ['sine', 1568, 0, 0.6, 0.09],
    ['sine', 3136, 0, 0.35, 0.03],
    ['sine', 1319, 0.16, 0.6, 0.08],
    ['sine', 2637, 0.16, 0.3, 0.025],
    ['sine', 1760, 0.32, 0.8, 0.08],
    ['sine', 3520, 0.32, 0.4, 0.025],
  ],
};

/** Toca um som da Loja (false = esse id não é som). */
export function tocarSomDaLoja(id: string): boolean {
  const notas = SONS_DA_LOJA[id];
  if (notas === undefined) return false;
  const c = audio();
  if (c === null) return true;
  const t = c.currentTime + 0.02;
  for (const [tipo, freq, atraso, dur, vol, ate] of notas) tom(c, tipo, freq, t + atraso, dur, vol, ate);
  return true;
}
