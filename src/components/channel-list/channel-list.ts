import './channel-list.css';

import { avatarEl, corDoCargo, el, iconEl, iconeDoCargo } from '../../lib/dom';
import { bellOffIcon, casaIcon, chevronDownIcon, lockIcon, micIcon, plusIcon, speakerIcon } from '../../lib/icons';
import { renderCallBar } from '../call-bar/call-bar';
import type { CallBarProps } from '../call-bar/call-bar';
import { renderLoading } from '../empty-state/empty-state';
import { bolinha } from '../bolinha/bolinha';
import { quantosOnline } from '../servidor/capa';
import { channelSections } from '../../lib/channel-layout';
import type { Channel, ChannelId, Group, Insignia } from '../../types/models';

export interface ChannelListProps {
  /** Grupo ativo; `null` enquanto nenhum está selecionado. */
  group: Group | null;
  /** Canais do grupo ativo, já ordenados pela camada de dados. */
  channels: Channel[];
  channelsLoaded: boolean;
  /** Canal de TEXTO que estou lendo. */
  activeChannelId: ChannelId | null;
  /** Canal de VOZ em que estou conectado. Seleção independente da de texto. */
  activeVoiceChannelId: ChannelId | null;
  onSelectChannel: (channelId: ChannelId) => void;
  /** Conecta na voz e abre a sala; no canal já conectado, só volta para a sala. */
  onEnterVoice: (channelId: ChannelId) => void;
  /** Quantas pessoas o grupo tem — embaixo do nome, no cabeçalho. */
  memberCount?: number;
  /** 1.0: quantos estão online agora (ao lado dos membros). */
  onlineCount?: number;
  /** 1.0: a "Página do servidor" está aberta no meio? */
  paginaAberta: boolean;
  onAbrirPagina: () => void;
  /** 1.0: categorias que a pessoa fechou (neste aparelho). */
  fechada: (categoria: string) => boolean;
  onFechar: (categoria: string) => void;
  /** Recebe o próprio botão, para o menu se ancorar nele. */
  onOpenGroupMenu: (anchor: HTMLElement) => void;
  /** Faixa de chamada em andamento; ausente quando a sala está na tela. */
  callBar?: CallBarProps;
  /** Quem está em cada canal de voz, por id de canal. */
  voiceRosters: Map<ChannelId, VoicePresenceView[]>;
  /** Não lidas (0.4.5) de cada canal de texto. */
  naoLidas?: (channelId: ChannelId) => number;
  /** 0.11.0: o canal está silenciado (apagado, sino riscado, bolinha cinza). */
  silenciado?: (channelId: ChannelId) => boolean;
  /**
   * 1.0 (servidores): o "+" ao lado de cada categoria cria um canal DENTRO
   * dela. Só vem para quem pode criar canais. `categoria` '' = sem categoria.
   */
  onCriarCanal?: (categoria: string, tipo: 'text' | 'voice' | undefined) => void;
}

/** Uma pessoa na lista indentada sob um canal de voz. */
export interface VoicePresenceView {
  uid: string;
  displayName: string;
  initials: string;
  photo?: string | undefined;
  muted: boolean;
  /** Está transmitindo a tela agora. */
  sharingScreen: boolean;
  /** 0.8.5: cor e ícone do cargo. */
  insignia?: Insignia | undefined;
}

/**
 * Um item de canal.
 *
 * Texto e voz usam estados visuais DIFERENTES de propósito: `is-active` é o
 * canal que estou lendo, `is-connected` é o canal de voz em que estou. Os dois
 * podem estar acesos ao mesmo tempo, porque são seleções independentes.
 */
