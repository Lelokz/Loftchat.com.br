import './group-panel.css';

import { el } from '../../lib/dom';
import { memberListContent } from '../member-list/member-list';
import type { MemberListProps } from '../member-list/member-list';
import { renderPinnedList } from '../pinned/pinned-list';
import type { PinnedListProps } from '../pinned/pinned-list';

export type AbaDoPainel = 'membros' | 'midia' | 'fixadas';

export interface GroupPanelProps {
  aba: AbaDoPainel;
  /** Etapa 5d: as abas que a PESSOA quer ver (pelo menos uma), na ordem de sempre. */
  abas: AbaDoPainel[];
  onAba: (aba: AbaDoPainel) => void;
  membros: MemberListProps;
  fixadas: PinnedListProps;
  /** 0.8.0: a aba Mídia (galeria do grupo) — monta só quando é a aba aberta. */
  midia?: () => HTMLElement;
}

const NOMES: Record<AbaDoPainel, string> = { membros: 'Membros', midia: 'Mídia', fixadas: 'Fixadas' };

/**
 * Painel da direita do grupo (proposta A): abas Membros, Mídia e Fixadas. (1.0: a aba
 * Agora virou a página do servidor.)
 *
 * Continua sendo a `.members` de sempre — a mesma coluna 4, a mesma gaveta da
 * direita no celular —, só que com abas por cima.
 */
export function renderGroupPanel(props: GroupPanelProps): HTMLElement {
  const abas = el(
    'div',
    { class: 'group-panel__tabs', role: 'tablist', 'aria-label': 'Painel do servidor' },
    (Object.keys(NOMES) as AbaDoPainel[]).filter((aba) => props.abas.includes(aba)).map((aba) => {
      const botao = el(
        'button',
        {
          class: `group-panel__tab${aba === props.aba ? ' is-active' : ''}`,
          type: 'button',
          role: 'tab',
          'aria-selected': aba === props.aba ? 'true' : 'false',
        },
        [NOMES[aba]],
      );
      botao.addEventListener('click', () => props.onAba(aba));
      return botao;
    }),
  );

  const conteudo =
    props.aba === 'membros'
      ? memberListContent(props.membros)
      : props.aba === 'fixadas'
        ? [renderPinnedList(props.fixadas)]
        : props.midia === undefined
          ? []
          : [props.midia()];

  return el('aside', { class: 'members group-panel', 'aria-label': NOMES[props.aba] }, [
    abas,
    el('div', { class: 'members__body column-scroll scroll-area', role: 'tabpanel' }, conteudo),
  ]);
}
