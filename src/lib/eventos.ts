/**
 * EVENTOS SAZONAIS DO LOFT. 0.15.5 criou; 0.19.5 refez o Natal do zero com o
 * Léo (maquete aprovada em 29/11/2026): datas do ano, mini-jogos e prêmios
 * com o ano marcado.
 *
 * Tudo vira FLOCOS ❄ (os pontos do evento): a caixinha do dia, as missões do
 * evento e as partidas dos mini-jogos. Os flocos liberam a TRILHA de prêmios
 * sozinhos (sem botão de pegar). As partidas também dão Loft Coins, com teto
 * por dia para não virar farm.
 *
 * O progresso mora em `eventos/{uid}_{evento}` (só o carteiro escreve, todo
 * mundo com conta lê — o placar dos amigos). Este arquivo é o mesmo nos dois
 * lados.
 */

export interface Premio {
  moedas?: number;
  cosmetico?: string;
  flocos?: number;
  /** Uma insígnia do evento: o contador e o nível (`insignias/{uid}.n`). */
  insignia?: { conta: string; nivel: number };
}

/**
 * Os mini-jogos. 'salto' é o Rumo à Vila (os pontos são os METROS, até 5.000 =
 * chegou na Vila); 'semfim' é o modo sem fim dele. Nos dois, empatou nos
 * metros, vale quem pegou mais presentes.
 *
 * 30/11: os TRÊS têm um objetivo que "zera" o jogo (Pega: 200 presentes numa
 * partida; Corrida: 500 na sacola; Rumo à Vila: chegar na Vila) e, depois de
 * zerar, um modo sem fim (cada vez mais difícil), com recorde separado.
 */
export type JogoDoEvento = 'pega' | 'corrida' | 'salto' | 'semfim' | 'pegasemfim' | 'corridasemfim';

/** Os 3 jogos (o modo normal de cada um). */
export type JogoBase = 'pega' | 'corrida' | 'salto';

/** O objetivo que zera cada jogo (e libera o sem fim dele). */
export const PARA_ZERAR: Record<JogoBase, number> = { pega: 200, corrida: 500, salto: 5000 };

/** O modo sem fim de cada jogo. */
export const SEM_FIM_DO_JOGO: Record<JogoBase, JogoDoEvento> = { pega: 'pegasemfim', corrida: 'corridasemfim', salto: 'semfim' };

/** De que jogo é este modo (o sem fim é do mesmo jogo). */
export function baseDoJogo(jogo: JogoDoEvento): JogoBase {
  return jogo === 'pegasemfim' ? 'pega' : jogo === 'corridasemfim' ? 'corrida' : jogo === 'semfim' ? 'salto' : jogo;
}

/** É um modo sem fim? */
export function ehSemFim(jogo: JogoDoEvento): boolean {
  return baseDoJogo(jogo) !== jogo;
}

/**
 * Os recordes de cada jogo e, nos jogos em metros (Rumo à Vila), os presentes
 * da partida do recorde (o desempate de quem chegou na Vila).
 */
export type Recordes = Record<JogoDoEvento, number> & { presentes: Partial<Record<JogoDoEvento, number>> };

export function recordesVazios(): Recordes {
  return { pega: 0, corrida: 0, salto: 0, semfim: 0, pegasemfim: 0, corridasemfim: 0, presentes: {} };
}

/** Os jogos que medem em metros (e desempatam pelos presentes). */
export const JOGOS_EM_METROS: readonly JogoDoEvento[] = ['salto', 'semfim'];

/** A Vila do Papai Noel: chegou = 5.000 m no Rumo à Vila. */
export const METROS_DA_VILA = 5000;

export interface MissaoDoEvento {
  id: string;
  icone: string;
  nome: string;
  /** O contador: `missoes.<conta>` do documento, ou `recordes.<jogo>`. */
  conta: string;
  alvo: number;
  unidade?: 'min';
  premio: Premio;
  /** O dia em que ela LIBERA (aaaa-mm-dd). As de antes continuam valendo até o fim. */
  libera: string;
}

