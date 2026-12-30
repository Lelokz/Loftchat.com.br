import './canais.css';
import '../cargos/cargos.css';
import '../galeria/galeria.css';

import { el, iconEl } from '../../lib/dom';
import { closeIcon, hashIcon, lockIcon, pastaIcon, speakerIcon, trashIcon } from '../../lib/icons';
import { CHANNEL_EMOJIS, MAX_CATEGORY_NAME, MAX_CHANNEL_NAME } from '../../lib/channel-layout';
import type { ChannelCategory } from '../../lib/channel-layout';
import type { RegrasDoCanal } from '../../lib/permissoes';
import { openModal } from '../modal/modal';
import { bolinhaDoCargo } from '../cargos/chips';
import { showToast } from '../toast/toast';
import type { Cargo, Channel, ChannelKind } from '../../types/models';

/*
 * 1.0 — CANAIS DO JEITO NOVO (pedido do Léo, 29/12: "todos os meus amigos
 * reclamaram das configurações dos servidores").
 *
 *  - Criar canal: cartões Texto/Voz, nome, categoria e "Canal privado" com
 *    os cargos que veem — tudo na mesma janela.
 *  - Criar categoria: nome (e privada, com os cargos).
 *  - Editar canal: UMA janela com tudo do canal (antes: permissões numa
 *    janela, modo lento noutra, sala de espera no botão direito).
 */

/** Cargos que dá para escolher em "quem vê" (o Membro e o "todos" não: privado é justamente tirar deles). */
function cargosEscolhiveis(cargos: Cargo[]): Cargo[] {
  return cargos.filter((c) => c.todos !== true && !c.id.endsWith('_todos'));
}

/** A chave liga/desliga (a mesma dos cargos). */
function chave(ligada: boolean, rotulo: string, aoMudar: (v: boolean) => void): HTMLButtonElement {
  const b = el('button', { class: 'cg-sw', type: 'button', role: 'switch', 'aria-checked': String(ligada), 'aria-label': rotulo });
  b.addEventListener('click', () => {
    const v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(v));
    aoMudar(v);
  });
  return b;
}

/** "Quem vê": um botão por cargo, marcado/desmarcado. */
function escolhaDeCargos(cargos: Cargo[], marcados: Set<string>, aoMudar: () => void): HTMLElement {
  const lista = cargosEscolhiveis(cargos);
  if (lista.length === 0) {
    return el('p', { class: 'cn-nota' }, ['Este servidor ainda não tem cargos. Só o dono e quem tem Acesso total vão ver.']);
  }
  return el('div', { class: 'cn-cargos', role: 'group', 'aria-label': 'Cargos que veem' }, lista.map((c) => {
    const b = el('button', { class: 'cn-cargo', type: 'button', 'aria-pressed': String(marcados.has(c.id)) }, [bolinhaDoCargo(c), el('span', {}, [c.nome])]);
    b.addEventListener('click', () => {
      if (marcados.has(c.id)) marcados.delete(c.id);
      else marcados.add(c.id);
      b.setAttribute('aria-pressed', String(marcados.has(c.id)));
      aoMudar();
    });
    return b;
  }));
}

/** As regras de "privado, e estes cargos veem" em cima das que já existem. */
export function regrasDePrivado(base: RegrasDoCanal, voz: boolean, privado: boolean, quemVe: Set<string>): RegrasDoCanal {
  const ver = voz ? 'ver-sala' : 'ver-canal';
  const extras = voz ? ['entrar'] : [];
  const r: RegrasDoCanal = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, { permite: [...v.permite], nega: [...v.nega] }]));
  const de = (alvo: string): { permite: string[]; nega: string[] } => (r[alvo] ??= { permite: [], nega: [] });
  const todos = de('todos');
  todos.nega = todos.nega.filter((p) => p !== ver);
  if (privado) todos.nega.push(ver);
  for (const [alvo, regra] of Object.entries(r)) {
    if (alvo === 'todos' || alvo.startsWith('u:')) continue;
    const vê = privado && quemVe.has(alvo);
    regra.permite = regra.permite.filter((p) => p !== ver && !extras.includes(p));
    if (vê) regra.permite.push(ver, ...extras);
  }
  if (privado) {
    for (const id of quemVe) {
      const regra = de(id);
      if (!regra.permite.includes(ver)) regra.permite.push(ver, ...extras);
    }
  }
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v.permite.length + v.nega.length > 0));
}

/** Lê das regras: é privado? quem vê? */
export function lerPrivado(regras: RegrasDoCanal | undefined, voz: boolean): { privado: boolean; quemVe: Set<string> } {
  const ver = voz ? 'ver-sala' : 'ver-canal';
  const r = regras ?? {};
  const privado = r['todos']?.nega.includes(ver) === true;
  const quemVe = new Set(Object.entries(r).filter(([a, v]) => a !== 'todos' && !a.startsWith('u:') && v.permite.includes(ver)).map(([a]) => a));
  return { privado, quemVe };
}

