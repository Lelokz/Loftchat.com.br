import './servidor.css';

import { el } from '../../lib/dom';
import { initials } from '../../lib/format';
import type { Group } from '../../types/models';
import { grupoAvatar } from '../group-bar/group-bar';

/** O que a tela precisa para mostrar a cara do servidor (no convite ainda não sou membro). */
export interface CaraDoServidor {
  id: string;
  name: string;
  photo?: string | undefined;
  accentId?: string | undefined;
}

export function fotoDoServidor(s: CaraDoServidor, extra = 'servidor__foto'): HTMLElement {
  const g: Group = { id: s.id, name: s.name, initials: initials(s.name), ownerId: '', createdAt: '' };
  if (s.photo !== undefined && s.photo !== '') g.photo = s.photo;
  if (s.accentId !== undefined && s.accentId !== '') g.accentId = s.accentId;
  return grupoAvatar(g, 'xl', extra);
}

/** O fundo da capa: o banner; sem banner, a cor do servidor. */
export function fundoDaCapa(s: CaraDoServidor, banner: string | undefined): string {
  if (banner !== undefined && banner !== '') return `url("${banner}")`;
  const cor = fotoDoServidor({ id: s.id, name: s.name, accentId: s.accentId }).style.backgroundColor || 'var(--accent)';
  return `linear-gradient(135deg, ${cor}, color-mix(in srgb, ${cor} 45%, #0b0816))`;
}

export function quantosOnline(online: number, membros: number): HTMLElement[] {
  return [
    el('span', { class: 'servidor__verde', 'aria-hidden': 'true' }),
    el('span', {}, [`${online} online · ${membros === 1 ? '1 membro' : `${membros} membros`}`]),
  ];
}
