import { avatarEl, el } from '../../lib/dom';
import { barraDeCimaEscondida, mudarBarraDeCima } from '../../lib/android';
import { tenhoCosmetico } from '../../lib/loja';
import {
  ACCENT_PRESETS,
  APP_FONT_IDS,
  APP_FONTS,
  DALTONICOS,
  coresDoFundo,
  TEMAS_DE_EVENTO,
  DEFAULT_TEXT_SIZE,
  DENSITIES,
  GROUP_SIDES,
  MESSAGE_STYLES,
  MY_SIDES,
  PANEL_TABS,
  TEXT_SIZES,
  THEME_IDS,
  THEME_LABELS,
  SWIPE_SIDES,
} from '../../lib/appearance';
import type { Appearance, Density, GroupSide, MessageStyle, MySide, PanelTab, SwipeSide } from '../../lib/appearance';
import { CHAVE_GERAL, DIM_MAX, DIM_PADRAO, paintChatBackground } from '../../lib/chat-background';
import type { ChatBackground } from '../../lib/chat-background';
import type { ImageKind } from '../../lib/images';
import { renderImageField } from './image-field';

/** O rascunho dos fundos do chat (etapa 5c) — as Configurações guardam e salvam. */
export interface FundoDoChat {
  /** Já leu os fundos salvos? */
  carregado: boolean;
  /** Rascunho: chave (`geral` ou id do canal) → fundo. Ausente = sem fundo. */
  fundos: Map<string, ChatBackground>;
  /** Para onde dá para escolher agora: sempre "todos"; o canal, se veio dele. */
  alvos: { chave: string; rotulo: string; nome: string }[];
  /** Qual alvo está escolhido (muda aqui). */
  alvo: string;
  originais: Map<ImageKind, File>;
  /** Algo no rascunho mudou (as Configurações atualizam a barra de salvar). */
  onChange: () => void;
}

/**
 * CONFIGURAÇÕES → APARÊNCIA (proposta A, etapa 5).
 *
 * Cada clique muda `atual` e chama `onChange`: as Configurações põem a
 * prévia no app INTEIRO na hora (inclusive nesta tela) e mostram a barra de
 * salvar. Nada aqui é redesenhado ao clicar — só os `aria-checked` mudam —,
 * então o foco do teclado não se perde.
 */
export function renderAppearanceSection(atual: Appearance, aoMudar: () => void, fundo: FundoDoChat): { elementos: HTMLElement[]; previa: HTMLElement } {
  // A bolinha "cor do tema" mostra a cor DO TEMA escolhido — não a livre que
  // está ligada no <html> — então acompanha a troca de tema.
  let doTema: HTMLElement | null = null;
  const onChange = (): void => {
    if (doTema !== null) doTema.dataset['tema'] = atual.theme;
    aoMudar();
  };
  const cores = blocoDaCor(atual, onChange);
  doTema = cores.querySelector<HTMLElement>('.aparencia-cores__tema');
  const doFundo = comFundo(fundo);
  const elementos = [
    el('header', { class: 'settings__header' }, [
      el('h2', { class: 'settings__title' }, ['Aparência']),
      el('p', { class: 'settings__subtitle' }, [
        'Só na sua tela. Muda na hora para você ver; salve para guardar na conta (vale no PC e no celular).',
      ]),
    ]),
    ...blocoDaBarra(),
    blocoDoLado(atual, onChange),
    blocoDoTema(atual, onChange),
    cores,
    blocoDaFonte(atual, onChange),
    blocoDoTamanho(atual, onChange),
    blocoDasMensagens(atual, onChange),
    blocoDoPainel(atual, onChange),
    doFundo.bloco,
  ];
  return { elementos, previa: doFundo.previa };
}

/**
 * 0.20 "Esconder a barra de cima do celular": só no app Android (APK novo).
 * Muda na hora e vale neste aparelho (não passa pelo Salvar da conta).
 */
