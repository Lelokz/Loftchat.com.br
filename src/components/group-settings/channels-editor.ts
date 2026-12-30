import { el, iconEl } from '../../lib/dom';
import { chevronDownIcon, gearIcon, hashIcon, lockIcon, plusIcon, speakerIcon } from '../../lib/icons';
import { channelSections, MAX_CATEGORIES } from '../../lib/channel-layout';
import type { ChannelCategory } from '../../lib/channel-layout';
import { abrirEditarCategoria } from '../canais/canais';
import type { Channel } from '../../types/models';

/** Categorias na ordem e cada canal como fica. */
export interface ChannelsDraft {
  categories: ChannelCategory[];
  channels: Channel[];
}

/**
 * Posições renumeradas 0, 1, 2... dentro de cada lista (bloco × tipo), na
 * ordem da tela. Assim "arrastei e devolvi para o mesmo lugar" não muda nada.
 */
export function normalizeDraft(draft: ChannelsDraft): ChannelsDraft {
  const porId = new Map<string, Channel>();
  for (const bloco of channelSections(draft.channels, draft.categories)) {
    const cat = bloco.category?.id;
    for (const lista of [bloco.text, bloco.voice]) {
      lista.forEach((c, i) => {
        const novo: Channel = { ...c, position: i };
        if (cat === undefined) delete novo.categoryId;
        else novo.categoryId = cat;
        porId.set(c.id, novo);
      });
    }
  }
  return {
    categories: draft.categories.map((c) => ({ ...c })),
    channels: draft.channels.map((c) => porId.get(c.id) ?? c),
  };
}

/** O que dá para fazer a partir da lista (só no servidor aberto; sem isto, a lista é só para ver). */
export interface AcoesDosCanais {
  editarCanal: (id: string) => void;
  criarCanal: (categoria?: string) => void;
  criarCategoria: () => void;
  renomearCategoria: (id: string, nome: string) => Promise<void>;
  permissoesDaCategoria: (id: string) => void;
  apagarCategoria: (id: string) => void;
}

export interface ChannelsEditorOptions {
  draft: ChannelsDraft;
  pode: { criar: boolean; editar: boolean; ordem: boolean; categorias: boolean; permissoes: boolean };
  acoes?: AcoesDosCanais;
  /** Mudou a ordem (arrastando, ou subir/descer categoria): quem chama grava NA HORA. */
  aoReordenar: (draft: ChannelsDraft) => void;
  /** O canal é privado (cadeado ao lado do nome). */
  privado: (canal: Channel) => boolean;
}

/**
 * 1.0 — A SEÇÃO "CANAIS" DO JEITO NOVO (Léo, 29/12: os amigos reclamaram da
 * tela antiga, cheia de campos). Agora é uma lista parecida com a coluna de
 * canais: arrastar muda a ordem (e de categoria) e grava na hora; clicar num
 * canal abre "Editar canal"; o "+" de cada categoria cria um canal dentro
 * dela; o "⋯" da categoria renomeia, muda a ordem, abre as permissões e apaga.
 */