function channelButton(
  channel: Channel,
  state: 'idle' | 'active' | 'connected',
  onSelect: (id: ChannelId) => void,
  roster?: VoicePresenceView[],
  naoLidas = 0,
  silenciado = false,
  privado = false,
): HTMLElement {
  const isVoice = channel.kind === 'voice';
  const stateClass = `${state === 'active' ? ' is-active' : state === 'connected' ? ' is-connected' : ''}${naoLidas > 0 && !silenciado ? ' tem-nao-lidas' : ''}${silenciado ? ' is-silenciado' : ''}`;

  const button = el(
    'button',
    {
      class: `channel${stateClass}`,
      type: 'button',
      'aria-current': state === 'active' ? 'true' : undefined,
      'aria-pressed': isVoice ? String(state === 'connected') : undefined,
      title: isVoice
        ? state === 'connected'
          ? `Voltar para ${channel.name}`
          : `Entrar em ${channel.name}`
        : undefined,
      // Ganchos do menu de contexto — o alvo é o botão, o id vem junto.
      'data-context': 'channel',
      'data-channel-id': channel.id,
    },
    [
      isVoice
        ? iconEl(speakerIcon(15), 'icon channel__icon')
        : el('span', { class: 'channel__hash', 'aria-hidden': 'true' }, ['#']),
      channel.emoji !== undefined && el('span', { class: 'channel__emoji', 'aria-hidden': 'true' }, [channel.emoji]),
      el('span', { class: 'channel__name' }, [channel.name]),
      // 1.0: canal privado ganha um cadeado (só quem foi escolhido vê).
      privado && el('span', { class: 'channel__cadeado', title: isVoice ? 'Sala privada' : 'Canal privado' }, [iconEl(lockIcon(12))]),
      roster?.some((person) => person.sharingScreen) === true &&
        el('span', { class: 'channel__on-air' }, ['AO VIVO']),
      state === 'connected' && el('span', { class: 'channel__live' }, ['conectado']),
      silenciado && el('span', { class: 'silenciado-sino', title: 'Silenciado' }, [iconEl(bellOffIcon(15))]),
      bolinha(naoLidas, 'fim', silenciado),
    ],
  );
  button.addEventListener('click', () => onSelect(channel.id));
  return el('li', {}, [button, roster !== undefined && roster.length > 0 && voiceRoster(roster)]);
}

/**
 * Lista indentada de quem está no canal de voz.
 *
 * Voltou na etapa 6, agora com gente de verdade — na etapa 3 ela saiu
 * justamente por não ter dado real para mostrar. Só aparece quando há alguém:
 * um rótulo vazio sob cada canal seria ruído.
 */
function voiceRoster(people: VoicePresenceView[]): HTMLElement {
  return el(
    'ul',
    { class: 'channel__roster' },
    people.map((person) =>
      el('li', { class: 'channel__peer', title: person.displayName, 'data-profile-uid': person.uid }, [
        avatarEl(person.initials, 'xs', '', person.photo, person.uid),
        corDoCargo(el('span', { class: 'channel__peer-name' }, [person.displayName]), person),
        iconeDoCargo(person),
        person.muted &&
          el('span', { class: 'channel__peer-muted', title: 'Microfone desligado' }, [
            iconEl(micIcon(11)),
          ]),
      ]),
    ),
  );
}