function blocoDaBarra(): HTMLElement[] {
  const escondida = barraDeCimaEscondida();
  if (escondida === null) return [];
  const caixa = el('span', { class: 'aparencia-aba__caixa', 'aria-hidden': 'true' }, [escondida ? '✓' : '']);
  const botao = el(
    'button',
    { class: 'settings__font aparencia-aba', type: 'button', role: 'switch', 'aria-checked': String(escondida) },
    [caixa, 'Esconder a barra de cima do celular'],
  );
  botao.addEventListener('click', () => {
    const esconder = botao.getAttribute('aria-checked') !== 'true';
    botao.setAttribute('aria-checked', String(esconder));
    caixa.textContent = esconder ? '✓' : '';
    void mudarBarraDeCima(esconder).catch(() => undefined);
  });
  return [
    el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Barra do celular']),
      botao,
      el('p', { class: 'settings__help' }, [
        'Ligado: o Loft vai até a borda de cima; a hora e a bateria aparecem quando você puxa a tela de cima para baixo.',
        el('br'),
        'Desligado: a barra fica sempre à mostra e o Loft começa logo abaixo dela, na altura certa do seu celular. Vale neste aparelho.',
      ]),
    ]),
  ];
}

function marcar(grupo: HTMLElement, escolhido: Element): void {
  for (const outro of grupo.querySelectorAll('[role="radio"]')) {
    outro.setAttribute('aria-checked', String(outro === escolhido));
  }
}

/* --- lugar dos grupos (0.20) --------------------------------------------- */

const NOMES_DO_LADO: Record<GroupSide, string> = {
  esquerda: 'Esquerda (padrão)',
  cima: 'Em cima',
  direita: 'Direita',
  baixo: 'Embaixo',
};

/** Onde fica a coluna dos grupos no computador. A miniatura mostra o lugar. */
function blocoDoLado(atual: Appearance, onChange: () => void): HTMLElement {
  const grupo = el('div', { class: 'aparencia-temas aparencia-lado', role: 'radiogroup', 'aria-label': 'Lugar dos servidores' });
  for (const lado of GROUP_SIDES) {
    const mini = el('span', { class: 'aparencia-temas__mini aparencia-lado__mini', 'data-lado': lado, 'aria-hidden': 'true' }, [
      el('span', { class: 'aparencia-temas__trilho aparencia-lado__trilho' }, [el('i'), el('i'), el('i')]),
      el('span', { class: 'aparencia-temas__coluna' }, [el('span', { class: 'aparencia-temas__item' })]),
      el('span', { class: 'aparencia-temas__chat' }, [
        el('span', { class: 'aparencia-temas__balao' }),
        el('span', { class: 'aparencia-temas__balao aparencia-temas__balao--meu' }),
      ]),
    ]);
    const botao = el(
      'button',
      { class: 'aparencia-temas__opcao', type: 'button', role: 'radio', 'aria-checked': String(atual.groupSide === lado), 'data-lado': lado },
      [mini, el('span', { class: 'aparencia-temas__nome' }, [NOMES_DO_LADO[lado]])],
    );
    botao.addEventListener('click', () => {
      atual.groupSide = lado;
      marcar(grupo, botao);
      onChange();
    });
    grupo.append(botao);
  }
  // 0.20: só no computador — no celular não muda nada, então some (settings.css).
  return el('div', { class: 'settings__field aparencia-lado__campo' }, [
    el('span', { class: 'settings__label' }, ['Lugar dos servidores ', el('span', { class: 'aparencia-lado__onde' }, ['· no computador'])]),
    grupo,
    el('p', { class: 'settings__help' }, ['No celular os servidores ficam sempre na coluna da esquerda, dentro do painel.']),
  ]);
}

/* --- tema ---------------------------------------------------------------- */