export interface DegrauDaTrilha {
  flocos: number;
  icone: string;
  nome: string;
  /** "Moldura animada", "Insígnia"… */
  tipo: string;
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
  /** As caixinhas, uma por dia (a última é "a grande"). */
  caixas: Record<string, Premio>;
  missoes: MissaoDoEvento[];
  trilha: DegrauDaTrilha[];
  jogos: Array<{ id: JogoDoEvento; nome: string; desc: string }>;
  /** Teto de flocos por dia vindos das partidas (as moedas: só a melhor partida do dia de cada jogo paga). */
  tetoFlocosDosJogos: number;
  /** Os emojis que contam como "reação do evento". */
  emojis: string[];
  /** O texto que conta como "mensagem do evento". */
  frase: RegExp;
}

const CAIXA = 30;

/**
 * AS MISSÕES DO EVENTO (29/11, pedido do Léo: "no mínimo 100 por evento").
 * Escadas por contador (cada degrau pede mais), liberando aos poucos: umas 7
 * novas por dia; as de antes continuam valendo até o fim do evento. Todas dá
 * para TODO MUNDO fazer (nada de jogo que a pessoa pode não ter): os dois
 * mini-jogos, caixinhas, a frase e os emojis do evento, call, mensagens,
 * figurinhas, fotos, áudios, flocos e a trilha.
 */
interface Escada {
  base: string;
  icone: string;
  conta: string;
  unidade?: 'min';
  alvos: number[];
  nome: (n: number) => string;
  /** Flocos (ou moedas, nas de flocos) do primeiro e do último degrau. */
  de: number;
  ate: number;
  moedas?: boolean;
  /** Ids antigos (0.19.5) de alguns degraus, para quem já tinha. */
  ids?: Record<number, string>;
}