/* ------------------------------------------------------------------------ */
/* Criar canal                                                               */
/* ------------------------------------------------------------------------ */

export interface CriarCanalOpcoes {
  categorias: ChannelCategory[];
  /** O "+" de uma categoria: já vem escolhida. */
  categoria?: string;
  tipo?: ChannelKind;
  cargos: Cargo[];
  /** Pode deixar privado (permissão de mexer nas permissões dos canais). */
  podePrivado: boolean;
  aoCriar: (dados: { nome: string; tipo: ChannelKind; categoria: string; privado: boolean; quemVe: Set<string> }) => Promise<void>;
}

export function abrirCriarCanal(op: CriarCanalOpcoes): void {
  let tipo: ChannelKind = op.tipo ?? 'text';
  let privado = false;
  const quemVe = new Set<string>();

  const cartao = (t: ChannelKind, titulo: string, desc: string): HTMLButtonElement => {
    const b = el('button', { class: 'cn-tipo', type: 'button', role: 'radio', 'aria-checked': String(tipo === t), 'data-tipo': t }, [
      el('span', { class: 'cn-tipo__icone', 'aria-hidden': 'true' }, [iconEl(t === 'text' ? hashIcon(22) : speakerIcon(22))]),
      el('span', { class: 'cn-tipo__txt' }, [el('b', {}, [titulo]), el('small', {}, [desc])]),
      el('span', { class: 'cn-tipo__marca', 'aria-hidden': 'true' }),
    ]);
    b.addEventListener('click', () => {
      tipo = t;
      for (const x of tipos.querySelectorAll('.cn-tipo')) x.setAttribute('aria-checked', String((x as HTMLElement).dataset['tipo'] === t));
      prefixo.replaceChildren(iconEl(t === 'text' ? hashIcon(16) : speakerIcon(16)));
      nome.placeholder = t === 'text' ? 'novo-canal' : 'Nova sala';
      textoPrivado.textContent = t === 'text' ? 'Canal privado' : 'Sala privada';
    });
    return b;
  };
  const tipos = el('div', { class: 'cn-tipos', role: 'radiogroup', 'aria-label': 'Tipo do canal' }, [
    cartao('text', 'Texto', 'Mensagens, fotos, áudios e figurinhas.'),
    cartao('voice', 'Voz', 'Conversar por voz, câmera e transmitir a tela.'),
  ]);

  const prefixo = el('span', { class: 'cn-nome__prefixo', 'aria-hidden': 'true' }, [iconEl(tipo === 'text' ? hashIcon(16) : speakerIcon(16))]);
  const nome = el('input', { class: 'cn-nome__campo', id: 'cn-nome', 'aria-label': 'Nome do canal', type: 'text', maxlength: String(MAX_CHANNEL_NAME), placeholder: tipo === 'text' ? 'novo-canal' : 'Nova sala', autocomplete: 'off' });

  const categoria = el('select', { class: 'cn-select', id: 'cn-categoria' }, [
    el('option', { value: '' }, ['Sem categoria']),
    ...op.categorias.map((c) => el('option', { value: c.id }, [c.name])),
  ]);
  categoria.value = op.categoria ?? '';

  const cargosBox = el('div', { class: 'cn-quemve', hidden: true }, [
    el('span', { class: 'cn-rotulo' }, ['Quem pode ver']),
    escolhaDeCargos(op.cargos, quemVe, () => undefined),
    el('p', { class: 'cn-nota' }, ['O dono e quem tem Acesso total veem sempre.']),
  ]);
  const textoPrivado = el('b', {}, [tipo === 'text' ? 'Canal privado' : 'Sala privada']);
  const linhaPrivado = el('div', { class: 'cn-linha' }, [
    iconEl(lockIcon(18), 'cn-linha__icone'),
    el('span', { class: 'cn-linha__txt' }, [textoPrivado, el('small', {}, ['Só os cargos que você escolher veem e entram.'])]),
    chave(false, 'Canal privado', (v) => {
      privado = v;
      cargosBox.hidden = !v;
    }),
  ]);

  const corpo = el('div', { class: 'cn-criar' }, [
    el('span', { class: 'cn-rotulo' }, ['Tipo']),
    tipos,
    el('label', { class: 'cn-rotulo', for: 'cn-nome' }, ['Nome']),
    el('div', { class: 'cn-nome' }, [prefixo, nome]),
    el('label', { class: 'cn-rotulo', for: 'cn-categoria' }, ['Categoria']),
    categoria,
    ...(op.podePrivado ? [linhaPrivado, cargosBox] : []),
  ]);

  openModal({
    title: 'Criar canal',
    description: op.categoria !== undefined ? `Em ${op.categorias.find((c) => c.id === op.categoria)?.name ?? 'Sem categoria'}` : 'Escolha o tipo, o nome e onde ele fica.',
    body: corpo,
    confirmLabel: 'Criar canal',
    busyLabel: 'Criando…',
    initialFocus: nome,
    async onConfirm(controller) {
      const n = nome.value.trim();
      if (n === '') {
        controller.setError('Dê um nome ao canal.');
        return;
      }
      try {
        await op.aoCriar({ nome: n, tipo, categoria: categoria.value, privado, quemVe });
        controller.close();
      } catch (e) {
        controller.setError(e instanceof Error && e.message !== '' ? e.message : 'Não deu para criar o canal.');
      }
    },
  });
}