function blocoDoTema(atual: Appearance, onChange: () => void): HTMLElement {
  const grupo = el('div', { class: 'aparencia-temas', role: 'radiogroup', 'aria-label': 'Tema' });
  for (const id of THEME_IDS) {
    // 0.15.5: tema de evento só para quem ganhou (ou já está usando).
    const premio = TEMAS_DE_EVENTO[id];
    if (premio !== undefined && !tenhoCosmetico(premio) && atual.theme !== id) continue;
    // A miniatura usa as cores DO PRÓPRIO tema (tokens.css, .tema-amostra).
    const mini = el('span', { class: 'tema-amostra aparencia-temas__mini', 'data-tema': id, 'aria-hidden': 'true' }, [
      el('span', { class: 'aparencia-temas__trilho' }),
      el('span', { class: 'aparencia-temas__coluna' }, [el('span', { class: 'aparencia-temas__item' })]),
      el('span', { class: 'aparencia-temas__chat' }, [
        el('span', { class: 'aparencia-temas__balao' }),
        el('span', { class: 'aparencia-temas__balao aparencia-temas__balao--meu' }),
      ]),
    ]);
    const botao = el(
      'button',
      { class: 'aparencia-temas__opcao', type: 'button', role: 'radio', 'aria-checked': String(atual.theme === id && atual.fundoLivre === '') },
      [mini, el('span', { class: 'aparencia-temas__nome' }, [THEME_LABELS[id]])],
    );
    botao.addEventListener('click', () => {
      atual.theme = id;
      atual.fundoLivre = '';
      marcar(grupo, botao);
      onChange();
    });
    grupo.append(botao);
  }

  /*
   * 0.17.5 TEMA LIVRE (ideia do Lucas): a cor do fundo que a pessoa quiser.
   * O Loft monta o resto (colunas, balões, bordas, texto) a partir dela.
   */
  const entrada = el('input', { class: 'aparencia-temas__cor', type: 'color', 'aria-label': 'Cor do fundo do tema livre', value: atual.fundoLivre || '#1b2a3a' }) as HTMLInputElement;
  const miniLivre = el('span', { class: 'aparencia-temas__mini aparencia-temas__mini--livre', 'aria-hidden': 'true' });
  const pintarMini = (): void => {
    const { cores } = coresDoFundo(entrada.value);
    miniLivre.style.background = `linear-gradient(90deg, ${cores['--surface-rail']} 0 18%, ${cores['--surface-side']} 18% 42%, ${cores['--surface-chat']} 42%)`;
  };
  pintarMini();
  const livre = el(
    'label',
    { class: 'aparencia-temas__opcao aparencia-temas__opcao--livre', role: 'radio', 'aria-checked': String(atual.fundoLivre !== ''), title: 'Escolha a cor do fundo' },
    [miniLivre, el('span', { class: 'aparencia-temas__nome' }, ['Livre 🎨']), entrada],
  );
  entrada.addEventListener('input', () => {
    atual.fundoLivre = entrada.value.toLowerCase();
    pintarMini();
    marcar(grupo, livre);
    onChange();
  });
  grupo.append(livre);
  return el('div', { class: 'settings__field' }, [
    el('span', { class: 'settings__label' }, ['Tema']),
    grupo,
    el('p', { class: 'settings__help' }, ['"Livre": toque e escolha a cor do fundo; o Loft monta o resto. Combine com a cor de destaque logo abaixo.']),
  ]);
}

/* --- cor de destaque ----------------------------------------------------- */

function blocoDaCor(atual: Appearance, onChange: () => void): HTMLElement {
  const grupo = el('div', { class: 'settings__swatches aparencia-cores', role: 'radiogroup', 'aria-label': 'Cor de destaque' });
  const ajuda = el('p', { class: 'settings__help' });
  const pronta = ACCENT_PRESETS.find((p) => p.hex === atual.accent);

  function explicar(): void {
    ajuda.textContent =
      atual.accent === ''
        ? 'A cor do próprio tema.'
        : 'Botões, suas mensagens e o que está selecionado. O texto em cima dela fica branco ou escuro, o que ler melhor.';
  }

  // "Do tema": a bolinha pinta com a cor de destaque do tema escolhido.
  const doTema = el('button', {
    class: 'settings__swatch aparencia-cores__tema tema-amostra',
    'data-tema': atual.theme,
    type: 'button',
    role: 'radio',
    title: 'Do tema',
    'aria-label': 'Cor do tema',
    'aria-checked': String(atual.accent === ''),
  });
  doTema.addEventListener('click', () => {
    atual.accent = '';
    marcar(grupo, doTema);
    explicar();
    onChange();
  });
  grupo.append(doTema);

  for (const cor of ACCENT_PRESETS) {
    const botao = el('button', {
      class: 'settings__swatch',
      type: 'button',
      role: 'radio',
      title: cor.label,
      'aria-label': cor.label,
      'aria-checked': String(atual.accent === cor.hex),
    });
    botao.style.setProperty('--swatch', cor.hex);
    botao.addEventListener('click', () => {
      atual.accent = cor.hex;
      marcar(grupo, botao);
      explicar();
      onChange();
    });
    grupo.append(botao);
  }

  // Cor livre: o seletor de cor do próprio sistema, dentro de uma bolinha.
  const livre = atual.accent !== '' && pronta === undefined;
  const entrada = el('input', {
    class: 'aparencia-cores__entrada',
    type: 'color',
    'aria-label': 'Escolher outra cor',
    value: livre ? atual.accent : '#7b3fe4',
  });
  const outra = el(
    'label',
    {
      class: 'settings__swatch aparencia-cores__livre',
      role: 'radio',
      title: 'Outra cor',
      'aria-checked': String(livre),
    },
    [entrada],
  );
  if (livre) outra.style.setProperty('--swatch', atual.accent);
  entrada.addEventListener('input', () => {
    atual.accent = entrada.value.toLowerCase();
    outra.style.setProperty('--swatch', atual.accent);
    marcar(grupo, outra);
    explicar();
    onChange();
  });
  grupo.append(outra);
  explicar();

  return el('div', { class: 'settings__field' }, [el('span', { class: 'settings__label' }, ['Cor de destaque']), grupo, ajuda]);
}

