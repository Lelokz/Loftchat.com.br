import './group-bar.css';
import { enfeiteDoEvento } from './enfeite';

import { avatarEl, el, iconEl } from '../../lib/dom';
import { bellOffIcon, logoIcon, plusIcon, searchIcon } from '../../lib/icons';
import { CARD_COLORS, cardColorId } from '../../lib/person-theme';
import { barItems, tabLabel } from '../../lib/private-prefs';
import type { GroupFolder, TabMode } from '../../lib/private-prefs';
import { enableDragSort } from '../../lib/drag-sort';
import type { Group, GroupId, Member } from '../../types/models';
import { renderSessionFooter } from '../session-footer/session-footer';
import { bolinha } from '../bolinha/bolinha';

export interface GroupBarProps {
  /** Grupos em que sou membro, vindos do Firestore. */
  groups: Group[];
  /** Como EU chamo cada grupo (etapa 3d): apelido, ou '' para só o ícone. */
  groupLabels: Map<GroupId, string>;
  /** Etapa 4a: todas com nome, só ícones, ou só a aberta com nome. */
  tabMode: TabMode;
  /**
   * Etapa 4a: soltou uma aba arrastada (só mouse) — os itens na ordem nova
   * (id de grupo, ou `pasta:<id>` para uma pasta inteira).
   */
  onReorder: (ids: string[]) => void;
  /** Etapa 4b: pastas, quais estão abertas, abrir/fechar, e arrastar dentro de uma. */
  folders: GroupFolder[];
  openFolders: Set<string>;
  onToggleFolder: (folderId: string) => void;
  onReorderInFolder: (ids: GroupId[]) => void;
  activeGroupId: GroupId | null;
  /** Não lidas (0.4.5): quantas em cada grupo e no privado. */
  naoLidas?: { grupo(id: GroupId): number; grupoTodas(id: GroupId): number; privado(): number };
  /** 0.11.0: grupo silenciado. */
  silenciado?: (id: GroupId) => boolean;
  /** A aba Privado está ativa? Nenhum grupo fica marcado quando ela está. */
  homeActive: boolean;
  /** Eu — o cartão no canto da barra (nome e @). */
  me: Member;
  onSelectGroup: (groupId: GroupId) => void;
  onOpenHome: () => void;
  /** O "+": abre o menu Criar grupo / Entrar num grupo (16/11/2026). */
  onCreateGroup: (anchor: HTMLElement) => void;
  onOpenSettings: () => void;
  /**
   * O meu cartão na barra de cima — só no celular. No PC ele mora no pé da
   * coluna da esquerda, como no Discord (24/11/2026).
   */
  cartao?: boolean;
  /** Os botões da janela (minimizar, maximizar, fechar), no fim da barra. */
  botoesDaJanela?: HTMLElement | null;
  /** 0.15.5: o botão do evento sazonal (só enquanto está no ar). */
  evento?: HTMLElement | null;
}

/**
 * BARRA DE CIMA (proposta A, 16/11/2026) — antes era a coluna vertical de
 * grupos à esquerda.
 *
 * Os grupos viram ABAS, com foto e nome; a aba "Privado" (antes a casinha) é
 * sempre a primeira. No canto direito fica o meu cartão, com nome e @ — o
 * mesmo `session-footer` que antes morava no pé das colunas.
 */