/* ------------------------------------------------------------------------ */
/* Criar categoria                                                           */
/* ------------------------------------------------------------------------ */

/** Privado numa categoria vale para os canais de texto E as salas de voz dela. */
export function regrasDeCategoriaPrivada(base: RegrasDoCanal, privado: boolean, quemVe: Set<string>): RegrasDoCanal {
  return regrasDePrivado(regrasDePrivado(base, false, privado, quemVe), true, privado, quemVe);
}

export interface CriarCategoriaOpcoes {
  cargos: Cargo[];
  podePrivado: boolean;
  aoCriar: (dados: { nome: string; privado: boolean; quemVe: Set<string> }) => Promise<void>;
}

/** 1.0: igual ao "Criar canal": nome e, se quiser, privada com os cargos que veem. */
export function abrirCriarCategoria(op: CriarCategoriaOpcoes): void {
  let privado = false;
  const quemVe = new Set<string>();
  const nome = el('input', { class: 'cn-nome__campo', id: 'cn-cat', 'aria-label': 'Nome da categoria', type: 'text', maxlength: String(MAX_CATEGORY_NAME), placeholder: 'Ex.: Jogos', autocomplete: 'off' });
  const cargosBox = el('div', { class: 'cn-quemve', hidden: true }, [
    el('span', { class: 'cn-rotulo' }, ['Quem pode ver']),
    escolhaDeCargos(op.cargos, quemVe, () => undefined),
    el('p', { class: 'cn-nota' }, ['O dono e quem tem Acesso total veem sempre.']),
  ]);
  const corpo = el('div', { class: 'cn-criar' }, [
    el('div', { class: 'cn-explica' }, [
      el('span', { class: 'cn-explica__icone', 'aria-hidden': 'true' }, [iconEl(pastaIcon(22))]),
      el('span', { class: 'cn-linha__txt' }, [el('b', {}, ['Categoria']), el('small', {}, ['Junta canais parecidos, como "Jogos" ou "Escola". Os canais de dentro seguem as permissões dela.'])]),
    ]),
    el('label', { class: 'cn-rotulo', for: 'cn-cat' }, ['Nome']),
    el('div', { class: 'cn-nome' }, [el('span', { class: 'cn-nome__prefixo', 'aria-hidden': 'true' }, [iconEl(pastaIcon(16))]), nome]),
    ...(op.podePrivado
      ? [
          el('div', { class: 'cn-linha' }, [
            iconEl(lockIcon(18), 'cn-linha__icone'),
            el('span', { class: 'cn-linha__txt' }, [el('b', {}, ['Categoria privada']), el('small', {}, ['Os canais dela só aparecem para os cargos que você escolher.'])]),
            chave(false, 'Categoria privada', (v) => {
              privado = v;
              cargosBox.hidden = !v;
            }),
          ]),
          cargosBox,
        ]
      : []),
  ]);
  openModal({
    title: 'Criar categoria',
    body: corpo,
    confirmLabel: 'Criar categoria',
    busyLabel: 'Criando…',
    initialFocus: nome,
    async onConfirm(controller) {
      const n = nome.value.trim();
      if (n === '') {
        controller.setError('Dê um nome à categoria.');
        return;
      }
      try {
        await op.aoCriar({ nome: n, privado, quemVe });
        controller.close();
      } catch (e) {
        controller.setError(e instanceof Error && e.message !== '' ? e.message : 'Não deu para criar a categoria.');
      }
    },
  });
}

/* ------------------------------------------------------------------------ */
/* Editar canal                                                              */
/* ------------------------------------------------------------------------ */

const LENTOS: Array<[number, string]> = [
  [0, 'Desligado'], [5, '5 segundos'], [10, '10 segundos'], [15, '15 segundos'], [30, '30 segundos'],
  [60, '1 minuto'], [120, '2 minutos'], [300, '5 minutos'], [600, '10 minutos'], [900, '15 minutos'],
  [1800, '30 minutos'], [3600, '1 hora'], [7200, '2 horas'], [21600, '6 horas'],
];

