import './linhas.css';

import { el } from '../../lib/dom';

/*
 * AS PEÇAS DAS ABAS NOVAS (1.0, fotos "Abas (2)" aprovadas em 10/12/2026):
 * grupos em cartão, uma linha por opção, e a escolha em botões (segmentos ou
 * cartões de opção). A configuração escolhe o JEITO, não liga/desliga.
 */

export interface Opcao<T extends string> {
  id: T;
  nome: string;
  ajuda?: string;
}

type Filho = HTMLElement | false | null | undefined;

export function cabecalho(titulo: string, subtitulo: string): HTMLElement {
  return el('div', {}, [el('h2', { class: 'settings__title' }, [titulo]), el('p', { class: 'settings__subtitle' }, [subtitulo])]);
}

/** Um grupo: título pequeno e o cartão com as linhas. */
export function grupo(titulo: string, ...linhas: Filho[]): HTMLElement {
  return el('section', { class: 'cfg-g' }, [
    el('h3', {}, [titulo]),
    el('div', { class: 'cfg-c' }, linhas.filter((l): l is HTMLElement => l instanceof HTMLElement)),
  ]);
}

function textos(rotulo: string, ajuda?: string): HTMLElement {
  return el('div', {}, [rotulo === '' ? false : el('b', {}, [rotulo]), ajuda ? el('small', {}, [ajuda]) : false]);
}

/** Linha com o controle do lado (embaixo no celular). */
export function linha(rotulo: string, ajuda: string | undefined, controle: HTMLElement): HTMLElement {
  return el('div', { class: 'cfg-l' }, [textos(rotulo, ajuda), controle]);
}

/** Linha com o controle embaixo, na largura toda (opções em cartão). */
export function linhaCheia(rotulo: string, ajuda: string | undefined, controle: HTMLElement): HTMLElement {
  return el('div', { class: 'cfg-l cfg-col' }, [textos(rotulo, ajuda), controle]);
}

function marcar(caixa: HTMLElement, escolhido: HTMLElement): void {
  for (const b of caixa.querySelectorAll('[role="radio"]')) {
    const sim = b === escolhido;
    b.setAttribute('aria-checked', String(sim));
    b.classList.toggle('on', sim);
  }
}

/** Botões lado a lado (um só escolhido). */
export function segmentos<T extends string>(rotulo: string, opcoes: Opcao<T>[], atual: T, aoMudar: (id: T) => void): HTMLElement {
  const caixa = el('div', { class: 'cfg-seg', role: 'radiogroup', 'aria-label': rotulo });
  for (const o of opcoes) {
    const b = el('button', { type: 'button', role: 'radio', 'aria-checked': String(o.id === atual), class: o.id === atual ? 'on' : '', title: o.ajuda ?? '' }, [o.nome]);
    b.addEventListener('click', () => {
      marcar(caixa, b);
      aoMudar(o.id);
    });
    caixa.append(b);
  }
  return caixa;
}

/** Opções em cartão, uma embaixo da outra, com explicação. */
export function opcoesEmCartao<T extends string>(rotulo: string, opcoes: Opcao<T>[], atual: T, aoMudar: (id: T) => void): HTMLElement {
  const caixa = el('div', { class: 'cfg-ops', role: 'radiogroup', 'aria-label': rotulo });
  for (const o of opcoes) {
    const b = el('button', { type: 'button', role: 'radio', 'aria-checked': String(o.id === atual), class: `cfg-op${o.id === atual ? ' on' : ''}` }, [
      el('i', { 'aria-hidden': 'true' }),
      el('span', {}, [el('b', {}, [o.nome]), o.ajuda ? el('small', {}, [o.ajuda]) : false]),
    ]);
    b.addEventListener('click', () => {
      marcar(caixa, b);
      aoMudar(o.id);
    });
    caixa.append(b);
  }
  return caixa;
}