export function renderGroupBar(props: GroupBarProps): HTMLElement {
  const { groups, activeGroupId, homeActive, me, onSelectGroup, onOpenHome, onCreateGroup, onOpenSettings } =
    props;

  /*
   * 0.20: a casinha do Loft É o botão do Início (como o do Discord). A aba
   * "Privado" saiu: ela só levava ao Início. A bolinha das conversas
   * privadas não lidas mora agora na casinha.
   */
  const casinha = el(
    'button',
    {
      class: `group-bar__mark group-bar__home${homeActive ? ' is-active' : ''}`,
      type: 'button',
      title: 'Início',
      'aria-label': 'Início',
      'aria-current': homeActive ? 'true' : undefined,
    },
    [
      iconEl(logoIcon(28)),
      // 12/12/2026: o enfeite do evento em cima da casinha (Natal = gorrinho), só com o evento no ar.
      enfeiteDoEvento(),
      !homeActive && bolinha(props.naoLidas?.privado() ?? 0, 'aba'),
    ],
  );
  casinha.addEventListener('click', onOpenHome);
  const brand = el('span', { class: 'group-bar__brand' }, [
    casinha,
    el('span', { class: 'group-bar__word' }, ['Loft', el('b', {}, ['chat'])]),
  ]);

  function abaDoGrupo(group: Group): HTMLElement {
    // Com a aba Privado ativa, nenhum grupo aparece marcado.
    const isActive = !homeActive && group.id === activeGroupId;
    // Apelido pessoal ou "sem nome" (etapa 3d). O nome de verdade continua
    // no title e no nome acessível — o leitor de tela nunca fica sem nome.
    const apelido = tabLabel(group.name, props.groupLabels.get(group.id));
    const silenciado = props.silenciado?.(group.id) ?? false;
    // O jeito das abas (etapa 4a): "icones" esconde todos os nomes; "aberto"
    // mostra só o do grupo aberto. "Sem nome" (3d) vale em qualquer jeito.
    const rotulo =
      props.tabMode === 'icones' || (props.tabMode === 'aberto' && !isActive) ? null : apelido;
    const button = el(
      'button',
      {
        class: `group-bar__tab group-bar__button${isActive ? ' is-active' : ''}${rotulo === null ? ' group-bar__tab--icone' : ''}`,
        type: 'button',
        title: apelido === group.name || apelido === null ? group.name : `${group.name} (seu apelido: ${apelido})`,
        'aria-label': apelido === null || apelido === group.name ? group.name : `${apelido} — ${group.name}`,
        'aria-current': isActive ? 'true' : undefined,
        'data-context': 'group',
        'data-group-id': group.id,
      },
      [
        grupoAvatar(group),
        rotulo !== null && el('span', { class: 'group-bar__name' }, [rotulo]),
        // 0.11.0: grupo silenciado — apagado, sino riscado e bolinha cinza (com todas).
        silenciado && el('span', { class: 'silenciado-sino silenciado-sino--aba', title: 'Silenciado' }, [iconEl(bellOffIcon(13))]),
        !isActive && (silenciado ? bolinha(props.naoLidas?.grupoTodas(group.id) ?? 0, 'aba', true) : bolinha(props.naoLidas?.grupo(group.id) ?? 0, 'aba')),
      ],
    );
    if (silenciado) button.classList.add('is-silenciado');
    button.addEventListener('click', () => onSelectGroup(group.id));
    return el('li', { 'data-sort-id': group.id }, [button]);
  }

  /**
   * PASTA (etapa 4b): uma aba com as miniaturas dos grupos dela. Clicar abre
   * e fecha; aberta, os grupos aparecem ao lado, dentro de uma moldura na
   * cor da pasta. Fechada com o grupo aberto lá dentro, a pasta fica acesa.
   */
  function abaDaPasta(pasta: GroupFolder, membros: Group[]): HTMLElement {
    const aberta = props.openFolders.has(pasta.id);
    const temAtivo = !homeActive && membros.some((g) => g.id === activeGroupId);
    const comNome = props.tabMode === 'nomes' || (props.tabMode === 'aberto' && temAtivo);
    const cor = CARD_COLORS[cardColorId(pasta.color)];
    const miniaturas = el(
      'span',
      { class: 'group-bar__folder-icon', 'aria-hidden': 'true' },
      membros.slice(0, 4).map((g) => grupoAvatar(g, 'sm', 'group-bar__folder-mini')),
    );
    // O tom CLARO da cor da pasta, para as miniaturas escuras/claras se destacarem.
    miniaturas.style.setProperty('--pasta-cor', cor.base);
    const botao = el(
      'button',
      {
        class: `group-bar__tab group-bar__folder${temAtivo && !aberta ? ' is-active' : ''}${comNome ? '' : ' group-bar__tab--icone'}`,
        type: 'button',
        title: `Pasta ${pasta.name}: ${membros.map((g) => g.name).join(', ')}`,
        'aria-label': `Pasta ${pasta.name}`,
        'aria-expanded': String(aberta),
        'data-folder-id': pasta.id,
      },
      [
        miniaturas,
        comNome && el('span', { class: 'group-bar__name' }, [pasta.name]),
        !aberta && bolinha(membros.reduce((soma, g) => soma + (props.naoLidas?.grupo(g.id) ?? 0), 0), 'aba'),
      ],
    );
    botao.addEventListener('click', () => props.onToggleFolder(pasta.id));
    const filhos: HTMLElement[] = [botao];
    if (aberta) {
      const dentro = el('ul', { class: 'group-bar__folder-groups', 'aria-label': `Servidores da pasta ${pasta.name}` }, membros.map(abaDoGrupo));
      // Dentro da pasta aberta também dá para arrastar (muda a ordem lá dentro).
      enableDragSort({
        container: dentro,
        itemSelector: 'li[data-sort-id]',
        axis: 'auto',
        threshold: 8,
        mouseOnly: true,
        onDrop: props.onReorderInFolder,
      });
      filhos.push(dentro);
    }
    const li = el('li', { class: `group-bar__folder-item${aberta ? ' is-open' : ''}`, 'data-sort-id': `pasta:${pasta.id}` }, filhos);
    li.style.setProperty('--pasta-cor', cor.base);
    return li;
  }

  const tabs = barItems(groups, props.folders).map((item) =>
    item.kind === 'group' ? abaDoGrupo(item.group) : abaDaPasta(item.folder, item.groups),
  );

  const addButton = el(
    'button',
    { class: 'group-bar__add', type: 'button', title: 'Criar ou entrar num servidor' },
    [iconEl(plusIcon(18)), el('span', { class: 'sr-only' }, ['Criar ou entrar num servidor'])],
  );
  addButton.addEventListener('click', () => onCreateGroup(addButton));

  /*
   * 0.17.5 PROCURAR GRUPO (ideia do Arthur): uma lista de cima para baixo com
   * todos os meus grupos e uma busca — na barra de abas, com muitos grupos,
   * achar um era rolar de lado.
   */
  const procurar = el(
    'button',
    { class: 'group-bar__add group-bar__procurar', type: 'button', title: 'Procurar servidor' },
    [iconEl(searchIcon(17)), el('span', { class: 'sr-only' }, ['Procurar servidor'])],
  );
  procurar.addEventListener('click', () => abrirProcurarGrupo(procurar, groups, activeGroupId, onSelectGroup, props.naoLidas));

  const lista = el('ul', { class: `group-bar__tabs group-bar__tabs--${props.tabMode}` }, [
    ...tabs,
    el('li', {}, [addButton]),
    el('li', {}, [procurar]),
  ]);
  // Arrastar as abas para mudar a ordem (etapa 4a). Só mouse e só depois de
  // andar 8px: um clique continua sendo clique, e no celular a faixa rola com
  // o dedo (lá a ordem muda em Configurações → Grupos).
  enableDragSort({
    container: lista,
    itemSelector: 'li[data-sort-id]',
    axis: 'auto',
    threshold: 8,
    mouseOnly: true,
    onDrop: props.onReorder,
  });

  return el('nav', { class: 'group-bar', 'aria-label': 'Servidores' }, [
    brand,
    lista,
    props.evento ?? null,
    props.cartao !== false && renderSessionFooter(me, onOpenSettings),
    // 0.20: com a barra de cima, a faixa some (display: contents) e os botões
    // ficam no fim da barra, como antes. Com os grupos de lado ou embaixo, ela
    // vira a faixa fina do topo da janela (arrastar + botões), como no Discord.
    props.botoesDaJanela
      ? el('div', { class: 'janela-faixa' }, [
          // 12/12/2026: o nome no outro canto (sem ícone: a casinha logo embaixo já é o gatinho).
          el('span', { class: 'janela-faixa__nome', 'aria-hidden': 'true' }, ['Loft', el('b', {}, ['chat'])]),
          props.botoesDaJanela,
        ])
      : null,
  ]);
}