/** Coluna 2 — canais de texto e de voz do grupo ativo. */
export function renderChannelList(props: ChannelListProps): HTMLElement {
  const {
    group,
    channels,
    channelsLoaded,
    activeChannelId,
    activeVoiceChannelId,
    onSelectChannel,
    onEnterVoice,
    onOpenGroupMenu,
  } = props;

  const menuButton = el(
    'button',
    {
      class: 'icon-button channels__group-menu',
      type: 'button',
      title: 'Opções do servidor',
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
    },
    [iconEl(chevronDownIcon(16)), el('span', { class: 'sr-only' }, ['Opções do servidor'])],
  );
  menuButton.addEventListener('click', () => onOpenGroupMenu(menuButton));
  menuButton.disabled = group === null;

  // Blocos (etapa 3b): sem categoria em cima ("texto"/"voz", como sempre);
  // depois cada categoria do grupo, com texto primeiro e voz depois.
  /** 1.0: privado = o "todos" não vê (regras do canal, ou da categoria se o canal não tem as dele). */
  const privado = (c: Channel): boolean => {
    const proprias = c.permissoes !== undefined && Object.keys(c.permissoes).length > 0;
    const regras = proprias ? c.permissoes : c.categoryId === undefined ? undefined : group?.permsCategorias?.[c.categoryId];
    return regras?.['todos']?.nega.includes(c.kind === 'voice' ? 'ver-sala' : 'ver-canal') === true;
  };
  const lista = (canais: Channel[]): HTMLElement =>
    el(
      'ul',
      {},
      canais.map((channel) =>
        channel.kind === 'voice'
          ? // Canal de voz NÃO troca o canal de texto: ele conecta e abre a sala.
            channelButton(
              channel,
              channel.id === activeVoiceChannelId ? 'connected' : 'idle',
              onEnterVoice,
              props.voiceRosters.get(channel.id) ?? [],
              0,
              false,
              privado(channel),
            )
          : channelButton(
              channel,
              channel.id === activeChannelId ? 'active' : 'idle',
              onSelectChannel,
              undefined,
              props.naoLidas?.(channel.id) ?? 0,
              props.silenciado?.(channel.id) ?? false,
              privado(channel),
            ),
      ),
    );

  /** 1.0: o título abre e fecha a categoria; fechada, mostra quantas não lidas tem dentro. */
  const secao = (id: string, nome: string, canais: Channel[], extra: Record<string, string> = {}): HTMLElement => {
    const fechada = props.fechada(id);
    const novas = fechada
      ? canais.reduce((n, c) => n + (c.kind === 'voice' || props.silenciado?.(c.id) === true ? 0 : (props.naoLidas?.(c.id) ?? 0)), 0)
      : 0;
    const titulo = el('button', { class: 'channels__categoria', type: 'button', 'aria-expanded': String(!fechada), 'data-categoria': id, ...('data-category-id' in extra ? { 'data-context': 'category' } : {}) }, [
      iconEl(chevronDownIcon(13)),
      el('span', { class: 'channels__categoria-nome' }, [nome]),
      bolinha(novas, 'fim', false),
    ]);
    titulo.addEventListener('click', () => props.onFechar(id));
    let mais: HTMLButtonElement | false = false;
    if (props.onCriarCanal !== undefined) {
      const criar = props.onCriarCanal;
      const daCategoria = 'data-category-id' in extra;
      mais = el('button', { class: 'channels__mais', type: 'button', title: daCategoria ? `Criar canal em ${nome}` : id === 'voz' ? 'Criar canal de voz' : 'Criar canal de texto', 'aria-label': daCategoria ? `Criar canal em ${nome}` : id === 'voz' ? 'Criar canal de voz' : 'Criar canal de texto' }, [iconEl(plusIcon(15))]);
      mais.addEventListener('click', () => criar(daCategoria ? id : '', daCategoria ? undefined : id === 'voz' ? 'voice' : 'text'));
    }
    return el('section', { class: `channels__section${'data-category-id' in extra ? ' channels__section--category' : ''}${fechada ? ' is-fechada' : ''}`, ...extra }, [
      el('h2', { class: 'section-title channels__titulo' }, [titulo, mais]),
      !fechada && lista(canais),
    ]);
  };

  const sections: (HTMLElement | false)[] = channelSections(channels, group?.categories ?? []).flatMap((bloco) => {
    if (bloco.category === null) {
      return [
        bloco.text.length > 0 &&
          secao('texto', 'texto', bloco.text),
        bloco.voice.length > 0 &&
          secao('voz', 'voz', bloco.voice),
      ];
    }
    // Categoria vazia não aparece na coluna — menos para quem pode criar
    // canais (1.0): ela aparece com o "+" para pôr o primeiro canal.
    if (bloco.text.length + bloco.voice.length === 0 && props.onCriarCanal === undefined) return [];
    return [
      secao(bloco.category.id, bloco.category.name, [...bloco.text, ...bloco.voice], { 'data-category-id': bloco.category.id }),
    ];
  });

  // Enquanto os canais não chegam, mostra "carregando" em vez de piscar vazio.
  const body =
    !channelsLoaded && group !== null
      ? [renderLoading()]
      : channels.length === 0 && group !== null
        ? [el('p', { class: 'channels__empty' }, ['Nenhum canal ainda.'])]
        : sections;

  const pagina = el(
    'button',
    { class: `channels__pagina${props.paginaAberta ? ' is-active' : ''}`, type: 'button', 'aria-current': props.paginaAberta ? 'page' : undefined },
    [iconEl(casaIcon(18)), 'Página do servidor'],
  );
  pagina.addEventListener('click', props.onAbrirPagina);

  return el('aside', { class: 'channels', 'aria-label': 'Canais' }, [
    el('header', { class: 'channels__header' }, [
      el('div', { class: 'channels__title' }, [
        el('span', { class: 'channels__group-name', title: group?.name ?? '' }, [
          group?.name ?? 'Loftchat',
        ]),
        props.memberCount !== undefined &&
          el('span', { class: 'channels__meta' }, [
            ...quantosOnline(props.onlineCount ?? 0, props.memberCount),
          ]),
      ]),
      menuButton,
    ]),

    el('div', { class: 'channels__body column-scroll scroll-area' }, [group !== null && pagina, ...body]),

    // O meu cartão e a faixa da chamada: no pé da coluna (app.ts, peDaColuna).
    props.callBar !== undefined && renderCallBar(props.callBar, 'desktop'),
  ]);
}
