import cenaNeve from '../natal/cenas/neve.png';
import cenaTreno from '../natal/cenas/treno.png';
import cenaVila from '../natal/cenas/vila.png';
import moedaNovelo from './moeda-novelo.svg';
import './inicio.css';
import './natal-tela.css';

import { avatarEl, el } from '../../lib/dom';
import { COSMETICO_POR_ID } from '../../lib/cosmeticos';
import type { Cosmetico } from '../../lib/cosmeticos';
import { adesivoSolto, aplicarFundoEEfeito, comVisual } from '../../lib/cosmeticos-ui';
import { RARIDADES } from '../../lib/insignias';
import type { Missao, ProgressoDasMissoes } from '../../lib/missoes';
import { feitoDe, pega, textoDoProgresso } from '../../lib/missoes';

/**
 * 0.19.5 As peças das telas do Privado (Início, Loja, Missões, Eventos).
 */

export function moeda(pequena = true): HTMLElement {
  return el('img', { class: `in-moeda${pequena ? ' in-moeda--p' : ''}`, src: moedaNovelo, alt: '', 'aria-hidden': 'true', draggable: 'false' });
}

/** A mesma moeda, grande (prêmios): uma moeda só no Loft inteiro. */
export function moedaGrande(px: number): HTMLElement {
  return el('img', { class: 'in-moeda', src: moedaNovelo, alt: '', 'aria-hidden': 'true', draggable: 'false', style: `width:${px}px;height:${px}px` });
}

/** "1.240" */
export function numero(n: number): string {
  return n.toLocaleString('pt-BR');
}

export function botao(texto: (string | HTMLElement)[], classe: string, aoClicar: () => void, rotulo?: string): HTMLButtonElement {
  const b = el('button', { class: `in-btn ${classe}`, type: 'button', 'aria-label': rotulo }, texto) as HTMLButtonElement;
  b.addEventListener('click', aoClicar);
  return b;
}

export function card(titulo: (string | HTMLElement | false)[], conteudo: (HTMLElement | false | null)[], classe = ''): HTMLElement {
  return el('section', { class: `in-card ${classe}` }, [el('h3', {}, titulo), ...conteudo]);
}

export function linkDoCard(texto: string, aoClicar: () => void): HTMLButtonElement {
  const b = el('button', { class: 'in-card__link', type: 'button' }, [texto]) as HTMLButtonElement;
  b.addEventListener('click', aoClicar);
  return b;
}

export function barra(porcento: number, tipo: '' | 'ok' | 'natal' = ''): HTMLElement {
  return el('div', { class: `in-barra${tipo === '' ? '' : ` in-barra--${tipo}`}`, role: 'presentation' }, [
    el('i', { style: `width:${Math.max(0, Math.min(100, Math.round(porcento)))}%` }),
  ]);
}

