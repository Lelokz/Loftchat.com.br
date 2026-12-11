import { ESTE, versaoNoLoft } from '../../lib/versao';
import { renderPainelDoCriador } from '../criador/painel';
import { renderReportarBug } from '../reportar-bug/reportar-bug';
import type { SecaoDeBug } from '../reportar-bug/reportar-bug';
import './settings.css';

import { sendPasswordResetEmail } from 'firebase/auth';
import { deleteField, doc } from 'firebase/firestore';
import { setDoc, updateDoc } from '../../lib/escrita';
import { apagarMeusVistos, aoMudarPrivacidadeDoVisto, mostrandoVisto } from '../../lib/vistos';
import type { User } from 'firebase/auth';

import { auth, db } from '../../lib/firebase';
import { avatarEl, el, iconEl } from '../../lib/dom';
import { bugIcon, controllerIcon, medalIcon, sparkleIcon, arrowLeftIcon, bellIcon, closeIcon, faceIcon, logoIcon, logoutIcon, micIcon, paletteIcon, peopleIcon, shieldIcon, balaoIcon, monitorIcon, raioIcon, tecladoIcon } from '../../lib/icons';
import { renderSistemaSection } from './sistema-section';
import { renderDesempenhoSection } from './desempenho-section';
import { renderMensagensSection } from './mensagens-section';
import { renderAtalhosSection, temAtalhos } from './atalhos-section';
import { renderInsigniasSection } from './insignias-section';
import type { SecaoDeInsignias } from './insignias-section';
import { openConfirmDialog } from '../modal/dialogs';
import { renderNotificacoesSection } from './notificacoes-section';
import { blocoDosItens } from './itens-do-perfil';
import type { ItensDoPerfil } from './itens-do-perfil';
import { dadosDoPrivado } from '../inicio/dados';
import { renderJogosSection } from './jogos-section';
import { blocoJogandoAgora, blocosDosJogos } from '../jogos/jogos-ui';
import { jogandoDe } from '../../lib/jogando';
import type { JogosDoPerfil } from '../../lib/jogos-perfil';
import { renderVoiceSection } from './voice-section';
import { renderSobreSection } from './sobre-section';
import type { SobreSection } from './sobre-section';
import type { VoiceSection } from './voice-section';
import { MAX_FOLDER_NAME, MAX_FOLDERS, MAX_GROUP_LABEL, saveAppearance, saveFolders, saveGroupLabels, saveTabPrefs } from '../../lib/private-prefs';
import { accountAppearance, previewAppearance, sameAppearance, setAccountAppearance } from '../../lib/appearance';
import { renderAppearanceSection } from './appearance-section';
import type { FundoDoChat } from './appearance-section';
import { CHAVE_GERAL, loadChatBackgrounds, saveChatBackground, sameBackground } from '../../lib/chat-background';
import type { ChatBackground } from '../../lib/chat-background';
import type { GroupFolder, TabMode } from '../../lib/private-prefs';
import { enableDragSort } from '../../lib/drag-sort';
import { grupoAvatar } from '../group-bar/group-bar';
import {
  CARD_COLOR_IDS,
  CARD_COLORS,
  cardColorId,
  NAME_COLOR_IDS,
  NAME_COLOR_LABELS,
  NAME_FONT_IDS,
  NAME_FONTS,
  applyNameFont,
  nameColorId,
  nameFontId,
} from '../../lib/person-theme';
import type { CardColorId, NameColorId, NameFontId } from '../../lib/person-theme';
import { bioProblem, displayNameProblem, extrasProblem, loadProfileArt, saveProfile } from '../../lib/profile';
import {
  activeStatus,
  linkProblem,
  MAX_LINKS,
  MAX_STATUS_TEXT,
  normalizeLink,
  STATUS_DURATIONS,
  STATUS_EMOJIS,
  statusUntil,
  untilLabel,
} from '../../lib/profile-extras';
import type { CustomStatus, StatusDurationId } from '../../lib/profile-extras';
import type { ProfileArt } from '../../lib/profile';
import type { ImageKind } from '../../lib/images';
import { renderImageField } from './image-field';
import {
  claimUsername,
  publicProfile,
  usernameFree,
  usernameProblem,
  UsernameTakenError,
} from '../../lib/friends';
import { initials } from '../../lib/format';
import { MAX_BIO, MAX_DISPLAY_NAME, MAX_USERNAME_CHANGES } from '../../types/models';
import type { Group, UserProfile } from '../../types/models';
import { renderPersonCard } from '../person-card/person-card';
import { showToast } from '../toast/toast';
import { textoDoErro } from '../../lib/firestore-errors';

export interface SettingsOptions {
  user: User;
  onSignOut: () => void;
  /** Depois de salvar: o app atualiza o meu cartão na barra de cima. */
  onSaved: (perfil: {
    displayName: string;
    initials: string;
    username: string | undefined;
    photo: string | undefined;
  }) => void;
  /** Etapa 3d: meus grupos e como eu chamo cada um (apelido, '' = só o ícone). */
  groups: Group[];
  groupLabels: Map<string, string>;
  /** Etapa 4a: o jeito das abas (a ordem é a de `groups`, já na minha ordem). */
  tabMode: TabMode;
  /** Etapa 4b: minhas pastas de grupos. */
  folders: GroupFolder[];
  /** Abrir direto numa seção (o menu do grupo abre em "Grupos"). */
  section?: Secao;
  /** 0.16.5: os amigos que também querem um jogo (o "Quero jogar" deles). */
  amigosQueQuerem?: (jogoId: string) => string[];
  /** Etapa 5c: veio de "Fundo deste canal" — a Aparência já abre apontando para ele. */
  fundoCanal?: { id: string; label: string };
  /** 0.12.5: sou o criador do Loftchat → aparece a seção Criador. */
  criador?: boolean;
  /** 0.20: "Ver mais na Loja" (Itens do perfil) fecha aqui e abre a Loja. */
  abrirLoja?: () => void;
}

export type Secao = 'criador' | 'perfil' | 'jogos' | 'insignias' | 'conta' | 'grupos' | 'aparencia' | 'voz' | 'notificacoes' | 'mensagens' | 'atalhos' | 'desempenho' | 'sistema' | 'bug' | 'sobre';

/** Os valores editáveis do Perfil — o "antes" e o "agora" da barra de salvar. */
interface Rascunho {
  displayName: string;
  username: string;
  bio: string;
  accentId: CardColorId;
  fontId: NameFontId;
  nameColor: NameColorId;
  /** Status (etapa 2d). '' nos dois = sem status. */
  statusEmoji: string;
  statusText: string;
  /** Por quanto tempo; 'manter' = o prazo que já está salvo (`statusUntil`). */
  statusDuracao: StatusDurationId | 'manter';
  statusUntil: number;
  /** Os links como a pessoa escreveu (normalizados só na hora de salvar). */
  links: string[];
  /** Imagens (data URL); '' = sem imagem. */
  photo: string;
  banner: string;
  cardBg: string;
}

function rascunhoDe(perfil: UserProfile | null, art: ProfileArt, user: User): Rascunho {
  // Status vencido = sem status (ele some sozinho, mesmo ainda no banco).
  const status = activeStatus(perfil?.customStatus);
  const links = [...(perfil?.links ?? [])];
  while (links.length < MAX_LINKS) links.push('');
  return {
    displayName: perfil?.displayName ?? user.displayName ?? '',
    username: perfil?.username ?? '',
    bio: perfil?.bio ?? '',
    accentId: cardColorId(perfil?.accentId),
    fontId: nameFontId(perfil?.fontId),
    nameColor: nameColorId(perfil?.nameColor),
    statusEmoji: status?.emoji ?? '',
    statusText: status?.text ?? '',
    statusDuracao: status === undefined ? 'hoje' : status.until === 0 ? 'nunca' : 'manter',
    statusUntil: status?.until ?? 0,
    links,
    photo: perfil?.photo ?? '',
    banner: art.banner ?? '',
    cardBg: art.cardBg ?? '',
  };
}

/** Qual campo do rascunho guarda cada imagem. */
const CAMPO_DA_IMAGEM = { foto: 'photo', banner: 'banner', fundo: 'cardBg' } as const;

function semStatus(r: Rascunho): boolean {
  return r.statusEmoji === '' && r.statusText.trim() === '';
}

