import { el } from '../../lib/dom';
import { eventoNoAr } from '../../lib/eventos-app';
import gorroNatal from './gorro-natal.svg';

/** 12/12/2026: o enfeite do evento em cima da casinha do Loft (Natal = gorrinho), só com o evento no ar. */
export function enfeiteDoEvento(): HTMLElement | false {
  if (eventoNoAr()?.id !== 'natal2026') return false;
  return el('img', { class: 'group-bar__enfeite', src: gorroNatal, alt: '', 'aria-hidden': 'true', draggable: 'false' });
}