/** 0.17.5: a lista vertical com busca (abre embaixo do botão; no celular, tela cheia). */
function abrirProcurarGrupo(
  botao: HTMLElement,
  grupos: Group[],
  ativo: GroupId | null,
  escolher: (id: GroupId) => void,
  naoLidas: GroupBarProps['naoLidas'],
): void {
  document.querySelector('.procurar-grupo')?.remove();
  const busca = el('input', { class: 'procurar-grupo__busca', type: 'search', placeholder: 'Procurar servidor', 'aria-label': 'Procurar servidor' }) as HTMLInputElement;
  const lista = el('ul', { class: 'procurar-grupo__lista', role: 'listbox', 'aria-label': 'Seus servidores' });
  const caixa = el('div', { class: 'procurar-grupo', role: 'dialog', 'aria-label': 'Procurar servidor' }, [busca, lista]);
  const semAcento = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function desenhar(): void {
    const termo = semAcento(busca.value.trim());
    const achados = grupos.filter((g) => termo === '' || semAcento(g.name).includes(termo));
    lista.replaceChildren(
      ...(achados.length === 0
        ? [el('li', { class: 'procurar-grupo__vazio' }, ['Nenhum servidor com esse nome.'])]
        : achados.map((g) => {
            const n = naoLidas?.grupo(g.id) ?? 0;
            const b = el('button', { class: `procurar-grupo__item${g.id === ativo ? ' is-ativo' : ''}`, type: 'button', role: 'option', 'aria-selected': String(g.id === ativo) }, [
              grupoAvatar(g, 'sm', 'procurar-grupo__avatar'),
              el('span', { class: 'procurar-grupo__nome' }, [g.name]),
              n > 0 ? el('span', { class: 'procurar-grupo__n' }, [n > 99 ? '99+' : String(n)]) : null,
            ]);
            b.addEventListener('click', () => {
              fechar();
              escolher(g.id);
            });
            return el('li', {}, [b]);
          })),
    );
  }
  busca.addEventListener('input', desenhar);
  busca.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') lista.querySelector<HTMLButtonElement>('.procurar-grupo__item')?.click();
  });
  desenhar();
  document.body.append(caixa);
  // 0.20: a barra pode estar em cima, de lado ou embaixo — a lista abre para
  // onde tem espaço (ao lado da coluna; acima da barra de baixo).
  const r = botao.getBoundingClientRect();
  const w = caixa.offsetWidth;
  const h = caixa.offsetHeight;
  const vertical = getComputedStyle(botao.closest('.group-bar__tabs') ?? botao).flexDirection.startsWith('column');
  let top: number;
  let left: number;
  if (vertical) {
    left = r.right + 8 + w <= window.innerWidth - 8 ? r.right + 8 : r.left - 8 - w;
    top = r.top;
  } else {
    left = r.left;
    top = r.bottom + 8 + h <= window.innerHeight - 8 ? r.bottom + 8 : r.top - 8 - h;
  }
  caixa.style.top = `${Math.max(8, Math.min(window.innerHeight - h - 8, top))}px`;
  caixa.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, left))}px`;
  busca.focus();
  const fora = (e: PointerEvent): void => {
    if (!caixa.contains(e.target as Node) && !botao.contains(e.target as Node)) fechar();
  };
  const tecla = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') fechar();
  };
  function fechar(): void {
    caixa.remove();
    document.removeEventListener('pointerdown', fora, true);
    document.removeEventListener('keydown', tecla, true);
  }
  requestAnimationFrame(() => {
    document.addEventListener('pointerdown', fora, true);
    document.addEventListener('keydown', tecla, true);
  });
}

/**
 * A foto do grupo (etapa 3a) ou as iniciais sobre a COR do grupo — o tom
 * escuro da lista de cores do cartão, para as letras claras lerem bem.
 */
export function grupoAvatar(group: Group, size: 'sm' | 'xl' = 'sm', extra = 'group-bar__avatar'): HTMLElement {
  // Sem cor escolhida, o grupo ganha uma cor própria (sai do id), como as pessoas.
  const avatar = avatarEl(group.initials, size, `${extra} avatar--quadrado`, group.photo, group.id);
  if (group.photo === undefined && group.accentId !== undefined) {
    const cor = cardColorId(group.accentId);
    // O tom forte da cor (o "claro" usa o escuro, para a letra branca ler).
    avatar.style.backgroundColor = cor === 'claro' ? CARD_COLORS[cor].fim : CARD_COLORS[cor].base;
  }
  return avatar;
}