/* --- fonte do app -------------------------------------------------------- */

function blocoDaFonte(atual: Appearance, onChange: () => void): HTMLElement {
  const grupo = el('div', { class: 'settings__fonts', role: 'radiogroup', 'aria-label': 'Fonte do app' });
  for (const id of APP_FONT_IDS) {
    const rotulo = el('span', {}, [APP_FONTS[id].label]);
    rotulo.style.fontFamily = APP_FONTS[id].family;
    const botao = el(
      'button',
      { class: 'settings__font', type: 'button', role: 'radio', 'aria-checked': String(atual.font === id) },
      [rotulo],
    );
    botao.addEventListener('click', () => {
      atual.font = id;
      marcar(grupo, botao);
      onChange();
    });
    grupo.append(botao);
  }
  return el('div', { class: 'settings__field' }, [
    el('span', { class: 'settings__label' }, ['Fonte do app']),
    grupo,
    el('p', { class: 'settings__help' }, [
      '"Leitura fácil" foi feita para quem tem baixa visão: letras que não se confundem, como I, l e 1.',
    ]),
  ]);
}

/* --- tamanho do texto ---------------------------------------------------- */

function blocoDoTamanho(atual: Appearance, onChange: () => void): HTMLElement {
  const indice = Math.max(0, TEXT_SIZES.indexOf(atual.textSize as (typeof TEXT_SIZES)[number]));
  const valor = el('output', { class: 'aparencia-tamanho__valor', for: 'aparencia-tamanho' });
  const regua = el('input', {
    class: 'aparencia-tamanho__regua',
    id: 'aparencia-tamanho',
    type: 'range',
    min: 0,
    max: TEXT_SIZES.length - 1,
    step: 1,
    value: indice,
    'aria-label': 'Tamanho do texto das mensagens',
  });
  function escrever(): void {
    const px = TEXT_SIZES[Number(regua.value)] ?? DEFAULT_TEXT_SIZE;
    valor.textContent = px === DEFAULT_TEXT_SIZE ? `${px} px (padrão)` : `${px} px`;
    regua.setAttribute('aria-valuetext', `${px} pixels`);
  }
  regua.addEventListener('input', () => {
    atual.textSize = TEXT_SIZES[Number(regua.value)] ?? DEFAULT_TEXT_SIZE;
    escrever();
    onChange();
  });
  escrever();
  return el('div', { class: 'settings__field' }, [
    el('label', { class: 'settings__label', for: 'aparencia-tamanho' }, ['Tamanho do texto das mensagens']),
    el('div', { class: 'aparencia-tamanho' }, [
      el('span', { class: 'aparencia-tamanho__a aparencia-tamanho__a--p', 'aria-hidden': 'true' }, ['A']),
      regua,
      el('span', { class: 'aparencia-tamanho__a aparencia-tamanho__a--g', 'aria-hidden': 'true' }, ['A']),
      valor,
    ]),
  ]);
}

/* --- jeito das mensagens (etapa 5b) -------------------------------------- */

const ESTILOS: Record<MessageStyle, { titulo: string; texto: string }> = {
  baloes: { titulo: 'Balões', texto: 'Cada mensagem num balão; as suas na cor de destaque.' },
  lista: { titulo: 'Lista', texto: 'Sem balão, tudo à esquerda, nome em cima. Cabe mais.' },
};
const LADOS: Record<MySide, string> = { direita: 'À direita', esquerda: 'À esquerda' };
const DENSIDADES: Record<Density, string> = { confortavel: 'Confortável', compacto: 'Compacto' };

/** Botões de escolha simples (o mesmo visual das fontes). */
function opcoes<T extends string>(
  rotulo: string,
  ids: readonly T[],
  nomes: Record<T, string>,
  valor: () => T,
  escolher: (id: T) => void,
): HTMLElement {
  const grupo = el('div', { class: 'settings__fonts', role: 'radiogroup', 'aria-label': rotulo });
  for (const id of ids) {
    const botao = el(
      'button',
      { class: 'settings__font', type: 'button', role: 'radio', 'aria-checked': String(valor() === id) },
      [nomes[id]],
    );
    botao.addEventListener('click', () => {
      escolher(id);
      marcar(grupo, botao);
    });
    grupo.append(botao);
  }
  return grupo;
}

