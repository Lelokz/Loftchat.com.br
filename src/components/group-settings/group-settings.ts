import { criarSecaoDeInsignias } from '../insignias-servidor/secao';
import type { SecaoDeInsignias } from '../insignias-servidor/secao';
import '../settings/settings.css';
import { recalcularDepois } from '../../lib/cargos';
import './group-settings.css';

import { el, iconEl } from '../../lib/dom';
import { arrowLeftIcon, casaIcon, chevronDownIcon, closeIcon, hashIcon, peopleIcon, shieldIcon } from '../../lib/icons';
import { criarSecaoCargos } from '../cargos/cargos-section';
import type { AcaoDoMembro } from '../cargos/cargos-section';
import { fecharEscolhaDeCargos } from '../cargos/chips';
import { MAX_WELCOME, welcomeProblem } from '../../lib/welcome';
import { CARD_COLOR_IDS, CARD_COLORS, cardColorId } from '../../lib/person-theme';
import type { CardColorId } from '../../lib/person-theme';
import {
  groupDescriptionProblem,
  groupNameProblem,
  loadGroupBanner,
  saveChannelLayout,
  saveGroupProfile,
} from '../../lib/group-profile';
import { normalizeDraft, renderChannelsEditor } from './channels-editor';
import type { AcoesDosCanais, ChannelsDraft } from './channels-editor';
import { lerPrivado } from '../canais/canais';
import type { ChannelCategory } from '../../lib/channel-layout';
import type { ImageKind } from '../../lib/images';
import { initials } from '../../lib/format';
import { MAX_GROUP_DESCRIPTION, MAX_GROUP_NAME } from '../../types/models';
import type { Channel, Group } from '../../types/models';
import { renderImageField } from '../settings/image-field';
import { renderGroupCard } from './group-card';
import { showToast } from '../toast/toast';
import { textoDoErro } from '../../lib/firestore-errors';

export interface GroupSettingsOptions {
  group: Group;
  memberCount: number;
  /** Os canais do grupo, para a seção "Canais" (etapa 3b). */
  channels: Channel[];
  /** 0.8.5: quem abriu, o que pode (permissões do grupo) e "ver como cargo". */
  eu: string;
  pode: (perm: string) => boolean;
  aoVerComo: (cargoId: string) => void;
  /** 0.8.5 etapa 3: abre as permissões de um canal ou categoria (só no grupo aberto). */
  aoPermissoes?: (alvo: { canal: string } | { categoria: string; nome: string }) => void;
  /** 1.0: criar/editar canal e categoria (só no servidor aberto). */
  acoesDosCanais?: AcoesDosCanais;
  /** 1.0: os canais e categorias ao vivo (só no servidor aberto). Devolve o "parar". */
  ouvirCanais?: (aoMudar: (canais: Channel[], categorias: ChannelCategory[]) => void) => () => void;
  /** 1.0: apelido, castigo, expulsar e banir pelo painel da pessoa (só no servidor aberto). */
  aoModerar?: (memberId: string, acao: AcaoDoMembro) => void;
}

type Secao = 'visao' | 'canais' | 'cargos' | 'membros' | 'boas' | 'registro' | 'banidos' | 'comandos' | 'insignias';

const PARTES: { nome: string; icone: string; secoes: [Secao, string][] }[] = [
  { nome: 'Servidor', icone: casaIcon(20), secoes: [['visao', 'Visão geral'], ['boas', 'Entrada'], ['comandos', 'Comandos']] },
  { nome: 'Canais', icone: hashIcon(20), secoes: [['canais', 'Canais']] },
  { nome: 'Pessoas', icone: peopleIcon(20), secoes: [['membros', 'Membros'], ['cargos', 'Cargos'], ['insignias', 'Insígnias']] },
  { nome: 'Moderação', icone: shieldIcon(20), secoes: [['registro', 'Registro'], ['banidos', 'Banidos']] },
];

interface Rascunho {
  name: string;
  description: string;
  welcome: string;
  /** null = o servidor nunca escolheu cor (usa a cor que sai do id): nenhuma bolinha marcada. */
  accentId: CardColorId | null;
  photo: string;
  banner: string;
}

