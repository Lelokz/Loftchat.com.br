import './dm-chat.css';

import { avatarEl, corDoCargo, el, iconEl } from '../../lib/dom';
import { cameraIcon, chevronDownIcon, menuIcon, peopleIcon, phoneIcon } from '../../lib/icons';
import { openMenu } from '../context-menu/context-menu';
import { panelToggleButton } from './chat';

/** Quem é o outro lado do PV — o cabeçalho não sabe de `UserProfile`, só disto. */
export interface DmFriendView {
  uid: string;
  displayName: string;
  initials: string;
  photo?: string | undefined;
  nameColor?: string | undefined;
  brilho?: 'roxo' | 'ouro' | 'prata' | undefined;
  /** Sem a arroba. Ausente = a pessoa ainda não escolheu `@` (cadastro antigo). */
  username?: string;
}

export interface DmChatProps {
  friend: DmFriendView;
  /** Gaveta do mobile (a coluna 2 vira a lista de amigos/conversas). */
  onOpenChannels: () => void;
  /**
   * Gaveta do mobile para o painel da direita (etapa 19: perfil + fixadas).
   * No desktop ele já é sempre visível na coluna 4 — mesma ideia do
   * `onOpenMembers` de `chat.ts`, com o painel diferente do lado de lá.
   */
  onOpenPanel: () => void;
  /** Etapa 5d: no computador, mostra/esconde o painel da direita. */
  onTogglePanel: () => void;
  /** 0.9.5: ligar (de voz ou com câmera). Ausente = sem botões (bloqueado). */
  onLigar?: (comCamera: boolean) => void;
}

/**
 * Coluna 3 — a área central quando um PV está aberto.
 *
 * Casca IRMÃ de `chat.ts`, não uma condição a mais dentro dela: PV não tem
 * `Channel` (nem `kind`, nem `groupId`), e fingir um só para reaproveitar o
 * cabeçalho de lá seria criar a mesma entidade que a modelagem (etapa 18)
 * decidiu não ter. O que É reaproveitado, sem mudar uma linha, é a lista de
 * mensagens e o composer — ver `message-list.ts`/`composer.ts`.
 *
 * Mesmo padrão de montagem de `chat.ts`: a casca nasce uma vez por PESSOA, e
 * só os slots trocam por fora — texto no composer não pode sumir a cada
 * mensagem que chega.
 */
export interface DmChatParts {
  element: HTMLElement;
  messagesSlot: HTMLElement;
  /** 0.16.0: o 🔥/🎂 ao lado do nome (o app preenche e troca). */
  seloSlot: HTMLElement;
  /** 0.16.0: a faixa embaixo do cabeçalho (aniversário, foguinho em risco, reacender). */
  faixaSlot: HTMLElement;
  /**
   * Recebe a faixa de chamada de GRUPO em andamento, só no mobile — mesma
   * regra de `chat.ts`: no desktop ela já mora na coluna 2 (home-column),
   * que aqui continua sendo a lista de amigos/conversas por trás do PV.
   */
  callBarSlot: HTMLElement;
  replySlot: HTMLElement;
  /**
   * Recebe o composer normal, OU o aviso de bloqueio — é o `app.ts` quem
   * decide qual, olhando `state.blockedUids`. Fica em slot, e não fixo na
   * casca, porque bloquear/desbloquear pode acontecer com o PV já aberto, e
   * reconstruir a casca inteira apagaria o texto que a pessoa estava
   * digitando.
   */
  composerSlot: HTMLElement;
}

export function renderDmChat(props: DmChatProps): DmChatParts {
  const { friend } = props;
  const messagesSlot = el('div', { class: 'chat__messages-slot' });
  const callBarSlot = el('div', { class: 'chat__callbar-slot' });
  const replySlot = el('div', { class: 'chat__reply-slot' });
  const composerSlot = el('div', { class: 'dm-chat__composer-slot' });
  const seloSlot = el('span', { class: 'dm-chat__selos' });
  const faixaSlot = el('div', { class: 'dm-chat__faixa-slot' });

  const backButton = el(
    'button',
    {
      class: 'icon-button chat__mobile-button chat__mobile-button--left',
      type: 'button',
      title: 'Voltar',
    },
    [iconEl(menuIcon(18)), el('span', { class: 'sr-only' }, ['Voltar'])],
  );
  backButton.addEventListener('click', props.onOpenChannels);

  const panelButton = el(
    'button',
    {
      class: 'icon-button chat__mobile-button chat__mobile-button--right',
      type: 'button',
      title: 'Abrir perfil',
    },
    [iconEl(peopleIcon(18)), el('span', { class: 'sr-only' }, ['Abrir perfil'])],
  );
  panelButton.addEventListener('click', props.onOpenPanel);

  const header = el('header', { class: 'chat__header' }, [
    backButton,
    avatarEl(friend.initials, 'sm', 'dm-chat__avatar', friend.photo, friend.uid),
    el('div', { class: 'dm-chat__identity' }, [
      el('div', { class: 'dm-chat__linha' }, [corDoCargo(el('h1', { class: 'chat__title dm-chat__name' }, [friend.displayName]), { brilho: friend.brilho }), seloSlot]),
      friend.username === undefined || friend.username === ''
        ? false
        : el('span', { class: 'dm-chat__handle' }, [`@${friend.username}`]),
    ]),
    ...botoesDeLigar(props),
    panelToggleButton(props.onTogglePanel),
    panelButton,
  ]);

  return {
    element: el('main', { class: 'chat' }, [header, faixaSlot, messagesSlot, callBarSlot, replySlot, composerSlot]),
    messagesSlot,
    seloSlot,
    faixaSlot,
    callBarSlot,
    replySlot,
    composerSlot,
  };
}

/**
 * O aviso que substitui o composer quando EU bloqueei a pessoa.
 *
 * Só este lado sabe — a regra (`blocks.read: resource.data.uid == uid()`)
 * nem deixa a outra pessoa descobrir que foi bloqueada por aqui. Do lado
 * dela, mandar mensagem simplesmente falha com o erro neutro de sempre (ver
 * `sendDmMessage`) — nenhum aviso especial, de propósito (item 5 da etapa 18).
 */
export function renderDmBlockedNotice(friendName: string): HTMLElement {
  return el('p', { class: 'dm-chat__blocked', role: 'status' }, [
    `Você bloqueou ${friendName}. Desbloqueie na aba Bloqueados para voltar a conversar.`,
  ]);
}

/**
 * 0.9.5: ligar pelo topo do PV. 05/12 (0.20): virou UM botão com setinha que
 * abre "Chamada de voz / Chamada de vídeo" — dois botões soltos não cabiam
 * quando o nome era comprido.
 */
function botoesDeLigar(props: DmChatProps): HTMLElement[] {
  const ligar = props.onLigar;
  if (ligar === undefined) return [];
  const b = el('button', { class: 'icon-button dm-chat__ligar', type: 'button', title: 'Ligar', 'aria-haspopup': 'menu' }, [
    iconEl(phoneIcon(19)),
    iconEl(chevronDownIcon(14)),
    el('span', { class: 'sr-only' }, ['Ligar']),
  ]);
  b.addEventListener('click', () => {
    openMenu({ rect: b.getBoundingClientRect() }, [
      { label: 'Chamada de voz', icon: phoneIcon(18), onSelect: () => ligar(false) },
      { label: 'Chamada de vídeo', icon: cameraIcon(18), onSelect: () => ligar(true) },
    ]);
  });
  return [b];
}