const ESCADAS_DO_NATAL: Escada[] = [
  { base: 'pega', icone: '🛷', conta: 'recordes.pega', alvos: [20, 40, 60, 80, 100, 130, 160, 200], nome: (n) => (n === 200 ? 'Zere o Pega-presente (200 presentes numa partida)' : `Faça ${n} pontos numa partida do Pega-presente`), de: 10, ate: 60, ids: { 100: 'pega' } },
  { base: 'corrida', icone: '🏁', conta: 'recordes.corrida', alvos: [50, 100, 150, 200, 250, 300, 400, 500], nome: (n) => (n === 500 ? 'Chegue a 500 na Corrida do Trenó' : `Chegue a ${n} na sacola da Corrida do Trenó`), de: 10, ate: 150, ids: { 500: 'corrida' } },
  { base: 'ppega', icone: '🎮', conta: 'partidasPega', alvos: [1, 3, 5, 10, 15, 20, 30, 40], nome: (n) => (n === 1 ? 'Jogue uma partida do Pega-presente' : `Jogue ${n} partidas do Pega-presente`), de: 5, ate: 40 },
  { base: 'pcorrida', icone: '🎮', conta: 'partidasCorrida', alvos: [1, 3, 5, 10, 15, 20, 30, 40], nome: (n) => (n === 1 ? 'Jogue uma partida da Corrida do Trenó' : `Jogue ${n} partidas da Corrida do Trenó`), de: 5, ate: 40 },
  { base: 'tpega', icone: '🎁', conta: 'presentesPega', alvos: [50, 100, 250, 500, 800, 1200, 1600, 2000], nome: (n) => `Pegue ${n} presentes no Pega-presente (somando as partidas)`, de: 10, ate: 50 },
  { base: 'tcorrida', icone: '🎁', conta: 'presentesCorrida', alvos: [100, 250, 500, 1000, 1500, 2000, 3000], nome: (n) => `Junte ${n} presentes na Corrida (somando as partidas)`, de: 10, ate: 50 },
  { base: 'caixas', icone: '🎀', conta: 'caixas', alvos: [1, 3, 5, 7, 9, 11], nome: (n) => (n === 1 ? 'Abra uma caixinha' : `Abra ${n} caixinhas`), de: 10, ate: 40 },
  { base: 'feliz', icone: '💬', conta: 'felizNatal', alvos: [1, 3, 5, 10, 15, 20, 30, 45], nome: (n) => (n === 1 ? 'Mande "feliz natal" para alguém' : `Mande "feliz natal" ${n} vezes`), de: 5, ate: 50, ids: { 5: 'feliz' } },
  { base: 'clima', icone: '🎄', conta: 'reacoesNatal', alvos: [5, 10, 15, 25, 40, 60, 80, 100], nome: (n) => `Reaja ${n} vezes com 🎄🎅🎁⛄`, de: 5, ate: 50, ids: { 15: 'clima' } },
  { base: 'ceia', icone: '🎧', conta: 'minutosCall', unidade: 'min', alvos: [15, 30, 60, 90, 120, 180, 240, 360], nome: (n) => (n < 60 ? `${n} min em call com amigos` : `Ceia em call: ${n % 60 === 0 ? `${n / 60} h` : `${Math.floor(n / 60)} h ${n % 60}`} com amigos`), de: 10, ate: 80, ids: { 60: 'ceia' } },
  { base: 'msg', icone: '✉️', conta: 'mensagensEvento', alvos: [10, 25, 50, 100, 150, 200, 300], nome: (n) => `Mande ${n} mensagens durante o evento`, de: 5, ate: 40 },
  { base: 'fig', icone: '🖼️', conta: 'figurinhasEvento', alvos: [1, 5, 10, 20, 30], nome: (n) => (n === 1 ? 'Mande uma figurinha' : `Mande ${n} figurinhas`), de: 5, ate: 35 },
  { base: 'foto', icone: '📸', conta: 'fotosEvento', alvos: [1, 3, 5, 10], nome: (n) => (n === 1 ? 'Mande uma foto ou um vídeo' : `Mande ${n} fotos ou vídeos`), de: 5, ate: 30 },
  { base: 'audio', icone: '🎙️', conta: 'audiosEvento', alvos: [1, 3, 5, 10], nome: (n) => (n === 1 ? 'Mande um áudio' : `Mande ${n} áudios`), de: 5, ate: 30 },
  { base: 'flocos', icone: '❄️', conta: 'flocos', alvos: [100, 250, 500, 750, 1000], nome: (n) => `Junte ${n} flocos`, de: 20, ate: 100, moedas: true },
  { base: 'trilha', icone: '🛷', conta: 'trilha', alvos: [1, 3, 5, 7, 10], nome: (n) => (n === 1 ? 'Resgate um prêmio da trilha' : `Resgate ${n} prêmios da trilha`), de: 10, ate: 60 },
  // 0.19.5 (30/11): o Rumo à Vila — no fim da lista, para as de antes liberarem no mesmo dia.
  { base: 'salto', icone: '🏔️', conta: 'recordes.salto', alvos: [500, 1000, 2000, 3000, 4000, 5000], nome: (n) => (n === 5000 ? 'Chegue à Vila do Papai Noel no Rumo à Vila' : `Chegue a ${n.toLocaleString('pt-BR')} m no Rumo à Vila`), de: 10, ate: 150 },
  { base: 'psalto', icone: '🎮', conta: 'partidasSalto', alvos: [1, 3, 5, 10, 15, 20, 30], nome: (n) => (n === 1 ? 'Jogue uma partida do Rumo à Vila' : `Jogue ${n} partidas do Rumo à Vila`), de: 5, ate: 40 },
  { base: 'tsalto', icone: '🎁', conta: 'presentesSalto', alvos: [50, 100, 250, 500, 1000, 1500], nome: (n) => `Pegue ${n} presentes no Rumo à Vila (somando as partidas)`, de: 10, ate: 50 },
];