export interface EditarCanalOpcoes {
  canal: Channel;
  categorias: ChannelCategory[];
  cargos: Cargo[];
  /** O que a pessoa pode mexer. */
  pode: { editar: boolean; permissoes: boolean; apagar: boolean };
  /** Aba que abre primeiro. */
  aba?: 'geral' | 'permissoes';
  /** Este é o último canal de texto (não dá para apagar). */
  ultimoDeTexto: boolean;
  aoSalvar: (novo: { name: string; emoji: string; categoryId: string; lento: number; espera: boolean }) => Promise<void>;
  aoSalvarRegras: (regras: RegrasDoCanal) => Promise<void>;
  /** Abre a tela avançada (cargo por cargo). */
  aoAvancado: () => void;
  aoApagar: () => void;
}

export function abrirEditarCanal(op: EditarCanalOpcoes): void {
  const { canal } = op;
  const voz = canal.kind === 'voice';
  let aba: 'geral' | 'permissoes' = op.aba === 'permissoes' && op.pode.permissoes ? 'permissoes' : op.pode.editar ? 'geral' : 'permissoes';

  const salvo = { name: canal.name, emoji: canal.emoji ?? '', categoryId: canal.categoryId ?? '', lento: canal.lento ?? 0, espera: canal.espera === true };
  let atual = { ...salvo };
  const privadoSalvo = lerPrivado(canal.permissoes, voz);
  let privado = privadoSalvo.privado;
  let quemVe = new Set(privadoSalvo.quemVe);
  let salvando = false;

  const mudouGeral = (): boolean => JSON.stringify({ ...atual, name: atual.name.trim() }) !== JSON.stringify(salvo);
  const mudouRegras = (): boolean => privado !== privadoSalvo.privado || (privado && [...quemVe].sort().join() !== [...privadoSalvo.quemVe].sort().join());

  const fechar = el('button', { class: 'galeria__fechar icon-button', type: 'button', title: 'Fechar (Esc)' }, [iconEl(closeIcon(18)), el('span', { class: 'sr-only' }, ['Fechar'])]);
  const conteudo = el('div', { class: 'ec-conteudo' });
  const barra = el('div', { class: 'settings__bar ec-barra', role: 'region', 'aria-label': 'Alterações não salvas' });
  const nav = el('nav', { class: 'ec-nav', 'aria-label': 'Partes do canal' });
  const janela = el('dialog', { class: 'galeria ec', 'aria-label': `Editar ${voz ? 'sala' : 'canal'} ${canal.name}` }, [
    el('div', { class: 'galeria__caixa ec-caixa' }, [
      fechar,
      el('div', { class: 'ec-grade' }, [nav, el('div', { class: 'ec-rolagem scroll-area' }, [conteudo])]),
      barra,
    ]),
  ]) as HTMLDialogElement;

  function pisca(): void {
    barra.classList.remove('settings__bar--pisca');
    void barra.offsetWidth;
    barra.classList.add('settings__bar--pisca');
  }

  function desenharBarra(): void {
    barra.hidden = !(mudouGeral() || mudouRegras());
    const desfazer = el('button', { class: 'settings__bar-undo', type: 'button', disabled: salvando }, ['Desfazer']);
    const salvar = el('button', { class: 'settings__bar-save', type: 'button', disabled: salvando }, [salvando ? 'Salvando…' : 'Salvar']);
    desfazer.addEventListener('click', () => {
      atual = { ...salvo };
      privado = privadoSalvo.privado;
      quemVe = new Set(privadoSalvo.quemVe);
      desenhar();
    });
    salvar.addEventListener('click', () => void gravar());
    barra.replaceChildren(el('span', { class: 'settings__bar-text' }, ['Você tem alterações que não foram salvas.']), el('span', { class: 'settings__bar-actions' }, [desfazer, salvar]));
  }

  async function gravar(): Promise<void> {
    if (atual.name.trim() === '') {
      aba = 'geral';
      desenhar();
      return;
    }
    salvando = true;
    desenharBarra();
    try {
      if (mudouGeral()) {
        await op.aoSalvar({ ...atual, name: atual.name.trim() });
        Object.assign(salvo, atual, { name: atual.name.trim() });
        atual = { ...salvo };
      }
      if (mudouRegras()) {
        await op.aoSalvarRegras(regrasDePrivado(canal.permissoes ?? {}, voz, privado, quemVe));
        privadoSalvo.privado = privado;
        privadoSalvo.quemVe = new Set(quemVe);
      }
      salvando = false;
      desenhar();
      showToast('Alterações salvas.');
    } catch (e) {
      salvando = false;
      desenharBarra();
      barra.querySelector('.settings__bar-text')!.textContent = e instanceof Error && e.message !== '' ? e.message : 'Não deu para salvar.';
    }
  }

  function campo(rotulo: string, id: string, controle: HTMLElement, ajuda?: string): HTMLElement {
    return el('div', { class: 'ec-campo' }, [
      el('label', { class: 'cn-rotulo', for: id }, [rotulo]),
      controle,
      ajuda !== undefined && el('p', { class: 'cn-nota' }, [ajuda]),
    ]);
  }

  function geral(): HTMLElement[] {
    const nome = el('input', { class: 'cn-campo', id: 'ec-nome', type: 'text', maxlength: String(MAX_CHANNEL_NAME), disabled: !op.pode.editar });
    nome.value = atual.name;
    nome.toggleAttribute('aria-invalid', atual.name.trim() === '');
    nome.addEventListener('input', () => {
      atual.name = nome.value;
      nome.toggleAttribute('aria-invalid', nome.value.trim() === '');
      desenharBarra();
    });

    const emojis = el('div', { class: 'ec-emojis', role: 'radiogroup', 'aria-label': 'Emoji do canal' }, [
      ...['', ...CHANNEL_EMOJIS].map((e) => {
        const b = el('button', { class: `ec-emoji${e === '' ? ' ec-emoji--nenhum' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(atual.emoji === e), title: e === '' ? 'Sem emoji' : e, disabled: !op.pode.editar }, [e === '' ? 'Nenhum' : e]);
        b.addEventListener('click', () => {
          atual.emoji = e;
          desenhar();
        });
        return b;
      }),
    ]);

    const categoria = el('select', { class: 'cn-select', id: 'ec-categoria', disabled: !op.pode.editar }, [
      el('option', { value: '' }, ['Sem categoria']),
      ...op.categorias.map((c) => el('option', { value: c.id }, [c.name])),
    ]);
    categoria.value = atual.categoryId;
    categoria.addEventListener('change', () => {
      atual.categoryId = categoria.value;
      desenharBarra();
    });

    const pecas: HTMLElement[] = [
      el('header', { class: 'ec-topo' }, [el('h2', {}, ['Visão geral']), el('p', {}, ['Como o ', voz ? 'canal de voz' : 'canal', ' aparece e funciona para todo mundo.'])]),
      campo('Nome', 'ec-nome', nome),
      el('div', { class: 'ec-campo' }, [el('span', { class: 'cn-rotulo' }, ['Emoji']), emojis]),
      campo('Categoria', 'ec-categoria', categoria),
    ];
    if (!voz) {
      const lento = el('select', { class: 'cn-select', id: 'ec-lento', disabled: !op.pode.editar }, LENTOS.map(([s, t]) => el('option', { value: String(s) }, [t])));
      if (!LENTOS.some(([s]) => s === atual.lento)) lento.append(el('option', { value: String(atual.lento) }, [`${atual.lento} segundos`]));
      lento.value = String(atual.lento);
      lento.addEventListener('change', () => {
        atual.lento = Number(lento.value);
        desenharBarra();
      });
      pecas.push(campo('Modo lento', 'ec-lento', lento, 'Cada pessoa espera esse tempo entre uma mensagem e outra. Bom para quando o canal está bagunçado.'));
    } else {
      pecas.push(el('div', { class: 'cn-linha' }, [
        el('span', { class: 'cn-linha__txt' }, [el('b', {}, ['Sala de espera']), el('small', {}, ['Quem chega espera alguém de dentro deixar entrar.'])]),
        (() => {
          const c = chave(atual.espera, 'Sala de espera', (v) => {
            atual.espera = v;
            desenharBarra();
          });
          c.disabled = !op.pode.editar;
          return c;
        })(),
      ]));
    }
    if (op.pode.apagar) {
      const apagar = el('button', { class: 'ec-apagar', type: 'button', disabled: op.ultimoDeTexto }, [iconEl(trashIcon(16)), voz ? 'Apagar sala' : 'Apagar canal']);
      apagar.addEventListener('click', () => {
        janela.close();
        op.aoApagar();
      });
      pecas.push(el('div', { class: 'ec-perigo' }, [
        el('span', { class: 'cn-linha__txt' }, [el('b', {}, [voz ? 'Apagar sala' : 'Apagar canal']), el('small', {}, [op.ultimoDeTexto ? 'Este é o último canal de texto do servidor: não dá para apagar.' : 'Some para todo mundo, com as mensagens. Não tem volta.'])]),
        apagar,
      ]));
    }
    return pecas;
  }

  function permissoes(): Array<HTMLElement | false> {
    const cat = op.categorias.find((c) => c.id === canal.categoryId);
    const proprias = Object.keys(canal.permissoes ?? {}).length > 0;
    const box = el('div', { class: 'cn-quemve', hidden: !privado }, [
      el('span', { class: 'cn-rotulo' }, ['Quem pode ver']),
      escolhaDeCargos(op.cargos, quemVe, desenharBarra),
      el('p', { class: 'cn-nota' }, ['O dono e quem tem Acesso total veem sempre.']),
    ]);
    const avancado = el('button', { class: 'ec-avancado', type: 'button' }, [
      el('span', { class: 'cn-linha__txt' }, [el('b', {}, ['Permissões avançadas']), el('small', {}, ['Cargo por cargo: quem escreve, manda foto, fala, transmite…'])]),
      el('span', { class: 'ec-avancado__seta', 'aria-hidden': 'true' }, ['›']),
    ]);
    avancado.addEventListener('click', () => {
      if (mudouGeral() || mudouRegras()) {
        pisca();
        return;
      }
      janela.close();
      op.aoAvancado();
    });
    return [
      el('header', { class: 'ec-topo' }, [el('h2', {}, ['Permissões']), el('p', {}, ['Quem vê e o que cada um pode fazer aqui.'])]),
      cat !== undefined && el('p', { class: 'ec-sinc' }, [proprias ? `Este canal tem regras próprias (não segue a categoria ${cat.name}).` : `Segue as regras da categoria ${cat.name}. Mudar aqui vale só para este canal.`]),
      el('div', { class: 'cn-linha' }, [
        iconEl(lockIcon(18), 'cn-linha__icone'),
        el('span', { class: 'cn-linha__txt' }, [el('b', {}, [voz ? 'Sala privada' : 'Canal privado']), el('small', {}, ['Só os cargos que você escolher veem', voz ? ' e entram.' : '.'])]),
        chave(privado, voz ? 'Sala privada' : 'Canal privado', (v) => {
          privado = v;
          box.hidden = !v;
          desenharBarra();
        }),
      ]),
      box,
      avancado,
    ];
  }

  function desenhar(): void {
    const item = (id: 'geral' | 'permissoes', nome: string, ok: boolean): HTMLElement | false => {
      if (!ok) return false;
      const b = el('button', { class: `ec-nav__item${aba === id ? ' is-on' : ''}`, type: 'button', 'aria-current': aba === id ? 'page' : undefined }, [nome]);
      b.addEventListener('click', () => {
        aba = id;
        desenhar();
      });
      return b;
    };
    nav.replaceChildren(
      el('div', { class: 'ec-nav__nome' }, [iconEl(voz ? speakerIcon(16) : hashIcon(16)), el('span', {}, [atual.emoji, atual.emoji === '' ? '' : ' ', atual.name.trim() || canal.name])]),
      el('small', { class: 'ec-nav__tipo' }, [voz ? 'Canal de voz' : 'Canal de texto', op.categorias.find((c) => c.id === atual.categoryId) ? ` · ${op.categorias.find((c) => c.id === atual.categoryId)!.name}` : '']),
      ...[item('geral', 'Visão geral', op.pode.editar || op.pode.apagar), item('permissoes', 'Permissões', op.pode.permissoes)].filter((x): x is HTMLElement => x !== false),
    );
    conteudo.replaceChildren(...(aba === 'geral' ? geral() : permissoes()).filter((x): x is HTMLElement => x !== false));
    desenharBarra();
  }

  const sujo = (): boolean => mudouGeral() || mudouRegras();
  janela.addEventListener('cancel', (e) => {
    if (sujo()) {
      e.preventDefault();
      pisca();
    }
  });
  janela.addEventListener('close', () => janela.remove());
  janela.addEventListener('click', (e) => {
    if (e.target === janela) {
      if (sujo()) pisca();
      else janela.close();
    }
  });
  fechar.addEventListener('click', () => {
    if (sujo()) pisca();
    else janela.close();
  });
  document.body.append(janela);
  janela.showModal();
  desenhar();
}

/* ------------------------------------------------------------------------ */
/* Editar categoria                                                          */
/* ------------------------------------------------------------------------ */

export interface EditarCategoriaOpcoes {
  nome: string;
  /** Quantos canais tem dentro. */
  quantos: number;
  regras: RegrasDoCanal;
  cargos: Cargo[];
  pode: { renomear: boolean; permissoes: boolean; ordem: boolean; apagar: boolean };
  /** Onde ela está (0 = primeira) e quantas categorias o servidor tem. */
  posicao: number;
  total: number;
  aba?: 'geral' | 'permissoes';
  aoRenomear: (nome: string) => Promise<void>;
  aoSalvarRegras: (regras: RegrasDoCanal) => Promise<void>;
  /** Sobe (-1) ou desce (+1) na hora. */
  aoMover: (direcao: -1 | 1) => Promise<void>;
  aoAvancado: () => void;
  aoApagar: () => void;
}

/** 1.0: a mesma janela do "Editar canal", para a categoria. */
export function abrirEditarCategoria(op: EditarCategoriaOpcoes): void {
  let aba: 'geral' | 'permissoes' = op.aba === 'permissoes' && op.pode.permissoes ? 'permissoes' : op.pode.renomear || op.pode.ordem || op.pode.apagar ? 'geral' : 'permissoes';
  let nomeSalvo = op.nome;
  let nome = op.nome;
  let posicao = op.posicao;
  let movendo = false;
  const privadoSalvo = lerPrivado(op.regras, false);
  let privado = privadoSalvo.privado;
  let quemVe = new Set(privadoSalvo.quemVe);
  let salvando = false;

  const mudouNome = (): boolean => nome.trim() !== nomeSalvo;
  const mudouRegras = (): boolean => privado !== privadoSalvo.privado || (privado && [...quemVe].sort().join() !== [...privadoSalvo.quemVe].sort().join());
  const sujo = (): boolean => mudouNome() || mudouRegras();

  const fechar = el('button', { class: 'galeria__fechar icon-button', type: 'button', title: 'Fechar (Esc)' }, [iconEl(closeIcon(18)), el('span', { class: 'sr-only' }, ['Fechar'])]);
  const conteudo = el('div', { class: 'ec-conteudo' });
  const barra = el('div', { class: 'settings__bar ec-barra', role: 'region', 'aria-label': 'Alterações não salvas' });
  const nav = el('nav', { class: 'ec-nav', 'aria-label': 'Partes da categoria' });
  const janela = el('dialog', { class: 'galeria ec', 'aria-label': `Editar categoria ${op.nome}` }, [
    el('div', { class: 'galeria__caixa ec-caixa' }, [
      fechar,
      el('div', { class: 'ec-grade' }, [nav, el('div', { class: 'ec-rolagem scroll-area' }, [conteudo])]),
      barra,
    ]),
  ]) as HTMLDialogElement;

  function pisca(): void {
    barra.classList.remove('settings__bar--pisca');
    void barra.offsetWidth;
    barra.classList.add('settings__bar--pisca');
  }

  function desenharBarra(): void {
    barra.hidden = !sujo();
    const desfazer = el('button', { class: 'settings__bar-undo', type: 'button', disabled: salvando }, ['Desfazer']);
    const salvar = el('button', { class: 'settings__bar-save', type: 'button', disabled: salvando }, [salvando ? 'Salvando…' : 'Salvar']);
    desfazer.addEventListener('click', () => {
      nome = nomeSalvo;
      privado = privadoSalvo.privado;
      quemVe = new Set(privadoSalvo.quemVe);
      desenhar();
    });
    salvar.addEventListener('click', () => void gravar());
    barra.replaceChildren(el('span', { class: 'settings__bar-text' }, ['Você tem alterações que não foram salvas.']), el('span', { class: 'settings__bar-actions' }, [desfazer, salvar]));
  }

  async function gravar(): Promise<void> {
    if (nome.trim() === '') {
      aba = 'geral';
      desenhar();
      return;
    }
    salvando = true;
    desenharBarra();
    try {
      if (mudouNome()) {
        await op.aoRenomear(nome.trim());
        nomeSalvo = nome.trim();
        nome = nomeSalvo;
      }
      if (mudouRegras()) {
        await op.aoSalvarRegras(regrasDeCategoriaPrivada(op.regras, privado, quemVe));
        privadoSalvo.privado = privado;
        privadoSalvo.quemVe = new Set(quemVe);
      }
      salvando = false;
      desenhar();
      showToast('Alterações salvas.');
    } catch (e) {
      salvando = false;
      desenharBarra();
      barra.querySelector('.settings__bar-text')!.textContent = e instanceof Error && e.message !== '' ? e.message : 'Não deu para salvar.';
    }
  }

  function geral(): Array<HTMLElement | false> {
    const campo = el('input', { class: 'cn-campo', id: 'ec-cat-nome', type: 'text', maxlength: String(MAX_CATEGORY_NAME), disabled: !op.pode.renomear });
    campo.value = nome;
    campo.toggleAttribute('aria-invalid', nome.trim() === '');
    campo.addEventListener('input', () => {
      nome = campo.value;
      campo.toggleAttribute('aria-invalid', nome.trim() === '');
      desenharBarra();
    });
    const mover = (direcao: -1 | 1, rotulo: string, desligado: boolean): HTMLButtonElement => {
      const b = el('button', { class: 'ec-mover', type: 'button', disabled: desligado || movendo }, [rotulo]);
      b.addEventListener('click', () => {
        movendo = true;
        desenhar();
        void op.aoMover(direcao).then(
          () => {
            posicao += direcao;
            movendo = false;
            desenhar();
          },
          (e: unknown) => {
            movendo = false;
            desenhar();
            showToast(e instanceof Error && e.message !== '' ? e.message : 'Não deu para mudar a ordem.');
          },
        );
      });
      return b;
    };
    return [
      el('header', { class: 'ec-topo' }, [el('h2', {}, ['Visão geral']), el('p', {}, ['Como a categoria aparece na coluna de canais.'])]),
      el('div', { class: 'ec-campo' }, [el('label', { class: 'cn-rotulo', for: 'ec-cat-nome' }, ['Nome']), campo]),
      op.pode.ordem && op.total > 1 && el('div', { class: 'cn-linha' }, [
        el('span', { class: 'cn-linha__txt' }, [el('b', {}, ['Posição']), el('small', {}, [`${posicao + 1}ª de ${op.total} categorias. Muda na hora.`])]),
        el('span', { class: 'ec-mover__grupo' }, [mover(-1, 'Subir', posicao <= 0), mover(1, 'Descer', posicao >= op.total - 1)]),
      ]),
      op.pode.apagar && el('div', { class: 'ec-perigo' }, [
        el('span', { class: 'cn-linha__txt' }, [el('b', {}, ['Apagar categoria']), el('small', {}, [op.quantos === 0 ? 'Ela está vazia e some.' : `Ela some, mas ${op.quantos === 1 ? 'o canal de dentro fica' : `os ${op.quantos} canais de dentro ficam`} no servidor, sem categoria.`])]),
        (() => {
          const b = el('button', { class: 'ec-apagar', type: 'button' }, [iconEl(trashIcon(16)), 'Apagar categoria']);
          b.addEventListener('click', () => {
            janela.close();
            op.aoApagar();
          });
          return b;
        })(),
      ]),
    ];
  }

  function permissoes(): Array<HTMLElement | false> {
    const box = el('div', { class: 'cn-quemve', hidden: !privado }, [
      el('span', { class: 'cn-rotulo' }, ['Quem pode ver']),
      escolhaDeCargos(op.cargos, quemVe, desenharBarra),
      el('p', { class: 'cn-nota' }, ['O dono e quem tem Acesso total veem sempre.']),
    ]);
    const avancado = el('button', { class: 'ec-avancado', type: 'button' }, [
      el('span', { class: 'cn-linha__txt' }, [el('b', {}, ['Permissões avançadas']), el('small', {}, ['Cargo por cargo: quem escreve, manda foto, fala, transmite…'])]),
      el('span', { class: 'ec-avancado__seta', 'aria-hidden': 'true' }, ['›']),
    ]);
    avancado.addEventListener('click', () => {
      if (sujo()) {
        pisca();
        return;
      }
      janela.close();
      op.aoAvancado();
    });
    return [
      el('header', { class: 'ec-topo' }, [el('h2', {}, ['Permissões']), el('p', {}, ['Vale para todos os canais de dentro, menos os que têm regras próprias.'])]),
      el('div', { class: 'cn-linha' }, [
        iconEl(lockIcon(18), 'cn-linha__icone'),
        el('span', { class: 'cn-linha__txt' }, [el('b', {}, ['Categoria privada']), el('small', {}, ['Os canais dela só aparecem para os cargos que você escolher.'])]),
        chave(privado, 'Categoria privada', (v) => {
          privado = v;
          box.hidden = !v;
          desenharBarra();
        }),
      ]),
      box,
      avancado,
    ];
  }

  function desenhar(): void {
    const item = (id: 'geral' | 'permissoes', rotulo: string, ok: boolean): HTMLElement | false => {
      if (!ok) return false;
      const b = el('button', { class: `ec-nav__item${aba === id ? ' is-on' : ''}`, type: 'button', 'aria-current': aba === id ? 'page' : undefined }, [rotulo]);
      b.addEventListener('click', () => {
        aba = id;
        desenhar();
      });
      return b;
    };
    nav.replaceChildren(
      el('div', { class: 'ec-nav__nome' }, [iconEl(pastaIcon(16)), el('span', {}, [nome.trim() || nomeSalvo])]),
      el('small', { class: 'ec-nav__tipo' }, [`Categoria · ${op.quantos} ${op.quantos === 1 ? 'canal' : 'canais'}`]),
      ...[item('geral', 'Visão geral', op.pode.renomear || op.pode.ordem || op.pode.apagar), item('permissoes', 'Permissões', op.pode.permissoes)].filter((x): x is HTMLElement => x !== false),
    );
    conteudo.replaceChildren(...(aba === 'geral' ? geral() : permissoes()).filter((x): x is HTMLElement => x !== false));
    desenharBarra();
  }

  janela.addEventListener('cancel', (e) => {
    if (sujo()) {
      e.preventDefault();
      pisca();
    }
  });
  janela.addEventListener('close', () => janela.remove());
  janela.addEventListener('click', (e) => {
    if (e.target === janela) {
      if (sujo()) pisca();
      else janela.close();
    }
  });
  fechar.addEventListener('click', () => {
    if (sujo()) pisca();
    else janela.close();
  });
  document.body.append(janela);
  janela.showModal();
  desenhar();
}
