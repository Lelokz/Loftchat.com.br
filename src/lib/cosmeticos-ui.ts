import '../styles/cosmeticos.css';

import { COSMETICO_POR_ID } from './cosmeticos';
import type { Visual } from './cosmeticos';

/**
 * 0.15.0: os cosméticos na tela. A foto ganha uma caixa com a moldura (o aro)
 * e a aura (a luz atrás); os adesivos vão colados na capa do cartão.
 */
export function comVisual(avatar: HTMLElement, visual: Visual | undefined): HTMLElement {
  if (visual === undefined || (visual.moldura === undefined && visual.aura === undefined)) return avatar;
  const caixa = document.createElement('span');
  caixa.className = 'cos';
  if (visual.moldura !== undefined && COSMETICO_POR_ID.has(visual.moldura)) {
    caixa.classList.add('cos--moldura', `cos-moldura--${visual.moldura}`);
  }
  if (visual.aura !== undefined && COSMETICO_POR_ID.has(visual.aura)) {
    caixa.classList.add('cos--aura', `cos-aura--${visual.aura}`);
  }
  caixa.append(avatar);
  return caixa;
}

/** Onde cada adesivo fica na capa (até 3): canto direito, meio e esquerda, meio torto. */
const LUGARES = [
  { right: '14px', top: '10px', giro: '12deg' },
  { right: '62px', top: '30px', giro: '-10deg' },
  { right: '108px', top: '8px', giro: '6deg' },
];

export function adesivosNaCapa(visual: Visual | undefined): HTMLElement[] {
  return (visual?.adesivos ?? []).slice(0, 3).flatMap((id, i) => {
    const c = COSMETICO_POR_ID.get(id);
    if (c?.emoji === undefined) return [];
    const lugar = LUGARES[i]!;
    const s = document.createElement('span');
    s.className = 'cos-adesivo';
    s.textContent = c.emoji;
    s.title = c.nome;
    s.style.right = lugar.right;
    s.style.top = lugar.top;
    s.style.setProperty('--giro', lugar.giro);
    return [s];
  });
}

/** Um adesivo solto (a lojinha). */
export function adesivoSolto(emoji: string): HTMLElement {
  const s = document.createElement('span');
  s.className = 'cos-adesivo cos-adesivo--solto';
  s.textContent = emoji;
  return s;
}