function iguais(a: Rascunho, b: Rascunho): boolean {
  return (
    a.name.trim() === b.name.trim() &&
    a.description.trim() === b.description.trim() &&
    a.welcome.trim() === b.welcome.trim() &&
    a.accentId === b.accentId &&
    a.photo === b.photo &&
    a.banner === b.banner
  );
}

let aberta: HTMLDialogElement | null = null;

/**
 * CONFIGURAÇÕES DO GRUPO (proposta A, etapa 3a) — só o dono abre.
 *
 * Mesma casca das Configurações pessoais (settings.css): tela inteira por
 * cima do app, prévia ao vivo à direita, barra de salvar que pisca no Esc
 * em vez de pop-up. 1.0: quatro partes (Servidor, Canais, Pessoas e
 * Moderação), com abas dentro.
 */
export function openGroupSettings(options: GroupSettingsOptions): void {
  if (aberta !== null) return;
  const { group, memberCount } = options;
  let secao: Secao = 'visao';

  /*
   * 1.0: a seção Canais não tem mais rascunho: arrastar grava na hora, e
   * criar/editar abre as janelas próprias. A lista acompanha o banco ao vivo.
   */
  let canaisAgora: ChannelsDraft = normalizeDraft({
    categories: group.categories ?? [],
    channels: options.channels.map((c) => ({ ...c })),
  });

  const dialog = el('dialog', {
    class: 'settings settings--com-previa settings--secao-aberta group-settings',
    'aria-label': 'Configurações do servidor',
  });
  aberta = dialog;

  let salvo: Rascunho = {
    name: group.name,
    description: group.description ?? '',
    welcome: group.welcome ?? '',
    accentId: group.accentId === undefined ? null : cardColorId(group.accentId),
    photo: group.photo ?? '',
    banner: '',
  };
  let atual: Rascunho = { ...salvo };
  let carregado = false;
  let salvando = false;
  const originais = new Map<ImageKind, File>();

  /* --- casca --------------------------------------------------------------- */

  let secaoInsignias: SecaoDeInsignias | null = null;

  function irPara(nova: Secao): void {
    // Cargo com mudança não salva: não sai da seção (a barra pisca).
    if (secao === 'cargos' && nova !== 'cargos' && cargosSecao.sujo()) {
      piscarBarra();
      return;
    }
    secao = nova;
    dialog.classList.add('settings--secao-aberta');
    desenhar();
  }
  // 0.8.5: cada seção só aparece para quem pode mexer nela.
  const p = options.pode;
  const podeVisao = ['editar-nome', 'editar-foto', 'editar-banner', 'editar-descricao', 'editar-cor'].some(p);
  const podeCanais = ['editar-canais', 'ordenar-canais', 'gerenciar-categorias', 'permissoes-canais'].some(p);
  const podeCargos = p('gerenciar-cargos') || p('dar-cargos');
  const podeMembros = ['dar-cargos', 'expulsar', 'banir', 'castigo'].some(p);
  const podeBoas = p('editar-boas-vindas') || p('gerenciar-cargos');
  const podeSecao: Record<Secao, boolean> = {
    visao: podeVisao,
    boas: podeBoas,
    comandos: p('criar-comandos') || p('gerenciar-comandos'),
    canais: podeCanais,
    membros: podeMembros,
    cargos: podeCargos,
    insignias: p('criar-insignias') || p('editar-insignias'),
    registro: p('ver-registro'),
    banidos: p('banir') || p('desbanir'),
  };
  /* 1.0: quatro partes, com as seções em abas dentro. Parte sem nada que eu possa mexer some. */
  const partes = PARTES.map((parte) => ({ ...parte, secoes: parte.secoes.filter(([id]) => podeSecao[id]) })).filter((parte) => parte.secoes.length > 0);
  secao = partes[0]?.secoes[0]?.[0] ?? 'visao';
  const botoesDasPartes = partes.map((parte) => {
    const nomes = parte.secoes.map(([, nome]) => nome);
    const resumo = parte.nome === 'Canais' ? 'Canais e categorias' : nomes.map((n, i) => (i === 0 ? n : n.toLowerCase())).join(', ').replace(/, ([^,]*)$/, ' e $1');
    const b = el('button', { class: 'settings__nav-item group-settings__parte', type: 'button' }, [
      iconEl(parte.icone),
      el('span', { class: 'group-settings__parte-texto' }, [el('b', {}, [parte.nome]), el('small', {}, [resumo])]),
      el('span', { class: 'group-settings__seta' }, [iconEl(chevronDownIcon(16))]),
    ]);
    b.addEventListener('click', () => irPara(parte.secoes.some(([id]) => id === secao) ? secao : parte.secoes[0]![0]));
    return b;
  });
  const nomeNoMenu = el('span', { class: 'group-settings__nav-name' }, [group.name]);
  const menu = el('nav', { class: 'settings__nav', 'aria-label': 'Seções do servidor' }, [nomeNoMenu, ...botoesDasPartes]);

  /** As abas da parte aberta (uma só = sem abas). */
  function abas(): HTMLElement[] {
    const parte = partes.find((x) => x.secoes.some(([id]) => id === secao));
    if (parte === undefined || parte.secoes.length < 2) return [];
    return [
      el('div', { class: 'group-settings__abas', role: 'tablist', 'aria-label': parte.nome }, parte.secoes.map(([id, nome]) => {
        const b = el('button', { class: 'group-settings__aba', type: 'button', role: 'tab', 'aria-selected': String(id === secao) }, [nome]);
        b.addEventListener('click', () => irPara(id));
        return b;
      })),
    ];
  }

  const conteudo = el('div', { class: 'settings__content' });
  const previa = el('aside', { class: 'settings__preview', 'aria-label': 'Prévia do servidor' });

  const fecharBotao = el('button', { class: 'settings__close icon-button', type: 'button', title: 'Fechar (Esc)' }, [
    iconEl(closeIcon(18)),
    el('span', { class: 'sr-only' }, ['Fechar configurações do servidor']),
  ]);
  fecharBotao.addEventListener('click', () => fechar());

  // No celular, "voltar" mostra a lista de seções.
  const voltar = el('button', { class: 'settings__back icon-button', type: 'button', title: 'Voltar' }, [
    iconEl(arrowLeftIcon(18)),
    el('span', { class: 'sr-only' }, ['Voltar para as seções']),
  ]);
  voltar.addEventListener('click', () => dialog.classList.remove('settings--secao-aberta'));

  const desfazer = el('button', { class: 'settings__bar-undo', type: 'button' }, ['Desfazer']);
  const salvar = el('button', { class: 'settings__bar-save', type: 'button' }, ['Salvar']);
  const barra = el('div', { class: 'settings__bar', role: 'region', 'aria-label': 'Alterações não salvas' }, [
    el('span', { class: 'settings__bar-text' }, ['Você tem alterações que não foram salvas.']),
    el('span', { class: 'settings__bar-actions' }, [desfazer, salvar]),
  ]);
  barra.hidden = true;
  desfazer.addEventListener('click', () => {
    atual = { ...salvo };
    cargosSecao.desfazer();
    desenhar();
  });
  salvar.addEventListener('click', () => void salvarGrupo());

  dialog.append(menu, el('main', { class: 'settings__main' }, [voltar, conteudo, barra]), previa, fecharBotao);

  /* --- cargos e membros (0.8.5) ------------------------------------------- */

  const cargosSecao = criarSecaoCargos({
    groupId: group.id,
    ownerId: group.ownerId,
    eu: options.eu,
    grupo: group,
    aoVerComo: (cargoId) => {
      dialog.close();
      options.aoVerComo(cargoId);
    },
    redesenhar: () => {
      if (aberta === dialog && (secao === 'cargos' || secao === 'membros' || secao === 'registro' || secao === 'banidos' || secao === 'comandos' || secao === 'boas')) desenhar();
      else atualizarBarra();
    },
    mudou: () => atualizarBarra(),
    piscar: () => piscarBarra(),
    ...(options.aoModerar === undefined ? {} : { aoModerar: options.aoModerar }),
  });

  /* --- conteúdo ------------------------------------------------------------ */

  let erroGeral: HTMLElement | null = null;

  function atualizarBarra(): void {
    barra.hidden = !(carregado && (!iguais(atual, salvo) || cargosSecao.sujo()));
    salvar.disabled = salvando;
    desfazer.disabled = salvando;
    salvar.textContent = salvando ? 'Salvando…' : 'Salvar';
  }

  function desenharPrevia(): void {
    previa.replaceChildren(
      el('span', { class: 'settings__preview-label' }, ['Prévia do servidor']),
      renderGroupCard({
        name: atual.name.trim() === '' ? 'Nome do servidor' : atual.name.trim(),
        description: atual.description,
        accentId: atual.accentId ?? undefined,
        photo: atual.photo,
        banner: atual.banner,
        memberCount,
      }),
    );
  }

  function mudou(): void {
    desenharPrevia();
    atualizarBarra();
  }

  function imagem(kind: 'grupo' | 'banner'): HTMLElement {
    const campo = kind === 'grupo' ? 'photo' : 'banner';
    return renderImageField({
      kind,
      value: atual[campo],
      initials: initials(atual.name.trim() || 'Servidor'),
      originals: originais,
      onChange: (url) => {
        atual[campo] = url;
        desenhar();
      },
    });
  }

  function visaoGeral(): HTMLElement[] {
    const nome = el('input', {
      id: 'grupo-nome',
      class: 'settings__input',
      type: 'text',
      maxlength: MAX_GROUP_NAME,
      required: true,
      autocomplete: 'off',
    });
    nome.value = atual.name;
    const avisoNome = el('p', { class: 'settings__help', id: 'grupo-nome-aviso' }, ['Obrigatório. Aparece na aba do servidor.']);
    nome.setAttribute('aria-describedby', 'grupo-nome-aviso');
    nome.addEventListener('input', () => {
      atual.name = nome.value;
      const problema = groupNameProblem(nome.value);
      avisoNome.dataset['tom'] = problema === null ? '' : 'erro';
      avisoNome.textContent = problema ?? 'Obrigatório. Aparece na aba do servidor.';
      nome.toggleAttribute('aria-invalid', problema !== null);
      mudou();
    });

    const contador = el('span', { class: 'settings__count' });
    const descricao = el('textarea', {
      id: 'grupo-descricao',
      class: 'settings__input settings__textarea',
      maxlength: MAX_GROUP_DESCRIPTION,
      rows: 3,
      placeholder: 'Sobre o que é o servidor? Regras, horários, o que for.',
    });
    descricao.value = atual.description;
    const contar = (): void => {
      contador.textContent = `${descricao.value.length}/${MAX_GROUP_DESCRIPTION}`;
    };
    contar();
    descricao.addEventListener('input', () => {
      atual.description = descricao.value;
      contar();
      mudou();
    });

    const cores = el('div', { class: 'settings__swatches', role: 'radiogroup', 'aria-label': 'Cor do servidor' });
    for (const id of CARD_COLOR_IDS) {
      const cor = CARD_COLORS[id];
      const botao = el('button', {
        class: 'settings__swatch',
        type: 'button',
        role: 'radio',
        title: cor.label,
        'aria-label': cor.label,
        'aria-checked': String(atual.accentId === id),
      });
      botao.style.setProperty('--swatch', cor.base);
      botao.addEventListener('click', () => {
        atual.accentId = id;
        for (const outro of cores.children) outro.setAttribute('aria-checked', String(outro === botao));
        mudou();
      });
      cores.append(botao);
    }

    erroGeral = el('p', { class: 'settings__error', role: 'alert' });
    erroGeral.hidden = true;

    // 0.8.5: cada campo com a sua permissão.
    nome.disabled = !p('editar-nome');
    descricao.disabled = !p('editar-descricao');
    if (!p('editar-cor')) for (const b of cores.querySelectorAll('button')) b.disabled = true;
    const fotoCampo = imagem('grupo');
    const bannerCampo = imagem('banner');
    fotoCampo.classList.toggle('gs-travado', !p('editar-foto'));
    bannerCampo.classList.toggle('gs-travado', !p('editar-banner'));

    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Visão geral']),
        el('p', { class: 'settings__subtitle' }, ['Como o servidor aparece para quem está nele.']),
      ]),
      el('div', { class: 'settings__field' }, [
        el('span', { class: 'settings__label' }, ['Imagens do servidor']),
        el('div', { class: 'settings__images group-settings__images' }, [fotoCampo, bannerCampo]),
        el('p', { class: 'settings__help' }, ['A foto aparece na aba do servidor; o banner, em cima dos canais e na página do servidor.']),
      ]),
      el('div', { class: 'settings__field' }, [
        el('label', { class: 'settings__label', for: 'grupo-nome' }, ['Nome do servidor']),
        nome,
        avisoNome,
      ]),
      el('div', { class: 'settings__field' }, [
        el('label', { class: 'settings__label', for: 'grupo-descricao' }, ['Descrição']),
        descricao,
        el('p', { class: 'settings__help' }, [`Até ${MAX_GROUP_DESCRIPTION} caracteres. `, contador]),
      ]),
      el('div', { class: 'settings__field' }, [
        el('span', { class: 'settings__label' }, ['Cor do servidor']),
        cores,
        el('p', { class: 'settings__help' }, ['Fundo da aba quando o servidor não tem foto, e a capa quando não tem banner.']),
      ]),
      erroGeral,
    ];
  }

  function boasVindas(): HTMLElement[] {
    const contador = el('span', { class: 'settings__count' });
    const texto = el('textarea', {
      id: 'grupo-boas-vindas',
      class: 'settings__input settings__textarea',
      maxlength: MAX_WELCOME,
      rows: 3,
      placeholder: 'Ex.: Leia o #anúncios. Partida toda sexta às 20h na Sala Principal.',
    });
    texto.value = atual.welcome;
    texto.disabled = !p('editar-boas-vindas');
    const contar = (): void => {
      contador.textContent = `${texto.value.length}/${MAX_WELCOME}`;
    };
    contar();
    texto.addEventListener('input', () => {
      atual.welcome = texto.value;
      contar();
      mudou();
    });
    erroGeral = el('p', { class: 'settings__error', role: 'alert' });
    erroGeral.hidden = true;
    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Entrada']),
        el('p', { class: 'settings__subtitle' }, ['O que a pessoa vê quando chega no servidor.']),
      ]),
      el('div', { class: 'settings__field' }, [
        el('label', { class: 'settings__label', for: 'grupo-boas-vindas' }, ['Texto de boas-vindas']),
        texto,
        el('p', { class: 'settings__help' }, [`Até ${MAX_WELCOME} caracteres. Deixe vazio para não mostrar nada. `, contador]),
      ]),
      cargosSecao.entrada(),
      erroGeral,
    ];
  }

  function desenhar(): void {
    erroGeral = null;
    partes.forEach((parte, i) => {
      const aberta_ = parte.secoes.some(([id]) => id === secao);
      botoesDasPartes[i]!.classList.toggle('is-active', aberta_);
      if (aberta_) botoesDasPartes[i]!.setAttribute('aria-current', 'page');
      else botoesDasPartes[i]!.removeAttribute('aria-current');
    });
    const largo = secao === 'cargos' || secao === 'membros' || secao === 'registro' || secao === 'banidos' || secao === 'comandos' || secao === 'insignias';
    dialog.classList.toggle('settings--com-previa', secao === 'visao');
    dialog.classList.toggle('group-settings--larga', largo);
    const rolagem = conteudo.scrollTop;
    if (!carregado) {
      conteudo.replaceChildren(el('p', { class: 'settings__help' }, ['Carregando o servidor…']));
    } else if (largo) {
      // Quem está digitando continua no mesmo campo quando a tela redesenha.
      const ativo = document.activeElement;
      const foco = (ativo instanceof HTMLInputElement || ativo instanceof HTMLTextAreaElement) && conteudo.contains(ativo) ? ativo : null;
      const idDoFoco = foco?.id ?? '';
      const posicao = foco?.selectionStart ?? null;
      erroGeral = el('p', { class: 'settings__error', role: 'alert' });
      erroGeral.hidden = true;
      if (secao === 'insignias') {
        secaoInsignias ??= criarSecaoDeInsignias({ grupo: group, canais: options.channels, pode: p });
        conteudo.replaceChildren(...abas(), secaoInsignias.raiz);
        return;
      }
      const pecas =
        secao === 'cargos'
          ? cargosSecao.cargos()
          : secao === 'membros'
            ? cargosSecao.membros()
            : secao === 'registro'
              ? cargosSecao.registro()
              : secao === 'comandos'
                ? cargosSecao.comandos()
                : cargosSecao.banidos();
      conteudo.replaceChildren(...abas(), ...pecas, erroGeral);
      conteudo.scrollTop = rolagem;
      if (idDoFoco !== '') {
        const de = document.getElementById(idDoFoco);
        if (de instanceof HTMLInputElement || de instanceof HTMLTextAreaElement) {
          de.focus();
          if (posicao !== null) de.setSelectionRange(posicao, posicao);
        }
      }
    } else if (secao === 'visao') {
      conteudo.replaceChildren(...abas(), ...visaoGeral());
    } else if (secao === 'boas') {
      // Os cargos chegam pelo banco: quem está digitando as boas-vindas continua no lugar.
      const campo = document.activeElement instanceof HTMLTextAreaElement && conteudo.contains(document.activeElement) ? document.activeElement : null;
      const cursor = campo?.selectionStart ?? null;
      conteudo.replaceChildren(...abas(), ...boasVindas());
      conteudo.scrollTop = rolagem;
      if (cursor !== null) {
        const novo = conteudo.querySelector('textarea');
        novo?.focus();
        novo?.setSelectionRange(cursor, cursor);
      }
    } else {
      const regrasDaCategoria = group.permsCategorias ?? {};
      // A lista redesenha quando o banco muda: quem estava na alça (teclado) continua nela.
      const focoAntes = conteudo.contains(document.activeElement) ? (document.activeElement as HTMLElement).id : '';
      conteudo.replaceChildren(
        ...abas(),
        ...renderChannelsEditor({
          draft: canaisAgora,
          pode: {
            criar: p('criar-canais'),
            editar: p('editar-canais'),
            ordem: p('ordenar-canais') || p('editar-canais'),
            categorias: p('gerenciar-categorias'),
            permissoes: p('permissoes-canais'),
          },
          ...(options.acoesDosCanais === undefined ? {} : { acoes: options.acoesDosCanais }),
          privado: (c) => {
            const voz = c.kind === 'voice';
            const proprias = Object.keys(c.permissoes ?? {}).length > 0;
            return lerPrivado(proprias ? c.permissoes : c.categoryId === undefined ? undefined : regrasDaCategoria[c.categoryId], voz).privado;
          },
          aoReordenar: (novo) => void reordenarCanais(novo),
        }),
      );
      conteudo.scrollTop = rolagem;
      if (focoAntes !== '') document.getElementById(focoAntes)?.focus();
    }
    desenharPrevia();
    atualizarBarra();
  }

  function mostrarErro(texto: string | null): void {
    if (erroGeral === null) return;
    erroGeral.hidden = texto === null;
    erroGeral.textContent = texto ?? '';
  }

  async function salvarGrupo(): Promise<void> {
    if (salvando) return;
    const problema =
      groupNameProblem(atual.name) ??
      groupDescriptionProblem(atual.description) ??
      welcomeProblem(atual.welcome) ??
      null;
    if (problema !== null) {
      mostrarErro(problema);
      return;
    }
    salvando = true;
    atualizarBarra();
    mostrarErro(null);
    try {
      const cargosSujos = cargosSecao.sujo();
      const servidorSujo = !iguais(atual, salvo);
      if (cargosSujos) await cargosSecao.salvar();
      if (servidorSujo) await saveGroupProfile(group.id, atual, atual.banner !== salvo.banner);
      salvo = { ...atual, name: atual.name.trim(), description: atual.description.trim(), welcome: atual.welcome.trim() };
      atual = { ...salvo };
      nomeNoMenu.textContent = salvo.name;
      showToast(cargosSujos && !servidorSujo ? 'Cargo salvo.' : cargosSujos ? 'Alterações salvas.' : 'Servidor salvo.');
      salvando = false;
      desenhar();
    } catch (error) {
      salvando = false;
      mostrarErro(textoDoErro(error, 'Não deu para salvar.'));
      atualizarBarra();
    }
  }

  /** 1.0: arrastou um canal (ou mudou a ordem das categorias): grava na hora. */
  async function reordenarCanais(novo: ChannelsDraft): Promise<void> {
    const antes = canaisAgora;
    const porId = new Map(antes.channels.map((c) => [c.id, c]));
    const categoriasMudaram = JSON.stringify(novo.categories.map((c) => c.id)) !== JSON.stringify(antes.categories.map((c) => c.id));
    const mudados = novo.channels
      .filter((c) => {
        const velho = porId.get(c.id);
        return velho === undefined || (velho.categoryId ?? '') !== (c.categoryId ?? '') || velho.position !== c.position;
      })
      .map((c) => ({ id: c.id, name: c.name, emoji: c.emoji ?? '', categoryId: c.categoryId ?? '', position: c.position }));
    if (!categoriasMudaram && mudados.length === 0) {
      desenhar();
      return;
    }
    canaisAgora = novo;
    desenhar();
    try {
      await saveChannelLayout(group.id, novo.categories, categoriasMudaram, mudados);
      recalcularDepois(group.id);
    } catch (error) {
      canaisAgora = antes;
      if (secao === 'canais') desenhar();
      showToast(textoDoErro(error, 'Não deu para mudar a ordem.'));
    }
  }

  // Os canais ao vivo (criou, editou ou apagou pela janela própria, ou outra pessoa mexeu).
  const pararCanais = options.ouvirCanais?.((canais, categorias) => {
    const novo = normalizeDraft({ categories: categorias, channels: canais.map((c) => ({ ...c })) });
    if (JSON.stringify(novo) === JSON.stringify(canaisAgora)) return;
    canaisAgora = novo;
    // Arrastando agora: não redesenha embaixo do dedo (o "soltar" já lê a ordem).
    if (secao === 'canais' && aberta === dialog && conteudo.querySelector('.gcl[data-arrastando]') === null) desenhar();
  });

  /* --- abrir e fechar (igual às Configurações pessoais) --------------------- */

  function piscarBarra(): void {
    atualizarBarra();
    barra.classList.remove('settings__bar--pisca');
    void barra.offsetWidth;
    barra.classList.add('settings__bar--pisca');
  }

  function fechar(): void {
    if (!barra.hidden) {
      piscarBarra();
      return;
    }
    dialog.close();
  }

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    fechar();
  });
  // O Esc é nosso (ver o comentário em settings.ts: o Chrome engole Esc
  // depois de diálogos abertos sem clique, como o ajustador).
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const abertos = document.querySelectorAll('dialog[open]');
    if (abertos[abertos.length - 1] !== dialog) return;
    event.preventDefault();
    fechar();
  };
  document.addEventListener('keydown', onKey);
  dialog.addEventListener('close', () => {
    pararCanais?.();
    cargosSecao.parar();
    secaoInsignias?.parar();
    fecharEscolhaDeCargos();
    document.removeEventListener('keydown', onKey);
    dialog.remove();
    aberta = null;
  });

  document.body.append(dialog);
  dialog.showModal();
  desenhar();

  void loadGroupBanner(group.id)
    .catch(() => undefined)
    .then((banner) => {
      if (aberta !== dialog) return;
      salvo = { ...salvo, banner: banner ?? '' };
      atual = { ...salvo };
      carregado = true;
      desenhar();
    });
}