/** O status do rascunho no formato do banco (o prazo é contado a partir de agora). */
function statusDoRascunho(r: Rascunho): CustomStatus | null {
  if (semStatus(r)) return null;
  const until = r.statusDuracao === 'manter' ? r.statusUntil : statusUntil(r.statusDuracao);
  return { emoji: r.statusEmoji, text: r.statusText.trim(), until };
}

function linksDoRascunho(r: Rascunho): string[] {
  return r.links.map(normalizeLink).filter((l) => l !== '');
}

function iguais(a: Rascunho, b: Rascunho): boolean {
  return (
    a.nameColor === b.nameColor &&
    a.statusEmoji === b.statusEmoji &&
    a.statusText.trim() === b.statusText.trim() &&
    (semStatus(a) || a.statusDuracao === b.statusDuracao) &&
    linksDoRascunho(a).join(' ') === linksDoRascunho(b).join(' ') &&
    a.displayName.trim() === b.displayName.trim() &&
    a.username === b.username &&
    a.bio.trim() === b.bio.trim() &&
    a.accentId === b.accentId &&
    a.fontId === b.fontId &&
    a.photo === b.photo &&
    a.banner === b.banner &&
    a.cardBg === b.cardBg
  );
}

/** Cópia do rascunho (a lista de links não pode ser a mesma nos dois). */
function copia(r: Rascunho): Rascunho {
  return { ...r, links: [...r.links] };
}

let aberta: HTMLDialogElement | null = null;

/**
 * CONFIGURAÇÕES EM TELA INTEIRA (proposta A, etapa 2).
 *
 * Um <dialog> por cima do app: a chamada de voz, a transmissão e as
 * conversas continuam vivas por baixo — fechar volta exatamente para onde
 * estava. Esc fecha.
 *
 * Seções que ainda não existem NÃO aparecem no menu: cada uma entra quando
 * fizer alguma coisa de verdade (Voz e áudio, Atalhos... nas
 * próximas etapas). Nada de botão que não faz nada.
 *
 * Fechar com alteração não salva NÃO abre pergunta: a barra de salvar pisca
 * e a tela fica — como no Discord, sem pop-up.
 */
