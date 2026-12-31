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
interface Partes {
  tela: HTMLElement;
  qual: HTMLElement;
  barra: HTMLElement;
  pct: HTMLElement;
}

function montarTela(): Partes {
  const caixa = document.createElement('div');
  caixa.innerHTML = carregando.replace('__VERSAO__', versaoComPatch(ESTE));
  const nova = caixa.firstElementChild as HTMLElement;
  nova.classList.add('carregando--atualizando');
  nova.setAttribute('aria-label', 'Atualizando o Loft');
  const qual = el('p', { class: 'atualizando__qual' });
  const barra = el('i');
  const pct = el('p', { class: 'atualizando__pct' });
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
  return { tela: nova, qual, barra, pct };
}

function mostrarProgresso(t: Partes, p: number, nome: string): void {
  t.qual.textContent = nome;
  t.barra.style.width = `${p}%`;
  t.barra.parentElement?.setAttribute('aria-valuenow', String(p));
  t.pct.textContent = p >= 100 ? 'Abrindo a versão nova…' : `${p}%`;
}

/** 1.0: o painel de teste mostra a tela por uns segundos (baixa de mentira, nada é instalado). */
export function verAtualizandoNoTeste(): void {
  const t = montarTela();
  document.body.append(t.tela);
  let p = 0;
  const passo = window.setInterval(() => {
    p = Math.min(100, p + 4);
    mostrarProgresso(t, p, nomeDoLancamento(ESTE));
    if (p >= 100) {
      window.clearInterval(passo);
      window.setTimeout(() => t.tela.remove(), 1200);
    }
  }, 160);
  mostrarProgresso(t, 0, nomeDoLancamento(ESTE));
}

export function ligarTelaAtualizando(): void {
  let partes: Partes | null = null;

  const desenhar = (e: EstadoDaAtualizacao): void => {
    if (!e.aoAbrir) {
      partes?.tela.remove();
      partes = null;
      return;
    }
    if (partes === null) {
      partes = montarTela();
      document.body.append(partes.tela);
    }
    mostrarProgresso(partes, Math.max(0, Math.min(100, e.progresso ?? 0)), e.novaE !== null ? nomeDoLancamento(e.novaE) : '');
  };

  aoMudarAtualizacao(desenhar);
  desenhar(estadoDaAtualizacao());
}
