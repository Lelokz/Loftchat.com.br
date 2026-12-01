import { avatarEl, el } from '../../lib/dom';
import type { Member } from '../../types/models';

/**
 * 0.20 "VISTO POR": o cartãozinho que abre ao tocar nas fotinhas de quem viu
 * uma mensagem do grupo. Fecha com Esc, clicando fora ou rolando a conversa.
 */
export interface CartaoDeVistos {
  alvo: HTMLElement;
  viram: { pessoa: Member; em: string }[];
  naoViram: Member[];
}

let aberto: (() => void) | null = null;

export function fecharCartaoDeVistos(): void {
  aberto?.();
}

export function abrirCartaoDeVistos({ alvo, viram, naoViram }: CartaoDeVistos): void {
  fecharCartaoDeVistos();
  const hora = (iso: string): string => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const linha = (p: Member, extra: HTMLElement | false, classe = ''): HTMLElement =>
    el('li', classe === '' ? {} : { class: classe }, [avatarEl(p.initials, 'sm', '', p.photo, p.id), el('span', {}, [p.displayName]), extra]);

  const cartao = el('div', { class: 'vistos-cartao', role: 'dialog', 'aria-label': 'Quem viu' }, [
    el('h4', {}, ['Visto por']),
    el(
      'ul',
      {},
      viram.map((v) => linha(v.pessoa, el('time', { datetime: v.em }, [hora(v.em)]))),
    ),
    naoViram.length > 0 && el('h4', {}, [naoViram.length === 1 ? 'Ainda não viu' : 'Ainda não viram']),
    naoViram.length > 0 && el('ul', {}, naoViram.map((p) => linha(p, false, 'vistos-cartao__nao'))),
  ]);
  document.body.append(cartao);

  // PC: à esquerda do balão, com o pé na altura das fotinhas. Celular (ou
  // sem espaço do lado): em cima da mensagem.
  const r = alvo.getBoundingClientRect();
  const balao = alvo.closest('.message')?.querySelector('.message__bubble')?.getBoundingClientRect() ?? r;
  const largura = cartao.offsetWidth;
  const altura = cartao.offsetHeight;
  const margem = 12;
  let left: number;
  let top: number;
  if (balao.left - largura - 14 >= margem && window.innerWidth >= 700) {
    left = balao.left - largura - 14;
    top = r.bottom - altura;
  } else {
    left = r.right - largura;
    top = balao.top - altura - 10;
    if (top < margem) top = r.bottom + 8;
  }
  cartao.style.left = `${Math.max(margem, Math.min(left, window.innerWidth - largura - margem))}px`;
  cartao.style.top = `${Math.max(margem, Math.min(top, window.innerHeight - altura - margem))}px`;

  const fora = (e: Event): void => {
    if (!cartao.contains(e.target as Node) && !alvo.contains(e.target as Node)) fechar();
  };
  const tecla = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') fechar();
  };
  const rolou = (e: Event): void => {
    if (!cartao.contains(e.target as Node)) fechar();
  };
  function fechar(): void {
    cartao.remove();
    document.removeEventListener('pointerdown', fora, true);
    document.removeEventListener('keydown', tecla, true);
    document.removeEventListener('scroll', rolou, true);
    window.removeEventListener('resize', fechar);
    aberto = null;
  }
  document.addEventListener('pointerdown', fora, true);
  document.addEventListener('keydown', tecla, true);
  document.addEventListener('scroll', rolou, true);
  window.addEventListener('resize', fechar);
  aberto = fechar;
}
