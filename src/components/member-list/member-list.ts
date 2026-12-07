import { comPresenca, presencaDe } from '../../lib/presenca';
import './member-list.css';

import { avatarEl, corDoCargo, el, iconeDoCargo } from '../../lib/dom';
import { renderLoading } from '../empty-state/empty-state';
import { statusLine } from '../person-card/person-card';
import { linhaJogando } from '../jogos/jogos-ui';
import { jogandoDe } from '../../lib/jogando';
import type { Member, MemberId } from '../../types/models';

export interface MemberListProps {
  /** Membros do grupo ativo, já resolvidos a partir de memberships + users. */
  members: Member[];
  membersLoaded: boolean;
  /**
   * Dono do grupo ativo, para o rótulo.
   *
   * Torna o modelo de permissão VISÍVEL. Sem isto, quem não consegue criar um
   * canal não tem como descobrir que o motivo é não ser dono.
   */
  ownerId: MemberId | null;
}

/**
 * Coluna 4 — membros do grupo ativo. 1.0: quem está offline vai para o fim,
 * apagado ("offline — N"); os online ficam nos blocos dos cargos.
 */
export function renderMemberList({
  members,
  membersLoaded,
  ownerId,
}: MemberListProps): HTMLElement {
  const body = memberListContent({ members, membersLoaded, ownerId });

  return el('aside', { class: 'members', 'aria-label': 'Membros' }, [
    el('div', { class: 'members__body column-scroll scroll-area' }, body),
  ]);
}

/** Só o conteúdo da lista — o painel com abas do grupo (group-panel) usa isto. */
export function memberListContent({
  members,
  membersLoaded,
  ownerId,
}: MemberListProps): Array<HTMLElement | false> {
  return !membersLoaded ? [renderLoading()] : (section(members, ownerId) || []);
}

/**
 * 0.8.5 CARGOS: a lista vem em BLOCOS — Dono, depois cada cargo marcado
 * "mostrar separado" (do mais alto para o mais baixo), e por último
 * "Membros" com quem sobrou. Cada um no bloco do seu cargo separado mais alto.
 */
function section(people: Member[], ownerId: MemberId | null): HTMLElement[] | false {
  if (people.length === 0) return false;
  const blocos = new Map<string, { posicao: number; pessoas: Member[] }>();
  const fora = people.filter((m) => presencaDe(m.id).estado === 'offline');
  for (const m of people) {
    if (fora.includes(m)) continue;
    const dono = m.id === ownerId;
    const nome = m.insignia?.bloco ?? (dono ? 'Dono' : 'Membros');
    const posicao = m.insignia?.blocoPosicao ?? (dono ? -1 : 99999);
    const bloco = blocos.get(nome) ?? { posicao, pessoas: [] };
    bloco.pessoas.push(m);
    blocos.set(nome, bloco);
  }
  return [
    ...[...blocos.entries()].sort((a, b) => a[1].posicao - b[1].posicao).map(([nome, bloco]) => bloco_(nome, bloco.pessoas)),
    ...(fora.length === 0 ? [] : [bloco_('Offline', fora, ' members__section--offline')]),
  ];
}

function bloco_(titulo: string, people: Member[], extra = ''): HTMLElement {
  return el('section', { class: `members__section${extra}` }, [
    el('h2', { class: 'section-title' }, [`${titulo.toLowerCase()} — ${people.length}`]),
    el(
      'ul',
      {},
      people.map((member) =>
        el(
          'li',
          {
            class: 'member',
            'data-context': 'member',
            'data-member-id': member.id,
            // Clique abre o cartão da pessoa (etapa 2c, ver app.ts).
            'data-profile-uid': member.id,
            tabindex: 0,
          },
          [
            comPresenca(avatarEl(member.initials, 'sm', '', member.photo, member.id), member.id),
            el('span', { class: 'member__text' }, [
              el('span', { class: 'member__linha' }, [
                corDoCargo(el('span', { class: 'member__name', title: member.displayName }, [member.displayName]), member),
                iconeDoCargo(member),
                member.castigoAte !== undefined && Date.parse(member.castigoAte) > Date.now()
                  ? el('span', { class: 'castigo-selo', title: 'De castigo' }, ['⏳'])
                  : null,
              ]),
              // O status da pessoa (etapa 2d), se ela pôs um e ainda vale.
              statusLine(member.customStatus, 'member__status') ?? false,
              // 0.12.0: "Jogando X", quando o PC dela vê um jogo aberto.
              linhaJogando(jogandoDe(member.id)),
            ]),
          ],
        ),
      ),
    ),
  ]);
}
