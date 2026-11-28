/**
 * 0.15.5 EVENTOS SAZONAIS DO LOFT (aprovado 28/11/2026): datas do ano, cada
 * ano diferente, com mini-jogos e recompensas temáticas (tema, cosméticos,
 * insígnia com o ano marcado). O primeiro: NATAL NO LOFT 2026.
 *
 * Cada evento tem:
 *   - CALENDÁRIO (uma caixinha por dia; dá para abrir as dos dias que passaram);
 *   - MISSÕES (contadas pelo carteiro no que a pessoa já faz no Loft);
 *   - um MINI-JOGO (com recorde e placar entre amigos);
 *   - a INSÍGNIA do evento, para quem completa as missões.
 *
 * O progresso mora em `eventos/{uid}_{evento}` (só o carteiro escreve).
 * Este arquivo é o mesmo nos dois lados.
 */

export interface Premio {
  moedas?: number;
  cosmetico?: string;
}

export interface Missao {
  id: string;
  nome: string;
  desc: string;
  /** O contador em `eventos/{doc}.missoes.<conta>` (ou `recorde`, o do jogo). */
  conta: string;
  alvo: number;
  premio: Premio;
}

export interface Evento {
  id: string;
  nome: string;
  ano: number;
  /** Primeiro e último dia (hora de Brasília), inclusive. */
  inicio: string;
  fim: string;
  emoji: string;
  /** As caixinhas: do primeiro dia até `caixasAte`, uma por dia. */
  caixasAte: string;
  caixas: Record<string, Premio>;
  missoes: Missao[];
  jogo: { id: string; nome: string; desc: string; segundos: number; maxPontos: number };
  /** A insígnia de quem completa as missões (e o prêmio junto). */
  insignia: string;
  premioFinal: Premio;
  /** Os emojis que contam como "reação do evento". */
  emojis: string[];
  /** O texto que conta como "mensagem do evento". */
  frase: RegExp;
}

export const NATAL_2026: Evento = {
  id: 'natal2026',
  nome: 'Natal no Loft',
  ano: 2026,
  inicio: '2026-12-15',
  fim: '2026-12-31',
  emoji: '🎄',
  caixasAte: '2026-12-25',
  caixas: {
    '2026-12-15': { moedas: 20 },
    '2026-12-16': { cosmetico: 'ad-arvore-2026' },
    '2026-12-17': { moedas: 30 },
    '2026-12-18': { cosmetico: 'ad-boneco-2026' },
    '2026-12-19': { moedas: 30 },
    '2026-12-20': { cosmetico: 'ad-noel-2026' },
    '2026-12-21': { moedas: 40 },
    '2026-12-22': { cosmetico: 'aura-neve-2026' },
    '2026-12-23': { moedas: 50 },
    '2026-12-24': { cosmetico: 'ad-presente-2026' },
    '2026-12-25': { cosmetico: 'tema-natal-2026', moedas: 100 },
  },
  missoes: [
    { id: 'feliz', nome: 'Feliz Natal!', desc: 'Mande "feliz natal" 5 vezes (no grupo ou no privado).', conta: 'felizNatal', alvo: 5, premio: { moedas: 60 } },
    { id: 'clima', nome: 'Clima natalino', desc: 'Reaja 15 vezes com 🎄 🎅 🎁 ⛄ ❄️ ou ⭐.', conta: 'reacoesNatal', alvo: 15, premio: { cosmetico: 'ad-floco-2026' } },
    { id: 'ceia', nome: 'Ceia em call', desc: 'Fique 1 hora em chamada durante o evento.', conta: 'minutosCall', alvo: 60, premio: { cosmetico: 'aura-pisca-2026' } },
    { id: 'jogo', nome: 'Rei do Pega-presente', desc: 'Faça 40 pontos no Pega-presente.', conta: 'recorde', alvo: 40, premio: { cosmetico: 'aro-bengala-2026' } },
  ],
  jogo: {
    id: 'pega-presente',
    nome: 'Pega-presente',
    desc: 'Os presentes caem do céu: mexa o trenó e pegue o máximo em 30 segundos. Cuidado com o carvão!',
    segundos: 30,
    maxPontos: 120,
  },
  insignia: 'natal2026',
  premioFinal: { moedas: 150 },
  emojis: ['🎄', '🎅', '🎁', '⛄', '☃️', '❄️', '⭐', '🌟', '🤶'],
  frase: /feliz\s+natal/i,
};

export const EVENTOS: Evento[] = [NATAL_2026];
export const EVENTO_POR_ID: ReadonlyMap<string, Evento> = new Map(EVENTOS.map((e) => [e.id, e]));

/** Dia de Brasília (aaaa-mm-dd). */
export function diaDeBrasilia(ms = Date.now()): string {
  return new Date(ms - 3 * 3600_000).toISOString().slice(0, 10);
}

/** O evento no ar hoje (ou null). `forcar` = os testes (qualquer dia vale). */
export function eventoAtivo(ms = Date.now(), forcar = false): Evento | null {
  const hoje = diaDeBrasilia(ms);
  return EVENTOS.find((e) => forcar || (hoje >= e.inicio && hoje <= e.fim)) ?? null;
}

/** As caixinhas do evento, na ordem (dia, prêmio). */
export function caixasDo(e: Evento): Array<{ dia: string; premio: Premio }> {
  return Object.entries(e.caixas)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dia, premio]) => ({ dia, premio }));
}

/** A chave da caixinha no documento ("c1215"). */
export function chaveDaCaixa(dia: string): string {
  return `c${dia.slice(5, 7)}${dia.slice(8, 10)}`;
}