/* 0.20: arrastar para responder (maquete aprovada em 01/12). */
const ARRASTAR: Record<SwipeSide, { titulo: string; texto: string; outro: 'dir' | 'esq'; meu: 'dir' | 'esq' }> = {
  whatsapp: { titulo: 'Como no WhatsApp', texto: 'As dos outros para a direita, as suas para a esquerda. (Padrão)', outro: 'dir', meu: 'esq' },
  direita: { titulo: 'Tudo para a direita', texto: 'Como no Instagram.', outro: 'dir', meu: 'dir' },
  esquerda: { titulo: 'Tudo para a esquerda', texto: 'Todas as mensagens para o mesmo lado.', outro: 'esq', meu: 'esq' },
};

function blocoDoArrastar(atual: Appearance, onChange: () => void): HTMLElement {
  const grupo = el('div', { class: 'aparencia-arrastar', role: 'radiogroup', 'aria-label': 'Arrastar para responder' });
  const seta = (lado: 'dir' | 'esq'): HTMLElement => el('span', { class: 'aparencia-arrastar__seta' }, [lado === 'dir' ? '→' : '←']);
  for (const id of SWIPE_SIDES) {
    const o = ARRASTAR[id];
    const linha = (meu: boolean, lado: 'dir' | 'esq'): HTMLElement =>
      el('span', { class: `aparencia-arrastar__linha${meu ? ' is-minha' : ''}` }, lado === 'dir'
        ? [el('i'), seta(lado)]
        : [seta(lado), el('i')]);
    const botao = el('button', { class: 'aparencia-arrastar__opcao', type: 'button', role: 'radio', 'aria-checked': String(atual.swipe === id) }, [
      el('span', { class: 'aparencia-arrastar__mini', 'aria-hidden': 'true' }, [linha(false, o.outro), linha(true, o.meu)]),
      el('b', {}, [o.titulo]),
      el('span', {}, [o.texto]),
    ]);
    botao.addEventListener('click', () => {
      atual.swipe = id;
      marcar(grupo, botao);
      onChange();
    });
    grupo.append(botao);
  }
  return el('div', { class: 'settings__field' }, [
    el('span', { class: 'settings__label' }, ['Arrastar para responder']),
    grupo,
    el('p', { class: 'settings__help' }, ['No celular: arraste a mensagem para o lado e solte para responder. Segurar o dedo continua abrindo o menu.']),
  ]);
}

