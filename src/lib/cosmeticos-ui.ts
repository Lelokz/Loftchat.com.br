import '../styles/cosmeticos.css';

import { imagemDaMoldura, imagemDoAdesivo } from '../components/natal/adesivos';
import { COSMETICO_POR_ID } from './cosmeticos';
import type { Cosmetico, Visual } from './cosmeticos';

/**
 * 0.15.0: os cosméticos na tela. A foto ganha uma caixa com a moldura (o aro)
 * e a aura (a luz atrás); os adesivos vão colados na capa do cartão.
 * 0.19.5: o fundo do cartão, o efeito no nome e os adesivos desenhados.
 */
export function comVisual(avatar: HTMLElement, visual: Visual | undefined): HTMLElement {
  if (visual === undefined || (visual.moldura === undefined && visual.aura === undefined)) return avatar;
  const caixa = document.createElement('span');
  caixa.className = 'cos';
  const moldura = visual.moldura === undefined ? undefined : COSMETICO_POR_ID.get(visual.moldura);
  if (moldura !== undefined) {
    caixa.classList.add('cos--moldura', `cos-moldura--${moldura.id}`);
    // 29/11: a moldura desenhada (pixel art) vem numa imagem.
    const img = moldura.arte === undefined ? null : imagemDaMoldura(moldura.arte);
    if (img !== null) {
      caixa.classList.add('cos--moldura-px');
      caixa.style.setProperty('--aro-img', `url("${img}")`);
    }
  }
  if (visual.aura !== undefined && COSMETICO_POR_ID.has(visual.aura)) {
    caixa.classList.add('cos--aura', `cos-aura--${visual.aura}`);
  }
  caixa.append(avatar);
  return caixa;
}

/** 0.19.5: o fundo do cartão (no elemento do cartão) e o efeito no nome. */
export function aplicarFundoEEfeito(cartao: HTMLElement | null, nome: HTMLElement | null, visual: Visual | undefined): void {
  if (cartao !== null && visual?.fundo !== undefined && COSMETICO_POR_ID.has(visual.fundo)) {
    cartao.classList.add('cos-fundo', `cos-fundo--${visual.fundo}`);
  }
  if (nome !== null && visual?.efeito !== undefined && COSMETICO_POR_ID.has(visual.efeito)) {
    nome.classList.add('cos-efeito', `cos-efeito--${visual.efeito}`);
    if (visual.efeito === 'efeito-neve-2026') nevarNoNome(nome);
  }
}

/** Os flocos da neve no nome: onde nascem (%), tamanho (px), tempo e atraso (s), balanço (px), brilho. */
const FLOCOS: Array<[number, number, number, number, number, number]> = [
  [2, 4, 3.6, -0.4, 4, 1],
  [11, 2.5, 4.4, -2.9, -3, 0.75],
  [20, 3.5, 3.9, -1.6, 5, 0.9],
  [30, 4.5, 4.8, -3.7, -4, 1],
  [39, 2.5, 3.4, -0.9, 3, 0.7],
  [49, 3.5, 4.2, -2.2, -5, 0.95],
  [58, 3, 5, -4.3, 4, 0.85],
  [67, 4, 3.7, -1.2, -3, 1],
  [76, 2.5, 4.6, -3.1, 4, 0.75],
  [85, 3.5, 4, -0.2, -4, 0.9],
  [94, 3, 3.5, -2.6, 3, 0.85],
]

function nevarNoNome(nome: HTMLElement): void {
  if (nome.querySelector('.cos-floco') !== null) return;
  for (const [x, t, d, a, s, o] of FLOCOS) {
    const f = document.createElement('i');
    f.className = 'cos-floco';
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = `--x:${x}%;--t:${t}px;--d:${d}s;--a:${a}s;--s:${s}px;--o:${o}`;
    nome.append(f);
  }
}

/** Onde cada adesivo fica na capa (até 3): canto direito, meio e esquerda, meio torto. */
const LUGARES = [
  { right: '14px', top: '10px', giro: '12deg' },
  { right: '62px', top: '30px', giro: '-10deg' },
  { right: '108px', top: '8px', giro: '6deg' },
];

/** O adesivo (o desenho em pixel art, ou o emoji). */
function conteudoDoAdesivo(c: Cosmetico, s: HTMLElement): void {
  const url = c.arte === undefined ? null : imagemDoAdesivo(c.arte);
  if (url !== null) {
    const img = document.createElement('img');
    img.src = url;
    img.alt = '';
    img.className = 'cos-adesivo__arte';
    img.draggable = false;
    s.classList.add('cos-adesivo--arte');
    s.append(img);
  } else {
    s.textContent = c.emoji ?? '⭐';
  }
}

export function adesivosNaCapa(visual: Visual | undefined): HTMLElement[] {
  return (visual?.adesivos ?? []).slice(0, 3).flatMap((id, i) => {
    const c = COSMETICO_POR_ID.get(id);
    if (c === undefined || (c.emoji === undefined && c.arte === undefined)) return [];
    const lugar = LUGARES[i]!;
    const s = document.createElement('span');
    s.className = 'cos-adesivo';
    conteudoDoAdesivo(c, s);
    s.title = c.nome;
    s.style.right = lugar.right;
    s.style.top = lugar.top;
    s.style.setProperty('--giro', lugar.giro);
    return [s];
  });
}

/** Um adesivo solto (a Loja, a caixinha). Aceita o id do item ou um emoji. */
export function adesivoSolto(idOuEmoji: string): HTMLElement {
  const s = document.createElement('span');
  s.className = 'cos-adesivo cos-adesivo--solto';
  const c = COSMETICO_POR_ID.get(idOuEmoji);
  if (c !== undefined) conteudoDoAdesivo(c, s);
  else s.textContent = idOuEmoji;
  return s;
}