export function openSettings(options: SettingsOptions): void {
  if (aberta !== null) return;
  const { user, onSignOut, onSaved } = options;
  /* Rótulos dos grupos (etapa 3d): ausente = nome do grupo; '' = só o ícone. */
  let rotulosSalvos = new Map(options.groupLabels);
  let rotulosAtual = new Map(rotulosSalvos);
  const rotulosMudaram = (): boolean =>
    rotulosAtual.size !== rotulosSalvos.size ||
    [...rotulosAtual].some(([id, v]) => rotulosSalvos.get(id)?.trim() !== v.trim());
  /* Jeito e ordem das abas (etapa 4a). */
  let modoSalvo: TabMode = options.tabMode;
  let modoAtual: TabMode = modoSalvo;
  let ordemSalva = options.groups.map((g) => g.id);
  let ordemAtual = [...ordemSalva];
  const abasMudaram = (): boolean => modoAtual !== modoSalvo || ordemAtual.join() !== ordemSalva.join();
  /* Pastas (etapa 4b). */
  const copiaPastas = (ps: GroupFolder[]): GroupFolder[] => ps.map((p) => ({ ...p, groupIds: [...p.groupIds] }));
  let pastasSalvas = copiaPastas(options.folders);
  let pastasAtual = copiaPastas(pastasSalvas);
  const limparPasta = (p: GroupFolder): unknown => [p.id, p.name.trim(), p.color, [...p.groupIds].sort()];
  const pastasMudaram = (): boolean =>
    JSON.stringify(pastasAtual.map(limparPasta)) !== JSON.stringify(pastasSalvas.map(limparPasta));
  /* Aparência (etapa 5): `aparenciaAtual` está em PRÉVIA no app inteiro até salvar ou desfazer. */
  let aparenciaSalva = accountAppearance();
  let aparenciaAtual = { ...aparenciaSalva };
  const aparenciaMudou = (): boolean => !sameAppearance(aparenciaAtual, aparenciaSalva);
  /* Fundos do chat (etapa 5c): lidos ao abrir; rascunho até salvar. */
  const copiaFundos = (m: Map<string, ChatBackground>): Map<string, ChatBackground> =>
    new Map([...m].map(([k, f]) => [k, { ...f }]));
  let fundosSalvos = new Map<string, ChatBackground>();
  const fundo: FundoDoChat = {
    carregado: false,
    fundos: new Map(),
    alvos: [
      { chave: CHAVE_GERAL, rotulo: 'Todos os chats', nome: '' },
      ...(options.fundoCanal === undefined
        ? []
        : [{ chave: options.fundoCanal.id, rotulo: `Só ${options.fundoCanal.label}`, nome: options.fundoCanal.label }]),
    ],
    alvo: options.fundoCanal?.id ?? CHAVE_GERAL,
    originais: new Map(),
    onChange: () => atualizarBarra(),
  };
  const fundosMudados = (): string[] =>
    [...new Set([...fundosSalvos.keys(), ...fundo.fundos.keys()])].filter(
      (k) => !sameBackground(fundosSalvos.get(k), fundo.fundos.get(k)),
    );

  const dialog = el('dialog', { class: 'settings', 'aria-label': 'Configurações' });
  aberta = dialog;

  let salvo: Rascunho = rascunhoDe(null, {}, user);
  let atual: Rascunho = copia(salvo);
  let trocasFeitas = 0;
  let carregado = false;
  /** 0.16.0: o aniversário ('MM-DD' ou ''), salvo na hora em que muda. */
  let aniversarioSalvo = '';
  let salvando = false;

  /* --- menu da esquerda --------------------------------------------------- */

  const botoesDoMenu = new Map<Secao, HTMLButtonElement>();
  function itemDoMenu(secao: Secao, rotulo: string, icone: string): HTMLElement {
    const botao = el('button', { class: 'settings__nav-item', type: 'button' }, [
      iconEl(icone),
      el('span', {}, [rotulo]),
    ]);
    botao.addEventListener('click', () => mostrar(secao));
    botoesDoMenu.set(secao, botao);
    return botao;
  }

  const sair = el('button', { class: 'settings__nav-item settings__signout', type: 'button' }, [
    iconEl(logoutIcon(18)),
    el('span', {}, ['Sair da conta']),
  ]);
  // 0.14.0: sair só por aqui, e com confirmação (ideia do Arthur).
  sair.addEventListener('click', () => {
    openConfirmDialog({
      title: 'Sair da conta?',
      description: 'Você vai precisar do e-mail e da senha para entrar de novo neste aparelho.',
      confirmLabel: 'Sair',
      busyLabel: 'Saindo…',
      failureMessage: 'Não deu para sair agora.',
      onConfirm: async (ctrl) => {
        ctrl.close();
        fechar(true);
        onSignOut();
      },
    });
  });

  // Qual versão está rodando (os detalhes ficam em Sobre o Loftchat).
  const versao = el('span', { class: 'settings__versao' }, [`Loftchat ${versaoNoLoft(ESTE)}`]);

  const menu = el('nav', { class: 'settings__nav', 'aria-label': 'Seções das configurações' }, [
    el('span', { class: 'settings__brand' }, [
      el('span', { class: 'settings__mark' }, [iconEl(logoIcon(22))]),
      el('span', {}, ['Loft', el('b', {}, ['chat'])]),
    ]),
    // 08/12: por categoria (reporte do Léo). Personalização = a sua cara; Loftchat = como o app funciona.
    el('span', { class: 'settings__nav-label' }, ['Personalização']),
    itemDoMenu('perfil', 'Perfil', faceIcon(18)),
    itemDoMenu('aparencia', 'Aparência', paletteIcon(18)),
    itemDoMenu('insignias', 'Insígnias', medalIcon(18)),
    itemDoMenu('jogos', 'Jogos', controllerIcon(18)),
    itemDoMenu('grupos', 'Servidores', peopleIcon(18)),
    el('span', { class: 'settings__nav-label' }, ['Loftchat']),
    itemDoMenu('conta', 'Conta e segurança', shieldIcon(18)),
    itemDoMenu('notificacoes', 'Notificações', bellIcon(18)),
    itemDoMenu('voz', 'Voz e vídeo', micIcon(18)),
    // 1.0 (fotos "Abas (2)"): "Janela e bandeja" virou parte de Sistema.
    itemDoMenu('mensagens', 'Mensagens', balaoIcon(18)),
    // Atalhos só no programa do PC.
    temAtalhos() && itemDoMenu('atalhos', 'Atalhos', tecladoIcon(18)),
    itemDoMenu('desempenho', 'Desempenho', raioIcon(18)),
    itemDoMenu('sistema', 'Sistema', monitorIcon(18)),
    // 0.12.5: só na conta do criador (quem barra de verdade é o carteiro).
    options.criador === true && itemDoMenu('criador', 'Criador', sparkleIcon(18)),
    el('span', { class: 'settings__nav-label' }, ['Ajuda']),
    // 0.13.0: Reportar bug.
    itemDoMenu('bug', 'Reportar bug', bugIcon(18)),
    itemDoMenu('sobre', 'Sobre o Loftchat', logoIcon(18)),
    el('span', { class: 'settings__nav-spacer' }),
    versao,
    sair,
  ]);

  /* --- conteúdo ----------------------------------------------------------- */

  const conteudo = el('div', { class: 'settings__content' });
  const previa = el('aside', { class: 'settings__preview', 'aria-label': 'Prévia do seu cartão' });

  const fecharBotao = el('button', { class: 'settings__close icon-button', type: 'button', title: 'Fechar (Esc)' }, [
    iconEl(closeIcon(18)),
    el('span', { class: 'sr-only' }, ['Fechar configurações']),
  ]);
  fecharBotao.addEventListener('click', () => fechar());

  const voltar = el('button', { class: 'settings__back icon-button', type: 'button', title: 'Voltar' }, [
    iconEl(arrowLeftIcon(18)),
    el('span', { class: 'sr-only' }, ['Voltar para as seções']),
  ]);
  voltar.addEventListener('click', () => dialog.classList.remove('settings--secao-aberta'));

  /* --- barra de salvar ---------------------------------------------------- */

  const barraTexto = el('span', { class: 'settings__bar-text' }, ['Você tem alterações que não foram salvas.']);
  const desfazer = el('button', { class: 'settings__bar-undo', type: 'button' }, ['Desfazer']);
  const salvar = el('button', { class: 'settings__bar-save', type: 'button' }, ['Salvar']);
  const barra = el('div', { class: 'settings__bar', role: 'region', 'aria-label': 'Alterações não salvas' }, [
    barraTexto,
    el('span', { class: 'settings__bar-actions' }, [desfazer, salvar]),
  ]);
  barra.hidden = true;

  desfazer.addEventListener('click', () => {
    atual = copia(salvo);
    rotulosAtual = new Map(rotulosSalvos);
    modoAtual = modoSalvo;
    ordemAtual = [...ordemSalva];
    pastasAtual = copiaPastas(pastasSalvas);
    aparenciaAtual = { ...aparenciaSalva };
    previewAppearance(null);
    fundo.fundos = copiaFundos(fundosSalvos);
    mostrar(secaoAtual);
  });
  salvar.addEventListener('click', () => void salvarPerfil());

  dialog.append(
    menu,
    el('main', { class: 'settings__main' }, [voltar, conteudo, barra]),
    previa,
    fecharBotao,
  );

  /* --- seção Perfil ------------------------------------------------------- */

  let erroDoArroba: string | null = null;
  let checagem = 0;
  let avisoArroba: HTMLElement | null = null;
  let erroGeral: HTMLElement | null = null;

  function atualizarBarra(): void {
    const sujo =
      (carregado && !iguais(atual, salvo)) || rotulosMudaram() || abasMudaram() || pastasMudaram() || aparenciaMudou() || fundosMudados().length > 0;
    barra.hidden = !sujo;
    salvar.disabled = salvando || erroDoArroba !== null;
    desfazer.disabled = salvando;
    salvar.textContent = salvando ? 'Salvando…' : 'Salvar';
  }

  /** 0.12.0: os jogos (Configurações → Jogos) também aparecem na prévia. */
  let jogosDaPrevia: JogosDoPerfil | undefined;

  function desenharPrevia(): void {
    if (secaoAtual !== 'perfil' && secaoAtual !== 'jogos') return; // a da Aparência é outra
    const rolagem = previa.querySelector('.person-card')?.scrollTop ?? 0;
    const nome = atual.displayName.trim() === '' ? 'Seu nome' : atual.displayName.trim();
    previa.replaceChildren(
      el('span', { class: 'settings__preview-label' }, ['Prévia do seu cartão']),
      renderPersonCard({
        displayName: nome,
        initials: initials(nome),
        username: atual.username,
        bio: atual.bio,
        accentId: atual.accentId,
        fontId: atual.fontId,
        photo: atual.photo,
        banner: atual.banner,
        cardBg: atual.cardBg,
        // 0.20: a moldura, a aura, os adesivos… que estão em uso (Itens do perfil).
        visual: dadosDoPrivado.visual(),
        customStatus: statusDoRascunho(atual) ?? undefined,
        links: linksDoRascunho(atual).filter((l) => linkProblem(l) === null),
      }, [
        ...(() => {
          const jogo = jogandoDe(user.uid);
          return jogo === null ? [] : [blocoJogandoAgora(jogo)];
        })(),
        ...blocosDosJogos(jogosDaPrevia, false),
      ]),
      el('span', { class: 'settings__preview-label' }, ['Nas mensagens']),
      previaMensagem(nome),
    );
    previa.querySelector('.person-card')!.scrollTop = rolagem;
  }

  /** Uma mensagem de mentira, com o nome na cor escolhida. */
  function previaMensagem(nome: string): HTMLElement {
    const autor = el('span', { class: 'settings__msg-name' }, [nome]);
    if (atual.nameColor !== 'padrao') autor.style.color = `var(--nome-${atual.nameColor})`;
    return el('div', { class: 'settings__msg', 'aria-hidden': 'true' }, [
      avatarEl(initials(nome), 'sm', '', atual.photo === '' ? undefined : atual.photo),
      el('div', { class: 'settings__msg-bubble' }, [
        el('div', { class: 'settings__msg-meta' }, [autor, el('span', { class: 'settings__msg-time' }, ['agora'])]),
        el('p', { class: 'settings__msg-text' }, ['Bora jogar mais tarde?']),
      ]),
    ]);
  }

  /* --- imagens ------------------------------------------------------------ */

  /** Os arquivos originais escolhidos nesta visita (ver image-field.ts). */
  const originais = new Map<ImageKind, File>();

  function blocoDeImagem(kind: 'foto' | 'banner' | 'fundo'): HTMLElement {
    const campo = CAMPO_DA_IMAGEM[kind];
    return renderImageField({
      kind,
      value: atual[campo],
      initials: initials(atual.displayName.trim() || 'Seu nome'),
      originals: originais,
      onChange: (url) => {
        atual[campo] = url;
        mostrar('perfil');
      },
    });
  }

  function mudou(): void {
    desenharPrevia();
    atualizarBarra();
  }

  function campo(rotulo: string, id: string, controle: HTMLElement, ajuda?: HTMLElement): HTMLElement {
    return el('div', { class: 'settings__field' }, [
      el('label', { class: 'settings__label', for: id }, [rotulo]),
      controle,
      ajuda ?? false,
    ]);
  }

  async function conferirArroba(nome: string): Promise<void> {
    const minha = ++checagem;
    if (avisoArroba === null) return;
    if (nome === salvo.username) {
      erroDoArroba = null;
      avisoArroba.dataset['tom'] = '';
      avisoArroba.textContent = textoDasTrocas();
      atualizarBarra();
      return;
    }
    const problema = usernameProblem(nome);
    if (problema !== null) {
      erroDoArroba = problema;
      avisoArroba.dataset['tom'] = 'erro';
      avisoArroba.textContent = problema;
      atualizarBarra();
      return;
    }
    erroDoArroba = 'Conferindo…';
    avisoArroba.dataset['tom'] = '';
    avisoArroba.textContent = `Conferindo @${nome}…`;
    atualizarBarra();
    const livre = await usernameFree(nome).catch(() => true);
    if (minha !== checagem || avisoArroba === null) return;
    erroDoArroba = livre ? null : 'ocupado';
    avisoArroba.dataset['tom'] = livre ? 'ok' : 'erro';
    avisoArroba.textContent = livre
      ? `@${nome} está livre. ${textoDasTrocas(true)}`
      : `@${nome} já é de alguém. Escolha outro.`;
    atualizarBarra();
  }

  function trocasRestantes(): number {
    return Math.max(0, MAX_USERNAME_CHANGES - trocasFeitas);
  }

  function textoDasTrocas(trocando = false): string {
    const n = trocasRestantes();
    if (trocando) return `Salvar gasta 1 das ${n} trocas que sobram.`;
    if (n === 0) return 'É por ele que te adicionam. Você já usou todas as trocas.';
    return `É por ele que te adicionam. Você ainda pode trocar ${n === 1 ? '1 vez' : `${n} vezes`}.`;
  }

  /* 0.20: Itens do perfil — um só por janela (a seção redesenha, ele fica). */
  let itens: ItensDoPerfil | null = null;
  function itensDoPerfil(): ItensDoPerfil {
    if (itens === null) {
      const abrirLoja = options.abrirLoja;
      itens = blocoDosItens({
        uid: user.uid,
        eu: () => ({ uid: user.uid, initials: initials(atual.displayName.trim() || 'Seu nome'), photo: atual.photo || undefined, displayName: atual.displayName.trim() || 'Seu nome' }),
        aoMudar: () => desenharPrevia(),
        ...(abrirLoja === undefined
          ? {}
          : {
              abrirLoja: () => {
                fechar();
                if (!dialog.open) abrirLoja();
              },
            }),
      });
    }
    return itens;
  }

  function secaoPerfil(): HTMLElement[] {
    const nome = el('input', {
      id: 'settings-nome',
      class: 'settings__input',
      type: 'text',
      maxlength: MAX_DISPLAY_NAME,
      autocomplete: 'nickname',
    });
    nome.value = atual.displayName;
    nome.addEventListener('input', () => {
      atual.displayName = nome.value;
      mudou();
    });

    const arroba = el('input', {
      id: 'settings-arroba',
      class: 'settings__input settings__input--arroba',
      type: 'text',
      maxlength: 20,
      autocomplete: 'off',
      spellcheck: 'false',
      autocapitalize: 'none',
    });
    arroba.value = atual.username;
    const semTrocas = trocasRestantes() === 0 || salvo.username === '';
    arroba.disabled = semTrocas;
    avisoArroba = el('p', { class: 'settings__help', id: 'settings-arroba-aviso', 'aria-live': 'polite' }, [
      salvo.username === '' ? 'Você ainda não tem um nome de usuário.' : textoDasTrocas(),
    ]);
    arroba.setAttribute('aria-describedby', 'settings-arroba-aviso');
    arroba.addEventListener('input', () => {
      const limpo = arroba.value.toLowerCase().replace(/^@+/, '').replace(/\s/g, '');
      if (limpo !== arroba.value) arroba.value = limpo;
      atual.username = limpo;
      mudou();
      void conferirArroba(limpo);
    });

    const contador = el('span', { class: 'settings__count' });
    const bio = el('textarea', {
      id: 'settings-bio',
      class: 'settings__input settings__textarea',
      maxlength: MAX_BIO,
      rows: 3,
      placeholder: 'Conte um pouco sobre você.',
    });
    bio.value = atual.bio;
    const contar = (): void => {
      contador.textContent = `${bio.value.length}/${MAX_BIO}`;
    };
    contar();
    bio.addEventListener('input', () => {
      atual.bio = bio.value;
      contar();
      mudou();
    });

    const cores = el('div', { class: 'settings__swatches', role: 'radiogroup', 'aria-label': 'Cor do cartão' });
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

    const fontes = el('div', { class: 'settings__fonts', role: 'radiogroup', 'aria-label': 'Fonte do nome' });
    for (const id of NAME_FONT_IDS) {
      const rotulo = el('span', {}, [NAME_FONTS[id].label]);
      applyNameFont(rotulo, id);
      const botao = el(
        'button',
        { class: 'settings__font', type: 'button', role: 'radio', 'aria-checked': String(atual.fontId === id) },
        [rotulo],
      );
      botao.addEventListener('click', () => {
        atual.fontId = id;
        for (const outro of fontes.children) outro.setAttribute('aria-checked', String(outro === botao));
        mudou();
      });
      fontes.append(botao);
    }

    /* --- cor do nome nas mensagens (etapa 2d) --- */
    const coresDoNome = el('div', {
      class: 'settings__swatches',
      role: 'radiogroup',
      'aria-label': 'Cor do nome nas mensagens',
    });
    for (const id of NAME_COLOR_IDS) {
      const botao = el('button', {
        class: 'settings__swatch',
        type: 'button',
        role: 'radio',
        title: NAME_COLOR_LABELS[id],
        'aria-label': NAME_COLOR_LABELS[id],
        'aria-checked': String(atual.nameColor === id),
      });
      botao.style.setProperty('--swatch', id === 'padrao' ? 'var(--text-secondary)' : `var(--nome-${id})`);
      botao.addEventListener('click', () => {
        atual.nameColor = id;
        for (const outro of coresDoNome.children) outro.setAttribute('aria-checked', String(outro === botao));
        mudou();
      });
      coresDoNome.append(botao);
    }

    erroGeral = el('p', { class: 'settings__error', role: 'alert' });
    erroGeral.hidden = true;

    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Perfil']),
        el('p', { class: 'settings__subtitle' }, ['Como as pessoas te veem no Loftchat.']),
      ]),
      el('div', { class: 'settings__field' }, [
        el('span', { class: 'settings__label' }, ['Imagens do perfil']),
        el('div', { class: 'settings__images' }, [
          blocoDeImagem('foto'),
          blocoDeImagem('banner'),
          blocoDeImagem('fundo'),
        ]),
        el('p', { class: 'settings__help' }, ['Arraste e aproxime cada uma no formato em que ela aparece.']),
      ]),
      itensDoPerfil().element,
      el('div', { class: 'settings__row' }, [
        campo(
          'Nome de exibição',
          'settings-nome',
          nome,
          el('p', { class: 'settings__help' }, ['Aparece grande no seu cartão.']),
        ),
        campo(
          'Nome de usuário',
          'settings-arroba',
          el('div', { class: 'settings__arroba' }, [el('span', { 'aria-hidden': 'true' }, ['@']), arroba]),
          avisoArroba,
        ),
      ]),
      campo('Bio', 'settings-bio', bio, el('p', { class: 'settings__help' }, [`Até ${MAX_BIO} caracteres. `, contador])),
      blocoDoStatus(),
      blocoDoAniversario(),
      blocoDosLinks(),
      el('div', { class: 'settings__field' }, [el('span', { class: 'settings__label' }, ['Cor do cartão']), cores]),
      el('div', { class: 'settings__field' }, [el('span', { class: 'settings__label' }, ['Fonte do nome']), fontes]),
      el('div', { class: 'settings__field' }, [
        el('span', { class: 'settings__label' }, ['Cor do nome nas mensagens']),
        coresDoNome,
        el('p', { class: 'settings__help' }, ['É assim que os outros veem o seu nome quando você escreve.']),
      ]),
      erroGeral,
    ];
  }

  /* --- status (etapa 2d) ------------------------------------------------- */

  function blocoDoStatus(): HTMLElement {
    const emojiBotao = el('button', {
      class: 'settings__emoji-button',
      type: 'button',
      'aria-label': atual.statusEmoji === '' ? 'Escolher emoji do status' : `Emoji do status: ${atual.statusEmoji}. Trocar`,
      'aria-expanded': 'false',
      'aria-controls': 'settings-emojis',
    });
    if (atual.statusEmoji === '') emojiBotao.append(iconEl(faceIcon(20)));
    else emojiBotao.textContent = atual.statusEmoji;

    // A grade de emojis abre EMBAIXO, dentro da página — nada de janela por cima.
    const grade = el('div', { class: 'settings__emojis', id: 'settings-emojis', role: 'group', 'aria-label': 'Emojis' });
    grade.hidden = true;
    const escolher = (emoji: string): void => {
      atual.statusEmoji = emoji;
      mostrar('perfil');
      document.getElementById('settings-status')?.focus();
    };
    for (const emoji of STATUS_EMOJIS) {
      const b = el('button', { class: 'settings__emoji', type: 'button', 'aria-pressed': String(atual.statusEmoji === emoji) }, [
        emoji,
      ]);
      b.addEventListener('click', () => escolher(emoji));
      grade.append(b);
    }
    if (atual.statusEmoji !== '') {
      const sem = el('button', { class: 'settings__link settings__emojis-none', type: 'button' }, ['Sem emoji']);
      sem.addEventListener('click', () => escolher(''));
      grade.append(sem);
    }
    emojiBotao.addEventListener('click', () => {
      grade.hidden = !grade.hidden;
      emojiBotao.setAttribute('aria-expanded', String(!grade.hidden));
      if (!grade.hidden) grade.querySelector<HTMLButtonElement>('button')?.focus();
    });

    const texto = el('input', {
      id: 'settings-status',
      class: 'settings__input',
      type: 'text',
      maxlength: MAX_STATUS_TEXT,
      placeholder: 'O que você está fazendo?',
      autocomplete: 'off',
    });
    texto.value = atual.statusText;

    const prazo = el('select', { class: 'settings__input settings__select', 'aria-label': 'Limpar o status depois de' });
    if (atual.statusDuracao === 'manter' || salvo.statusDuracao === 'manter') {
      prazo.append(el('option', { value: 'manter' }, [`Manter (${untilLabel(salvo.statusUntil)})`]));
    }
    for (const { id, label } of STATUS_DURATIONS) prazo.append(el('option', { value: id }, [label]));
    prazo.value = atual.statusDuracao;
    prazo.addEventListener('change', () => {
      atual.statusDuracao = prazo.value as Rascunho['statusDuracao'];
      mudou();
    });

    const limpar = el('button', { class: 'settings__link', type: 'button' }, ['Limpar status']);
    limpar.hidden = semStatus(atual);
    limpar.addEventListener('click', () => {
      atual.statusEmoji = '';
      atual.statusText = '';
      mostrar('perfil');
    });
    texto.addEventListener('input', () => {
      atual.statusText = texto.value;
      limpar.hidden = semStatus(atual);
      mudou();
    });

    return el('div', { class: 'settings__field' }, [
      el('label', { class: 'settings__label', for: 'settings-status' }, ['Status']),
      el('div', { class: 'settings__status' }, [emojiBotao, texto, prazo]),
      grade,
      el('p', { class: 'settings__help' }, [
        'Aparece no seu cartão e na lista de membros. Some sozinho no prazo escolhido. ',
        limpar,
      ]),
    ]);
  }

  /* --- links (etapa 2d) -------------------------------------------------- */

  /**
   * 0.16.0 ANIVERSÁRIO: dia e mês (o ano não entra). Salva na hora — no dia,
   * os amigos veem o 🎂 e recebem o aviso, e você ganha um presente do Loft.
   */
  function blocoDoAniversario(): HTMLElement {
    const [mm, dd] = aniversarioSalvo === '' ? ['', ''] : aniversarioSalvo.split('-');
    const dia = el('select', { class: 'settings__input settings-aniversario__dia', 'aria-label': 'Dia do aniversário' }, [
      el('option', { value: '' }, ['Dia']),
      ...Array.from({ length: 31 }, (_, i) => el('option', { value: String(i + 1).padStart(2, '0') }, [String(i + 1)])),
    ]) as HTMLSelectElement;
    const mes = el('select', { class: 'settings__input settings-aniversario__mes', 'aria-label': 'Mês do aniversário' }, [
      el('option', { value: '' }, ['Mês']),
      ...['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'].map((n, i) =>
        el('option', { value: String(i + 1).padStart(2, '0') }, [n]),
      ),
    ]) as HTMLSelectElement;
    dia.value = dd ?? '';
    mes.value = mm ?? '';
    const aviso = el('p', { class: 'settings__help' }, ['Só o dia e o mês. No dia, seus amigos veem o 🎂 e recebem um aviso.']);
    const salvar = (): void => {
      const valor = dia.value !== '' && mes.value !== '' ? `${mes.value}-${dia.value}` : '';
      if (valor === aniversarioSalvo || ((dia.value === '') !== (mes.value === ''))) return;
      // Dia que não existe no mês (31 de abril…).
      if (valor !== '' && new Date(Date.UTC(2024, Number(mes.value) - 1, Number(dia.value))).getUTCMonth() !== Number(mes.value) - 1) {
        aviso.textContent = 'Esse dia não existe nesse mês.';
        return;
      }
      void updateDoc(doc(db, 'users', user.uid), { aniversario: valor === '' ? deleteField() : valor }).then(
        () => {
          aniversarioSalvo = valor;
          aviso.textContent = valor === '' ? 'Aniversário tirado do perfil.' : 'Aniversário salvo.';
        },
        () => {
          aviso.textContent = 'Não deu para salvar. Confira a internet.';
        },
      );
    };
    dia.addEventListener('change', salvar);
    mes.addEventListener('change', salvar);
    return el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Aniversário']),
      el('div', { class: 'settings-aniversario' }, [dia, mes]),
      aviso,
    ]);
  }

  function blocoDosLinks(): HTMLElement {
    const linhas = atual.links.map((valor, i) => {
      const id = `settings-link-${i}`;
      const input = el('input', {
        id,
        class: 'settings__input',
        type: 'text',
        inputmode: 'url',
        autocomplete: 'url',
        spellcheck: 'false',
        autocapitalize: 'none',
        maxlength: 220,
        placeholder: i === 0 ? 'youtube.com/@voce' : 'Outro link (opcional)',
        'aria-label': `Link ${i + 1}`,
      });
      input.value = valor;
      const aviso = el('p', { class: 'settings__help', id: `${id}-aviso`, 'data-tom': 'erro' });
      aviso.hidden = true;
      input.setAttribute('aria-describedby', `${id}-aviso`);
      // O aviso aparece ao sair do campo (enquanto digita "you..." ainda não é link).
      const conferir = (): void => {
        const problema = linkProblem(normalizeLink(input.value));
        aviso.hidden = problema === null;
        aviso.textContent = problema ?? '';
        input.toggleAttribute('aria-invalid', problema !== null);
      };
      input.addEventListener('input', () => {
        atual.links[i] = input.value;
        if (!aviso.hidden) conferir();
        mudou();
      });
      input.addEventListener('blur', conferir);
      if (valor !== '') conferir();
      return el('div', { class: 'settings__link-row' }, [input, aviso]);
    });
    return el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Links']),
      ...linhas,
      el('p', { class: 'settings__help' }, [`Até ${MAX_LINKS}: canal, rede social, site. Aparecem no seu cartão.`]),
    ]);
  }

  async function salvarPerfil(): Promise<void> {
    if (salvando) return;
    const perfilMudou = carregado && !iguais(atual, salvo);
    const problema = perfilMudou
      ? (displayNameProblem(atual.displayName) ??
        bioProblem(atual.bio) ??
        extrasProblem({ customStatus: statusDoRascunho(atual), links: linksDoRascunho(atual) }))
      : null;
    if (problema !== null) {
      mostrarErro(problema);
      return;
    }
    salvando = true;
    atualizarBarra();
    mostrarErro(null);
    try {
      if (rotulosMudaram()) {
        // Só o que mudou: texto = apelido, '' = só o ícone, null = nome do grupo.
        const mudancas = new Map<string, string | null>();
        for (const [id, v] of rotulosAtual) if (rotulosSalvos.get(id) !== v) mudancas.set(id, v);
        for (const id of rotulosSalvos.keys()) if (!rotulosAtual.has(id)) mudancas.set(id, null);
        await saveGroupLabels(user.uid, mudancas);
        rotulosSalvos = new Map([...rotulosAtual].map(([id, v]) => [id, v.trim()]));
        rotulosAtual = new Map(rotulosSalvos);
      }
      if (abasMudaram()) {
        await saveTabPrefs(user.uid, {
          ...(modoAtual === modoSalvo ? {} : { tabMode: modoAtual }),
          ...(ordemAtual.join() === ordemSalva.join() ? {} : { groupOrder: ordemAtual }),
        });
        modoSalvo = modoAtual;
        ordemSalva = [...ordemAtual];
      }
      if (pastasMudaram()) {
        const problemaDaPasta = pastasAtual.find((p) => p.name.trim() === '');
        if (problemaDaPasta !== undefined) throw new Error('Toda pasta precisa de um nome.');
        await saveFolders(user.uid, pastasAtual);
        pastasSalvas = copiaPastas(pastasAtual);
      }
      if (aparenciaMudou()) {
        await saveAppearance(user.uid, aparenciaAtual);
        aparenciaSalva = { ...aparenciaAtual };
        // Já vale como a da conta (o banco confirma ao vivo logo depois).
        setAccountAppearance(aparenciaSalva);
        previewAppearance(null);
      }
      const mudados = fundosMudados();
      if (mudados.length > 0) {
        await Promise.all(mudados.map((k) => saveChatBackground(user.uid, k, fundo.fundos.get(k) ?? null)));
        fundosSalvos = copiaFundos(fundo.fundos);
      }
      if (!perfilMudou) {
        showToast('Salvo.');
        salvando = false;
        mostrar(secaoAtual);
        return;
      }
      if (atual.username !== salvo.username) {
        await claimUsername(user.uid, atual.username, salvo.username, trocasFeitas);
        trocasFeitas += 1;
        salvo = { ...salvo, username: atual.username };
      }
      const artChanged = atual.banner !== salvo.banner || atual.cardBg !== salvo.cardBg;
      const status = statusDoRascunho(atual);
      const links = linksDoRascunho(atual);
      await saveProfile(user, { ...atual, customStatus: status, links }, artChanged);
      while (links.length < MAX_LINKS) links.push('');
      salvo = {
        ...atual,
        displayName: atual.displayName.trim(),
        bio: atual.bio.trim(),
        statusText: status?.text ?? '',
        statusEmoji: status?.emoji ?? '',
        // Depois de salvo, o prazo vira "manter o que está salvo".
        statusDuracao: status === null ? 'hoje' : status.until === 0 ? 'nunca' : 'manter',
        statusUntil: status?.until ?? 0,
        links,
      };
      atual = copia(salvo);
      onSaved({
        displayName: salvo.displayName,
        initials: initials(salvo.displayName),
        username: salvo.username === '' ? undefined : salvo.username,
        photo: salvo.photo === '' ? undefined : salvo.photo,
      });
      showToast('Perfil salvo.');
      salvando = false;
      mostrar(secaoAtual);
    } catch (error) {
      salvando = false;
      mostrarErro(
        error instanceof UsernameTakenError
          ? `@${atual.username} já é de alguém. Escolha outro.`
          : textoDoErro(error, 'Não deu para salvar.'),
      );
      atualizarBarra();
    }
  }

  function mostrarErro(texto: string | null): void {
    if (erroGeral === null) return;
    erroGeral.hidden = texto === null;
    erroGeral.textContent = texto ?? '';
  }

  /* --- seção Conta e segurança ------------------------------------------- */

  function secaoConta(): HTMLElement[] {
    const email = user.email ?? '';
    const aviso = el('p', { class: 'settings__help', 'aria-live': 'polite' });
    const trocarSenha = el('button', { class: 'settings__button', type: 'button' }, ['Mandar link para trocar a senha']);
    trocarSenha.addEventListener('click', () => {
      trocarSenha.disabled = true;
      sendPasswordResetEmail(auth, email).then(
        () => {
          aviso.dataset['tom'] = 'ok';
          aviso.textContent = `Mandamos o link para ${email}. Confira também o spam.`;
        },
        () => {
          trocarSenha.disabled = false;
          aviso.dataset['tom'] = 'erro';
          aviso.textContent = 'Não deu para mandar agora. Tente de novo em alguns minutos.';
        },
      );
    });

    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Conta e segurança']),
        el('p', { class: 'settings__subtitle' }, ['Só você vê o que está aqui.']),
      ]),
      el('div', { class: 'settings__field' }, [
        el('span', { class: 'settings__label' }, ['E-mail']),
        el('p', { class: 'settings__value' }, [email]),
        el('p', { class: 'settings__help' }, [
          user.emailVerified ? 'Confirmado.' : 'Ainda não confirmado.',
          ' É com ele que você entra.',
        ]),
      ]),
      el('div', { class: 'settings__field' }, [
        el('span', { class: 'settings__label' }, ['Senha']),
        el('p', { class: 'settings__help' }, ['Mandamos um link para o seu e-mail, e a senha nova é escolhida lá.']),
        trocarSenha,
        aviso,
      ]),
      campoDoVisto(),
    ];
  }

  /*
   * 0.20 "Mostrar quando eu vi": vale na conta (fica em `lidas/{uid}`, que
   * o app já escuta). Desligar apaga o que eu já tinha deixado ver.
   */
  function campoDoVisto(): HTMLElement {
    const caixa = el('span', { class: 'aparencia-aba__caixa', 'aria-hidden': 'true' });
    const botao = el('button', { class: 'settings__font aparencia-aba', type: 'button', role: 'switch' }, [caixa, 'Mostrar quando eu vi']);
    const pintar = (): void => {
      botao.setAttribute('aria-checked', String(mostrandoVisto()));
      caixa.textContent = mostrandoVisto() ? '✓' : '';
    };
    pintar();
    const parar = aoMudarPrivacidadeDoVisto(() => {
      if (!botao.isConnected) {
        parar();
        return;
      }
      pintar();
    });
    botao.addEventListener('click', () => {
      const desligar = mostrandoVisto();
      botao.disabled = true;
      void setDoc(doc(db, 'lidas', user.uid), { semVisto: desligar }, { merge: true })
        .then(() => (desligar ? apagarMeusVistos(user.uid) : undefined))
        .catch(() => undefined)
        .finally(() => {
          botao.disabled = false;
        });
    });
    return el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Privacidade']),
      botao,
      el('p', { class: 'settings__help' }, [
        'Ligado: quem te mandou mensagem sabe que você já viu (no privado e nos servidores).',
        el('br'),
        'Desligado: ninguém sabe quando você viu, e você também não vê quando os outros viram.',
      ]),
    ]);
  }

  /* --- navegação ---------------------------------------------------------- */

  let secaoAtual: Secao = 'perfil';
  /** Grupos com "Meu apelido" escolhido mas ainda sem texto (não viram "só o ícone" na hora). */
  const apelidoEmEdicao = new Set<string>();

  /** A seção Voz e áudio aberta (o teste do microfone para ao sair dela). */
  let secaoDeVoz: VoiceSection | null = null;

  /** A seção Sobre aberta (para de acompanhar a atualização ao sair dela). */
  let secaoSobre: SobreSection | null = null;
  /** 0.13.0: a seção Reportar bug aberta (para o gravador e a lista ao sair). */
  let secaoBug: SecaoDeBug | null = null;
  let secaoInsignias: SecaoDeInsignias | null = null;

  function mostrar(secao: Secao): void {
    secaoDeVoz?.parar();
    secaoDeVoz = null;
    secaoSobre?.parar();
    secaoSobre = null;
    secaoBug?.parar();
    secaoBug = null;
    secaoInsignias?.parar();
    secaoInsignias = null;
    const trocou = secaoAtual !== secao;
    secaoAtual = secao;
    for (const [qual, botao] of botoesDoMenu) {
      botao.classList.toggle('is-active', qual === secao);
      if (qual === secao) botao.setAttribute('aria-current', 'page');
      else botao.removeAttribute('aria-current');
    }
    dialog.classList.add('settings--secao-aberta');
    const comCartao = secao === 'perfil' || secao === 'jogos';
    dialog.classList.toggle('settings--com-previa', comCartao || secao === 'aparencia');
    dialog.classList.toggle('settings--previa-cartao', comCartao);
    dialog.classList.toggle('settings--previa-loft', secao === 'aparencia');
    previa.dataset['titulo'] = secao === 'perfil' ? 'Perfil' : secao === 'jogos' ? 'Jogos' : 'Aparência';
    previa.setAttribute('aria-label', comCartao ? 'Prévia do seu cartão' : 'Prévia do Loft');
    avisoArroba = null;
    erroGeral = null;
    erroDoArroba = null;
    checagem++;
    if (secao === 'criador') {
      conteudo.replaceChildren(...renderPainelDoCriador());
    } else if (secao === 'perfil') {
      conteudo.replaceChildren(
        ...(carregado ? secaoPerfil() : [el('p', { class: 'settings__help' }, ['Carregando seu perfil…'])]),
      );
      desenharPrevia();
    } else if (secao === 'jogos') {
      conteudo.replaceChildren(
        ...renderJogosSection(
          user.uid,
          (jogos) => {
            jogosDaPrevia = jogos;
            if (secaoAtual === 'jogos') desenharPrevia();
          },
          options.amigosQueQuerem,
        ),
      );
      desenharPrevia();
    } else if (secao === 'insignias') {
      secaoInsignias = renderInsigniasSection(user.uid);
      conteudo.replaceChildren(...secaoInsignias.elementos);
    } else if (secao === 'grupos') {
      conteudo.replaceChildren(...secaoGrupos());
    } else if (secao === 'voz') {
      secaoDeVoz = renderVoiceSection();
      conteudo.replaceChildren(...secaoDeVoz.elementos);
    } else if (secao === 'notificacoes') {
      conteudo.replaceChildren(...renderNotificacoesSection());
    } else if (secao === 'mensagens') {
      conteudo.replaceChildren(...renderMensagensSection());
    } else if (secao === 'atalhos') {
      conteudo.replaceChildren(...renderAtalhosSection());
    } else if (secao === 'desempenho') {
      conteudo.replaceChildren(...renderDesempenhoSection());
    } else if (secao === 'sistema') {
      conteudo.replaceChildren(...renderSistemaSection());
    } else if (secao === 'bug') {
      secaoBug = renderReportarBug(user.uid);
      conteudo.replaceChildren(...secaoBug.elementos);
    } else if (secao === 'sobre') {
      secaoSobre = renderSobreSection(() => salvo.displayName);
      conteudo.replaceChildren(...secaoSobre.elementos);
    } else if (secao === 'aparencia') {
      erroGeral = el('p', { class: 'settings__error', role: 'alert' });
      erroGeral.hidden = true;
      const aparencia = renderAppearanceSection(
        aparenciaAtual,
        () => {
          // Igual à salva: desliga a prévia (o app volta a seguir a conta).
          previewAppearance(aparenciaMudou() ? { ...aparenciaAtual } : null);
          atualizarBarra();
        },
        fundo,
      );
      conteudo.replaceChildren(...aparencia.elementos, erroGeral);
      previa.replaceChildren(el('span', { class: 'settings__preview-label' }, ['Prévia']), aparencia.previa);
    } else {
      conteudo.replaceChildren(...secaoConta());
    }
    // Seção nova começa do topo (antes herdava a rolagem da anterior).
    if (trocou) conteudo.scrollTop = 0;
    atualizarBarra();
  }

  /* --- seção Grupos (etapa 3d) -------------------------------------------- */

  function listaOrdenavel(linhas: HTMLElement[]): HTMLElement {
    const lista = el('ul', { class: 'settings-grupos' }, linhas);
    enableDragSort({
      container: lista,
      itemSelector: 'li[data-sort-id]',
      handleSelector: '.settings-grupos__handle',
      axis: 'y',
      onDrop: (ids) => {
        ordemAtual = ids;
        mostrar('grupos');
      },
    });
    return lista;
  }

  /** As pastas (etapa 4b): criar, renomear, cor, apagar. Quem entra numa pasta se escolhe em cada grupo. */
  function blocoDasPastas(): HTMLElement {
    const linhas = pastasAtual.map((p) => {
      const nome = el('input', {
        class: 'settings__input settings-pastas__nome',
        type: 'text',
        maxlength: MAX_FOLDER_NAME,
        'aria-label': 'Nome da pasta',
      });
      nome.value = p.name;
      nome.addEventListener('input', () => {
        p.name = nome.value;
        nome.toggleAttribute('aria-invalid', nome.value.trim() === '');
        // O nome novo já aparece nos seletores "Pasta de…".
        for (const opcao of conteudo.querySelectorAll<HTMLOptionElement>(`.settings-grupos__pasta option[value="${p.id}"]`)) {
          opcao.textContent = nome.value.trim() || 'Sem nome';
        }
        atualizarBarra();
      });
      const cores = el('span', { class: 'settings__swatches settings-pastas__cores', role: 'radiogroup', 'aria-label': `Cor da pasta ${p.name}` });
      for (const id of CARD_COLOR_IDS) {
        const b = el('button', {
          class: 'settings__swatch settings-pastas__cor',
          type: 'button',
          role: 'radio',
          'aria-label': CARD_COLORS[id].label,
          'aria-checked': String(p.color === id),
        });
        b.style.setProperty('--swatch', CARD_COLORS[id].base);
        b.addEventListener('click', () => {
          p.color = id;
          for (const outro of cores.children) outro.setAttribute('aria-checked', String(outro === b));
          atualizarBarra();
        });
        cores.append(b);
      }
      const apagar = el('button', { class: 'settings__link', type: 'button', 'aria-label': `Apagar a pasta ${p.name}` }, ['Apagar']);
      apagar.addEventListener('click', () => {
        // Os grupos voltam para a barra soltos — nada some.
        pastasAtual = pastasAtual.filter((x) => x.id !== p.id);
        mostrar('grupos');
      });
      return el('li', { class: 'settings-pastas__row' }, [
        el('span', { class: 'settings-pastas__qtd' }, [`${p.groupIds.length} ${p.groupIds.length === 1 ? 'servidor' : 'servidores'}`]),
        nome,
        cores,
        apagar,
      ]);
    });
    const nova = el('button', { class: 'settings__button', type: 'button' }, ['Nova pasta']);
    nova.disabled = pastasAtual.length >= MAX_FOLDERS;
    nova.addEventListener('click', () => {
      pastasAtual.push({ id: crypto.randomUUID().slice(0, 12), name: 'Nova pasta', color: 'roxo', groupIds: [] });
      mostrar('grupos');
      const nomes = conteudo.querySelectorAll<HTMLInputElement>('.settings-pastas__nome');
      nomes[nomes.length - 1]?.focus();
      nomes[nomes.length - 1]?.select();
    });
    return el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Pastas']),
      linhas.length > 0 && el('ul', { class: 'settings-pastas' }, linhas),
      el('p', { class: 'settings__help' }, [
        'Uma pasta junta vários servidores numa aba só. Escolha a pasta de cada servidor aqui embaixo. ',
        'Na barra, clique na pasta para abrir e fechar.',
      ]),
      nova,
    ]);
  }

  /** As 3 opções de jeito das abas (etapa 4a), cada uma com uma miniatura. */
  function escolhaDoJeito(): HTMLElement {
    const opcoes: { id: TabMode; titulo: string; texto: string }[] = [
      { id: 'nomes', titulo: 'Todas com nome', texto: 'Ícone e nome em todas as abas.' },
      { id: 'icones', titulo: 'Só ícones', texto: 'Mais servidores cabem. A aba aberta ganha uma marquinha.' },
      { id: 'aberto', titulo: 'Só a aberta com nome', texto: 'As outras ficam só com o ícone.' },
    ];
    const grupo = el('div', { class: 'settings-abas', role: 'radiogroup', 'aria-label': 'Jeito das abas dos servidores' });
    for (const opcao of opcoes) {
      const mini = el('span', { class: 'settings-abas__mini', 'aria-hidden': 'true' }, [0, 1, 2].map((i) => {
        const aberta = i === 1;
        const comNome = opcao.id === 'nomes' || (opcao.id === 'aberto' && aberta);
        return el('span', { class: `settings-abas__tab${aberta ? ' is-active' : ''}${comNome ? '' : ' is-icone'}` }, [
          el('span', { class: 'settings-abas__icon' }),
          comNome && el('span', { class: 'settings-abas__bar' }),
        ]);
      }));
      const botao = el(
        'button',
        { class: 'settings-abas__opcao', type: 'button', role: 'radio', 'aria-checked': String(modoAtual === opcao.id) },
        [mini, el('span', { class: 'settings-abas__titulo' }, [opcao.titulo]), el('span', { class: 'settings-abas__texto' }, [opcao.texto])],
      );
      botao.addEventListener('click', () => {
        modoAtual = opcao.id;
        for (const outro of grupo.children) outro.setAttribute('aria-checked', String(outro === botao));
        atualizarBarra();
      });
      grupo.append(botao);
    }
    return el('div', { class: 'settings__field' }, [el('span', { class: 'settings__label' }, ['Abas dos servidores']), grupo]);
  }

  function secaoGrupos(): HTMLElement[] {
    erroGeral = el('p', { class: 'settings__error', role: 'alert' });
    erroGeral.hidden = true;
    const porId = new Map(options.groups.map((g) => [g.id, g]));
    const ordenados = ordemAtual.map((id) => porId.get(id)).filter((g): g is Group => g !== undefined);
    const linhas = ordenados.map((group, indice) => {
      const atualDoGrupo = rotulosAtual.get(group.id);
      const modo: 'nome' | 'apelido' | 'icone' =
        atualDoGrupo === undefined ? 'nome' : atualDoGrupo.trim() === '' && !apelidoEmEdicao.has(group.id) ? 'icone' : 'apelido';
      const escolha = el(
        'select',
        { class: 'settings__input settings__select', 'aria-label': `Como mostrar ${group.name} na aba` },
        [
          el('option', { value: 'nome' }, ['Nome do servidor']),
          el('option', { value: 'apelido' }, ['Meu apelido']),
          el('option', { value: 'icone' }, ['Sem nome (só o ícone)']),
        ],
      );
      escolha.value = modo;
      const apelido = el('input', {
        class: 'settings__input settings-grupos__apelido',
        type: 'text',
        maxlength: MAX_GROUP_LABEL,
        placeholder: group.name,
        'aria-label': `Apelido de ${group.name}`,
      });
      apelido.value = modo === 'apelido' ? (atualDoGrupo ?? '') : '';
      apelido.hidden = modo !== 'apelido';
      escolha.addEventListener('change', () => {
        if (escolha.value === 'nome') {
          rotulosAtual.delete(group.id);
          apelidoEmEdicao.delete(group.id);
        } else if (escolha.value === 'icone') {
          rotulosAtual.set(group.id, '');
          apelidoEmEdicao.delete(group.id);
        } else {
          rotulosAtual.set(group.id, apelido.value);
          apelidoEmEdicao.add(group.id);
        }
        mostrar('grupos');
        if (escolha.value === 'apelido') {
          conteudo.querySelector<HTMLInputElement>(`[aria-label="Apelido de ${CSS.escape(group.name)}"]`)?.focus();
        }
      });
      apelido.addEventListener('input', () => {
        rotulosAtual.set(group.id, apelido.value);
        apelidoEmEdicao.add(group.id);
        atualizarBarra();
      });
      const alca = el(
        'button',
        {
          class: 'gc-handle settings-grupos__handle',
          type: 'button',
          id: `ordem-${group.id}`,
          'aria-label': `Mover ${group.name}`,
          'aria-describedby': 'settings-grupos-dica',
        },
        ['⠿'],
      );
      alca.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const j = event.key === 'ArrowUp' ? indice - 1 : indice + 1;
        if (j < 0 || j >= ordemAtual.length) return;
        [ordemAtual[indice], ordemAtual[j]] = [ordemAtual[j]!, ordemAtual[indice]!];
        mostrar('grupos');
        document.getElementById(`ordem-${group.id}`)?.focus();
      });
      const pastaDoGrupo = pastasAtual.find((p) => p.groupIds.includes(group.id));
      const pasta = el(
        'select',
        { class: 'settings__input settings__select settings-grupos__pasta', 'aria-label': `Pasta de ${group.name}` },
        [el('option', { value: '' }, ['Sem pasta']), ...pastasAtual.map((p) => el('option', { value: p.id }, [p.name.trim() || 'Sem nome']))],
      );
      pasta.value = pastaDoGrupo?.id ?? '';
      pasta.hidden = pastasAtual.length === 0;
      pasta.addEventListener('change', () => {
        for (const p of pastasAtual) p.groupIds = p.groupIds.filter((id) => id !== group.id);
        pastasAtual.find((p) => p.id === pasta.value)?.groupIds.push(group.id);
        // Redesenha para a contagem "N grupos" da pasta acompanhar.
        mostrar('grupos');
        conteudo.querySelector<HTMLSelectElement>(`[aria-label="Pasta de ${CSS.escape(group.name)}"]`)?.focus();
      });
      return el('li', { class: 'settings-grupos__row', 'data-sort-id': group.id }, [
        alca,
        grupoAvatar(group, 'sm', 'settings-grupos__avatar'),
        el('span', { class: 'settings-grupos__name', title: group.name }, [group.name]),
        el('span', { class: 'settings-grupos__controls' }, [escolha, apelido, pasta]),
      ]);
    });
    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Servidores']),
        el('p', { class: 'settings__subtitle' }, [
          'Como os servidores aparecem na SUA barra de cima. Só você vê o apelido e a ordem.',
        ]),
      ]),
      escolhaDoJeito(),
      blocoDasPastas(),
      el('h3', { class: 'settings__label settings-grupos__subtitle' }, ['Cada servidor']),
      el('p', { class: 'settings__help', id: 'settings-grupos-dica' }, [
        'Arraste pela alça ⠿ para mudar a ordem das abas (no teclado: as setas na alça). No computador, dá para arrastar as próprias abas lá em cima.',
      ]),
      options.groups.length === 0
        ? el('p', { class: 'settings__help' }, ['Você ainda não está em nenhum servidor.'])
        : listaOrdenavel(linhas),
      el('p', { class: 'settings__help' }, [
        'Apelido vazio vira "sem nome". Notificações por servidor e por canal chegam junto com as notificações do app.',
      ]),
      erroGeral,
    ];
  }

  /* --- abrir e fechar ----------------------------------------------------- */

  function fechar(forcar = false): void {
    if (!forcar && !barra.hidden) {
      // Alteração não salva: a barra pisca, a tela fica. Sem pop-up.
      barra.classList.remove('settings__bar--pisca');
      void barra.offsetWidth;
      barra.classList.add('settings__bar--pisca');
      return;
    }
    dialog.close();
  }

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    fechar();
  });
  /*
   * O ESC É NOSSO, não só do navegador. O Chrome agrupa os "fechar com Esc"
   * de diálogos abertos sem clique da pessoa — o ajustador abre depois que o
   * arquivo é escolhido, sem clique — e, depois de alguns, o Esc seguinte era
   * engolido sem fechar nada (medido nos testes: o `cancel` nem disparava).
   * Só age quando as Configurações são o diálogo de cima e não há cartão
   * flutuante aberto.
   */
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const abertos = document.querySelectorAll('dialog[open]');
    if (abertos[abertos.length - 1] !== dialog) return;
    if (document.querySelector('.person-popover') !== null) return;
    event.preventDefault();
    fechar();
  };
  document.addEventListener('keydown', onKey);

  dialog.addEventListener('close', () => {
    itens?.parar();
    document.removeEventListener('keydown', onKey);
    // O teste do microfone não pode ficar ligado com a tela fechada.
    secaoDeVoz?.parar();
    secaoDeVoz = null;
    secaoSobre?.parar();
    secaoSobre = null;
    secaoBug?.parar();
    secaoInsignias?.parar();
    secaoBug = null;
    // Saiu sem salvar (sair da conta fecha à força): a prévia não fica.
    previewAppearance(null);
    dialog.remove();
    aberta = null;
  });

  document.body.append(dialog);
  dialog.showModal();
  mostrar(options.section ?? 'perfil');
  // No celular, abre na lista de seções; no computador, já no Perfil. Quem
  // pediu uma seção (o menu do grupo pede "Grupos") abre direto nela.
  if (options.section === undefined && window.matchMedia('(max-width: 768px)').matches) {
    dialog.classList.remove('settings--secao-aberta');
  }

  void loadChatBackgrounds(user.uid)
    .catch(() => new Map<string, ChatBackground>())
    .then((salvos) => {
      if (aberta !== dialog) return;
      fundosSalvos = salvos;
      fundo.fundos = copiaFundos(salvos);
      fundo.carregado = true;
      if (secaoAtual === 'aparencia') {
        const naLista = !dialog.classList.contains('settings--secao-aberta');
        mostrar('aparencia');
        if (naLista) dialog.classList.remove('settings--secao-aberta');
      }
    });

  void Promise.all([
    publicProfile(user.uid).catch(() => null),
    loadProfileArt(user.uid).catch((): ProfileArt => ({})),
  ]).then(([perfil, art]) => {
      if (aberta !== dialog) return;
      salvo = rascunhoDe(perfil, art, user);
      atual = copia(salvo);
      trocasFeitas = perfil?.usernameChanges ?? 0;
      aniversarioSalvo = perfil?.aniversario ?? '';
      carregado = true;
      if (secaoAtual === 'perfil') {
        const naLista = !dialog.classList.contains('settings--secao-aberta');
        mostrar('perfil');
        if (naLista) dialog.classList.remove('settings--secao-aberta');
      }
    });
}
