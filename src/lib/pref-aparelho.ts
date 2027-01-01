import { usarJeitoDeHora } from './format';
import { aoMudarJogando, jogandoDe } from './jogando';

/*
 * PREFERÊNCIAS DESTE APARELHO (1.0, abas Desempenho e Sistema). Ficam no
 * próprio aparelho (localStorage): o celular fraco e o PC forte de uma pessoa
 * querem coisas diferentes. As que o programa do PC precisa ANTES da página
 * (abrir com o computador, aceleração de vídeo, atalhos) moram no main.mjs.
 */

export interface PrefAparelho {
  movimento: 'tudo' | 'importante' | 'nada';
  comJogo: 'igual' | 'devagar' | 'parar';
  baixarFotos: 'sempre' | 'wifi' | 'tocar';
  baixarVideos: 'sempre' | 'wifi' | 'tocar';
  qualidadeEnvio: 'original' | 'leve';
  guardar: 'semana' | 'mes' | 'sempre';
  comecarEm: 'ultima' | 'inicio';
  avisoIcone: 'numero' | 'bolinha' | 'nada';
  hora: '24' | '12';
  data: 'numerica' | 'curta' | 'semana';
  /** 1.0 (só no PC): depois que o Loft atualiza, a janela do que mudou ou só um aviso no canto. */
  depoisDeAtualizar: 'tela' | 'aviso';
}

const CHAVE = 'loft:pref-aparelho';
const celular = (): boolean => window.matchMedia('(max-width: 768px)').matches;

/** O padrão é o das fotos aprovadas. */
function padrao(): PrefAparelho {
  return {
    movimento: 'tudo',
    comJogo: 'parar',
    baixarFotos: celular() ? 'wifi' : 'sempre',
    baixarVideos: 'tocar',
    qualidadeEnvio: 'leve',
    guardar: 'mes',
    comecarEm: 'ultima',
    avisoIcone: 'numero',
    hora: '24',
    data: 'numerica',
    depoisDeAtualizar: 'tela',
  };
}

const VALORES: { [K in keyof PrefAparelho]: readonly PrefAparelho[K][] } = {
  movimento: ['tudo', 'importante', 'nada'],
  comJogo: ['igual', 'devagar', 'parar'],
  baixarFotos: ['sempre', 'wifi', 'tocar'],
  baixarVideos: ['sempre', 'wifi', 'tocar'],
  qualidadeEnvio: ['original', 'leve'],
  guardar: ['semana', 'mes', 'sempre'],
  comecarEm: ['ultima', 'inicio'],
  avisoIcone: ['numero', 'bolinha', 'nada'],
  hora: ['24', '12'],
  data: ['numerica', 'curta', 'semana'],
  depoisDeAtualizar: ['tela', 'aviso'],
};

function ler(): PrefAparelho {
  const base = padrao();
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Record<string, unknown>;
    for (const chave of Object.keys(VALORES) as (keyof PrefAparelho)[]) {
      const v = salvo[chave];
      if ((VALORES[chave] as readonly unknown[]).includes(v)) (base as unknown as Record<string, unknown>)[chave] = v;
    }
  } catch {
    // Guardado estragado: fica o padrão.
  }
  return base;
}

let atual = ler();
usarJeitoDeHora(atual.hora, atual.data);
const ouvintes = new Set<(p: PrefAparelho) => void>();

export function prefAparelho(): PrefAparelho {
  return atual;
}

export function mudarPrefAparelho<K extends keyof PrefAparelho>(chave: K, valor: PrefAparelho[K]): void {
  atual = { ...atual, [chave]: valor };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(atual));
  } catch {
    // Sem espaço: vale só até fechar.
  }
  aplicar();
  for (const o of ouvintes) o(atual);
}

export function aoMudarPrefAparelho(ouvinte: (p: PrefAparelho) => void): () => void {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

/* --- Animações ------------------------------------------------------------ */

let meuUid: string | null = null;

/** Tem um jogo aberto neste PC agora (o "Jogando agora" dele mesmo)? */
function comJogoAberto(): boolean {
  return meuUid !== null && jogandoDe(meuUid) !== null;
}

/** O nível que vale AGORA (o escolhido, mais o "com um jogo aberto"). */
export function nivelDeMovimento(): 'tudo' | 'devagar' | 'importante' | 'nada' {
  const jogo = comJogoAberto();
  if (atual.movimento === 'nada' || (jogo && atual.comJogo === 'parar')) return 'nada';
  if (atual.movimento === 'importante') return 'importante';
  return jogo && atual.comJogo === 'devagar' ? 'devagar' : 'tudo';
}

function aplicar(): void {
  usarJeitoDeHora(atual.hora, atual.data);
  const raiz = document.documentElement;
  const nivel = nivelDeMovimento();
  raiz.classList.toggle('mov-importante', nivel === 'importante');
  raiz.classList.toggle('mov-nada', nivel === 'nada');
  raiz.classList.toggle('mov-devagar', nivel === 'devagar');
}

/** Liga as preferências deste aparelho (uma vez, ao entrar). */
export function ligarPrefAparelho(uid: string): () => void {
  meuUid = uid;
  aplicar();
  return aoMudarJogando(aplicar);
}

/* --- Hora e data: o jeito vale em lib/format.ts (horaCurta, dataNoJeito). --- */

/* --- Fotos e vídeos ------------------------------------------------------- */

/** Está no Wi-Fi (ou num PC, onde a rede não cobra)? */
export function noWifi(): boolean {
  const conexao = (navigator as Navigator & { connection?: { type?: string } }).connection;
  return conexao?.type === undefined || conexao.type === 'wifi' || conexao.type === 'ethernet';
}

/** Esta foto/vídeo carrega sozinha, ou espera o toque? */
export function baixaSozinho(tipo: 'foto' | 'video'): boolean {
  const jeito = tipo === 'foto' ? atual.baixarFotos : atual.baixarVideos;
  return jeito === 'sempre' || (jeito === 'wifi' && noWifi());
}