function blocoDasMensagens(atual: Appearance, onChange: () => void): HTMLElement {
  const lado = el('div', { class: 'settings__field' }, [
    el('span', { class: 'settings__label' }, ['Suas mensagens']),
    opcoes('Lado das suas mensagens', MY_SIDES, LADOS, () => atual.mySide, (id) => {
      atual.mySide = id;
      onChange();
    }),
  ]);
  // Na lista todas já ficam à esquerda: a escolha do lado some.
  lado.hidden = atual.messageStyle === 'lista';

  const estilos = el('div', { class: 'settings-abas', role: 'radiogroup', 'aria-label': 'Jeito das mensagens' });
  for (const id of MESSAGE_STYLES) {
    const linhas = [0, 1, 2].map((i) =>
      el('span', { class: `aparencia-msg__linha${i === 2 ? ' is-minha' : ''}` }, [
        el('span', { class: 'aparencia-msg__bola' }),
        el('span', { class: 'aparencia-msg__texto' }),
      ]),
    );
    const botao = el(
      'button',
      { class: 'settings-abas__opcao', type: 'button', role: 'radio', 'aria-checked': String(atual.messageStyle === id) },
      [
        el('span', { class: `aparencia-msg aparencia-msg--${id}`, 'aria-hidden': 'true' }, linhas),
        el('span', { class: 'settings-abas__titulo' }, [ESTILOS[id].titulo]),
        el('span', { class: 'settings-abas__texto' }, [ESTILOS[id].texto]),
      ],
    );
    botao.addEventListener('click', () => {
      atual.messageStyle = id;
      marcar(estilos, botao);
      lado.hidden = id === 'lista';
      onChange();
    });
    estilos.append(botao);
  }

  return el('div', { class: 'aparencia-mensagens' }, [
    el('div', { class: 'settings__field' }, [el('span', { class: 'settings__label' }, ['Mensagens']), estilos]),
    lado,
    blocoDoArrastar(atual, onChange),
    el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Espaçamento']),
      opcoes('Espaçamento das mensagens', DENSITIES, DENSIDADES, () => atual.density, (id) => {
        atual.density = id;
        onChange();
      }),
    ]),
    // 0.14.0: as barras de rolagem (ideia do Arthur): escondidas por padrão.
    el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Barras de rolagem']),
      opcoes(
        'Barras de rolagem',
        ['escondidas', 'visiveis'] as const,
        { escondidas: 'Escondidas', visiveis: 'Mostrar' },
        () => (atual.scrollbars ? 'visiveis' : 'escondidas'),
        (id) => {
          atual.scrollbars = id === 'visiveis';
          onChange();
        },
      ),
      el('p', { class: 'settings__help' }, ['A tela rola do mesmo jeito com a roda do mouse, o touchpad ou o dedo. Mostrar deixa as barras finas, na cor do Loft.']),
    ]),
    // 0.14.5: modo daltônico (ideia do Arthur).
    el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Modo daltônico']),
      opcoes(
        'Modo daltônico',
        DALTONICOS,
        { nao: 'Desligado', vermelhoVerde: 'Vermelho e verde', azulAmarelo: 'Azul e amarelo' },
        () => atual.daltonico,
        (id) => {
          atual.daltonico = id;
          onChange();
        },
      ),
      el('p', { class: 'settings__help' }, [
        'Troca as cores que se confundem (status, "Jogando agora", avisos de certo e errado) por cores fáceis de separar. "Vermelho e verde" serve para protanopia e deuteranopia; "Azul e amarelo", para tritanopia. As bolinhas de status também têm formatos diferentes.',
      ]),
    ]),
  ]);
}

/* --- painel da direita (etapa 5d) ---------------------------------------- */

const NOMES_DAS_ABAS: Record<PanelTab, string> = { membros: 'Membros', midia: 'Mídia', fixadas: 'Fixadas' };

function blocoDoPainel(atual: Appearance, onChange: () => void): HTMLElement {
  const bloco = el('div', { class: 'aparencia-mensagens' });

  function desenhar(): void {
    const mostrar = opcoes(
      'Painel da direita no computador',
      ['mostrar', 'esconder'] as const,
      { mostrar: 'Mostrar', esconder: 'Esconder' },
      () => (atual.panelHidden ? 'esconder' : 'mostrar'),
      (id) => {
        atual.panelHidden = id === 'esconder';
        onChange();
      },
    );

    // Quais abas: pelo menos uma (a última marcada não desmarca).
    const abas = el('div', { class: 'settings__fonts', role: 'group', 'aria-label': 'Abas do painel do servidor' });
    for (const aba of PANEL_TABS) {
      const marcada = atual.panelTabs.includes(aba);
      const unica = marcada && atual.panelTabs.length === 1;
      const b = el(
        'button',
        {
          class: 'settings__font aparencia-aba',
          type: 'button',
          role: 'checkbox',
          'aria-checked': String(marcada),
          'aria-disabled': String(unica),
          title: unica ? 'Pelo menos uma aba fica.' : '',
        },
        [el('span', { class: 'aparencia-aba__caixa', 'aria-hidden': 'true' }, [marcada ? '✓' : '']), NOMES_DAS_ABAS[aba]],
      );
      b.addEventListener('click', () => {
        if (unica) return;
        // Lista NOVA (nunca mexer na de dentro: ela é dividida com a aparência salva).
        atual.panelTabs = PANEL_TABS.filter((t) => (t === aba ? !marcada : atual.panelTabs.includes(t)));
        if (!atual.panelTabs.includes(atual.panelFirst)) atual.panelFirst = atual.panelTabs.includes('membros') ? 'membros' : atual.panelTabs[0]!;
        onChange();
        desenhar();
        bloco.querySelector<HTMLElement>(`[role="checkbox"]:nth-child(${PANEL_TABS.indexOf(aba) + 1})`)?.focus();
      });
      abas.append(b);
    }

    const primeira = opcoes(
      'Aba que abre primeiro',
      atual.panelTabs,
      NOMES_DAS_ABAS,
      () => atual.panelFirst,
      (id) => {
        atual.panelFirst = id;
        onChange();
      },
    );

    bloco.replaceChildren(
      el('div', { class: 'settings__field' }, [
        el('span', { class: 'settings__label' }, ['Painel da direita']),
        mostrar,
        el('p', { class: 'settings__help' }, [
          'No computador também dá para mostrar e esconder pelo botão ao lado do título do chat. No celular ele continua abrindo pelo botão de pessoas.',
        ]),
      ]),
      el('div', { class: 'settings__field' }, [el('span', { class: 'settings__label' }, ['Abas do painel do servidor']), abas]),
      el('div', { class: 'settings__field' }, [el('span', { class: 'settings__label' }, ['Abre primeiro em']), primeira]),
      el('div', { class: 'settings__field' }, [
        el('span', { class: 'settings__label' }, ['Chat da sala de voz']),
        opcoes(
          'Chat da sala de voz',
          ['ligado', 'desligado'] as const,
          { ligado: 'Ligado', desligado: 'Desligado' },
          () => (atual.roomChat ? 'ligado' : 'desligado'),
          (id) => {
            atual.roomChat = id === 'ligado';
            onChange();
          },
        ),
        el('p', { class: 'settings__help' }, [
          'Na sala de voz, o painel da direita abre no chat da própria sala. Desligado, ele mostra o painel do servidor de sempre.',
        ]),
      ]),
    );
  }

  desenhar();
  return bloco;
}