export function abas<T extends string>(lista: Array<{ id: T; nome: string; natal?: boolean }>, atual: T, aoTrocar: (id: T) => void, rotulo: string): HTMLElement {
  return el(
    'div',
    { class: 'in-abas', role: 'tablist', 'aria-label': rotulo },
    lista.map((a) => {
      const b = el('button', { class: `in-aba${a.id === atual ? ' is-on' : ''}${a.natal === true ? ' in-aba--natal' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(a.id === atual) }, [a.nome]);
      b.addEventListener('click', () => aoTrocar(a.id));
      return b;
    }),
  );
}

/** Uma linha de missão (o ícone, o nome, a barra, o progresso e o prêmio). */
export function linhaDeMissao(m: Missao, p: ProgressoDasMissoes, opcoes: { nota?: string; curta?: boolean } = {}): HTMLElement {
  const feito = feitoDe(m, p);
  const completa = pega(m, p) || feito >= m.alvo;
  const tag = m.tipo === 'jogo' && opcoes.curta !== true ? el('span', { class: 'in-tag in-tag--jogo' }, ['jogo']) : false;
  return el('div', { class: 'in-m', 'data-missao': m.id }, [
    el('span', { class: 'in-m__ic', 'aria-hidden': 'true' }, [m.icone]),
    el('div', {}, [
      el('b', {}, [m.nome, tag]),
      barra((feito / m.alvo) * 100, completa ? 'ok' : ''),
      opcoes.curta === true ? false : el('small', {}, [completa ? 'feito' : `${textoDoProgresso(m, feito)}${opcoes.nota === undefined ? '' : ` · ${opcoes.nota}`}`]),
    ]),
    completa
      ? el('span', { class: 'in-m__pr in-m__pr--feito' }, ['✓ Pego'])
      : el('span', { class: 'in-m__pr', 'aria-label': `${m.moedas} Loft Coins` }, [moeda(), `+${m.moedas}`]),
  ]);
}

/* ------------------------------ janelas (modais) ------------------------------ */

let fecharAberta: (() => void) | null = null;

/** Abre uma janela por cima de tudo (fecha no Esc e clicando fora). */
export function abrirJanela(conteudo: HTMLElement, opcoes: { rotulo: string; classe?: string; aoFechar?: () => void; fecharClicandoFora?: boolean } ): () => void {
  fecharAberta?.();
  const veu = el('div', { class: `in-modal ${opcoes.classe ?? ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': opcoes.rotulo, tabindex: -1 }, [conteudo]);
  const tecla = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      fechar();
    }
  };
  function fechar(): void {
    document.removeEventListener('keydown', tecla, true);
    veu.remove();
    if (fecharAberta === fechar) fecharAberta = null;
    opcoes.aoFechar?.();
  }
  if (opcoes.fecharClicandoFora !== false) {
    veu.addEventListener('click', (e) => {
      if (e.target === veu) fechar();
    });
  }
  document.addEventListener('keydown', tecla, true);
  document.body.append(veu);
  veu.focus({ preventScroll: true });
  fecharAberta = fechar;
  return fechar;
}

/* --------------------------------- cosméticos --------------------------------- */

export const NOME_DO_TIPO: Record<Cosmetico['tipo'], string> = {
  moldura: 'Moldura',
  aura: 'Aura',
  adesivo: 'Adesivo',
  tema: 'Tema do app',
  fundo: 'Fundo do cartão',
  efeito: 'Efeito no nome',
  som: 'Som de mensagem',
};

export function raridade(c: Cosmetico): HTMLElement {
  const r = RARIDADES[c.raridade];
  return el('span', { class: 'in-rar', style: `--rar:${r.b}` }, [c.ano === undefined ? r.nome : `${r.nome} · ${c.ano}`]);
}

export interface Eu {
  uid: string;
  initials: string;
  photo?: string | undefined;
  displayName: string;
}

/** Como o item fica (a foto com a moldura/aura, o adesivo, o fundo…). */
export function amostra(c: Cosmetico, eu: Eu, tamanho: 'md' | 'lg' | 'xl' = 'lg'): HTMLElement {
  switch (c.tipo) {
    case 'moldura':
    case 'aura':
      return comVisual(avatarEl(eu.initials, tamanho, '', eu.photo, eu.uid), c.tipo === 'moldura' ? { moldura: c.id } : { aura: c.id });
    case 'adesivo':
      return adesivoSolto(c.id);
    case 'fundo':
      return el('span', { class: `in-amostra-fundo cos-fundo--${c.id}` });
    case 'tema':
      return el('span', { class: 'in-amostra-tema' });
    case 'som':
      return el('span', { class: 'in-amostra-som', 'aria-hidden': 'true' }, [c.id === 'som-sinos-2026' ? '🔔' : c.id === 'som-moeda' ? moedaGrande(44) : '🫧']);
    case 'efeito': {
      const nome = el('span', { class: 'in-amostra-efeito' }, [eu.displayName.slice(0, 10)]);
      aplicarFundoEEfeito(null, nome, { efeito: c.id });
      return nome;
    }
  }
}

export function cosmetico(id: string): Cosmetico | undefined {
  return COSMETICO_POR_ID.get(id);
}

/**
 * 0.20: a Vila do Natal (o desenho do evento: Início, Eventos e a aba do Natal
 * na Loja). Pixel inteiro em qualquer tamanho; a neve e o trenó são camadas
 * que só se movem (não redesenham a tela).
 */
export function cenaDoNatal(): HTMLElement {
  const fundo = (src: string): string => `background-image:url("${src}")`;
  return el('div', { class: 'in-vila', 'aria-hidden': 'true' }, [
    el('i', { class: 'in-vila__fundo', style: fundo(cenaVila) }),
    el('i', { class: 'in-vila__treno', style: fundo(cenaTreno) }),
    el('i', { class: 'in-vila__neve', style: fundo(cenaNeve) }),
  ]);
}

/* ------------------------------ as cenas dos jogos ------------------------------ */

/**
 * As capas do Natal (0.20: imagens prontas em natal/cenas, tiradas dos próprios
 * jogos; desenhar na hora travava a tela do evento ao abrir).
 */
export function imagemDaCena(classe: string, src: string, estilo = ''): HTMLImageElement {
  return el('img', { class: classe, alt: '', draggable: 'false', decoding: 'async', style: estilo, src }) as HTMLImageElement;
}
