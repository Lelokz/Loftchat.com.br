import './atualizando.css';

import carregando from '../auth/carregando.html?raw';
import { el } from '../../lib/dom';
import { aoMudarAtualizacao, estadoDaAtualizacao } from '../../lib/atualizacao';
import type { EstadoDaAtualizacao } from '../../lib/atualizacao';
import { ESTE, nomeDoLancamento, versaoComPatch } from '../../lib/versao';

/**
 * 1.0 (29/12/2026): TELA "ATUALIZANDO O LOFT" — só no programa do PC.
 *
 * Ao abrir o programa, se já existe versão nova, ela baixa e instala sozinha
 * (desktop/main.mjs). Enquanto baixa, esta tela cobre tudo, com a mesma cara
 * da tela de carregamento: o gatinho, o nome da versão e a barra. Terminou, o
 * programa fecha e abre de novo já na versão nova. Se a internet cair no meio,
 * a tela some e o Loft abre normal, com a faixa de sempre.
 */
export function ligarTelaAtualizando(): void {
  let tela: HTMLElement | null = null;
  let qual: HTMLElement | null = null;
  let barra: HTMLElement | null = null;
  let pct: HTMLElement | null = null;

  const montar = (): HTMLElement => {
    const caixa = document.createElement('div');
    caixa.innerHTML = carregando.replace('__VERSAO__', versaoComPatch(ESTE));
    const nova = caixa.firstElementChild as HTMLElement;
    nova.classList.add('carregando--atualizando');
    nova.setAttribute('aria-label', 'Atualizando o Loft');
    qual = el('p', { class: 'atualizando__qual' });
    barra = el('i');
    pct = el('p', { class: 'atualizando__pct' });
    nova.querySelector('.carregando__digitando')?.replaceWith(
      el('div', { class: 'atualizando' }, [
        el('p', { class: 'atualizando__titulo' }, ['Atualizando o Loft']),
        qual,
        el('div', { class: 'atualizando__barra', role: 'progressbar', 'aria-label': 'Baixando a atualização' }, [barra]),
        pct,
      ]),
    );
    nova
      .querySelector('.carregando__dica')
      ?.replaceChildren(
        el('small', {}, ['ATUALIZAÇÃO AUTOMÁTICA']),
        el('p', { class: 'atualizando__dica' }, ['Leva só um instante. Quando terminar, o Loft abre de novo sozinho, já na versão nova.']),
      );
    return nova;
  };

  const desenhar = (e: EstadoDaAtualizacao): void => {
    if (!e.aoAbrir) {
      tela?.remove();
      tela = null;
      return;
    }
    if (tela === null) {
      tela = montar();
      document.body.append(tela);
    }
    const p = Math.max(0, Math.min(100, e.progresso ?? 0));
    if (qual !== null) qual.textContent = e.novaE !== null ? nomeDoLancamento(e.novaE) : '';
    if (barra !== null) barra.style.width = `${p}%`;
    barra?.parentElement?.setAttribute('aria-valuenow', String(p));
    if (pct !== null) pct.textContent = p >= 100 ? 'Abrindo a versão nova…' : `${p}%`;
  };

  aoMudarAtualizacao(desenhar);
  desenhar(estadoDaAtualizacao());
}