function missoesDoNatal(inicio: string, dias: number): MissaoDoEvento[] {
  // Cada leva é repartida pelos dias sozinha: as escadas do Rumo à Vila (30/11) não mudam o dia das de antes.
  const novas = new Set(['salto', 'psalto', 'tsalto']);
  return [
    ...repartir(ESCADAS_DO_NATAL.filter((e) => !novas.has(e.base)), inicio, dias),
    ...repartir(ESCADAS_DO_NATAL.filter((e) => novas.has(e.base)), inicio, dias),
  ];
}

/** 0.20: missões que dão um cosmético (a chave é `base-alvo`). Valem desde o primeiro dia. */
const COSMETICO_DA_MISSAO: Readonly<Record<string, string>> = {
  'pega-200': 'aro-fita-2026',
  'corrida-500': 'aro-estrelas-2026',
  'salto-5000': 'fundo-lareira-2026',
  'feliz-20': 'som-sinos-2026',
  'ceia-120': 'ad-fone-2026',
};

function repartir(escadas: Escada[], inicio: string, dias: number): MissaoDoEvento[] {
  const dia = (k: number): string => new Date(Date.parse(`${inicio}T12:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10);
  // Todos os degraus de todas as escadas, do mais fácil (começo de cada escada) ao mais difícil,
  // repartidos por igual entre os dias: uns 6 ou 7 novos por dia.
  const degraus = escadas.flatMap((e, ordem) => e.alvos.map((n, i) => ({ e, n, i, ordem, k: e.alvos.length === 1 ? 0 : i / (e.alvos.length - 1) })));
  degraus.sort((a, b) => a.k - b.k || a.ordem - b.ordem);
  return degraus.map(({ e, n, k }, pos) => {
    const valor = Math.round((e.de + (e.ate - e.de) * k) / 5) * 5;
    const premio: Premio = e.moedas === true ? { moedas: valor } : { flocos: valor };
    // Zerar um jogo (só uma vez): 500 Loft Coins.
    if (e.base === 'pega' && n === PARA_ZERAR.pega) Object.assign(premio, { flocos: 150, moedas: 500 });
    if (e.base === 'corrida' && n === PARA_ZERAR.corrida) Object.assign(premio, { flocos: 150, moedas: 500, insignia: { conta: 'evt_treno2026', nivel: 1 } });
    if (e.base === 'salto' && n === PARA_ZERAR.salto) Object.assign(premio, { flocos: 150, moedas: 500 });
    const cosmetico = COSMETICO_DA_MISSAO[`${e.base}-${n}`];
    if (cosmetico !== undefined) premio.cosmetico = cosmetico;
    return { id: e.ids?.[n] ?? `${e.base}-${n}`, icone: e.icone, nome: e.nome(n), conta: e.conta, alvo: n, ...(e.unidade !== undefined ? { unidade: e.unidade } : {}), premio, libera: cosmetico !== undefined ? inicio : dia(Math.floor((pos * dias) / degraus.length)) };
  });
}

export const NATAL_2026: Evento = {
  id: 'natal2026',
  nome: 'Natal no Loft',
  ano: 2026,
  inicio: '2026-12-15',
  fim: '2026-12-30',
  emoji: '🎄',
  caixas: {
    '2026-12-15': { flocos: CAIXA, moedas: 20 },
    '2026-12-16': { flocos: CAIXA, cosmetico: 'ad-boneco-2026' },
    '2026-12-17': { flocos: CAIXA, moedas: 30 },
    '2026-12-18': { flocos: CAIXA, cosmetico: 'ad-presente-2026' },
    '2026-12-19': { flocos: CAIXA, moedas: 40 },
    '2026-12-20': { flocos: CAIXA, cosmetico: 'aura-neve-2026' },
    '2026-12-21': { flocos: CAIXA, moedas: 40 },
    '2026-12-22': { flocos: CAIXA, cosmetico: 'ad-treno-2026' },
    '2026-12-23': { flocos: CAIXA, moedas: 50 },
    '2026-12-24': { flocos: CAIXA, cosmetico: 'ad-floco-2026' },
    '2026-12-25': { flocos: CAIXA * 2, cosmetico: 'aura-estrela-2026', moedas: 100 },
  },
  missoes: missoesDoNatal('2026-12-15', 16),
  trilha: [
    { flocos: 50, icone: '🏅', nome: 'Insígnia Natal I', tipo: 'Insígnia', premio: { insignia: { conta: 'evt_natal2026', nivel: 1 } } },
    { flocos: 100, icone: '🎄', nome: 'Árvore 2026', tipo: 'Adesivo', premio: { cosmetico: 'ad-arvore-2026' } },
    { flocos: 200, icone: '🪙', nome: '150 Loft Coins', tipo: 'Moedas', premio: { moedas: 150 } },
    { flocos: 300, icone: '💡', nome: 'Pisca-pisca', tipo: 'Moldura animada', premio: { cosmetico: 'aro-pisca-2026' } },
    { flocos: 400, icone: '❄️', nome: 'Neve no nome', tipo: 'Efeito no nome', premio: { cosmetico: 'efeito-neve-2026' } },
    { flocos: 500, icone: '🏅', nome: 'Insígnia Natal II', tipo: 'Insígnia', premio: { insignia: { conta: 'evt_natal2026', nivel: 2 } } },
    { flocos: 650, icone: '🌌', nome: 'Noite de Natal', tipo: 'Fundo do cartão', premio: { cosmetico: 'fundo-noite-2026' } },
    { flocos: 800, icone: '🍭', nome: 'Bengala doce', tipo: 'Moldura animada', premio: { cosmetico: 'aro-bengala-2026' } },
    { flocos: 1000, icone: '🌙', nome: 'Tema de Natal', tipo: 'Tema do app', premio: { cosmetico: 'tema-natal-2026' } },
    { flocos: 1200, icone: '👑', nome: 'Insígnia Natal III', tipo: 'Insígnia', premio: { insignia: { conta: 'evt_natal2026', nivel: 3 } } },
  ],
  jogos: [
    { id: 'pega', nome: 'Pega-presente', desc: 'Pegue os coloridos, desvie dos pretos e não deixe nenhum cair. Pegue 200 numa partida pra zerar.' },
    { id: 'corrida', nome: 'Corrida do Trenó', desc: 'A sacola é a vida: bateu, perde presentes. Chegue a 500 na sacola pra zerar.' },
    { id: 'salto', nome: 'Rumo à Vila', desc: 'Pule os obstáculos e pegue os presentes até a Vila do Papai Noel, 5.000 m adiante. Toque = pulinho; segure = pula alto.' },
  ],
  tetoFlocosDosJogos: 200,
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

/** O que `config/eventos.{id}` guarda (só o carteiro grava). */
export interface LancamentoDoEvento {
  lancadoEm?: string;
  tiradoEm?: string;
  /** 0.20: o criador ADIANTOU o começo (um `lancadoEm` antigo, sem isto, não adianta nada). */
  adiantado?: boolean;
}

/**
 * 0.20 (decisão do Léo, 05/12): o evento LIGA SOZINHO à 00:00 do primeiro dia.
 * O botão do criador só adianta; "Tirar do ar" durante o evento desliga.
 */
export function eventoLigado(e: Evento, l: LancamentoDoEvento | undefined, hoje: string): boolean {
  if (hoje > e.fim) return false;
  const lancado = (l?.lancadoEm ?? '') !== '';
  if (hoje < e.inicio) return lancado && l?.adiantado === true;
  return lancado || !tiradoDoAr(e, l);
}

/** O criador tirou do ar com o evento já nas datas? (Tirar antes só desfaz o adiantamento.) */
export function tiradoDoAr(e: Evento, l: LancamentoDoEvento | undefined): boolean {
  return (l?.lancadoEm ?? '') === '' && (l?.tiradoEm ?? '') !== '' && diaDeBrasilia(Date.parse(l!.tiradoEm!)) >= e.inicio;
}

/** O dia que vale no evento: adiantado, conta como o primeiro dia. */
export function diaNoEvento(e: Evento, hoje = diaDeBrasilia()): string {
  return hoje < e.inicio ? e.inicio : hoje;
}

/** O próximo evento que ainda vai começar (para a contagem regressiva), ou null. */
export function proximoEvento(ms = Date.now()): Evento | null {
  const hoje = diaDeBrasilia(ms);
  return EVENTOS.filter((e) => e.inicio > hoje).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] ?? null;
}

/** O começo do evento em ms (meia-noite de Brasília do primeiro dia). */
export function comecoDe(e: Evento): number {
  return Date.parse(`${e.inicio}T03:00:00Z`);
}

/** Dia N de M do evento (1 = o primeiro). */
export function diaDoEvento(e: Evento, ms = Date.now()): { n: number; total: number } {
  const um = (dia: string): number => Date.parse(`${dia}T12:00:00Z`) / 86_400_000;
  const total = um(e.fim) - um(e.inicio) + 1;
  const n = Math.max(1, Math.min(total, um(diaDeBrasilia(ms)) - um(e.inicio) + 1));
  return { n, total };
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

/** O valor de um contador de missão no documento do evento. */
export function contadorDoEvento(
  doc: { missoes?: Record<string, number>; recordes?: Record<string, unknown>; flocos?: number; trilha?: ReadonlySet<string> | Record<string, unknown> },
  conta: string,
): number {
  if (conta.startsWith('recordes.')) return Number(doc.recordes?.[conta.slice(9)] ?? 0);
  if (conta === 'flocos') return Number(doc.flocos ?? 0);
  if (conta === 'trilha') return doc.trilha instanceof Set ? doc.trilha.size : Object.keys(doc.trilha ?? {}).length;
  return Number(doc.missoes?.[conta] ?? 0);
}

/* ------------------------------ os mini-jogos ------------------------------ */

/** O máximo de Loft Coins que UMA partida dá (o bônus). */
export const TETO_DO_BONUS = 450;

/**
 * 30/11 (economia nova, pedido do Léo): o BÔNUS de uma partida em Loft Coins,
 * pelo que a pessoa fez. Só a MELHOR partida do dia de cada jogo paga (o
 * carteiro paga a diferença quando ela melhora), então não dá para "farmar".
 * Zerar o jogo paga 500 à parte, uma vez só (a missão de zerar).
 *
 *   - Pega-presente: 1,5 por presente depois dos 20 primeiros.
 *   - Corrida: 0,75 por presente na sacola (o máximo) depois dos 50.
 *   - Rumo à Vila: 1 por presente + 1 a cada 30 m depois dos 1.000 m, cada um
 *     valendo pelos gorros que ela tinha NA HORA (3 = cheio, 2 = 2/3, 1 = 1/3).
 *     O jogo manda essa conta (`bonus`); o carteiro só aceita até o máximo sem
 *     gorro perdido (presentes + metros).
 */
export function bonusDaPartida(jogo: JogoDoEvento, pontos: number, presentes = 0, bonusDoJogo = 0): number {
  const base = baseDoJogo(jogo);
  let b: number;
  if (base === 'pega') b = Math.max(0, pontos - 20) * 1.5;
  else if (base === 'corrida') b = Math.max(0, pontos - 50) * 0.75;
  else b = Math.min(Math.max(0, bonusDoJogo), presentes + Math.max(0, pontos - 1000) / 30);
  return Math.max(0, Math.min(TETO_DO_BONUS, Math.floor(b)));
}

/**
 * O que uma partida dá: o bônus em moedas (antes de descontar o que a melhor
 * partida de hoje já pagou) e os flocos (com teto do dia). `pontos`: os
 * presentes do Pega-presente, o máximo da sacola na Corrida, os metros no Rumo à Vila.
 */
export function ganhosDaPartida(jogo: JogoDoEvento, pontos: number, recordeAntes: number, recordeNovo = pontos > recordeAntes && pontos > 0, presentes = 0, bonusDoJogo = 0): { moedas: number; flocos: number; recordeNovo: boolean } {
  const porFloco = { pega: 3, corrida: 15, salto: 250 }[baseDoJogo(jogo)];
  const moedas = bonusDaPartida(jogo, pontos, presentes, bonusDoJogo);
  const flocos = Math.min(20, Math.floor(pontos / porFloco)) + (recordeNovo && pontos > 0 ? 10 : 0);
  return { moedas, flocos, recordeNovo: recordeNovo && pontos > 0 };
}

/**
 * Bateu o recorde? Nos jogos em metros, empatou nos metros (todo mundo que
 * chega na Vila faz 5.000), vale quem pegou mais presentes.
 */
export function bateuRecorde(jogo: JogoDoEvento, pontos: number, presentes: number, antes: number, presentesAntes: number): boolean {
  if (pontos > antes) return true;
  return JOGOS_EM_METROS.includes(jogo) && pontos === antes && pontos > 0 && presentes > presentesAntes;
}

/** O máximo de presentes que dá para pegar em `metros` do Rumo à Vila (o caminho tem uns 0,09 por metro). */
export function presentesPossiveis(metros: number): number {
  return Math.ceil(10 + metros / 5);
}

/**
 * O máximo possível em `segundos` de jogo (o carteiro recusa o que passar):
 * o Pega-presente solta no máximo ~4 presentes por segundo; a Corrida, no
 * ritmo mais rápido, uns 12 por segundo (com folga).
 */
export function maximoPossivel(jogo: JogoDoEvento, segundos: number): number {
  // Rumo à Vila: no máximo 27,5 m/s (o teto da velocidade); o sem fim, 32,5 m/s.
  if (jogo === 'salto') return Math.min(METROS_DA_VILA, Math.ceil(20 + segundos * 29));
  if (jogo === 'semfim') return Math.ceil(20 + segundos * 34);
  // O Pega e a Corrida normais acabam quando zeram (200 / 500); os sem fim, não.
  if (jogo === 'pega') return Math.min(PARA_ZERAR.pega, Math.ceil(6 + segundos * 4.2));
  if (jogo === 'pegasemfim') return Math.ceil(6 + segundos * 5);
  if (jogo === 'corrida') return Math.min(PARA_ZERAR.corrida, Math.ceil(12 + segundos * 14));
  return Math.ceil(12 + segundos * 16);
}

/** O nome do contador de missões de cada jogo ("Pega" → partidasPega, presentesPega). */
export function contaDoJogo(jogo: JogoDoEvento): string {
  return { pega: 'Pega', corrida: 'Corrida', salto: 'Salto' }[baseDoJogo(jogo)];
}

/** O nome do jogo para o extrato de moedas. */
export function nomeDoJogo(jogo: JogoDoEvento): string {
  return { pega: 'Pega-presente', corrida: 'Corrida do Trenó', salto: 'Rumo à Vila', semfim: 'Rumo à Vila (sem fim)', pegasemfim: 'Pega-presente (sem fim)', corridasemfim: 'Corrida do Trenó (sem fim)' }[jogo];
}

/** A missão já liberou? (`hoje` aaaa-mm-dd; `forcar` = testes, tudo liberado). */
export function missaoLiberada(m: MissaoDoEvento, hoje: string, forcar = false): boolean {
  return forcar || m.libera <= hoje;
}
