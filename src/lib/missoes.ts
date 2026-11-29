/**
 * 0.19.5 MISSÕES DO LOFT (maquete aprovada em 29/11/2026): diárias, semanais
 * e de jogo, cada uma com Loft Coins. Quem conta e paga é o CARTEIRO
 * (carteiro/src/missoes.ts); o app só mostra. Este arquivo é o mesmo nos dois
 * lados (como lib/insignias.ts).
 *
 *   - DIÁRIAS: 4 por dia, sorteadas por pessoa (todo mundo tem um dia
 *     diferente), trocam à meia-noite de Brasília;
 *   - SEMANAIS: 3, trocam no domingo;
 *   - DE JOGO: pelo "Jogando agora" do PC — o favorito do perfil com um
 *     amigo no mesmo jogo, outro jogo do perfil, e 3 jogos diferentes na
 *     semana.
 *
 * O progresso mora em `missoes/{uid}_{dia}` e `missoes/{uid}_s{domingo}`
 * (só a pessoa lê; só o carteiro escreve). A missão completa paga sozinha.
 */

export type TipoDeMissao = 'diaria' | 'semanal' | 'jogo';

export interface Missao {
  id: string;
  tipo: TipoDeMissao;
  /** Semanal de jogo: aparece no cartão "De jogo", mas conta na semana. */
  semanal?: boolean;
  icone: string;
  nome: string;
  /** O contador em `n` do documento do dia (ou da semana). */
  conta: string;
  alvo: number;
  moedas: number;
  /** "12 de 20 min". */
  unidade?: 'min';
}

const DIARIAS: Missao[] = [
  { id: 'd-figurinhas', tipo: 'diaria', icone: '🖼️', nome: 'Mande 3 figurinhas', conta: 'figurinhas', alvo: 3, moedas: 15 },
  { id: 'd-call', tipo: 'diaria', icone: '🎧', nome: '20 min em call com um amigo', conta: 'callAmigo', alvo: 20, moedas: 25, unidade: 'min' },
  { id: 'd-enquete', tipo: 'diaria', icone: '📊', nome: 'Vote numa enquete', conta: 'votos', alvo: 1, moedas: 10 },
  { id: 'd-pv', tipo: 'diaria', icone: '💬', nome: 'Responda 5 mensagens no privado', conta: 'pv', alvo: 5, moedas: 10 },
  { id: 'd-reagir', tipo: 'diaria', icone: '😂', nome: 'Reaja a 10 mensagens', conta: 'reacoes', alvo: 10, moedas: 10 },
  { id: 'd-grupo', tipo: 'diaria', icone: '👥', nome: 'Mande 15 mensagens num grupo', conta: 'grupo', alvo: 15, moedas: 15 },
  { id: 'd-foto', tipo: 'diaria', icone: '📸', nome: 'Mande uma foto ou um vídeo', conta: 'midia', alvo: 1, moedas: 10 },
  { id: 'd-audio', tipo: 'diaria', icone: '🎙️', nome: 'Mande um áudio', conta: 'audios', alvo: 1, moedas: 10 },
];

const SEMANAIS: Missao[] = [
  { id: 's-foguinhos', tipo: 'semanal', icone: '🔥', nome: 'Mantenha 3 foguinhos acesos', conta: 'foguinhos', alvo: 3, moedas: 80 },
  { id: 's-call', tipo: 'semanal', icone: '🎙️', nome: '3 horas em call no total', conta: 'minutosCall', alvo: 180, moedas: 120, unidade: 'min' },
  { id: 's-reagir', tipo: 'semanal', icone: '😂', nome: 'Reaja a 30 mensagens', conta: 'reacoes', alvo: 30, moedas: 50 },
  { id: 's-mensagens', tipo: 'semanal', icone: '💬', nome: 'Mande 100 mensagens', conta: 'mensagens', alvo: 100, moedas: 60 },
  { id: 's-figurinhas', tipo: 'semanal', icone: '🖼️', nome: 'Mande 15 figurinhas', conta: 'figurinhas', alvo: 15, moedas: 50 },
];

/** Quantas de cada por vez. */
export const POR_DIA = 4;
export const POR_SEMANA = 3;

/** Dia de Brasília (aaaa-mm-dd). */
export function diaDeHoje(ms = Date.now()): string {
  return new Date(ms - 3 * 3600_000).toISOString().slice(0, 10);
}