export function renderChannelsEditor(options: ChannelsEditorOptions): HTMLElement[] {
  const { draft, pode, acoes } = options;

  function reordenar(fn: (d: ChannelsDraft) => void): void {
    const copia: ChannelsDraft = {
      categories: draft.categories.map((c) => ({ ...c })),
      channels: draft.channels.map((c) => ({ ...c })),
    };
    fn(copia);
    options.aoReordenar(normalizeDraft(copia));
  }

  /** Lê a ordem que ficou na tela depois de arrastar. */
  function lerOrdem(raiz: HTMLElement): void {
    reordenar((d) => {
      for (const lista of raiz.querySelectorAll<HTMLElement>('.gc-list')) {
        const cat = lista.dataset['cat'] ?? '';
        lista.querySelectorAll<HTMLElement>('.gc-row').forEach((row, i) => {
          const canal = d.channels.find((c) => c.id === row.dataset['id']);
          if (canal === undefined) return;
          if (cat === '') delete canal.categoryId;
          else canal.categoryId = cat;
          canal.position = i;
        });
      }
    });
  }

  let raizEl: HTMLElement | null = null;

  /* --- uma linha de canal -------------------------------------------------- */

  function linha(canal: Channel, vizinhos: Channel[]): HTMLElement {
    const voz = canal.kind === 'voice';
    const abrir = el('button', { class: 'gcl-canal', type: 'button', disabled: acoes === undefined, 'aria-label': `Editar ${voz ? 'sala' : 'canal'} ${canal.name}` }, [
      iconEl(voz ? speakerIcon(16) : hashIcon(16), 'gcl-canal__tipo'),
      canal.emoji !== undefined && el('span', { class: 'gcl-canal__emoji', 'aria-hidden': 'true' }, [canal.emoji]),
      el('span', { class: 'gcl-canal__nome' }, [canal.name]),
      options.privado(canal) && el('span', { class: 'gcl-canal__privado', title: voz ? 'Sala privada' : 'Canal privado' }, [iconEl(lockIcon(13)), voz ? 'privada' : 'privado']),
      acoes !== undefined && el('span', { class: 'gcl-canal__editar', 'aria-hidden': 'true' }, ['Editar']),
    ]);
    abrir.addEventListener('click', () => acoes?.editarCanal(canal.id));

    const filhos: HTMLElement[] = [];
    if (pode.ordem) {
      const alca = el('button', { class: 'gc-handle', type: 'button', id: `alca-${canal.id}`, 'aria-label': `Mover ${canal.name}`, title: 'Arraste para mover (ou use as setas)' }, ['⠿']);
      alca.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const i = vizinhos.findIndex((c) => c.id === canal.id);
        const j = event.key === 'ArrowUp' ? i - 1 : i + 1;
        if (j < 0 || j >= vizinhos.length) return;
        const outro = vizinhos[j]!;
        reordenar((d) => {
          const a = d.channels.find((c) => c.id === canal.id)!;
          const b = d.channels.find((c) => c.id === outro.id)!;
          [a.position, b.position] = [b.position, a.position];
        });
      });
      // Arrastar: a própria linha anda pela tela; ao soltar, a ordem é lida.
      // Os movimentos são ouvidos no DOCUMENTO (mover a linha no DOM solta a
      // captura do ponteiro).
      alca.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const row = alca.closest<HTMLElement>('.gc-row')!;
        const tipo = row.closest<HTMLElement>('.gc-list')!.dataset['kind'] ?? 'text';
        const rolagem = row.closest<HTMLElement>('.settings__content');
        row.classList.add('is-dragging');
        raizEl?.setAttribute('data-arrastando', tipo);
        let moveu = false;
        const mover = (e: PointerEvent): void => {
          if (rolagem !== null) {
            const r = rolagem.getBoundingClientRect();
            if (e.clientY < r.top + 48) rolagem.scrollBy(0, -16);
            else if (e.clientY > r.bottom - 48) rolagem.scrollBy(0, 16);
          }
          const alvo = document.elementFromPoint(e.clientX, e.clientY);
          const lista = alvo?.closest<HTMLElement>(`.gc-list[data-kind="${tipo}"]`) ?? alvo?.closest<HTMLElement>('.gcl-bloco')?.querySelector<HTMLElement>(`.gc-list[data-kind="${tipo}"]`);
          if (lista === null || lista === undefined) return;
          const depois = [...lista.querySelectorAll<HTMLElement>('.gc-row')].find((r) => {
            if (r === row) return false;
            const caixa = r.getBoundingClientRect();
            return e.clientY < caixa.top + caixa.height / 2;
          });
          if (depois === undefined) {
            const ultima = [...lista.querySelectorAll<HTMLElement>('.gc-row')].pop();
            if (ultima !== row) lista.insertBefore(row, lista.querySelector('.gc-empty'));
          } else if (depois.previousElementSibling !== row) {
            lista.insertBefore(row, depois);
          }
          moveu = true;
        };
        const soltar = (): void => {
          document.removeEventListener('pointermove', mover);
          document.removeEventListener('pointerup', soltar);
          document.removeEventListener('pointercancel', soltar);
          row.classList.remove('is-dragging');
          raizEl?.removeAttribute('data-arrastando');
          if (moveu && raizEl !== null) lerOrdem(raizEl);
        };
        document.addEventListener('pointermove', mover);
        document.addEventListener('pointerup', soltar);
        document.addEventListener('pointercancel', soltar);
      });
      filhos.push(alca);
    }
    filhos.push(abrir);
    return el('li', { class: 'gc-row', 'data-id': canal.id }, filhos);
  }

  /* --- os blocos ----------------------------------------------------------- */

  const secoes = channelSections(draft.channels, draft.categories);
  const blocos = secoes.map((bloco, indice) => {
    const cat = bloco.category;
    const listas = (['text', 'voice'] as const).map((kind) => {
      const canais = kind === 'text' ? bloco.text : bloco.voice;
      return el('ul', { class: 'gc-list', 'data-kind': kind, 'data-cat': cat?.id ?? '' }, [
        ...canais.map((c) => linha(c, canais)),
        el('li', { class: 'gc-empty' }, [cat === null ? `Solte aqui para tirar da categoria` : `Solte aqui`]),
      ]);
    });
    const vazio = bloco.text.length + bloco.voice.length === 0;

    if (cat === null) {
      return el('section', { class: `gcl-bloco gcl-bloco--sem${vazio ? ' is-vazio' : ''}`, 'aria-label': 'Sem categoria' }, listas);
    }

    const pos = indice - 1;
    const cabeca: Array<HTMLElement | false> = [
      el('h3', { class: 'gcl-cat__nome' }, [iconEl(chevronDownIcon(12)), el('span', {}, [cat.name])]),
    ];
    if (acoes !== undefined && pode.criar) {
      const mais = el('button', { class: 'gcl-cat__botao', type: 'button', title: `Criar canal em ${cat.name}`, 'aria-label': `Criar canal em ${cat.name}` }, [iconEl(plusIcon(16))]);
      mais.addEventListener('click', () => acoes.criarCanal(cat.id));
      cabeca.push(mais);
    }
    if (acoes !== undefined && (pode.categorias || pode.permissoes || pode.ordem)) {
      const editar = el('button', { class: 'gcl-cat__botao', type: 'button', title: `Editar categoria ${cat.name}`, 'aria-label': `Editar categoria ${cat.name}` }, [iconEl(gearIcon(15))]);
      editar.addEventListener('click', () => {
        const trocar = (para: number): void =>
          reordenar((d) => {
            const [item] = d.categories.splice(pos, 1);
            d.categories.splice(para, 0, item!);
          });
        // Uma janela (e não um menu): dentro das Configurações, que já são uma
        // janela, um menu solto ficaria por baixo dela.
        abrirEditarCategoria({
          nome: cat.name,
          pode: { renomear: pode.categorias, permissoes: pode.permissoes, ordem: pode.ordem, apagar: pode.categorias },
          podeSubir: pos > 0,
          podeDescer: pos < draft.categories.length - 1,
          aoRenomear: (nome) => acoes.renomearCategoria(cat.id, nome),
          aoPermissoes: () => acoes.permissoesDaCategoria(cat.id),
          aoSubir: () => trocar(pos - 1),
          aoDescer: () => trocar(pos + 1),
          aoApagar: () => acoes.apagarCategoria(cat.id),
        });
      });
      cabeca.push(editar);
    }
    return el('section', { class: `gcl-bloco${vazio ? ' is-vazio' : ''}`, 'aria-label': `Categoria ${cat.name}`, 'data-category-id': cat.id }, [
      el('div', { class: 'gcl-cat' }, cabeca),
      ...listas,
      vazio && el('p', { class: 'gcl-vazio' }, ['Nenhum canal ainda.']),
    ]);
  });

  raizEl = el('div', { class: 'gcl' }, blocos);

  const botoes: HTMLElement[] = [];
  if (acoes !== undefined && pode.criar) {
    const b = el('button', { class: 'settings__button gcl-topo__botao gcl-topo__botao--principal', type: 'button' }, [iconEl(plusIcon(16)), 'Criar canal']);
    b.addEventListener('click', () => acoes.criarCanal());
    botoes.push(b);
  }
  if (acoes !== undefined && pode.categorias) {
    const b = el('button', { class: 'settings__button gcl-topo__botao', type: 'button', disabled: draft.categories.length >= MAX_CATEGORIES }, [iconEl(plusIcon(16)), 'Criar categoria']);
    b.addEventListener('click', () => acoes.criarCategoria());
    botoes.push(b);
  }

  return [
    el('header', { class: 'settings__header gcl-topo' }, [
      el('div', {}, [
        el('h2', { class: 'settings__title' }, ['Canais']),
        el('p', { class: 'settings__subtitle' }, [
          acoes === undefined
            ? 'Para mexer nos canais, entre no servidor e abra as configurações de lá.'
            : pode.ordem
              ? 'Arraste pela alça ⠿ para mudar a ordem ou a categoria. Clique num canal para editar.'
              : 'Clique num canal para editar.',
        ]),
      ]),
      botoes.length > 0 && el('div', { class: 'gcl-topo__botoes' }, botoes),
    ]),
    raizEl,
  ];
}