/* --- fundo do chat (etapa 5c) -------------------------------------------- */

/** O bloco do fundo e a prévia (que mostra o fundo do alvo escolhido). */
function comFundo(fundo: FundoDoChat): { bloco: HTMLElement; previa: HTMLElement } {
  const previa = miniLoft();
  const caixa = previa.querySelector<HTMLElement>('.aparencia-previa')!;
  const bloco = el('div', { class: 'settings__field aparencia-fundo' });

  function desenhar(): void {
    const atual = fundo.fundos.get(fundo.alvo) ?? null;
    paintChatBackground(caixa, atual);
    if (!fundo.carregado) {
      bloco.replaceChildren(el('span', { class: 'settings__label' }, ['Fundo do chat']), el('p', { class: 'settings__help' }, ['Carregando…']));
      return;
    }
    const partes: (HTMLElement | false)[] = [el('span', { class: 'settings__label' }, ['Fundo do chat'])];

    if (fundo.alvos.length > 1) {
      const grupo = el('div', { class: 'settings__fonts', role: 'radiogroup', 'aria-label': 'Onde vale o fundo' });
      for (const a of fundo.alvos) {
        const b = el('button', { class: 'settings__font', type: 'button', role: 'radio', 'aria-checked': String(fundo.alvo === a.chave) }, [a.rotulo]);
        b.addEventListener('click', () => {
          fundo.alvo = a.chave;
          desenhar();
        });
        grupo.append(b);
      }
      partes.push(grupo);
    }

    const nomeDoAlvo = fundo.alvos.find((a) => a.chave === fundo.alvo)?.nome ?? '';
    partes.push(
      renderImageField({
        kind: 'chat',
        value: atual?.image ?? '',
        initials: '',
        originals: fundo.originais,
        onChange: (imagem) => {
          if (imagem === '') fundo.fundos.delete(fundo.alvo);
          else
            fundo.fundos.set(fundo.alvo, {
              image: imagem,
              dim: atual?.dim ?? DIM_PADRAO,
              label: nomeDoAlvo,
            });
          desenhar();
          fundo.onChange();
        },
      }),
    );

    if (atual !== null) {
      const valor = el('output', { class: 'aparencia-tamanho__valor', for: 'aparencia-veu' }, [`${atual.dim}%`]);
      const regua = el('input', {
        class: 'aparencia-tamanho__regua',
        id: 'aparencia-veu',
        type: 'range',
        min: 0,
        max: DIM_MAX,
        step: 5,
        value: atual.dim,
        'aria-label': 'Escurecer o fundo',
      });
      regua.addEventListener('input', () => {
        atual.dim = Number(regua.value);
        valor.textContent = `${atual.dim}%`;
        paintChatBackground(caixa, atual);
        fundo.onChange();
      });
      partes.push(
        el('label', { class: 'settings__label aparencia-fundo__sub', for: 'aparencia-veu' }, ['Escurecer']),
        el('div', { class: 'aparencia-tamanho' }, [regua, valor]),
      );
    }

    // Os outros canais que já têm fundo próprio: dá para tirar daqui.
    const outros = [...fundo.fundos].filter(([chave]) => chave !== CHAVE_GERAL && chave !== fundo.alvo);
    if (outros.length > 0) {
      const lista = el(
        'ul',
        { class: 'aparencia-fundo__lista', 'aria-label': 'Canais com fundo próprio' },
        outros.map(([chave, f]) => {
          const tirar = el('button', { class: 'settings__link', type: 'button', 'aria-label': `Tirar o fundo de ${f.label || 'canal'}` }, ['Tirar']);
          tirar.addEventListener('click', () => {
            fundo.fundos.delete(chave);
            desenhar();
            fundo.onChange();
          });
          const mini = el('span', { class: 'aparencia-fundo__mini' });
          mini.style.backgroundImage = `url("${f.image}")`;
          return el('li', { class: 'aparencia-fundo__item' }, [mini, el('span', { class: 'aparencia-fundo__nome' }, [f.label || 'Canal']), tirar]);
        }),
      );
      partes.push(el('span', { class: 'settings__label aparencia-fundo__sub' }, ['Canais com fundo próprio']), lista);
    }

    partes.push(
      el('p', { class: 'settings__help' }, [
        'Só na sua tela. O fundo de um canal ganha do geral. Para pôr num canal só: botão direito no canal (no celular, segure o dedo) → "Fundo deste canal".',
      ]),
    );
    bloco.replaceChildren(...partes.filter((p): p is HTMLElement => p !== false));
  }

  desenhar();
  return { bloco, previa };
}