/** O domingo que abre a semana do dia (aaaa-mm-dd). */
export function domingoDe(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`);
  return new Date(d.getTime() - d.getUTCDay() * 86_400_000).toISOString().slice(0, 10);
}

/** Os ids dos documentos de progresso. */
export const docDoDia = (uid: string, dia: string): string => `${uid}_${dia}`;
export const docDaSemana = (uid: string, domingo: string): string => `${uid}_s${domingo}`;

/** Um número de 32 bits a partir de um texto (o sorteio é o mesmo no app e no carteiro). */
function hash(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function sortear<T>(lista: T[], quantos: number, semente: string): T[] {
  return lista
    .map((m, i) => ({ m, k: hash(`${semente}|${i}`) }))
    .sort((a, b) => a.k - b.k)
    .slice(0, quantos)
    .map((x) => x.m);
}

export function diariasDe(uid: string, dia: string): Missao[] {
  return sortear(DIARIAS, POR_DIA, `${uid}|${dia}`);
}

export function semanaisDe(uid: string, domingo: string): Missao[] {
  return sortear(SEMANAIS, POR_SEMANA, `${uid}|s|${domingo}`);
}

/** Os jogos do perfil que as missões de jogo usam (o favorito e um outro). */
export interface JogosDasMissoes {
  /** Jogue A com um amigo. */
  a?: string;
  /** Jogue B. */
  b?: string;
}

/** Tira os jogos das missões de `users/{uid}.jogos` (cru, sem confiar no formato). */
export function jogosDasMissoes(jogos: unknown): JogosDasMissoes {
  const r = (typeof jogos === 'object' && jogos !== null ? jogos : {}) as Record<string, unknown>;
  const nome = (v: unknown): string | undefined => {
    const n = typeof v === 'object' && v !== null ? (v as Record<string, unknown>)['nome'] : undefined;
    return typeof n === 'string' && n.trim() !== '' ? n.trim().slice(0, 80) : undefined;
  };
  const lista = (v: unknown): string[] => (Array.isArray(v) ? v.map(nome).filter((n): n is string => n !== undefined) : []);
  const favoritos = [nome(r['favorito']), ...lista(r['maisFavoritos'])].filter((n): n is string => n !== undefined);
  const todos = [...favoritos, ...lista(r['ultimamente'])];
  const a = todos[0];
  const b = todos.find((n) => a === undefined || normalizar(n) !== normalizar(a));
  return { ...(a === undefined ? {} : { a }), ...(b === undefined ? {} : { b }) };
}

/** "Minecraft: Java Edition" → "minecraftjavaedition" (para comparar o nome do perfil com o do PC). */
export function normalizar(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** O jogo aberto no PC é o do perfil? (um nome contém o outro: "Minecraft" ↔ "Minecraft Launcher"). */
export function mesmoJogo(doPc: string, doPerfil: string | undefined): boolean {
  if (doPerfil === undefined) return false;
  const a = normalizar(doPc);
  const b = normalizar(doPerfil);
  return a !== '' && b !== '' && (a === b || (b.length >= 4 && a.includes(b)) || (a.length >= 4 && b.includes(a)));
}

/** As de jogo do dia (os nomes vêm do perfil; sem jogo no perfil, vale qualquer um). */
export function deJogoDe(jogos: JogosDasMissoes): Missao[] {
  return [
    jogos.a === undefined
      ? { id: 'j-amigo', tipo: 'jogo', icone: '🎮', nome: 'Jogue com um amigo', conta: 'jogoAmigoTotal', alvo: 30, moedas: 40, unidade: 'min' }
      : { id: 'j-amigo', tipo: 'jogo', icone: '🎮', nome: `Jogue ${jogos.a} com um amigo`, conta: 'jogoA', alvo: 30, moedas: 40, unidade: 'min' },
    jogos.b === undefined
      ? { id: 'j-solo', tipo: 'jogo', icone: '🕹️', nome: 'Jogue 30 min de qualquer jogo', conta: 'jogoTotal', alvo: 30, moedas: 30, unidade: 'min' }
      : { id: 'j-solo', tipo: 'jogo', icone: '🕹️', nome: `Jogue ${jogos.b}`, conta: 'jogoB', alvo: 30, moedas: 30, unidade: 'min' },
    { id: 'j-varios', tipo: 'jogo', semanal: true, icone: '🗺️', nome: 'Jogue 3 jogos diferentes na semana', conta: 'jogosDiferentes', alvo: 3, moedas: 60 },
  ];
}

/** O progresso como o app lê (`n` do dia e da semana, e o que já foi pago). */
export interface ProgressoDasMissoes {
  dia: Record<string, number>;
  semana: Record<string, number>;
  pegoDia: Set<string>;
  pegoSemana: Set<string>;
}

export function feitoDe(m: Missao, p: ProgressoDasMissoes): number {
  const n = m.tipo === 'semanal' || m.semanal === true ? p.semana : p.dia;
  return Math.min(m.alvo, n[m.conta] ?? 0);
}

export function pega(m: Missao, p: ProgressoDasMissoes): boolean {
  return (m.tipo === 'semanal' || m.semanal === true ? p.pegoSemana : p.pegoDia).has(m.id);
}

/** "2 de 3", "12 de 20 min", "1 h 21 de 3 h". */
export function textoDoProgresso(m: Missao, feito: number): string {
  if (m.unidade !== 'min') return `${feito} de ${m.alvo}`;
  const t = (min: number): string => (min < 60 ? `${min}` : min % 60 === 0 ? `${min / 60} h` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`);
  const alvo = t(m.alvo);
  return `${t(feito)} de ${alvo}${alvo.endsWith('h') ? '' : ' min'}`;
}
