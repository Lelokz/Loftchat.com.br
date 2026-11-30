import caixinha from './sons/caixinha.ogg';
import bater from './sons/bater.ogg';
import explodir from './sons/explodir.ogg';
import faixa from './sons/faixa.ogg';
import fase from './sons/fase.ogg';
import fim from './sons/fim.ogg';
import moeda from './sons/moeda.ogg';
import musicaDeck from './sons/musica-deck.ogg';
import musicaAlegria from './sons/musica-alegria.ogg';
import musicaCarol from './sons/musica-carol.ogg';
import musicaJingle from './sons/musica-jingle.ogg';
import musicaNoiteFeliz from './sons/musica-noitefeliz.ogg';
import musicaTannenbaum from './sons/musica-tannenbaum.ogg';
import musicaWewish from './sons/musica-wewish.ogg';
import pegar from './sons/pegar.ogg';
import recorde from './sons/recorde.ogg';

/**
 * O SOM DO NATAL NO LOFT (29/11): as músicas dos mini-jogos (chiptune feito
 * para o Loft, com 7 clássicas de Natal de domínio público) e
 * os efeitos. As músicas tocam SORTEADAS, uma depois da outra, sem repetir a
 * que acabou de tocar, nos dois jogos.
 *
 * Web Audio (e não <audio>): o efeito sai na hora, sem atraso. Tudo só começa
 * depois de um clique (Jogar), como os navegadores exigem.
 */

export type Efeito = 'pegar' | 'moeda' | 'faixa' | 'bater' | 'explodir' | 'fase' | 'recorde' | 'caixinha' | 'fim';

const EFEITOS: Record<Efeito, string> = { pegar, moeda, faixa, bater, explodir, fase, recorde, caixinha, fim };
// 30/11: só clássicas de Natal (aprovadas pelo Léo em áudio); as duas melodias inventadas saíram.
const MUSICAS = [musicaJingle, musicaNoiteFeliz, musicaAlegria, musicaCarol, musicaWewish, musicaTannenbaum, musicaDeck];

/** Volume de cada efeito (os que tocam toda hora ficam mais baixos). */
const VOLUME: Record<Efeito, number> = { pegar: 0.55, moeda: 0.7, faixa: 0.3, bater: 0.85, explodir: 0.9, fase: 0.8, recorde: 0.85, caixinha: 0.85, fim: 0.8 };

const CHAVE = 'loft:natal-som';

interface Preferencias {
  musica: boolean;
  efeitos: boolean;
}

export function preferenciasDoSom(): Preferencias {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<Preferencias>;
    return { musica: p.musica !== false, efeitos: p.efeitos !== false };
  } catch {
    return { musica: true, efeitos: true };
  }
}

export function mudarPreferencia(qual: keyof Preferencias, ligado: boolean): void {
  const p = { ...preferenciasDoSom(), [qual]: ligado };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(p));
  } catch {
    // sem localStorage: vale só agora
  }
  if (qual === 'musica') {
    if (ligado && tocando) void proximaMusica();
    else pararSoAMusica();
  }
}

let ctx: AudioContext | null = null;
let saidaMusica: GainNode | null = null;
let saidaEfeitos: GainNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

function contexto(): AudioContext | null {
  if (ctx === null) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
    saidaMusica = ctx.createGain();
    saidaMusica.gain.value = 0.32;
    saidaMusica.connect(ctx.destination);
    saidaEfeitos = ctx.createGain();
    saidaEfeitos.gain.value = 0.75;
    saidaEfeitos.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

function carregar(url: string): Promise<AudioBuffer | null> {
  let p = buffers.get(url);
  if (p === undefined) {
    const c = contexto();
    p =
      c === null
        ? Promise.resolve(null)
        : fetch(url)
            .then((r) => r.arrayBuffer())
            .then((b) => c.decodeAudioData(b))
            .catch(() => null);
    buffers.set(url, p);
  }
  return p;
}

/** Toca um efeito (se os efeitos estiverem ligados). */
export function efeito(qual: Efeito): void {
  if (!preferenciasDoSom().efeitos) return;
  const c = contexto();
  if (c === null || saidaEfeitos === null) return;
  void carregar(EFEITOS[qual]).then((b) => {
    if (b === null || saidaEfeitos === null) return;
    const g = c.createGain();
    g.gain.value = VOLUME[qual];
    g.connect(saidaEfeitos);
    const s = c.createBufferSource();
    s.buffer = b;
    s.connect(g);
    s.start();
  });
}

/* ------------------------------- as músicas ------------------------------- */

let tocando = false;
let fonte: { s: AudioBufferSourceNode; g: GainNode } | null = null;
let ultima = -1;
let saco: number[] = [];

/** Sorteia a próxima: todas tocam antes de repetir, e nunca a mesma duas vezes seguidas. */
function sortearMusica(): number {
  if (saco.length === 0) {
    saco = MUSICAS.map((_, i) => i).filter((i) => i !== ultima);
    for (let i = saco.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [saco[i], saco[j]] = [saco[j]!, saco[i]!];
    }
    if (ultima >= 0) saco.splice(1 + Math.floor(Math.random() * saco.length), 0, ultima);
  }
  ultima = saco.shift()!;
  return ultima;
}

async function proximaMusica(): Promise<void> {
  pararSoAMusica();
  if (!tocando || !preferenciasDoSom().musica) return;
  const c = contexto();
  if (c === null || saidaMusica === null) return;
  const i = sortearMusica();
  const b = await carregar(MUSICAS[i]!);
  if (b === null || !tocando || !preferenciasDoSom().musica || fonte !== null) return;
  const g = c.createGain();
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(1, c.currentTime + 0.8);
  g.connect(saidaMusica);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(g);
  // Cada música toca duas vezes seguidas (são curtas) e então vem outra.
  s.loop = true;
  s.start();
  const atual = { s, g };
  fonte = atual;
  window.setTimeout(
    () => {
      if (fonte === atual) void proximaMusica();
    },
    b.duration * 2 * 1000,
  );
}

function pararSoAMusica(): void {
  if (fonte === null || ctx === null) return;
  const { s, g } = fonte;
  fonte = null;
  const agora = ctx.currentTime;
  g.gain.cancelScheduledValues(agora);
  g.gain.setValueAtTime(g.gain.value, agora);
  g.gain.linearRampToValueAtTime(0, agora + 0.5);
  try {
    s.stop(agora + 0.55);
  } catch {
    // já parou
  }
}

/** Começa as músicas (o jogo abriu). Chame depois de um clique. */
export function comecarMusica(): void {
  if (tocando) return;
  tocando = true;
  void proximaMusica();
}

/** Para as músicas (o jogo fechou). */
export function pararMusica(): void {
  tocando = false;
  pararSoAMusica();
}

/** Já baixa e prepara tudo (ao abrir a tela do jogo), para o primeiro som não atrasar. */
export function prepararSons(): void {
  for (const u of Object.values(EFEITOS)) void carregar(u);
}
