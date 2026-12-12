import './inicio.css';
import { enfeiteDoEvento } from '../group-bar/enfeite';

import { el, iconEl } from '../../lib/dom';
import { logoIcon } from '../../lib/icons';
import type { TelaDoPrivado } from '../../state/store';
import { moeda, numero } from './comum';

/**
 * 0.19.5 O MENU DO PRIVADO: no PC, fixo na coluna da esquerda, acima das
 * mensagens diretas (Início · Amigos · Loja · Missões · Eventos); no celular,
 * uma fileira de botões no alto das telas.
 */

export interface Bolinhas {
  /** Pedidos de amizade esperando. */
  pedidos: number;
  /** Saldo de Loft Coins (null = ainda não chegou). */
  moedas: number | null;
  /** Missões de hoje que faltam. */
  missoes: number;
  /** O evento: 'novo' (no ar e ainda não visto), um número (caixinhas para abrir) ou nada. */
  evento: 'novo' | number | null;
  /** O ícone do evento no ar (ou o de "Eventos"). */
  iconeDoEvento: string;
}

const ITENS: Array<{ tela: TelaDoPrivado; icone: string; nome: string }> = [
  { tela: 'inicio', icone: '🏠', nome: 'Início' },
  { tela: 'amigos', icone: '👥', nome: 'Amigos' },
  { tela: 'loja', icone: '🛍️', nome: 'Loja' },
  { tela: 'missoes', icone: '🎯', nome: 'Missões' },
  { tela: 'eventos', icone: '🎉', nome: 'Eventos' },
];

function extra(tela: TelaDoPrivado, b: Bolinhas): HTMLElement | false {
  if (tela === 'amigos' && b.pedidos > 0) return el('span', { class: 'in-nav__bol in-nav__bol--roxa', 'aria-label': `${b.pedidos} pedidos` }, [String(b.pedidos)]);
  if (tela === 'loja' && b.moedas !== null) return el('span', { class: 'in-nav__moedas', 'aria-label': `${b.moedas} Loft Coins` }, [moeda(), numero(b.moedas)]);
  if (tela === 'missoes' && b.missoes > 0) return el('span', { class: 'in-nav__bol', 'aria-label': `${b.missoes} missões para hoje` }, [String(b.missoes)]);
  if (tela === 'eventos' && b.evento !== null) return el('span', { class: 'in-nav__bol' }, [b.evento === 'novo' ? 'NOVO' : String(b.evento)]);
  return false;
}

/** A lista da coluna (PC). `atual` = null quando um PV está aberto. */
export function menuDoPrivado(atual: TelaDoPrivado | null, b: Bolinhas, aoAbrir: (t: TelaDoPrivado) => void): HTMLElement {
  return el('div', {}, [
    el(
      'div',
      { class: 'in-nav', role: 'navigation', 'aria-label': 'Telas do Privado' },
      ITENS.map((i) => {
        const botao = el('button', { class: `in-nav__item${i.tela === atual ? ' is-on' : ''}`, type: 'button', 'aria-current': i.tela === atual ? 'page' : undefined, 'data-tela': i.tela }, [
          el('i', { class: 'in-nav__icone', 'aria-hidden': 'true' }, [i.tela === 'eventos' ? b.iconeDoEvento : i.icone]),
          el('span', {}, [i.nome]),
          extra(i.tela, b),
        ]);
        botao.addEventListener('click', () => aoAbrir(i.tela));
        return botao;
      }),
    ),
  ]);
}

/** A fileira de botões no alto (celular). O primeiro, a casinha do Loft (a mesma da coluna dos grupos), abre as conversas e os grupos. */
export function chipsDoPrivado(atual: TelaDoPrivado, b: Bolinhas, aoAbrir: (t: TelaDoPrivado) => void, aoConversas: () => void): HTMLElement {
  const conversas = el('button', { class: 'in-chip in-chip--casinha', type: 'button', 'aria-label': 'Conversas' }, [iconEl(logoIcon(28)), enfeiteDoEvento()]);
  conversas.addEventListener('click', aoConversas);
  const fileira = el('div', { class: 'in-chips', role: 'navigation', 'aria-label': 'Telas do Privado' }, [
    conversas,
    ...ITENS.map((i) => {
      const tem = (i.tela === 'amigos' && b.pedidos > 0) || (i.tela === 'missoes' && b.missoes > 0) || (i.tela === 'eventos' && b.evento !== null);
      const chip = el('button', { class: `in-chip${i.tela === atual ? ' is-on' : ''}`, type: 'button', 'data-tela': i.tela, 'aria-current': i.tela === atual ? 'page' : undefined }, [
        `${i.tela === 'eventos' ? b.iconeDoEvento : i.icone} ${i.nome}`,
        tem && i.tela !== atual ? el('span', { class: 'in-chip__bol', 'aria-hidden': 'true' }) : false,
      ]);
      chip.addEventListener('click', () => aoAbrir(i.tela));
      return chip;
    }),
  ]);
  // 0.20: a fileira rola sozinha até a aba escolhida (Missões e Eventos ficavam cortadas na borda).
  requestAnimationFrame(() => {
    const ligado = fileira.querySelector<HTMLElement>('.in-chip.is-on');
    if (ligado === null || fileira.scrollWidth <= fileira.clientWidth) return;
    const esq = ligado.offsetLeft;
    if (esq < fileira.scrollLeft || esq + ligado.offsetWidth > fileira.scrollLeft + fileira.clientWidth) {
      fileira.scrollLeft = esq - (fileira.clientWidth - ligado.offsetWidth) / 2;
    }
  });
  return fileira;
}