/* --- prévia -------------------------------------------------------------- */

/**
 * Um Loft pequeno (grupos, conversas e chat), sempre à vista: ver previa-fixa.css.
 * As conversas e as mensagens são de mentira, com as MESMAS classes do chat de verdade
 * (message-list.css): o que se vê aqui é exatamente o que o chat vai ser.
 */
function miniLoft(): HTMLElement {
  const deles = el('div', { class: 'message message--start' }, [
    el('span', { class: 'message__avatar' }, [avatarEl('AN', 'sm', '', undefined, 'ana')]),
    el('div', { class: 'message__corpo' }, [
      el('div', { class: 'message__meta' }, [
        el('span', { class: 'message__author', 'data-name-color': 'verde' }, ['Ana']),
        el('span', { class: 'message__time' }, ['20:14']),
      ]),
      el('div', { class: 'message__bubble' }, [el('p', { class: 'message__text' }, ['Bora jogar?'])]),
    ]),
  ]);
  const deles2 = el('div', { class: 'message message--end' }, [
    el('span', { class: 'message__avatar' }),
    el('div', { class: 'message__corpo' }, [
      el('div', { class: 'message__bubble' }, [el('p', { class: 'message__text' }, ['Depois das 20h'])]),
    ]),
  ]);
  const minha = el('div', { class: 'message message--mine message--start message--end' }, [
    el('span', { class: 'message__avatar message__avatar--mine' }, [avatarEl('VC', 'sm', '', undefined, 'voce')]),
    el('div', { class: 'message__corpo' }, [
      el('div', { class: 'message__meta' }, [
        el('span', { class: 'message__author' }, ['Você']),
        el('span', { class: 'message__time' }, ['20:15']),
      ]),
      el('div', { class: 'message__bubble' }, [el('p', { class: 'message__text' }, ['Bora! Já entro.'])]),
    ]),
  ]);
  const conversa = (nome: string, texto: string): HTMLElement =>
    el('div', { class: 'home-column__dm' }, [
      avatarEl(nome.slice(0, 2).toUpperCase(), 'sm', '', undefined, nome),
      el('span', { class: 'home-column__dm-text' }, [
        el('span', { class: 'home-column__dm-name' }, [nome]),
        el('span', { class: 'home-column__dm-preview' }, [texto]),
      ]),
    ]);
  return el('div', { class: 'mini-loft', 'aria-hidden': 'true' }, [
    el('div', { class: 'mini-loft__grupos' }, ['L', 'OS', 'VA', 'RL'].map((g) => el('i', {}, [g]))),
    el('div', { class: 'mini-loft__meio' }, [
      el('div', { class: 'mini-loft__lista' }, [
        conversa('Lucas', 'bora jogar?'),
        conversa('Gabriel', 'manda o print'),
        conversa('Pedro', 'kkkkk'),
        conversa('Ana', 'fechou'),
      ]),
      el('div', { class: 'aparencia-previa' }, [deles, deles2, minha]),
    ]),
  ]);
}
