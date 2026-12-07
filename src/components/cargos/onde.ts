import './cargos.css';

import { el } from '../../lib/dom';
import type { Cargo } from '../../types/models';
import { iconeDoCargoEl } from './chips';

/**
 * 1.0 "Onde você quer aparecer na lista de membros?": uma escolha só, entre
 * os cargos separados da pessoa. `automatico` põe essa opção na frente (id '').
 */
export function ondeAparece(op: {
  titulo: string;
  sub: string;
  cargos: Cargo[];
  automatico?: boolean;
  escolhido: string;
  aoEscolher: (id: string) => void;
}): HTMLElement {
  const botoes = [...(op.automatico === true ? [null] : []), ...op.cargos].map((c) => {
    const id = c?.id ?? '';
    const b = el('button', { class: 'cg-onde__op', type: 'button', role: 'radio', 'aria-checked': String(id === op.escolhido) }, [
      el('span', { class: 'cg-radio', 'aria-hidden': 'true' }),
      c === null ? null : iconeDoCargoEl(c),
      el('span', {}, [c?.nome ?? 'Automático']),
    ]);
    b.addEventListener('click', () => {
      for (const outro of botoes) outro.setAttribute('aria-checked', String(outro === b));
      op.aoEscolher(id);
    });
    return b;
  });
  return el('div', { class: 'cg-onde' }, [
    el('b', { class: 'cg-onde__titulo' }, [op.titulo]),
    el('small', {}, [op.sub]),
    el('div', { class: 'cg-onde__ops', role: 'radiogroup', 'aria-label': op.titulo }, botoes),
  ]);
}
