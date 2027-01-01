import { comoInsignia, doMembro, insigniasDoGrupoUmaVez, ouvirMinhasDosGrupos } from './lib/insignias-servidor';
import type { Extras, InsigniaDoGrupo } from './lib/insignias-grupo';
import { filaDoServidor } from './components/insignias-servidor/perfil';
import { abrirPresente, souCriador } from './lib/especiais';
import { abrirPresenteDoCriador, marcarAvisoVisto, ouvirAvisoDoLoft, ouvirBanimento } from './lib/poderes';
import { mostrarAvisoDoLoft, mostrarContaBanida } from './components/criador/outros';
import { ligarSemLimiteDeArquivo } from './lib/midia';
import { ligarTelasSemLimite } from './lib/voice-engine';
import { notarBrilho } from './lib/brilho';
import { mostrarAbertura } from './components/insignias/presente';
import { el, iconEl } from './lib/dom';
import { menuIcon } from './lib/icons';
import { definirPermissaoDeTranscrever } from './components/voz/transcricao';
import { definirPermissaoDeReagir } from './components/reacoes/reacoes';
import { abrirCriarEnquete, definirPermissoesDeEnquete } from './components/enquete/enquete';
import { abrirEncaminhar } from './components/encaminhar/encaminhar';
import { ligarFixadas, ouvirFixadas } from './lib/fixadas';
import { ligarMeusCosmeticos, somQueEuUso } from './lib/loja';
import { ligarPromocoes } from './lib/promocoes';
import { openMenu } from './components/context-menu/context-menu';
import { openModal } from './components/modal/modal';
import { SONS, ouvirSonsDaSala, tocarNaSala, tocarSom } from './lib/soundboard';
import { ajustesDosSons, tocarSomDaLoja, tocarSomDoLoft } from './lib/sons-do-loft';
import { eventosQueValem, ouvirEventosDoGrupo } from './lib/eventos-grupo';
import type { EventoDoGrupo } from './lib/eventos-grupo';
import { atualizarEventos } from './components/eventos-grupo/eventos-grupo';
import type { AcoesDosEventos, DadosDosEventos } from './components/eventos-grupo/eventos-grupo';
import { FILTRO_IDS, FILTROS, filtroAtual, mudarFiltro } from './lib/filtros-camera';
import { deixarEntrar, ouvirQuemEspera, pedirParaEntrar, recusarEntrada } from './lib/sala-de-espera';
import type { Esperando } from './lib/sala-de-espera';
import { USING_EMULATOR } from './lib/firebase';
import { atualizarAtalhos, ouvirCompartilhado } from './lib/compartilhar';
import type { Compartilhado } from './lib/compartilhar';
import { aoMudarFoguinho, foguinhoCom, ligarFoguinhos, PRECO_REACENDER, reacender, seloDoFoguinho } from './lib/foguinho';
import { ehAniversarioHoje, seloDeAniversario } from './lib/aniversario';
import { eventoChegando, eventoNoAr, hojeNoEvento, ligarLancamentos } from './lib/eventos-app';
import { ligarJogosDoCelular } from './lib/jogando-celular';
import { ligarControleDoTeste } from './components/modo-teste/controle';
import { chaveDaCaixa } from './lib/eventos';
import { menuDoPrivado, chipsDoPrivado } from './components/inicio/menu';
import type { Bolinhas } from './components/inicio/menu';
import { renderInicio } from './components/inicio/inicio';
import { moeda } from './components/inicio/comum';
import { renderLoja } from './components/inicio/loja';
import { renderMissoes } from './components/inicio/missoes';
import { renderEventos } from './components/inicio/eventos';
import type { ContextoDoPrivado, TelaMontada } from './components/inicio/contexto';
import { aoMudarPrivado, dadosDoPrivado, ligarDadosDoPrivado } from './components/inicio/dados';
import { aoMudarMissoes, progressoDasMissoes } from './lib/missoes-app';
import { deJogoDe, diaDeHoje, diariasDe, feitoDe, pega } from './lib/missoes';
import type { TelaDoPrivado } from './state/store';
import { acompanharPresenca, aoMudarPresenca, ligarMinhaPresenca, pararPresenca, presencaDe } from './lib/presenca';
import { anotarAparelho } from './lib/aparelhos';
import { estaSilenciado, ligarSilencios, ouvirSilencios, reativar, silenciadoAte, textoDoSilencio } from './lib/silencios';
import type { Alvo } from './lib/silencios';
import { bellOffIcon } from './lib/icons';
import type { Destino } from './components/encaminhar/encaminhar';
import { renderChannelList } from './components/channel-list/channel-list';
import type { VoicePresenceView } from './components/channel-list/channel-list';
import { renderCallBar } from './components/call-bar/call-bar';
import { renderSessionFooter } from './components/session-footer/session-footer';
import { avisarBandeja, botoesDaJanela, duploCliqueNaBarra, quandoAJanelaLigar } from './lib/janela';
import type { CallBarProps } from './components/call-bar/call-bar';
import { renderChat } from './components/chat/chat';
import type { ChatParts } from './components/chat/chat';
import { renderDmBlockedNotice, renderDmChat } from './components/chat/dm-chat';
import type { DmChatParts, DmFriendView } from './components/chat/dm-chat';
import { renderDmSidePanel } from './components/chat/dm-side-panel';
import { renderComposer } from './components/chat/composer/composer';
import { citationState, renderMessageList } from './components/chat/message-list/message-list';
import { renderReplyBar } from './components/chat/reply-bar/reply-bar';
import { openPinnedMessagesPanel } from './components/pinned/pinned-list';
import type { PinnedPanel } from './components/pinned/pinned-list';
import {
  renderLoading,
  renderMessagesError,
  renderNoGroups,
  renderNoMessages,
} from './components/empty-state/empty-state';
import { renderGroupBar } from './components/group-bar/group-bar';
import { openSettings } from './components/settings/settings';
import type { Secao as SettingsSection } from './components/settings/settings';
import { openGroupSettings } from './components/group-settings/group-settings';
import { apagarCategoria, criarCategoria, renomearCategoria, saveChannelLayout, watchGroupBanner } from './lib/group-profile';
import { abrirCriarCanal, abrirCriarCategoria, abrirEditarCanal, abrirEditarCategoria, regrasDeCategoriaPrivada, regrasDePrivado } from './components/canais/canais';
import { abrirCriarServidor } from './components/criar-servidor/criar-servidor';
import { modeloPorId } from './lib/modelos-de-servidor';
import { markWelcomeSeen } from './lib/welcome';
import { saveAppearance, saveTabPrefs, sortGroups, watchPrivatePrefs } from './lib/private-prefs';
import { accountAppearance, setAccountAppearance } from './lib/appearance';
import { CHAVE_GERAL, paintChatBackground, watchChatBackground } from './lib/chat-background';
import type { ChatBackground } from './lib/chat-background';
import type { GroupFolder, TabMode } from './lib/private-prefs';
import { renderWelcomeCard } from './components/welcome-card/welcome-card';
import { closePersonPopover, openPersonPopover } from './components/person-card/person-popover';
import type { Vinculo } from './components/person-card/person-popover';
import { renderHomeColumn } from './components/home/home-column';
import { renderFriendsScreen } from './components/home/friends-screen';
import type { FriendsScreenParts, FriendsScreenProps, FriendsTab } from './components/home/friends-screen';
import {
  acceptFriendRequest,
  blockUser,
  pairId,
  removeFriendship,
  sendFriendRequest,
  publicProfile,
  uidOfUsername,
  unblockUser,
} from './lib/friends';
import { renderGroupPanel } from './components/group-panel/group-panel';
import { renderRoomPanel } from './components/room-panel/room-panel';
import { acompanharChamadaNoAndroid, emAppAndroid, telaCheiaNoAndroid } from './lib/android';
import { loadCameraSettings, onCameraSettings, saveCameraSettings } from './lib/camera-settings';
import { abrirPreviaDaCamera } from './components/camera/previa';
import { pararChamada, renderChamadaRecebida, tocarChamada } from './components/camera/chamada';
import { MAX_CAMERAS, limiteDeTelas } from './lib/voice-engine';
import type { AbaDaSala, RoomPanelParts } from './components/room-panel/room-panel';
import { memberListContent } from './components/member-list/member-list';
import { renderPinnedList } from './components/pinned/pinned-list';
import type { AbaDoPainel } from './components/group-panel/group-panel';
import { abaMidia } from './components/galeria/galeria';
import { chipsDeCargos } from './components/cargos/chips';
import { abrirPermissoesDoCanal } from './components/cargos/permissoes-canal';
import { banir, criarCargo, salvarCargo, pedirAoCarteiro, cargoNaLista, cargosLivres, escolherMeusCargos, darCargo, expulsar, limparMensagens, mudarApelido, passarDono, porDeCastigo, quemConvidou, recalcularDepois, tirarCastigo } from './lib/cargos';
import { COMANDOS_PRONTOS, lerPessoa, lerTempo, separar, sortearNumero } from './lib/comandos';
import { abrirApelido, abrirBanir, abrirCastigo, abrirPassarDono } from './components/cargos/moderacao';
import { closeGroupMenu, openGroupMenu } from './components/group-menu/group-menu';
import type { GroupMenuItem } from './components/group-menu/group-menu';
import {
  openConfirmDialog,
  openDeleteGroupDialog,
  openInviteDialog,
  openJoinGroupDialog,
  openLeaveGroupDialog,
} from './components/modal/dialogs';
import { openVoiceDiagnostics } from './components/voice-diagnostics/voice-diagnostics';
import { renderVoiceRoom } from './components/voice-room/voice-room';
import type { RoomLayout, VoiceParticipantView } from './components/voice-room/voice-room';
import { hideToast, showToast } from './components/toast/toast';
import {
  createChannel,
  createGroup,
  groupInviteCode,
  newGroupInviteCode,
  deleteChannel,
  deleteDmMessage,
  deleteGroupCascade,
  deleteMessage,
  leaveGroup,
  pinChannelMessage,
  pinDmMessage,
  removeMember,
  loadChannels,
  rotuloDaMidia,
  buildReplyTo,
  editDmMessage,
  editMessage,
  sendDmMessage,
  sendMessage,
  unpinMessages,
} from './lib/firestore';
import { formatBytes, initials } from './lib/format';
import { aoMudarVerComo, canLeaveGroup, isOwner, meuCastigo, meuTopo, OWNER_CANNOT_LEAVE, pode, vendoComoAgora, verComo } from './lib/permissions';
import { limitarComposer } from './components/chat/composer/composer';
import { acharMencoes, mencionaveis } from './lib/mencoes';
import type { Mencionavel } from './lib/mencoes';
import { editarCanal, ligarMencoes, ligarModoLento, mudarModoLento } from './lib/firestore';
import type { LimitesDoComposer } from './components/chat/composer/composer';
import type { ContextoDePermissao } from './lib/permissions';
import { PERMS_DAS_CONFIGURACOES } from './lib/permissoes';
import { isWellFormedInviteCode } from './lib/invite-code';
import { extractInviteCode, invitePath, inviteUrl, navigate } from './lib/router';
import { isMobileLayout, onLayoutChange, trackViewportHeight } from './lib/layout';
import { installContextMenus } from './context-menus';
import { createStore, screenShareSupported } from './state/store';
import { capturarAudioDoPc, loftDesktop } from './lib/desktop';
import { aoMudarPrefAparelho, ligarPrefAparelho, prefAparelho } from './lib/pref-aparelho';
import { jeitoDoIconeNoCelular } from './lib/avisos';
import { aoMudarPrefMensagens, ligarPrefMensagens } from './lib/pref-mensagens';
import { aplicarGuardar } from './lib/espaco';
import { openScreenPicker } from './components/screen-picker/screen-picker';
import type { AppState, Store } from './state/store';
import { channelSections } from './lib/channel-layout';
import { MAX_PINNED_MESSAGES } from './types/models';
import { animarChegada, movimentoReduzido, trocarComTransicao } from './lib/transition';
import type { MessageBase, PinnedMessage, ReplyTo } from './types/models';
import type { User } from 'firebase/auth';
import type { Channel, ChannelKind, Group, Member, MemberId, VoiceParticipant } from './types/models';
import type { ChannelCategory } from './lib/channel-layout';
import { textoDoErro } from './lib/firestore-errors';
import { ligarAvisos } from './lib/avisos';
import { acompanharJogando, aoMudarJogando, jogandoDe, ligarMeuJogo, pararJogando } from './lib/jogando';
import { capaPeloNome } from './lib/catalogo-jogos';
import { fundoDaCapa } from './components/servidor/capa';
import { abrirMeusCargos } from './components/servidor/entrada';
import { renderPagina } from './components/servidor/pagina';
import type { PaginaDados, PaginaPartes, SalaComGente } from './components/servidor/pagina';
import { abrirPerfilCompleto, fecharPerfilCompleto } from './components/perfil-completo/perfil-completo';
import type { AbaDoPerfil } from './components/perfil-completo/perfil-completo';
import { ligarAvisosDeInsignias, mostrarAvisoDeInsignia } from './components/insignias/insignias-ui';
import { contarConquista } from './lib/conquistas';
import { criarNaoLidas } from './lib/nao-lidas';
import { instalarArrastarParaResponder } from './lib/arrastar-responder';
import { aoMudarPrivacidadeDoVisto, mostrandoVisto, ouvirVistos, vistosDaLista } from './lib/vistos';
import type { Visto } from './lib/vistos';
import { abrirCartaoDeVistos, fecharCartaoDeVistos } from './components/chat/vistos-cartao';
import { mandarArquivos, mandarDocumentos, mandarVoz } from './lib/envios';
import type { Gravacao } from './lib/gravador';
import { ligarFigurinhas, usouFigurinha } from './lib/figurinhas';
import { anexoDaFigurinha } from './components/figurinhas/figurinha';
import type { Figurinha } from './lib/figurinhas';
import type { Midia } from './lib/firestore';

export interface AppHandle {
  element: HTMLElement;
  /** Seleciona um grupo de fora — usado ao voltar de um convite aceito. */
  focusGroup(groupId: string, naPagina?: boolean): void;
  destroy(): void;
}

/** A ~80px do fim ainda conta como "estou no fim". */
const STICK_TO_BOTTOM_PX = 80;

/** Quanto tempo a mensagem apontada por uma citação fica destacada. */
const HIGHLIGHT_MS = 1600;

/** Identidade da sessão para o rodapé da coluna de canais. */
/**
 * O PV que está NA TELA agora — ou null. `activeDmUid` sozinho não basta: ele
 * continua guardado quando a pessoa vai para um grupo (para o PV voltar igual),
 * e aí mensagem, áudio, foto e figurinha iam para o PV em vez do grupo.
 */
function pvAberto(state: AppState): MemberId | null {
  return state.view === 'home' ? state.activeDmUid : null;
}

function sessionMember(user: User, username: string): Member {
  const displayName = user.displayName ?? user.email ?? 'Sem nome';
  return {
    id: user.uid,
    displayName,
    initials: initials(displayName),
    status: 'online',
    ...(username === '' ? {} : { username }),
  };
}

/** Os eventos do servidor aberto (fora do mountApp: a página lê já no primeiro desenho). */
let eventosDoGrupo: EventoDoGrupo[] = [];
/** 1.0: as categorias de canais que a pessoa fechou, neste aparelho (`grupo/categoria`). */
const CHAVE_CATEGORIAS = 'loft:categorias-fechadas';
const categoriasFechadas = new Set<string>(
  (() => {
    try {
      const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE_CATEGORIAS) ?? '[]');
      return Array.isArray(salvo) ? salvo.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  })(),
);
/** 28/11: janela estreita no PC — o painel da direita abre por cima do chat (layout.css). */
const janelaEstreita = matchMedia('(min-width: 721px) and (max-width: 960px)');

/** Os atalhos chegam por UM ouvinte só; trocar de conta troca quem responde. */
let respondeAtalho: ((acao: string, fase: string) => void) | null = null;
let ouvindoAtalhos = false;
function ouvirAtalhos(responder: (acao: string, fase: string) => void): void {
  respondeAtalho = responder;
  if (ouvindoAtalhos) return;
  ouvindoAtalhos = true;
  loftDesktop()?.aoAtalho?.((acao, fase) => respondeAtalho?.(acao, fase));
}

export function mountApp(
  user: User,
  username: string,
  onFatalError: (error: unknown) => void,
  onSignOut: () => void,
): AppHandle {
  const me = sessionMember(user, username);
  const store: Store = createStore(user, onFatalError);
  // 1.0: as preferências deste aparelho e das mensagens (Configurações).
  const pararPrefsDoAparelho = [ligarPrefAparelho(user.uid), ligarPrefMensagens(user.uid)];
  aplicarGuardar();
  jeitoDoIconeNoCelular(prefAparelho().avisoIcone);
  pararPrefsDoAparelho.push(aoMudarPrefAparelho((p) => jeitoDoIconeNoCelular(p.avisoIcone)));

  /* 0.8.5: CARGOS — "posso fazer isto aqui?" segue a mesma regra do banco. */
  const ctxPerm = (state: AppState): ContextoDePermissao => ({
    group: state.view === 'group' ? (activeGroup(state) ?? null) : null,
    members: state.members,
    cargos: state.cargos,
    channels: state.channels,
  });
  const posso = (state: AppState, perm: string, canal?: string): boolean => pode(ctxPerm(state), user.uid, perm, canal);

  /*
   * "Ver o grupo como este cargo": uma faixa no topo diz isso e tem o botão
   * para voltar. Ligar/desligar redesenha tudo (canais, botões, caixa).
   */
  /* 0.8.5 MODO LENTO: quando mandei a última em cada canal (para a contagem na caixa). */
  const minhaUltimaEm = new Map<string, number>();
  let relogioDoLento = 0;
  const canalLento = (st: AppState, canal: string): number => {
    const c = st.channels.find((x) => x.id === canal);
    return c?.lento !== undefined && c.lento > 0 && !posso(st, 'ignorar-lento', canal) ? c.lento : 0;
  };
  ligarModoLento(
    (canal) => canalLento(store.getState(), canal) > 0,
    (canal) => {
      minhaUltimaEm.set(canal, Date.now());
      aplicarLimitesDoCargo(store.getState());
    },
  );

  /** 1.0: quem eu posso mencionar neste canal do servidor aberto. */
  const mencionaveisNoCanal = (st: AppState, canal: string): Mencionavel[] =>
    mencionaveis({ eu: user.uid, membros: st.members, cargos: st.cargos, pode: (p) => posso(st, p, canal) });
  ligarMencoes((grupo, canal, texto) => {
    const st = store.getState();
    return grupo === st.activeGroupId ? acharMencoes(texto, mencionaveisNoCanal(st, canal)) : {};
  });

  const faixaVerComo = el('div', { class: 'ver-como', role: 'status', hidden: true });
  aoMudarVerComo(() => {
    previous = null;
    render(store.getState());
  });
  function desenharVerComo(state: AppState): void {
    const cargoId = vendoComoAgora(state.view === 'group' ? state.activeGroupId : null);
    const cargo = state.cargos.find((c) => c.id === cargoId);
    faixaVerComo.hidden = cargoId === null;
    if (cargoId === null) return;
    const voltar = el('button', { class: 'ver-como__voltar', type: 'button' }, ['Voltar ao normal']);
    voltar.addEventListener('click', () => verComo(state.activeGroupId ?? '', null));
    faixaVerComo.replaceChildren(
      el('span', {}, ['👁 Vendo o servidor como ', el('b', {}, [cargo?.nome ?? 'cargo'])]),
      voltar,
    );
    if (!faixaVerComo.isConnected) document.body.append(faixaVerComo);
  }

  // A minha foto (etapa 2b) mora no perfil público: busca uma vez e redesenha
  // o meu cartão quando chegar.
  void publicProfile(user.uid)
    .then((perfil) => {
      if (perfil === null || !root.isConnected) return;
      // 0.12.5: o meu nome que brilha (insígnia especial) também — e o nome do perfil, que é o que todo mundo vê.
      if (perfil.brilho !== undefined) me.brilho = perfil.brilho;
      const nomeMudou = perfil.displayName !== '' && perfil.displayName !== me.displayName;
      if (nomeMudou) {
        me.displayName = perfil.displayName;
        me.initials = perfil.initials;
      }
      if (perfil.photo === undefined && perfil.brilho === undefined && !nomeMudou) return;
      if (perfil.photo !== undefined) me.photo = perfil.photo;
      previous = null;
      render(store.getState());
    })
    .catch(() => undefined);

  const root = document.createElement('div');
  root.className = 'app';

  let groupBarEl: HTMLElement | null = null;
  let channelListEl: HTMLElement | null = null;
  let memberListEl: HTMLElement | null = null;

  /**
   * Coluna do meio: ou a casca do chat, ou a sala de voz.
   *
   * `centerEl` é o que está lá agora; `centerMode` diz qual dos dois é. A casca
   * do chat é montada uma vez POR CANAL e só o slot de mensagens troca por
   * dentro — é isso que impede o texto do composer de sumir a cada mensagem que
   * chega.
   */
  let centerEl: HTMLElement | null = null;
  let centerMode: 'chat' | 'voice' | 'friends' | 'no-groups' | 'dm' | 'tela' | 'pagina' | null = null;
  let chat: ChatParts | null = null;
  /** 1.0: a página do servidor, enquanto está na coluna do meio. */
  let pagina: PaginaPartes | null = null;
  let paginaDe: string | null = null;
  let chatChannelId: string | null = null;
  /** Patch 9: a casca do chat foi montada enquanto os canais ainda chegavam. */
  let chatCarregando = false;
  let friends: FriendsScreenParts | null = null;
  /** Casca do PV — mesma ideia de `chat`/`chatChannelId`, uma por PESSOA. */
  let dmChat: DmChatParts | null = null;
  let dmChatFriendUid: string | null = null;
  /** O PV foi montado antes do perfil da pessoa chegar ("Usuário" no cabeçalho): monta de novo quando chegar. */
  let dmChatSemPerfil = false;
  /** O painel flutuante de fixadas do grupo, enquanto aberto — `null` quando fechado. */
  let pinsPanel: PinnedPanel | null = null;
  /** Aba do painel da direita do grupo (Agora, Membros, Fixadas). */
  let abaDoPainel: AbaDoPainel = accountAppearance().panelFirst;
  /* Etapa 5d: as abas que eu quero no painel, e a que abre primeiro. */
  let abasDoPainel: AbaDoPainel[] = accountAppearance().panelTabs;
  let primeiraAba: AbaDoPainel = abaDoPainel;

  let previous: AppState | null = null;

  /**
   * Quem está falando agora.
   *
   * Fora do estado de propósito: o motor emite dezenas de vezes por segundo e
   * isso re-renderizaria a sala inteira. O conjunto vive aqui só para ser
   * reaplicado quando a sala é reconstruída por outro motivo.
   */
  const speaking = new Set<string>();

  /* ------------------------------------------------------------------------ */
  /* Gavetas do mobile                                                         */
  /*                                                                           */
  /* O LAYOUT é feito pela media query; isto aqui é só o estado de aberta ou    */
  /* fechada, mais a integração com o botão de voltar do Android.              */
  /* ------------------------------------------------------------------------ */

  let drawer: 'left' | 'right' | null = null;
  /** Empilhei uma entrada de histórico para esta gaveta? */
  let drawerInHistory = false;

  /**
   * 07/12: no celular o painel DESLIZA (o da esquerda vem da esquerda, o da
   * direita vem da direita) e volta pelo mesmo lado. É uma classe de passagem
   * no #app: a tela pode trocar a coluna por uma nova no meio do caminho, e só
   * com `transition` a nova aparecia (ou sumia) de uma vez.
   */
  const CLASSES_DO_DESLIZE = ['gaveta-entra-left', 'gaveta-entra-right', 'gaveta-sai-left', 'gaveta-sai-right'];
  let fimDoDeslize: number | undefined;
  function deslizar(de: 'left' | 'right' | null, para: 'left' | 'right' | null): void {
    window.clearTimeout(fimDoDeslize);
    root.classList.remove(...CLASSES_DO_DESLIZE);
    if (movimentoReduzido()) return;
    root.classList.add(para === null ? `gaveta-sai-${de}` : `gaveta-entra-${para}`);
    fimDoDeslize = window.setTimeout(() => root.classList.remove(...CLASSES_DO_DESLIZE), 260);
  }

  function setDrawer(next: 'left' | 'right' | null): void {
    if (drawer === next) return;
    deslizar(drawer, next);
    drawer = next;
    root.classList.toggle('drawer-left', next === 'left');
    root.classList.toggle('drawer-right', next === 'right');

    if (next !== null && !drawerInHistory) {
      /*
       * ESTADO NOMEADO, não um pushState anônimo.
       *
       * O roteador escuta popstate. Sem o nome, ele não teria como distinguir
       * "fechei a gaveta" de "naveguei", e a rota seria reinterpretada. O
       * roteador também ignora popstate na mesma rota — as duas defesas juntas.
       */
      history.pushState({ loftDrawer: true }, '', location.href);
      drawerInHistory = true;
      return;
    }

    // Fechou por toque fora ou por botão: desfaz a entrada que eu empilhei.
    if (next === null && drawerInHistory && !closingFromPopstate) {
      drawerInHistory = false;
      history.back();
    }
  }

  /** Fechar veio do próprio popstate? Aí não dá para chamar history.back(). */
  let closingFromPopstate = false;

  const onPopState = (): void => {
    if (drawer === null) return;
    closingFromPopstate = true;
    drawerInHistory = false;
    setDrawer(null);
    closingFromPopstate = false;
  };
  window.addEventListener('popstate', onPopState);

  /** Toque fora da gaveta fecha. */
  const onPointerDownOutside = (event: PointerEvent): void => {
    if (drawer === null) return;
    const target = event.target as HTMLElement | null;
    // Menu (e a folha do celular) aberto a partir da gaveta não conta como "fora".
    if (target?.closest('.channels, .home-column, .group-bar, .members, .context-menu') !== null && target !== null) return;
    setDrawer(null);
  };
  document.addEventListener('pointerdown', onPointerDownOutside);

  /*
   * Atravessar o breakpoint com gaveta aberta deixaria uma coluna fixa por cima
   * do desktop, e uma entrada de histórico órfã comendo um toque no voltar.
   *
   * A CHAMADA DE VOZ não precisa de nada aqui: o DOM é o mesmo nos dois modos,
   * nada desmonta, e as conexões seguem de pé. É a razão de o corte ser por
   * media query.
   */
  const stopLayoutWatch = onLayoutChange(() => {
    setDrawer(null);
    /*
     * Redesenha para a faixa de chamada trocar de lugar (rodapé da coluna no
     * desktop, acima do composer no mobile).
     *
     * Isto reconstrói DOM, e só DOM: o store, o motor de voz e os elementos de
     * áudio e vídeo são donos deles mesmos e vivem fora da árvore. Uma chamada
     * atravessa o breakpoint sem sentir.
     */
    previous = null;
    render(store.getState());
  });
  const stopViewportWatch = trackViewportHeight(() => {
    // Teclado abrindo encurta a janela: a lista tem que continuar no fim.
    const list = centerEl?.querySelector<HTMLElement>('.messages');
    if (list !== null && list !== undefined) list.scrollTop = list.scrollHeight;
  });

  /* --- ações ------------------------------------------------------------- */

  const activeGroup = (state: AppState) =>
    state.groups.find((candidate) => candidate.id === state.activeGroupId);

  /**
   * As ações de grupo recebem um id.
   *
   * O menu de contexto pode ser aberto na bolinha de um grupo que NÃO é o ativo
   * — renomear ali tem que renomear aquele, não o que está na tela.
   */
  const groupById = (groupId: string) =>
    store.getState().groups.find((candidate) => candidate.id === groupId);

  const handleCreateGroup = (): void => {
    // 1.0: dois passos — o tipo (Amigos, Jogos, Escola, Do zero), depois foto e nome.
    abrirCriarServidor({ aoCriar: async ({ nome: name, modelo, foto }) => {
      const created = await createGroup(user.uid, name, { modelo, photo: foto });
      // Criar pelo "+" da barra de cima estando no Privado tem que ABRIR o
      // grupo novo — antes ele era criado e a tela continuava no Privado.
      store.setView('group');
      store.focusGroup(created.groupId, created.generalChannelId);
      // 0.20 celular: criou pelo "+" do painel — fecha e cai no chat do grupo novo.
      setDrawer(null);
      // O código do grupo já nasce com ele (16/11/2026). Falhou? A janela
      // "Convidar pessoas" cria na hora.
      void groupInviteCode(created.groupId, name.trim(), user.uid).catch(() => {});
      // Os cargos do tipo (ex.: Moderador) só o carteiro cria: vão logo depois, sem segurar a tela.
      const cargos = modeloPorId(modelo).cargos;
      if (cargos.length > 0) {
        void (async () => {
          for (const c of cargos) {
            const id = await criarCargo(created.groupId);
            await salvarCargo(created.groupId, id, { nome: c.nome, cor: c.cor, icone: c.icone, imagem: '', separado: c.separado, mencionavel: true, permissoes: c.permissoes });
          }
        })().catch(() => showToast('O servidor foi criado, mas não deu para criar os cargos dele. Dá para criar em Configurações → Pessoas → Cargos.'));
      }
    } });
  };

  /** O "+" ao lado dos grupos: criar um ou entrar num com o código. */
  const handleAddGroup = (anchor: HTMLElement): void => {
    openGroupMenu(anchor, [
      { label: 'Criar servidor', onSelect: handleCreateGroup },
      { label: 'Entrar num servidor', onSelect: () => openJoinGroupDialog(handleJoinByCode) },
    ]);
  };

  /**
   * 1.0: criar canal do jeito novo — tipo, nome, categoria e "privado" na
   * mesma janela. Pelo "+" de uma categoria ela já vem escolhida.
   */
  const handleCreateChannel = (categoria?: string, tipo?: ChannelKind): void => {
    const state = store.getState();
    const group = activeGroup(state);
    if (group === undefined) return;
    const groupId = group.id;
    abrirCriarCanal({
      categorias: group.categories ?? [],
      ...(categoria === undefined ? {} : { categoria }),
      ...(tipo === undefined ? {} : { tipo }),
      cargos: state.cargos,
      podePrivado: posso(state, 'permissoes-canais'),
      aoCriar: async ({ nome, tipo: t, categoria: cat, privado, quemVe }) => {
        const id = await createChannel(groupId, nome, t, store.getState().channels, cat === '' ? {} : { categoryId: cat });
        if (privado) {
          await pedirAoCarteiro(groupId, 'regras', { canal: id, regras: regrasDePrivado({}, t === 'voice', true, quemVe) }).catch(() => {
            showToast('O canal foi criado, mas não deu para deixar privado. Tente em Editar canal → Permissões.');
          });
        }
        recalcularDepois(groupId);
      },
    });
  };

  /** 1.0: a janela "Editar canal" — tudo do canal num lugar só. */
  const handleEditarCanal = (channelId: string, aba?: 'geral' | 'permissoes'): void => {
    const state = store.getState();
    const group = activeGroup(state);
    const canal = state.channels.find((c) => c.id === channelId);
    if (group === undefined || canal === undefined) return;
    abrirEditarCanal({
      canal,
      categorias: group.categories ?? [],
      cargos: state.cargos,
      pode: {
        editar: posso(state, 'editar-canais', channelId),
        permissoes: posso(state, 'permissoes-canais', channelId),
        apagar: posso(state, 'apagar-canais', channelId),
      },
      ...(aba === undefined ? {} : { aba }),
      ultimoDeTexto: canal.kind === 'text' && state.channels.filter((c) => c.kind === 'text').length === 1,
      aoSalvar: (novo) => editarCanal(canal, novo, store.getState().channels),
      aoSalvarRegras: async (regras) => {
        await pedirAoCarteiro(group.id, 'regras', { canal: channelId, regras });
      },
      aoAvancado: () => abrirPermissoes({ canal: channelId }),
      aoApagar: () => handleDeleteChannel(channelId),
    });
  };

  /** 1.0: categorias — criar (com privada) e a janela "Editar categoria". */
  const handleCriarCategoria = (): void => {
    const st = store.getState();
    const group = activeGroup(st);
    if (group === undefined) return;
    abrirCriarCategoria({
      cargos: st.cargos,
      podePrivado: posso(st, 'permissoes-canais'),
      aoCriar: async ({ nome, privado, quemVe }) => {
        const atual = activeGroup(store.getState()) ?? group;
        const id = await criarCategoria(group.id, atual.categories ?? [], nome);
        if (privado) {
          await pedirAoCarteiro(group.id, 'regras', { categoria: id, regras: regrasDeCategoriaPrivada({}, true, quemVe) }).catch(() => {
            showToast('A categoria foi criada, mas não deu para deixar privada. Tente em Editar categoria → Permissões.');
          });
        }
      },
    });
  };

  const handleEditarCategoria = (categoryId: string): void => {
    const st = store.getState();
    const group = activeGroup(st);
    const cats = group?.categories ?? [];
    const cat = cats.find((c) => c.id === categoryId);
    if (group === undefined || cat === undefined) return;
    const daqui = (): ChannelCategory[] => activeGroup(store.getState())?.categories ?? [];
    abrirEditarCategoria({
      nome: cat.name,
      quantos: st.channels.filter((c) => c.categoryId === categoryId).length,
      regras: group.permsCategorias?.[categoryId] ?? {},
      cargos: st.cargos,
      pode: {
        renomear: posso(st, 'gerenciar-categorias'),
        permissoes: posso(st, 'permissoes-canais'),
        ordem: posso(st, 'ordenar-canais') || posso(st, 'gerenciar-categorias'),
        apagar: posso(st, 'gerenciar-categorias'),
      },
      posicao: cats.indexOf(cat),
      total: cats.length,
      aoRenomear: (nome) => renomearCategoria(group.id, daqui(), categoryId, nome),
      aoSalvarRegras: async (regras) => {
        await pedirAoCarteiro(group.id, 'regras', { categoria: categoryId, regras });
      },
      aoMover: async (direcao) => {
        const lista = [...daqui()];
        const i = lista.findIndex((c) => c.id === categoryId);
        const j = i + direcao;
        if (i < 0 || j < 0 || j >= lista.length) return;
        [lista[i], lista[j]] = [lista[j]!, lista[i]!];
        await saveChannelLayout(group.id, lista, true, []);
      },
      aoAvancado: () => abrirPermissoes({ categoria: categoryId, nome: daqui().find((c) => c.id === categoryId)?.name ?? cat.name }),
      aoApagar: () => handleApagarCategoria(categoryId),
    });
  };

  const handleApagarCategoria = (categoryId: string): void => {
    const state = store.getState();
    const group = activeGroup(state);
    const cat = group?.categories?.find((c) => c.id === categoryId);
    if (group === undefined || cat === undefined) return;
    const dela = state.channels.filter((c) => c.categoryId === categoryId).map((c) => c.id);
    openConfirmDialog({
      title: 'Apagar categoria',
      description: dela.length === 0
        ? `A categoria ${cat.name} está vazia e vai sumir.`
        : `A categoria ${cat.name} some, mas os ${dela.length === 1 ? 'canal dela fica' : `${dela.length} canais dela ficam`} no servidor, sem categoria.`,
      confirmLabel: 'Apagar categoria',
      busyLabel: 'Apagando…',
      failureMessage: 'Não deu para apagar a categoria.',
      async onConfirm(controller) {
        await apagarCategoria(group.id, group.categories ?? [], categoryId, dela);
        controller.close();
      },
    });
  };

  const handleInvite = (): void => {
    const group = activeGroup(store.getState());
    if (group === undefined) return;
    // O nome vai junto: as regras só deixam MEMBROS lerem o doc do grupo, e quem
    // abre o convite ainda não é membro.
    openInviteDialog({
      codigo: () => groupInviteCode(group.id, group.name, user.uid),
      trocar: () => newGroupInviteCode(group.id, group.name, user.uid),
      link: inviteUrl,
    });
  };

  /** Copia o código do grupo (o mesmo de "Convidar pessoas"). */
  const handleCopyInvite = (groupId: string): void => {
    const group = groupById(groupId);
    if (group === undefined) return;
    void groupInviteCode(group.id, group.name, user.uid)
      .then((code) => navigator.clipboard.writeText(code))
      .then(() => showToast('Código do servidor copiado.'))
      .catch((error: unknown) => {
        console.error('Não foi possível copiar o convite.', error);
        showToast('Não foi possível gerar o convite.');
      });
  };

  /**
   * Banner do grupo ABERTO (etapa 3a), escutado ao vivo em `groupArt/` —
   * uma escuta só, trocada quando o grupo muda. Ao vivo porque o dono pode
   * trocar o banner com todo mundo dentro (e leitura única ficava velha).
   */
  let bannerAtual: { groupId: string; banner: string | undefined; parar: () => void } | null = null;

  function bannerDoGrupo(groupId: string): string | undefined {
    if (bannerAtual?.groupId === groupId) return bannerAtual.banner;
    bannerAtual?.parar();
    const escuta: { groupId: string; banner: string | undefined; parar: () => void } = {
      groupId,
      banner: undefined,
      parar: () => undefined,
    };
    bannerAtual = escuta;
    escuta.parar = watchGroupBanner(groupId, (banner) => {
      if (bannerAtual !== escuta || escuta.banner === banner) return;
      escuta.banner = banner;
      pintarCapa(store.getState());
    });
    return undefined;
  }

  /**
   * 1.0: a capa do servidor aberto (banner, ou a cor dele) mora numa variável
   * do CSS. Os canais e a página usam a mesma, e trocar o banner não
   * redesenha nada.
   */
  let capaPintada = '';
  function pintarCapa(state: AppState): void {
    const group = activeGroup(state);
    const capa = group === undefined ? 'none' : fundoDaCapa(group, bannerDoGrupo(group.id));
    if (capa === capaPintada) return;
    capaPintada = capa;
    root.style.setProperty('--capa-servidor', capa);
  }

  const handleGroupSettings = (groupId?: string): void => {
    const state = store.getState();
    const group = groupId === undefined ? activeGroup(state) : groupById(groupId);
    if (group === undefined) return;
    const aberto = group.id === state.activeGroupId;
    // De outro grupo o app não sabe as permissões: só o dono abre de lá.
    const podeAqui = (perm: string): boolean => (aberto ? posso(store.getState(), perm) : isOwner(group, user.uid));
    if (!PERMS_DAS_CONFIGURACOES.some(podeAqui)) return;
    void (aberto ? Promise.resolve(state.channels) : loadChannels(group.id)).then(
      (channels) =>
        openGroupSettings({
          group,
          // De outro grupo o app não tem a lista de membros: a prévia mostra só o resto.
          memberCount: aberto ? state.members.length : 0,
          channels,
          eu: user.uid,
          pode: podeAqui,
          ...(aberto
            ? {
                aoPermissoes: abrirPermissoes,
                acoesDosCanais: {
                  editarCanal: (id: string) => handleEditarCanal(id),
                  criarCanal: (categoria?: string) => handleCreateChannel(categoria),
                  criarCategoria: handleCriarCategoria,
                  editarCategoria: handleEditarCategoria,
                },
                aoModerar: (memberId: string, acao: 'apelido' | 'castigo' | 'tirar-castigo' | 'expulsar' | 'banir') =>
                  acao === 'expulsar' ? handleRemoveMember(memberId) : moderar(memberId, acao),
                ouvirCanais: (aoMudar: (canais: Channel[], categorias: ChannelCategory[]) => void) =>
                  store.subscribe((st) => {
                    const g = activeGroup(st);
                    if (g?.id === group.id) aoMudar(st.channels, g.categories ?? []);
                  }),
              }
            : {}),
          aoVerComo: (cargoId) => {
            verComo(group.id, cargoId);
            showToast('Vendo o servidor como este cargo. Use "Voltar ao normal" no topo para sair.');
          },
        }),
      () => showToast('Não deu para abrir as configurações do servidor agora.'),
    );
  };

  const handleLeaveGroup = (groupId?: string): void => {
    const group = groupId === undefined ? activeGroup(store.getState()) : groupById(groupId);
    if (group === undefined) return;
    openLeaveGroupDialog(group.name, async () => {
      await leaveGroup(group.id, user.uid);
    });
  };

  const handleDeleteGroup = (groupId?: string): void => {
    const group = groupId === undefined ? activeGroup(store.getState()) : groupById(groupId);
    if (group === undefined) return;
    openDeleteGroupDialog(group.name, async (onProgress) => {
      await deleteGroupCascade(group.id, user.uid, onProgress);
    });
  };

  /*
   * Desfazer amizade e bloquear PERGUNTAM antes (revisão 23/11/2026): no
   * celular um toque fora do lugar desfazia a amizade na hora, sem volta.
   */
  const nomeDoAmigo = (uid: MemberId): string =>
    store.getState().friendProfiles.get(uid)?.displayName ?? 'essa pessoa';

  const handleRemoveFriend = (friendshipId: string, uid: MemberId): void => {
    openConfirmDialog({
      title: 'Desfazer amizade',
      description: `Você e ${nomeDoAmigo(uid)} deixam de ser amigos. Dá para mandar outro pedido depois.`,
      confirmLabel: 'Desfazer amizade',
      busyLabel: 'Desfazendo…',
      failureMessage: 'Não foi possível desfazer a amizade.',
      async onConfirm(controller) {
        await removeFriendship(friendshipId);
        controller.close();
      },
    });
  };

  const handleBlock = (uid: MemberId): void => {
    const st = store.getState();
    const amigo = st.friendships.some((f) => f.members.includes(uid) && f.members.includes(user.uid));
    const nome = amigo ? nomeDoAmigo(uid) : (st.members.find((m) => m.id === uid)?.displayName ?? 'essa pessoa');
    openConfirmDialog({
      title: 'Bloquear',
      description:
        (amigo
          ? `${nome} deixa de ser seu amigo e não consegue mais te mandar pedido nem falar com você no privado. `
          : `${nome} não consegue te mandar pedido nem falar com você no privado. `) +
        'Nos servidores, as mensagens dela ficam escondidas para você. Dá para desbloquear depois.',
      confirmLabel: 'Bloquear',
      busyLabel: 'Bloqueando…',
      failureMessage: 'Não foi possível bloquear.',
      async onConfirm(controller) {
        await blockUser(user.uid, uid, amigo);
        controller.close();
      },
    });
  };

  const handleDeleteChannel = (channelId: string): void => {
    const state = store.getState();
    const channel = state.channels.find((c) => c.id === channelId);
    if (channel === undefined || state.activeGroupId === null) return;
    const groupId = state.activeGroupId;

    openConfirmDialog({
      title: 'Apagar canal',
      description: `As mensagens de ${channel.name} vão junto, para todo mundo. Não dá para desfazer.`,
      confirmLabel: 'Apagar canal',
      busyLabel: 'Apagando…',
      failureMessage: 'Não foi possível apagar o canal.',
      async onConfirm(controller) {
        await deleteChannel(groupId, channelId);
        controller.close();
      },
    });
  };

  const handleRemoveMember = (memberId: MemberId): void => {
    const state = store.getState();
    const member = state.members.find((m) => m.id === memberId);
    if (member === undefined || state.activeGroupId === null) return;
    const groupId = state.activeGroupId;

    openConfirmDialog({
      title: 'Remover do servidor',
      description:
        `${member.displayName} perde o acesso às conversas deste servidor. ` +
        'As mensagens que já escreveu continuam lá.',
      confirmLabel: 'Remover',
      busyLabel: 'Removendo…',
      failureMessage: 'Não foi possível remover a pessoa.',
      async onConfirm(controller) {
        // 0.8.5: pelo carteiro (confere "Expulsar" + hierarquia e anota no
        // registro). Sem carteiro (fora do ar), o dono ainda remove direto.
        try {
          await expulsar(groupId, memberId);
        } catch (erro) {
          const dono = isOwner(activeGroup(store.getState()) ?? null, user.uid);
          if (!dono || !(erro instanceof Error) || !erro.message.startsWith('Sem conexão')) throw erro;
          await removeMember(groupId, memberId);
        }
        controller.close();
      },
    });
  };

  /**
   * Apaga mensagem de grupo OU de PV — a distinção é `pvAberto` (PV na tela), o
   * mesmo critério usado no resto do app (as duas telas nunca convivem).
   */
  const handleDeleteMessage = (messageId: string, sala = false): void => {
    const emDm = !sala && pvAberto(store.getState()) !== null;
    openConfirmDialog({
      title: 'Apagar mensagem',
      description: emDm
        ? 'Ela some para os dois lados da conversa. Não dá para desfazer.'
        : sala
          ? 'Ela some para todo mundo da sala. Não dá para desfazer.'
          : 'Ela some para todo mundo do canal. Não dá para desfazer.',
      confirmLabel: 'Apagar',
      busyLabel: 'Apagando…',
      failureMessage: 'Não foi possível apagar a mensagem.',
      async onConfirm(controller) {
        // Fecha quando apaga DE VERDADE, mesmo depois do tempo limite (internet
        // lenta): antes ficava o erro na tela com a mensagem já apagada.
        await (emDm ? deleteDmMessage : deleteMessage)(messageId, () => controller.close());
      },
    });
  };

  /**
   * Fixa OU desafixa — grupo ou PV, `pvAberto` decide, mesmo
   * critério do resto do app. Desafixar remove TODOS os ids daquele
   * `messageId` de uma vez (a corrida rara do PV — os dois participantes
   * fixando a mesma mensagem ao mesmo tempo — pode deixar mais de um
   * documento; ver `pinned-list.ts`).
   */
  const handleTogglePinMessage = (messageId: string, sala = false): void => {
    const state = store.getState();
    const scopePins = sala
      ? state.roomPinnedMessages
      : pvAberto(state) !== null
        ? state.pinnedDmMessages
        : state.pinnedMessages;
    const existingIds = scopePins.filter((p) => p.messageId === messageId).map((p) => p.id);

    if (existingIds.length > 0) {
      void unpinMessages(existingIds).catch((error: unknown) => {
        console.error('Falha ao desafixar a mensagem.', error);
        showToast('Não foi possível desafixar.');
      });
      return;
    }

    if (scopePins.length >= MAX_PINNED_MESSAGES) {
      showToast(`Teto de ${MAX_PINNED_MESSAGES} fixadas. Desafixe algo antes de fixar outra.`);
      return;
    }

    // Chat da sala (etapa 8b): mesma coleção, com o id do canal de voz.
    if (sala) {
      const alvo = state.roomMessages.find((m) => m.id === messageId);
      if (alvo === undefined) return;
      const autor = state.members.find((m) => m.id === alvo.authorId);
      void pinChannelMessage(alvo.groupId, alvo.channelId, alvo, autor?.displayName ?? 'Usuário', user.uid).catch(
        (error: unknown) => {
          console.error('Falha ao fixar a mensagem.', error);
          showToast('Não foi possível fixar.');
        },
      );
      return;
    }

    const friendUid = pvAberto(state);
    if (friendUid !== null) {
      const alvo = state.dmMessages.find((m) => m.id === messageId);
      if (alvo === undefined) return;
      const nome =
        alvo.authorId === user.uid ? me.displayName : friendDisplayName(state, alvo.authorId);
      void pinDmMessage(pairId(user.uid, friendUid), alvo, nome, user.uid).catch(
        (error: unknown) => {
          console.error('Falha ao fixar a mensagem.', error);
          showToast('Não foi possível fixar.');
        },
      );
      return;
    }

    if (state.activeGroupId === null || state.activeChannelId === null) return;
    const alvo = state.messages.find((m) => m.id === messageId);
    if (alvo === undefined) return;
    const autor = state.members.find((m) => m.id === alvo.authorId);
    void pinChannelMessage(
      state.activeGroupId,
      state.activeChannelId,
      alvo,
      autor?.displayName ?? 'Usuário',
      user.uid,
    ).catch((error: unknown) => {
      console.error('Falha ao fixar a mensagem.', error);
      showToast('Não foi possível fixar.');
    });
  };

  /**
   * Monta o menu do grupo pelo papel.
   *
   * O que eu não posso fazer SOME — não fica cinza. A única exceção é o dono e o
   * "Sair do grupo": esconder ali esconderia a explicação de por que não dá.
   */
  const handleOpenGroupMenu = (anchor: HTMLElement): void => {
    const state = store.getState();
    const group = activeGroup(state) ?? null;
    if (group === null) return;

    const owner = isOwner(group, user.uid);
    const items: GroupMenuItem[] = [];

    // 0.8.5: cada item com a sua permissão.
    if (PERMS_DAS_CONFIGURACOES.some((p) => posso(state, p))) {
      items.push({ label: 'Configurações do servidor', onSelect: () => handleGroupSettings() });
    }
    if (posso(state, 'criar-canais')) items.push({ label: 'Criar canal', onSelect: () => handleCreateChannel() });
    if (posso(state, 'gerenciar-categorias')) items.push({ label: 'Criar categoria', onSelect: handleCriarCategoria });
    if (posso(state, 'criar-convites')) items.push({ label: 'Convidar pessoas', onSelect: handleInvite });

    // Etapa 3d: qualquer membro (dono também) dá apelido ou tira o nome da aba.
    items.push({ label: 'Apelido do servidor', onSelect: () => handleOpenSettings('grupos') });

    items.push({
      label: 'Sair do servidor',
      onSelect: handleLeaveGroup,
      separatorBefore: true,
      disabled: !canLeaveGroup(group, user.uid),
      ...(owner ? { reason: OWNER_CANNOT_LEAVE } : {}),
    });

    if (owner) {
      items.push({ label: 'Apagar servidor', onSelect: handleDeleteGroup, danger: true });
    }

    openGroupMenu(anchor, items);
  };

  /**
   * Entrar em grupo colando o link ou o código.
   *
   * Só o FORMATO é conferido aqui — nada de ida ao servidor. Passando, navega
   * para a tela de convite que já existe desde a etapa 3, que é quem sabe buscar
   * o convite, dizer de qual grupo é e tratar código que não corresponde a nada.
   *
   * Devolve a mensagem de erro para o campo, ou null quando aceitou.
   */
  const handleJoinByCode = (raw: string): string | null => {
    if (raw.trim() === '') return 'Cole o link ou o código do convite.';

    const code = extractInviteCode(raw);
    if (!isWellFormedInviteCode(code)) {
      return 'Isso não parece um convite do Loftchat. Confira o link ou o código.';
    }

    navigate(invitePath(code));
    return null;
  };

  /**
   * Entrar num canal de voz pode ser RECUSADO — sala cheia, ou outra aba minha
   * já conectada. O store devolve o motivo e a recusa aparece na tela; entrar
   * num canal e não acontecer nada seria o pior desfecho possível.
   */
  /**
   * 0.17.0 MESA DE SONS: os 12 sons num quadrinho ao lado do botão. Tocar
   * manda o aviso para a sala (cada um toca na própria máquina) e toca aqui.
   */
  const abrirMesaDeSons = (botao: HTMLElement): void => {
    document.querySelector('.mesa-sons')?.remove();
    const st = store.getState();
    const voz = st.voice;
    if (voz === null) return;
    const mesa = el('div', { class: 'mesa-sons', role: 'dialog', 'aria-label': 'Mesa de sons' }, [
      el('div', { class: 'mesa-sons__grade' }, SONS.map((som) => {
        const b = el('button', { class: 'mesa-sons__som', type: 'button', 'data-som': som.id }, [el('span', { 'aria-hidden': 'true' }, [som.emoji]), el('small', {}, [som.nome])]);
        b.addEventListener('click', () => {
          void tocarNaSala(voz.groupId, voz.channelId, user.uid, som.id).then(
            (foi) => {
              if (!foi) showToast('Calma: um som a cada 3 segundos.');
              else tocarSom(som.id);
            },
            () => showToast('Não deu para tocar o som.'),
          );
        });
        return b;
      })),
      el('small', { class: 'mesa-sons__dica' }, ['Todo mundo da sala ouve. O volume fica em Configurações → Voz e vídeo.']),
    ]);
    document.body.append(mesa);
    const r = botao.getBoundingClientRect();
    mesa.style.left = `${Math.max(8, Math.min(window.innerWidth - mesa.offsetWidth - 8, r.left + r.width / 2 - mesa.offsetWidth / 2))}px`;
    mesa.style.top = `${Math.max(8, r.top - mesa.offsetHeight - 10)}px`;
    const fora = (e: PointerEvent): void => {
      if (!mesa.contains(e.target as Node) && e.target !== botao && !botao.contains(e.target as Node)) fechar();
    };
    const tecla = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') fechar();
    };
    function fechar(): void {
      mesa.remove();
      document.removeEventListener('pointerdown', fora, true);
      document.removeEventListener('keydown', tecla, true);
    }
    requestAnimationFrame(() => {
      document.addEventListener('pointerdown', fora, true);
      document.addEventListener('keydown', tecla, true);
    });
  };

  /** 0.17.0 FILTROS DA CÂMERA: escolher muda na hora (a câmera religa com o filtro). */
  const abrirFiltros = (botao: HTMLElement): void => {
    const atual = filtroAtual();
    openMenu(
      { rect: botao.getBoundingClientRect() },
      FILTRO_IDS.map((id) => ({
        label: `${id === atual ? '✓ ' : ''}${FILTROS[id].nome}`,
        onSelect: () => {
          mudarFiltro(id);
          void store.reaplicarFiltroDaCamera();
        },
      })),
      { titulo: 'Filtro da câmera' },
    );
  };

  /*
   * 0.17.0 SALA DE ESPERA: na sala com espera e gente dentro, quem chega
   * pede para entrar e espera; quem pode editar o canal entra direto.
   */
  let cancelarEspera: (() => void) | null = null;
  const esperarParaEntrar = (channelId: string, nomeDaSala: string): void => {
    const st = store.getState();
    if (st.activeGroupId === null) return;
    cancelarEspera?.();
    const modal = openModal({
      title: 'Sala de espera',
      description: `Esperando alguém em ${nomeDaSala} deixar você entrar…`,
      body: el('div', { class: 'espera-modal' }, [el('span', { class: 'espera-modal__pontos', 'aria-hidden': 'true' }, ['• • •'])]),
      confirmLabel: 'Desistir',
      // Fechar de qualquer jeito (Desistir, Esc, fora) cancela o pedido.
      onClose: () => {
        cancelarEspera?.();
        cancelarEspera = null;
      },
    });
    cancelarEspera = pedirParaEntrar(st.activeGroupId, channelId, user.uid, me.displayName, (deixou) => {
      cancelarEspera = null;
      modal.close();
      if (!deixou) {
        showToast('Não deixaram você entrar agora.');
        return;
      }
      void store.enterVoice(channelId).then((refusal) => {
        if (refusal !== null) showToast(refusal);
      });
    });
  };

  const handleEnterVoice = (channelId: string): void => {
    // 0.8.5: "Entrar" na sala; sem "Falar", entra com o microfone desligado.
    const agora = store.getState();
    if (!posso(agora, 'entrar', channelId)) {
      showToast('Você não tem permissão para entrar nesta sala.');
      return;
    }
    // 0.17.0: sala de espera (com gente dentro; quem edita o canal passa direto).
    const canalDaSala = agora.channels.find((c) => c.id === channelId);
    const temGente = agora.voiceParticipants.some((p) => p.channelId === channelId && p.uid !== user.uid);
    if (canalDaSala?.espera === true && temGente && agora.voice?.channelId !== channelId && !posso(agora, 'editar-canais', channelId)) {
      esperarParaEntrar(channelId, canalDaSala.name);
      return;
    }
    if (!posso(agora, 'falar', channelId) && !agora.voiceMuted) store.toggleMute();
    void store.enterVoice(channelId).then((refusal) => {
      if (refusal !== null) showToast(refusal);
    });
  };

  /**
   * Começa a responder a uma mensagem: a faixa aparece acima do composer.
   * Grupo ou PV — `pvAberto` decide onde procurar a mensagem e o
   * nome do autor, as duas telas nunca convivem.
   */
  /*
   * ENCAMINHAR (0.11.0): a mesma mensagem (texto e/ou o arquivo, que já está
   * no carteiro — não sobe de novo) vai para até 5 conversas, marcada como
   * "Encaminhada". Visualização única e registro de ligação não vão.
   */
  const handleForwardMessage = async (messageId: string, tipo: 'pv' | 'grupo', sala: boolean): Promise<void> => {
    const state = store.getState();
    const lista: MessageBase[] = sala ? state.roomMessages : tipo === 'pv' ? state.dmMessages : state.messages;
    const alvo = lista.find((m) => m.id === messageId);
    if (alvo === undefined) return;
    if (alvo.unica !== undefined || alvo.chamada !== undefined) {
      showToast('Essa mensagem não dá para encaminhar.');
      return;
    }
    const nomeDe = (uid: string): string =>
      uid === user.uid ? me.displayName : (state.friendProfiles.get(uid)?.displayName ?? state.members.find((m) => m.id === uid)?.displayName ?? 'Alguém');
    const recentes: Destino[] = [...state.dmThreads]
      .sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? ''))
      .map((t) => t.members.find((m) => m !== user.uid) ?? '')
      .filter((uid) => uid !== '' && state.friendProfiles.has(uid))
      .slice(0, 8)
      .map((uid) => {
        const p = state.friendProfiles.get(uid)!;
        return { chave: `pv:${uid}`, nome: p.displayName, sub: 'Privado', pessoa: { uid, initials: p.initials, photo: p.photo } };
      });
    // Os canais de texto de todos os meus grupos (lidos agora: só o grupo aberto fica na memória).
    const porGrupo = await Promise.all(
      state.groups.map(async (g) => {
        const canais = g.id === state.activeGroupId ? state.channels : await loadChannels(g.id).catch(() => []);
        return canais.filter((c) => c.kind === 'text').map((c): Destino => ({ chave: `canal:${g.id}/${c.id}`, nome: `#${c.name}`, sub: g.name }));
      }),
    );
    const anexo = alvo.attachment !== undefined && alvo.kind !== 'text' ? { kind: alvo.kind, attachment: alvo.attachment } : undefined;
    const resumo =
      alvo.body !== '' ? alvo.body : anexo !== undefined ? `${alvo.attachment!.fileName}${alvo.kind === 'file' ? ` · ${formatBytes(alvo.attachment!.sizeBytes)}` : ''}` : '';
    abrirEncaminhar({
      autor: nomeDe(alvo.authorId),
      resumo: anexo !== undefined && alvo.kind !== 'file' ? rotuloDaMidia(alvo.kind) + (alvo.body !== '' ? ` · ${alvo.body}` : '') : resumo,
      recentes,
      canais: porGrupo.flat(),
      aoEncaminhar: async (destinos, comentario) => {
        const falhas: string[] = [];
        for (const d of destinos) {
          try {
            if (d.chave.startsWith('pv:')) {
              const amigo = d.chave.slice(3);
              await sendDmMessage(user.uid, amigo, alvo.body, undefined, anexo, undefined, { encaminhada: true });
              if (comentario !== '') await sendDmMessage(user.uid, amigo, comentario);
            } else {
              const [g, c] = d.chave.slice(6).split('/') as [string, string];
              await sendMessage(g, c, user.uid, alvo.body, undefined, anexo, { encaminhada: true });
              if (comentario !== '') await sendMessage(g, c, user.uid, comentario);
            }
          } catch {
            falhas.push(d.nome);
          }
        }
        if (falhas.length === 0) showToast(destinos.length === 1 ? `Encaminhada para ${destinos[0]!.nome}.` : `Encaminhada para ${destinos.length} conversas.`);
        return falhas;
      },
    });
  };

  /**
   * 0.16.5 MANDAR PARA O LOFT: chegou algo pelo "Compartilhar" do Android
   * (foto, vídeo, link, texto). Abre a escolha de destinos (até 5, a mesma
   * tela do Encaminhar) com a prévia, e manda pelos envios de sempre.
   */
  const destinosParaMandar = async (): Promise<{ recentes: Destino[]; canais: Destino[] }> => {
    const state = store.getState();
    const recentes: Destino[] = [...state.dmThreads]
      .sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? ''))
      .map((t) => t.members.find((m) => m !== user.uid) ?? '')
      .filter((uid) => uid !== '' && state.friendProfiles.has(uid) && !state.blockedUids.includes(uid))
      .slice(0, 12)
      .map((uid) => {
        const p = state.friendProfiles.get(uid)!;
        return { chave: `pv:${uid}`, nome: p.displayName, sub: 'Privado', pessoa: { uid, initials: p.initials, photo: p.photo } };
      });
    const porGrupo = await Promise.all(
      state.groups.map(async (g) => {
        const canais = g.id === state.activeGroupId ? state.channels : await loadChannels(g.id).catch(() => []);
        return canais.filter((c) => c.kind === 'text').map((c): Destino => ({ chave: `canal:${g.id}/${c.id}`, nome: `#${c.name}`, sub: g.name }));
      }),
    );
    return { recentes, canais: porGrupo.flat() };
  };

  const handleCompartilhado = async (c: Compartilhado): Promise<void> => {
    const { recentes, canais } = await destinosParaMandar();
    const midias = c.arquivos.filter((a) => /^(image|video)\//.test(a.type));
    const documentos = c.arquivos.filter((a) => !/^(image|video)\//.test(a.type));
    const urls: string[] = [];
    const previa = el('div', { class: 'compartilhado' }, [
      el('b', {}, [c.arquivos.length === 0 ? 'Mandar para…' : `${c.arquivos.length} ${c.arquivos.length === 1 ? 'arquivo' : 'arquivos'}`]),
      el(
        'div',
        { class: 'compartilhado__fila' },
        c.arquivos.slice(0, 6).map((a) => {
          if (a.type.startsWith('image/')) {
            const u = URL.createObjectURL(a);
            urls.push(u);
            return el('img', { class: 'compartilhado__img', src: u, alt: a.name });
          }
          return el('span', { class: 'compartilhado__arquivo' }, [a.type.startsWith('video/') ? `🎬 ${a.name}` : `📄 ${a.name}`]);
        }),
      ),
    ]);
    abrirEncaminhar({
      autor: '',
      resumo: '',
      titulo: 'Mandar para…',
      botao: 'Enviar',
      botaoOcupado: 'Enviando…',
      previa,
      recentes,
      canais,
      marcados: c.destino !== '' && [...recentes, ...canais].some((d) => d.chave === c.destino) ? [c.destino] : [],
      comentarioInicial: c.texto,
      aoEncaminhar: async (destinos, comentario) => {
        const falhas: string[] = [];
        for (const d of destinos) {
          let deuErro = false;
          const erro = (texto: string): void => {
            deuErro = true;
            showToast(texto);
          };
          try {
            const enviar = d.chave.startsWith('pv:')
              ? (midia: Midia | undefined, texto: string): Promise<void> => sendDmMessage(user.uid, d.chave.slice(3), texto, undefined, midia)
              : (midia: Midia | undefined, texto: string): Promise<void> => {
                  const [g, ch] = d.chave.slice(6).split('/') as [string, string];
                  return sendMessage(g, ch, user.uid, texto, undefined, midia);
                };
            const alvo = d.chave.startsWith('pv:') ? d.chave : `canal:${d.chave.split('/')[1] ?? ''}`;
            let legenda = comentario;
            if (midias.length > 0) {
              await mandarArquivos(alvo, midias, legenda, (m, t) => enviar(m, t), erro);
              legenda = '';
            }
            if (documentos.length > 0) {
              await mandarDocumentos(alvo, documentos, legenda, (m, t) => enviar(m, t), erro);
              legenda = '';
            }
            if (legenda.trim() !== '') await enviar(undefined, legenda);
          } catch {
            deuErro = true;
          }
          if (deuErro) falhas.push(d.nome);
        }
        if (falhas.length === 0) {
          for (const u of urls) URL.revokeObjectURL(u);
          showToast(destinos.length === 1 ? `Enviado para ${destinos[0]!.nome}.` : `Enviado para ${destinos.length} conversas.`);
          // Uma conversa só: abre ela.
          if (destinos.length === 1) {
            const d = destinos[0]!;
            if (d.chave.startsWith('pv:')) {
              store.setView('home');
              store.openDm(d.chave.slice(3));
            } else {
              const [g, ch] = d.chave.slice(6).split('/') as [string, string];
              store.setView('group');
              store.focusGroup(g, ch);
            }
          }
        }
        return falhas;
      },
    });
  };

  const handleReplyToMessage = (messageId: string, sala = false): void => {
    const state = store.getState();

    if (sala) {
      const alvo = state.roomMessages.find((m) => m.id === messageId);
      if (alvo === undefined) return;
      const autor = state.members.find((m) => m.id === alvo.authorId);
      replyingToSala = buildReplyTo(alvo, autor?.displayName ?? 'Usuário');
      renderReplySala();
      painelDaSala?.element.querySelector<HTMLTextAreaElement>('.composer__input')?.focus();
      return;
    }

    if (pvAberto(state) !== null) {
      const alvo = state.dmMessages.find((m) => m.id === messageId);
      if (alvo === undefined) return;
      const nome =
        alvo.authorId === user.uid
          ? me.displayName
          : (state.friendProfiles.get(alvo.authorId)?.displayName ?? 'Usuário');
      replyingTo = buildReplyTo(alvo, nome);
      renderReplySlot();
      return;
    }

    const alvo = state.messages.find((m) => m.id === messageId);
    if (alvo === undefined) return;
    const autor = state.members.find((m) => m.id === alvo.authorId);
    replyingTo = buildReplyTo(alvo, autor?.displayName ?? 'Usuário');
    renderReplySlot();
  };

  /** Entra em edição no próprio balão. Só o autor chega aqui — ver o menu. */
  const handleEditMessage = (messageId: string): void => {
    editingId = messageId;
    render(store.getState());
  };

  /**
   * Manda pedido pela `@` EXATA.
   *
   * Busca parcial varreria a coleção de usuários inteira a cada tecla — caro e,
   * pior, transformaria o Loft num diretório de quem tem conta aqui.
   */
  /*
   * A interpretação do erro mora em `sendFriendRequest` (src/lib/friends.ts),
   * não aqui: só ela sabe qual chamada falhou (ler o par existente ou criar o
   * pedido), e é essa distinção que separa "defeito nosso" de "bloqueio de
   * verdade".
   */
  const handleAddFriend = async (username: string): Promise<'sent' | 'accepted'> => {
    const alvo = await uidOfUsername(username);
    if (alvo === null) throw new Error('Não encontramos ninguém com esse nome.');
    if (alvo === user.uid) throw new Error('Você não pode adicionar a si mesmo.');
    return await sendFriendRequest(user.uid, alvo);
  };

  const handleSend = async (body: string): Promise<void> => {
    const state = store.getState();

    /*
     * A citação é LIMPA ANTES do await, não depois.
     *
     * Depois, uma segunda mensagem digitada enquanto a primeira ainda estava
     * gravando sairia citando a mesma coisa sem que a faixa estivesse mais na
     * tela. Mesmo raciocínio da limpeza otimista do composer na etapa 4.
     */
    const citando = replyingTo ?? undefined;
    const clearReply = (): void => {
      if (replyingTo === null) return;
      replyingTo = null;
      renderReplySlot();
    };

    const friendUid = pvAberto(state);
    if (friendUid !== null) {
      clearReply();
      await sendDmMessage(user.uid, friendUid, body, citando);
      return;
    }

    if (state.activeGroupId === null || state.activeChannelId === null) return;
    const groupId = state.activeGroupId;
    const channelId = state.activeChannelId;
    // 0.8.5: "/comando" faz o que o comando faz (o texto não vai como mensagem).
    if (await executarComando(body, groupId, channelId)) {
      clearReply();
      return;
    }
    clearReply();
    await sendMessage(groupId, channelId, user.uid, body, citando);
  };

  /** Os comandos que eu posso usar neste canal (a lista do "/"). */
  function comandosParaMim(st: AppState, canal: string): { nome: string; desc: string; args: string }[] {
    if (st.view !== 'group' || canal === '' || !posso(st, 'usar-comandos', canal)) return [];
    const meus = st.members.find((m) => m.id === user.uid)?.cargos ?? [];
    const dono = isOwner(activeGroup(st) ?? null, user.uid);
    return [
      ...st.comandos
        .filter((c) => c.cargos.length === 0 || dono || c.cargos.some((x) => meus.includes(x)))
        .map((c) => ({ nome: c.nome, desc: c.descricao || 'Comando do servidor', args: '' })),
      ...COMANDOS_PRONTOS.filter((c) => c.perm === undefined || posso(st, c.perm, canal) || (c.nome === 'apelido' && posso(st, 'apelido-proprio'))).map((c) => ({
        nome: c.nome,
        desc: c.desc,
        args: c.args,
      })),
    ];
  }

  /**
   * COMANDOS (0.8.5, etapas 5 e 6). Devolve true se era um comando (e já
   * fez). Erro (sem permissão, faltou a pessoa…) volta para a caixa de
   * mensagem, que mostra o motivo e não apaga o que foi escrito.
   */
  async function executarComando(texto: string, grupo: string, canal: string): Promise<boolean> {
    const sep = separar(texto);
    if (sep === null) return false;
    const st = store.getState();
    const pronto = COMANDOS_PRONTOS.find((c) => c.nome === sep.nome);
    const proprio = st.comandos.find((c) => c.nome === sep.nome);
    if (pronto === undefined && proprio === undefined) return false;
    if (!posso(st, 'usar-comandos', canal)) throw new Error('Você não tem permissão para usar comandos aqui.');
    const nome = sep.nome;
    const resto = sep.resto;
    const mandar = (corpo: string, extra: { comando?: string; spoiler?: boolean } = { comando: nome }): Promise<void> =>
      sendMessage(grupo, canal, user.uid, corpo, undefined, undefined, extra);
    const pessoa = (): { pessoa: Member; resto: string } => {
      const achou = lerPessoa(resto, st.members);
      if (achou === null) throw new Error(`Diga quem: /${nome} @nome…`);
      return achou;
    };

    if (proprio !== undefined) {
      const meus = st.members.find((m) => m.id === user.uid)?.cargos ?? [];
      const dono = isOwner(activeGroup(st) ?? null, user.uid);
      if (proprio.cargos.length > 0 && !dono && !proprio.cargos.some((c) => meus.includes(c))) {
        throw new Error(`/${nome} é só para alguns cargos.`);
      }
      await mandar(proprio.resposta);
      return true;
    }

    const def = pronto!;
    const permDoComando = nome === 'apelido' && lerPessoa(resto, st.members)?.pessoa.id === user.uid ? 'apelido-proprio' : def.perm;
    if (permDoComando !== undefined && !posso(st, permDoComando, canal)) throw new Error(`Você não tem permissão para usar /${nome}.`);

    switch (nome) {
      case 'enquete':
        handleEnquete(resto);
        return true;
      case 'dado': {
        const lados = resto === '' ? 6 : Number.parseInt(resto, 10);
        if (!Number.isInteger(lados) || lados < 2 || lados > 1000) throw new Error('Diga um número de lados entre 2 e 1000.');
        await mandar(`🎲 ${sortearNumero(lados)} (dado de ${lados})`);
        return true;
      }
      case 'moeda':
        await mandar(sortearNumero(2) === 1 ? '🪙 Cara' : '🪙 Coroa');
        return true;
      case 'sortear': {
        const daVoz = resto.toLowerCase() === 'voz';
        const naVoz = new Set(st.voiceParticipants.filter((p) => p.channelId === st.voice?.channelId).map((p) => p.uid));
        const pool = st.members.filter((m) => !daVoz || naVoz.has(m.id));
        if (pool.length === 0) throw new Error(daVoz ? 'Ninguém na sala de voz agora (entre numa sala primeiro).' : 'Ninguém para sortear.');
        await mandar(`🎉 ${pool[sortearNumero(pool.length) - 1]!.displayName}${daVoz ? ' (entre quem está na sala)' : ''}`);
        return true;
      }
      case 'escolher': {
        const opcoes = resto.split('|').map((x) => x.trim()).filter((x) => x !== '');
        if (opcoes.length < 2) throw new Error('Dê pelo menos duas opções separadas por | (ex.: /escolher pizza | sushi).');
        await mandar(`👉 ${opcoes[sortearNumero(opcoes.length) - 1]}  (entre: ${opcoes.join(', ')})`);
        return true;
      }
      case 'spoiler':
        if (resto === '') throw new Error('Escreva o texto: /spoiler o final do filme…');
        await mandar(resto, { spoiler: true });
        return true;
      case 'shrug':
        await mandar(`${resto} ¯\\_(ツ)_/¯`.trim(), {});
        return true;
      case 'me':
        if (resto === '') throw new Error('Escreva a ação: /me foi pegar pipoca');
        await mandar(resto);
        return true;
      case 'castigo': {
        const { pessoa: p, resto: r } = pessoa();
        const [tempoTexto, ...motivo] = r.split(/\s+/);
        const segundos = lerTempo(tempoTexto ?? '');
        if (segundos === null || segundos < 60 || segundos > 7 * 86400) throw new Error('Diga o tempo: 60s, 10m, 1h, 1d ou 1sem (de 60 s a 1 semana).');
        await porDeCastigo(grupo, p.id, segundos, motivo.join(' '));
        showToast(`${p.displayName} está de castigo.`);
        return true;
      }
      case 'expulsar': {
        const { pessoa: p, resto: motivo } = pessoa();
        await expulsar(grupo, p.id, motivo);
        showToast(`${p.displayName} saiu do servidor.`);
        return true;
      }
      case 'banir': {
        const { pessoa: p, resto: motivo } = pessoa();
        await banir(grupo, p.id, motivo);
        showToast(`${p.displayName} foi banido.`);
        return true;
      }
      case 'cargo': {
        const { pessoa: p, resto: r } = pessoa();
        const cargo = st.cargos.find((c) => c.todos !== true && c.nome.toLowerCase() === r.toLowerCase());
        if (cargo === undefined) throw new Error(`Não achei o cargo "${r}".`);
        const dar = !(p.cargos ?? []).includes(cargo.id);
        await darCargo(grupo, p.id, cargo.id, dar);
        showToast(dar ? `${p.displayName} ganhou o cargo ${cargo.nome}.` : `${p.displayName} perdeu o cargo ${cargo.nome}.`);
        return true;
      }
      case 'apelido': {
        const { pessoa: p, resto: apelido } = pessoa();
        await mudarApelido(grupo, p.id, apelido);
        showToast(apelido === '' ? 'Apelido tirado.' : 'Apelido salvo.');
        return true;
      }
      case 'limpar': {
        const n = Number.parseInt(resto, 10);
        if (!Number.isInteger(n) || n < 1 || n > 100) throw new Error('Diga quantas: /limpar 10 (de 1 a 100).');
        const apagadas = await limparMensagens(grupo, canal, n);
        showToast(`${apagadas} ${apagadas === 1 ? 'mensagem apagada' : 'mensagens apagadas'}.`);
        return true;
      }
      case 'lento': {
        const segundos = resto === '0' ? 0 : lerTempo(resto);
        if (segundos === null || segundos > 21600) throw new Error('Diga o tempo: /lento 30s, /lento 5m, ou /lento 0 para desligar.');
        await mudarModoLento(canal, segundos);
        showToast(segundos === 0 ? 'Modo lento desligado.' : 'Modo lento ligado.');
        return true;
      }
      case 'convite':
        handleCopyInvite(grupo);
        return true;
      default:
        return false;
    }
  }

  /*
   * IMAGEM, GIF E VÍDEO (0.5.0): mandados pelo +, colando ou arrastando. Cada
   * arquivo vira uma mensagem; a legenda vai com o primeiro.
   */
  const avisarErroDoArquivo = (texto: string): void => showToast(texto);
  /*
   * Resposta com áudio, foto, arquivo ou figurinha: tira a faixa "Respondendo
   * a…" na hora (como no texto) e entrega a citação uma vez só, para a
   * primeira mensagem do envio.
   */
  const tirarResposta = (sala = false): (() => ReplyTo | undefined) => {
    let citando = (sala ? replyingToSala : replyingTo) ?? undefined;
    if (citando !== undefined) {
      if (sala) {
        replyingToSala = null;
        renderReplySala();
      } else {
        replyingTo = null;
        renderReplySlot();
      }
    }
    return () => {
      const uma = citando;
      citando = undefined;
      return uma;
    };
  };
  const handleArquivos = (arquivos: File[], legenda: string, vezes?: number): void => {
    const state = store.getState();
    const amigo = pvAberto(state);
    const citar = tirarResposta();
    if (amigo !== null) {
      void mandarArquivos(`pv:${amigo}`, arquivos, legenda, (midia, texto) => sendDmMessage(user.uid, amigo, texto, citar(), midia), avisarErroDoArquivo, vezes);
      return;
    }
    if (state.activeGroupId === null || state.activeChannelId === null) return;
    const grupo = state.activeGroupId;
    const canal = state.activeChannelId;
    void mandarArquivos(`canal:${canal}`, arquivos, legenda, (midia, texto) => sendMessage(grupo, canal, user.uid, texto, citar(), midia), avisarErroDoArquivo, vezes);
  };
  const handleArquivosSala = (arquivos: File[], legenda: string, vezes?: number): void => {
    const state = store.getState();
    const grupo = state.voice?.groupId ?? null;
    const canal = state.roomChatChannelId;
    if (grupo === null || canal === null) return;
    const citar = tirarResposta(true);
    void mandarArquivos(`canal:${canal}`, arquivos, legenda, (midia, texto) => sendMessage(grupo, canal, user.uid, texto, citar(), midia), avisarErroDoArquivo, vezes);
  };

  /* ENQUETES (0.18.5): "Criar enquete" e manda no grupo ou no PV aberto. */
  const handleEnquete = (perguntaInicial = ''): void => {
    const state = store.getState();
    const amigo = pvAberto(state);
    if (amigo !== null) {
      abrirCriarEnquete(perguntaInicial, (pergunta, enquete) => sendDmMessage(user.uid, amigo, pergunta, undefined, undefined, undefined, { enquete }));
      return;
    }
    if (state.activeGroupId === null || state.activeChannelId === null) return;
    const grupo = state.activeGroupId;
    const canal = state.activeChannelId;
    abrirCriarEnquete(perguntaInicial, async (pergunta, enquete) => {
      if (!posso(store.getState(), 'mandar-enquetes', canal)) throw new Error('Você não tem permissão para mandar enquetes aqui.');
      await sendMessage(grupo, canal, user.uid, pergunta, undefined, undefined, { enquete });
    });
  };

  /* ARQUIVOS (0.11.0): PDF, ZIP, documento… (grupo, PV ou sala). */
  const handleDocumentos = (arquivos: File[], legenda: string): void => {
    const state = store.getState();
    const amigo = pvAberto(state);
    const citar = tirarResposta();
    if (amigo !== null) {
      void mandarDocumentos(`pv:${amigo}`, arquivos, legenda, (midia, texto) => sendDmMessage(user.uid, amigo, texto, citar(), midia), avisarErroDoArquivo);
      return;
    }
    if (state.activeGroupId === null || state.activeChannelId === null) return;
    const grupo = state.activeGroupId;
    const canal = state.activeChannelId;
    void mandarDocumentos(`canal:${canal}`, arquivos, legenda, (midia, texto) => sendMessage(grupo, canal, user.uid, texto, citar(), midia), avisarErroDoArquivo);
  };
  const handleDocumentosSala = (arquivos: File[], legenda: string): void => {
    const state = store.getState();
    const grupo = state.voice?.groupId ?? null;
    const canal = state.roomChatChannelId;
    if (grupo === null || canal === null) return;
    const citar = tirarResposta(true);
    void mandarDocumentos(`canal:${canal}`, arquivos, legenda, (midia, texto) => sendMessage(grupo, canal, user.uid, texto, citar(), midia), avisarErroDoArquivo);
  };

  /* MENSAGEM DE VOZ (0.5.5): sobe o áudio e grava a mensagem (grupo, PV ou sala). */
  const handleVoz = (gravacao: Gravacao): void => {
    const state = store.getState();
    const amigo = pvAberto(state);
    const citar = tirarResposta();
    if (amigo !== null) {
      void mandarVoz(`pv:${amigo}`, gravacao, (midia) => sendDmMessage(user.uid, amigo, '', citar(), midia), avisarErroDoArquivo);
      return;
    }
    if (state.activeGroupId === null || state.activeChannelId === null) return;
    const grupo = state.activeGroupId;
    const canal = state.activeChannelId;
    void mandarVoz(`canal:${canal}`, gravacao, (midia) => sendMessage(grupo, canal, user.uid, '', citar(), midia), avisarErroDoArquivo);
  };
  const handleVozSala = (gravacao: Gravacao): void => {
    const state = store.getState();
    const grupo = state.voice?.groupId ?? null;
    const canal = state.roomChatChannelId;
    if (grupo === null || canal === null) return;
    const citar = tirarResposta(true);
    void mandarVoz(`canal:${canal}`, gravacao, (midia) => sendMessage(grupo, canal, user.uid, '', citar(), midia), avisarErroDoArquivo);
  };

  /* FIGURINHA (0.5.0): vai como mensagem pequena, sem balão, e entra nas recentes. */
  // 0.19.0: imagem, vídeo ou com áudio (o anexo leva a capa, o som e o recorte).
  const figurinhaComoMidia = (f: Figurinha): Midia => ({ kind: 'sticker', attachment: anexoDaFigurinha(f) });
  const handleFigurinha = (f: Figurinha): void => {
    void usouFigurinha(f).catch(() => undefined);
    const state = store.getState();
    const amigo = pvAberto(state);
    const citar = tirarResposta();
    const enviar =
      amigo !== null
        ? sendDmMessage(user.uid, amigo, '', citar(), figurinhaComoMidia(f))
        : state.activeGroupId !== null && state.activeChannelId !== null
          ? sendMessage(state.activeGroupId, state.activeChannelId, user.uid, '', citar(), figurinhaComoMidia(f))
          : Promise.resolve();
    void enviar.catch(() => showToast('Não deu para mandar a figurinha.'));
  };
  const handleFigurinhaSala = (f: Figurinha): void => {
    const state = store.getState();
    const grupo = state.voice?.groupId ?? null;
    const canal = state.roomChatChannelId;
    if (grupo === null || canal === null) return;
    const citar = tirarResposta(true);
    void usouFigurinha(f).catch(() => undefined);
    void sendMessage(grupo, canal, user.uid, '', citar(), figurinhaComoMidia(f)).catch(() => showToast('Não deu para mandar a figurinha.'));
  };

  /** Envia no chat da sala (etapa 8b): o canal de voz em que estou, no grupo da chamada. */
  const handleSendSala = async (body: string): Promise<void> => {
    const state = store.getState();
    const groupId = state.voice?.groupId ?? null;
    const channelId = state.roomChatChannelId;
    if (groupId === null || channelId === null) return;
    const citando = replyingToSala ?? undefined;
    if (replyingToSala !== null) {
      replyingToSala = null;
      renderReplySala();
    }
    if (await executarComando(body, groupId, channelId)) return;
    await sendMessage(groupId, channelId, user.uid, body, citando);
  };

  /** A faixa de "respondendo a…" do chat da sala. */
  function renderReplySala(): void {
    const slot = painelDaSala?.replySlot;
    if (slot === undefined) return;
    if (replyingToSala === null) {
      slot.replaceChildren();
      return;
    }
    slot.replaceChildren(
      renderReplyBar({
        replyTo: replyingToSala,
        onCancel: () => {
          replyingToSala = null;
          renderReplySala();
        },
      }),
    );
  }

  /** Põe (ou tira) a faixa de resposta acima do composer — do chat ou do PV, o que estiver na tela. */
  function renderReplySlot(): void {
    const slot = pvAberto(store.getState()) !== null ? dmChat?.replySlot : chat?.replySlot;
    if (slot === undefined || slot === null) return;
    if (replyingTo === null) {
      slot.replaceChildren();
      return;
    }
    slot.replaceChildren(
      renderReplyBar({
        replyTo: replyingTo,
        onCancel: () => {
          replyingTo = null;
          renderReplySlot();
        },
      }),
    );
  }

  /** Configurações em tela inteira. Salvar o perfil atualiza o meu cartão na hora. */
  function handleOpenSettings(section?: SettingsSection, fundoCanal?: { id: string; label: string }): void {
    setDrawer(null);
    const state = store.getState();
    openSettings({
      ...(fundoCanal === undefined ? {} : { fundoCanal }),
      user,
      // 0.12.5: o Painel do Criador (só aparece para o criador; quem barra é o carteiro).
      criador: souCriador(me.username),
      // 0.20: Itens do perfil → "Ver mais na Loja".
      abrirLoja: () => store.abrirTela('loja'),
      // 0.16.5: quem também quer o jogo (para a faixa "Em promoção").
      amigosQueQuerem: (jogoId) => {
        const st = store.getState();
        return st.friendships
          .filter((f) => f.status === 'accepted')
          .map((f) => f.members.find((u) => u !== user.uid) ?? '')
          .map((u) => st.friendProfiles.get(u))
          .filter((p) => p?.jogos?.quero.some((j) => j.id === jogoId) === true)
          .map((p) => p!.displayName);
      },
      onSignOut,
      groups: sortGroups(state.groups, ordemDosGrupos),
      groupLabels: rotulosDosGrupos,
      tabMode: jeitoDasAbas,
      folders: pastas,
      ...(section === undefined ? {} : { section }),
      onSaved: (perfil) => {
        me.displayName = perfil.displayName;
        me.initials = perfil.initials;
        if (perfil.username === undefined) delete me.username;
        else me.username = perfil.username;
        if (perfil.photo === undefined) delete me.photo;
        else me.photo = perfil.photo;
        previous = null;
        render(store.getState());
      },
    });
  }

  /* --- render das colunas ------------------------------------------------ */

  function buildGroupBar(state: AppState): HTMLElement {
    const barra = renderGroupBarComJanela(state);
    duploCliqueNaBarra(barra);
    return barra;
  }

  function renderGroupBarComJanela(state: AppState): HTMLElement {
    return renderGroupBar({
      groups: sortGroups(state.groups, ordemDosGrupos),
      groupLabels: rotulosDosGrupos,
      tabMode: jeitoDasAbas,
      onReorder: reordenarGrupos,
      folders: pastas,
      openFolders: pastasAbertas,
      onToggleFolder: alternarPasta,
      onReorderInFolder: reordenarNaPasta,
      activeGroupId: state.activeGroupId,
      naoLidas,
      silenciado: (id) => estaSilenciado(`g_${id}`),
      homeActive: state.view === 'home',
      onOpenHome: () => {
        setDrawer(null);
        store.setView('home');
      },
      onSelectGroup: (groupId) => {
        setDrawer(null);
        // Clicar num grupo SAI da tela inicial — e isso é só troca de visão:
        // nada é desmontado, então uma chamada de voz em curso continua.
        store.setView('group');
        store.focusGroup(groupId);
        // 1.0: clicar no servidor abre o chat, mesmo se a página dele ficou aberta.
        store.mostrarPagina(false);
      },
      onCreateGroup: handleAddGroup,
      me,
      onOpenSettings: () => handleOpenSettings(),
      cartao: isMobileLayout(),
      botoesDaJanela: botoesDaJanela(),
    });
  }

  /**
   * O PÉ DA COLUNA DA ESQUERDA, no PC (24/11/2026, como no Discord): a faixa
   * da chamada (se houver) e, embaixo dela, o meu cartão — nome, @,
   * Configurações e sair. No celular o cartão continua na barra de cima.
   */
  function peDaColuna(faixa: HTMLElement | null): HTMLElement {
    return el('div', { class: 'coluna-pe' }, [faixa, renderSessionFooter(me, () => handleOpenSettings())]);
  }

  /**
   * Nome do canal da chamada.
   *
   * Ao vivo quando o grupo da chamada é o que está aberto — assim renomear
   * aparece na hora. Fora dele, vale a cópia congelada: os canais daquele grupo
   * nem estão carregados.
   */
  function voiceChannelName(state: AppState): string {
    const voice = state.voice;
    if (voice === null) return '';
    if (voice.groupId !== state.activeGroupId) return voice.channelName;
    return state.channels.find((c) => c.id === voice.channelId)?.name ?? voice.channelName;
  }

  /**
   * A sala está mesmo na tela?
   *
   * `centerView` sozinho NÃO BASTA: ele guarda a intenção de voltar para a
   * sala ao reabrir o grupo (é o que faz `.callbar__back` funcionar depois de
   * trocar de grupo, e clicar de novo no grupo da chamada cair direto nela) —
   * de propósito sobrevive à tela inicial, então continua 'voice' por lá. Mas
   * a tela inicial NUNCA mostra a sala, não importa o que `centerView` diga
   * (ver o retorno antecipado de `state.view === 'home'` em `render()`). Por
   * isso esta função pareia os dois: é o único lugar que decide "a sala está
   * na tela", e `buildCallBar` e `showRoom` (dentro de `render()`) usam os
   * dois o mesmo resultado — divergir aqui é o defeito que fez a faixa sumir
   * na tela inicial sem a chamada ter caído.
   */
  function isViewingRoom(state: AppState): boolean {
    const voice = state.voice;
    return (
      voice !== null &&
      state.view !== 'home' &&
      state.centerView === 'voice' &&
      voice.groupId === state.activeGroupId
    );
  }

  /** 0.9.5: a ligação no PV está na tela (no lugar do PV daquela pessoa)? */
  function vendoLigacaoDoPv(state: AppState): boolean {
    const voice = state.voice;
    return (
      voice !== null &&
      voice.pv !== undefined &&
      state.view === 'home' &&
      state.centerView === 'voice' &&
      state.activeDmUid === voice.pv
    );
  }

  /** A faixa só existe quando estou conectado E não estou olhando a sala. */
  function buildCallBar(state: AppState): CallBarProps | undefined {
    const voice = state.voice;
    if (voice === null) return undefined;
    if (isViewingRoom(state) || vendoLigacaoDoPv(state)) return undefined;

    const otherGroup =
      voice.pv !== undefined || voice.groupId === state.activeGroupId
        ? null
        : (state.groups.find((g) => g.id === voice.groupId)?.name ?? 'outro servidor');

    return {
      channelName: voice.pv !== undefined ? `Ligação com ${voice.channelName}` : voiceChannelName(state),
      otherGroupName: otherGroup,
      muted: state.voiceMuted,
      onOpenRoom: () => store.openVoiceRoom(),
      onToggleMute: () => alternarMicrofone(),
      onDisconnect: () => store.disconnectVoice(),
      onToggleScreen: () => handleToggleScreenShare(),
      sharingScreen: state.screenSharing,
      onToggleCamera: () => alternarCamera(),
      cameraOn: state.cameraOn,
    };
  }

  /* ---------------- 0.19.5: as telas do Privado (Início, Loja, Missões, Eventos) ---------------- */

  /** As bolinhas do menu do Privado. */
  function bolinhasDoMenu(state: AppState): Bolinhas {
    const pedidos = state.friendships.filter((f) => f.status === 'pending' && f.to === user.uid).length;
    const p = progressoDasMissoes();
    const hoje = diaDeHoje();
    // As missões novas do dia avisam até a pessoa abrir a tela de Missões (depois a bolinha some até amanhã).
    let viuMissoes = false;
    try {
      viuMissoes = localStorage.getItem('loft:viu-missoes') === hoje;
    } catch {
      viuMissoes = false;
    }
    const doDia = [...diariasDe(user.uid, hoje), ...deJogoDe(user.uid, hoje).filter((m) => m.semanal !== true)];
    const faltam = viuMissoes ? 0 : doDia.filter((m) => !pega(m, p) && feitoDe(m, p) < m.alvo).length;
    const ev = eventoNoAr();
    let evento: Bolinhas['evento'] = null;
    if (ev !== null) {
      let viu = false;
      try {
        viu = localStorage.getItem(`loft:viu-evento:${ev.id}`) === '1';
      } catch {
        viu = false;
      }
      const dia = hojeNoEvento(ev);
      const caixa = ev.caixas[dia] !== undefined && !dadosDoPrivado.meuEvento().caixas.has(chaveDaCaixa(dia));
      evento = !viu ? 'novo' : caixa ? 1 : null;
    }
    return { pedidos, moedas: dadosDoPrivado.moedas(), missoes: faltam, evento, iconeDoEvento: (ev ?? eventoChegando())?.emoji ?? '🎉' };
  }

  const contextoDoPrivado: ContextoDoPrivado = {
    uid: user.uid,
    eu: () => {
      const p = dadosDoPrivado.perfil();
      return { uid: user.uid, initials: p?.initials ?? me.initials, photo: p?.photo ?? me.photo, displayName: p?.displayName ?? me.displayName };
    },
    amigos: () => {
      const st = store.getState();
      return st.friendships
        .filter((f) => f.status === 'accepted')
        .map((f) => f.members.find((u) => u !== user.uid) ?? '')
        .filter((u) => u !== '');
    },
    perfil: (uid) => store.getState().friendProfiles.get(uid),
    conversas: () => store.getState().dmThreads,
    abrirTela: (t) => {
      setDrawer(null);
      store.abrirTela(t);
    },
    abrirDm: (uid) => {
      setDrawer(null);
      store.setView('home');
      store.openDm(uid);
    },
    ligar: (uid) =>
      void store.ligarNoPv(uid, false).then((motivo) => {
        if (motivo !== null) showToast(motivo);
      }),
    abrirNovidades: () => handleOpenSettings('sobre'),
    boasVindas: () => {
      const st = store.getState();
      if (!st.groupsLoaded || st.groups.length > 0) {
        boasVindasEl = null;
        return null;
      }
      // O mesmo elemento entre redesenhos (não apaga o código que a pessoa está digitando).
      boasVindasEl ??= renderNoGroups({ onCreateGroup: handleCreateGroup, onJoinByCode: handleJoinByCode });
      return boasVindasEl;
    },
    servidores: () => store.getState().groups.map((g) => ({ id: g.id, name: g.name, photo: g.photo, accentId: g.accentId })),
    abrirServidor: (id) => {
      setDrawer(null);
      store.setView('group');
      store.focusGroup(id);
      store.mostrarPagina(true);
    },
    abrirConvidar: () => {
      friendsTab = 'convidar';
      setDrawer(null);
      store.abrirTela('amigos');
    },
    chips: () => {
      if (!isMobileLayout()) return null;
      const st = store.getState();
      return chipsDoPrivado(st.telaDoPrivado, bolinhasDoMenu(st), (t) => store.abrirTela(t), () => setDrawer('left'));
    },
  };

  let boasVindasEl: HTMLElement | null = null;
  /** A tela do Privado montada agora (Início, Loja, Missões ou Eventos). */
  let telaMontada: { tela: TelaDoPrivado; parte: TelaMontada; celular: boolean } | null = null;
  function pararTelaMontada(): void {
    telaMontada?.parte.parar();
    telaMontada = null;
  }
  function montarTela(tela: TelaDoPrivado): TelaMontada {
    if (tela === 'loja') return renderLoja(contextoDoPrivado);
    if (tela === 'missoes') return renderMissoes(contextoDoPrivado);
    if (tela === 'eventos') return renderEventos(contextoDoPrivado);
    return renderInicio(contextoDoPrivado);
  }
  /** Mudou moeda, missão ou evento: o menu (bolinhas) redesenha. */
  let versaoDoMenu = 0;
  let versaoDoMenuDesenhada = -1;

  /** Coluna 2 na tela inicial. A faixa de chamada continua aqui. */
  function buildHomeColumn(state: AppState): HTMLElement {
    versaoDoMenuDesenhada = versaoDoMenu;
    const parts = renderHomeColumn({
      naoLidas: (uid) => naoLidas.pv(uid),
      silenciado: (uid) => estaSilenciado(`p_${uid}`),
      dmThreads: state.dmThreads,
      dmThreadsLoaded: state.dmThreadsLoaded,
      activeDmUid: state.activeDmUid,
      profiles: state.friendProfiles,
      me: user.uid,
      onSelectDm: (uid) => {
        setDrawer(null);
        store.openDm(uid);
      },
      onOpenFriends: () => {
        setDrawer(null);
        store.abrirTela('amigos');
      },
      // 0.19.5: o menu do Privado (Início, Amigos, Loja, Missões, Eventos).
      menu: menuDoPrivado(state.activeDmUid === null ? state.telaDoPrivado : null, bolinhasDoMenu(state), (t) => {
        setDrawer(null);
        store.abrirTela(t);
      }),
    });
    const bar = buildCallBar(state);
    /*
     * ESTE mount não tem par: ao contrário do chat (rodapé da coluna no
     * desktop, acima do composer no mobile — dois elementos, um por CSS), a
     * tela inicial só tem um lugar para a faixa. Por isso a variante segue o
     * layout ATUAL em vez de vir fixa em 'mobile' — fixa, `.callbar--mobile`
     * ficava escondida fora da media query de mobile (ver call-bar.css) e a
     * faixa desaparecia também no desktop, não só quando a visão era home.
     */
    if (bar !== undefined) {
      parts.callBarSlot.replaceChildren(renderCallBar(bar, isMobileLayout() ? 'mobile' : 'desktop'));
    }
    if (!isMobileLayout()) parts.element.append(peDaColuna(parts.callBarSlot));
    return parts.element;
  }

  /** Coluna do meio quando não há grupo nenhum: criar ou entrar por convite. */
  function buildNoGroupsCenter(): HTMLElement {
    const menu = el(
      'button',
      {
        class: 'icon-button chat__mobile-button chat__mobile-button--left',
        type: 'button',
        title: 'Abrir menu',
        'aria-label': 'Abrir menu',
      },
      [iconEl(menuIcon(20), 'icon')],
    );
    menu.addEventListener('click', () => setDrawer('left'));
    return el('main', { class: 'chat' }, [
      el('header', { class: 'chat__header chat__header--mobile-only' }, [menu]),
      renderNoGroups({ onCreateGroup: handleCreateGroup, onJoinByCode: handleJoinByCode }),
    ]);
  }

  function friendsScreenProps(state: AppState): FriendsScreenProps {
    return {
      me: user.uid,
      tab: friendsTab,
      onTab: (tab) => {
        friendsTab = tab;
        render(store.getState());
      },
      friendships: state.friendships,
      profiles: state.friendProfiles,
      blockedUids: state.blockedUids,
      onAdd: handleAddFriend,
      onAccept: (id) => {
        void acceptFriendRequest(id).catch(() => showToast('Não foi possível aceitar.'));
      },
      onRemove: (id) => {
        void removeFriendship(id).catch(() => showToast('Não foi possível concluir.'));
      },
      onUnfriend: handleRemoveFriend,
      onBlock: handleBlock,
      onUnblock: (uid) => {
        void unblockUser(user.uid, uid).catch(() => showToast('Não foi possível desbloquear.'));
      },
      onOpenChannels: () => setDrawer('left'),
      onOpenDm: (uid) => store.openDm(uid),
      onVerPerfil: (uid) => abrirPerfilDe(uid, 'amigo', state.friendProfiles.get(uid)),
      onAbrirLoja: () => store.abrirTela('loja'),
    };
  }

  /** Quantos membros do servidor aberto estão online agora. */
  function quantosAqui(state: AppState): number {
    return state.members.filter((m) => presencaDe(m.id).estado !== 'offline').length;
  }

  function buildChannelList(state: AppState): HTMLElement {
    const callBar = buildCallBar(state);
    const coluna = renderChannelList({
      naoLidas: (id) => naoLidas.canal(id),
      silenciado: (id) => estaSilenciado(`c_${id}`) || (state.activeGroupId !== null && estaSilenciado(`g_${state.activeGroupId}`)),
      ...(posso(state, 'criar-canais') ? { onCriarCanal: (categoria: string, tipo: ChannelKind | undefined) => handleCreateChannel(categoria, tipo) } : {}),
      group: activeGroup(state) ?? null,
      // 0.8.5: canal que eu não vejo não aparece (o conteúdo o banco já fecha).
      channels: state.channels.filter((c) => posso(state, c.kind === 'voice' ? 'ver-sala' : 'ver-canal', c.id)),
      channelsLoaded: state.channelsLoaded,
      activeChannelId: state.centerView === 'pagina' ? null : state.activeChannelId,
      activeVoiceChannelId:
        state.voice !== null && state.voice.groupId === state.activeGroupId
          ? state.voice.channelId
          : null,
      // Escolher fecha a gaveta: no celular ela cobre a tela, e deixá-la aberta
      // depois de escolher um canal esconderia justamente o que você foi ver.
      onSelectChannel: (channelId) => {
        setDrawer(null);
        store.setActiveChannel(channelId);
      },
      onEnterVoice: (channelId) => {
        setDrawer(null);
        handleEnterVoice(channelId);
      },
      onOpenGroupMenu: handleOpenGroupMenu,
      ...(state.membersLoaded ? { memberCount: state.members.length, onlineCount: quantosAqui(state) } : {}),
      paginaAberta: state.centerView === 'pagina',
      onAbrirPagina: () => {
        setDrawer(null);
        store.mostrarPagina(true);
      },
      fechada: (categoria) => categoriasFechadas.has(`${state.activeGroupId}/${categoria}`),
      onFechar: (categoria) => {
        const id = `${state.activeGroupId}/${categoria}`;
        if (!categoriasFechadas.delete(id)) categoriasFechadas.add(id);
        try {
          localStorage.setItem(CHAVE_CATEGORIAS, JSON.stringify([...categoriasFechadas]));
        } catch {
          // Sem armazenamento: abre e fecha só nesta visita.
        }
        const rolagem = channelListEl?.querySelector('.channels__body')?.scrollTop ?? 0;
        channelListEl = swap(channelListEl, buildChannelList(store.getState()));
        const corpo = channelListEl.querySelector('.channels__body');
        if (corpo !== null) corpo.scrollTop = rolagem;
        channelListEl.querySelectorAll<HTMLElement>('.channels__categoria').forEach((b) => {
          if (b.dataset['categoria'] === categoria) b.focus({ preventScroll: true });
        });
      },
      voiceRosters: voiceRosters(state),
      // No mobile a faixa vai para cima do composer, e SÓ para lá: dois
      // `.callbar` no DOM ao mesmo tempo mudariam o documento do desktop, que
      // precisa continuar idêntico.
      // No PC a faixa vai para o pé da coluna, junto do meu cartão.
    });
    if (!isMobileLayout()) {
      coluna.append(peDaColuna(callBar === undefined ? null : renderCallBar(callBar, 'desktop')));
    }
    return coluna;
  }

  /**
   * Quem é cada participante de voz.
   *
   * O roster traz uid; o nome vem da lista de membros do grupo, que já está
   * carregada. Sem perfil correspondente, cai num rótulo neutro em vez de sumir
   * da sala — alguém sem `users` ainda está ocupando um dos quatro lugares.
   */
  function presenceView(state: AppState, participant: VoiceParticipant): VoicePresenceView {
    const member =
      state.members.find((m) => m.id === participant.uid) ??
      // 0.9.5: na ligação do PV a pessoa não é do grupo aberto.
      (participant.uid === user.uid
        ? me
        : state.voice?.pv === participant.uid
          ? (() => {
              const f = friendView(state, participant.uid);
              const amigo: Member = { id: f.uid, displayName: f.displayName, initials: f.initials, status: 'online', ...(f.photo === undefined ? {} : { photo: f.photo }) };
              return amigo;
            })()
          : undefined);
    const displayName = member?.displayName ?? 'Usuário';
    return {
      uid: participant.uid,
      displayName,
      initials: member?.initials ?? initials(displayName),
      photo: member?.photo,
      muted: participant.muted,
      sharingScreen: participant.sharingScreen,
      insignia: member?.insignia,
    };
  }

  /** Quem está em cada canal de voz do grupo ativo. */
  function voiceRosters(state: AppState): Map<string, VoicePresenceView[]> {
    const byChannel = new Map<string, VoicePresenceView[]>();
    for (const participant of state.voiceParticipants) {
      const list = byChannel.get(participant.channelId) ?? [];
      list.push(presenceView(state, participant));
      byChannel.set(participant.channelId, list);
    }
    return byChannel;
  }

  /*
   * Etapa 8a: palco ou grade (escolha desta sessão) e a hora em que entrei na
   * sala (o relógio do cabeçalho). Trocar de sala zera o relógio.
   */
  let jeitoDaSala: RoomLayout = 'palco';
  /** 1.0: com mais de uma tela na chamada, a que fica grande (uid, ou 'eu'). */
  let telaEmFoco: string | null = null;

  function focarTela(id: string): void {
    telaEmFoco = id;
    // Na grade quem redesenha é o alternarJeitoDaSala (o clique vira palco).
    if (jeitoDaSala === 'palco') redesenharSala();
  }
  let entradaNaSala: { canal: string; em: number } | null = null;

  function alternarJeitoDaSala(): void {
    jeitoDaSala = jeitoDaSala === 'palco' ? 'grade' : 'palco';
    // A tela "voa" do lugar velho pro novo (FLIP): mede antes, troca, anima.
    // 1.0: com várias telas, a que vai (ou estava) no palco.
    const qual = (): HTMLElement | null => {
      const emFoco = telaEmFoco === null ? null : centerEl?.querySelector<HTMLElement>(`.room__screen[data-tela="${telaEmFoco}"]`);
      return emFoco ?? centerEl?.querySelector<HTMLElement>('.room__stage .room__screen') ?? centerEl?.querySelector<HTMLElement>('.room__screen') ?? null;
    };
    const id = qual()?.dataset['tela'];
    const antes = qual()?.getBoundingClientRect();
    redesenharSala();
    const tela = id === undefined ? null : (centerEl?.querySelector<HTMLElement>(`.room__screen[data-tela="${id}"]`) ?? null);
    if (antes === undefined || tela == null || movimentoReduzido()) return;
    const depois = tela.getBoundingClientRect();
    if (depois.width === 0 || depois.height === 0) return;
    const dx = antes.left - depois.left;
    const dy = antes.top - depois.top;
    const sx = antes.width / depois.width;
    const sy = antes.height / depois.height;
    tela.animate(
      [
        { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
        { transformOrigin: '0 0', transform: 'none' },
      ],
      { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    );
  }

  function redesenharSala(): void {
    const room = buildVoiceRoom(store.getState());
    if (room !== null && centerMode === 'voice' && centerEl !== null) {
      centerEl.replaceWith(room);
      centerEl = room;
    }
  }

  /*
   * CÂMERA (0.9.5). Foco (a câmera grande no palco) e "esconder quem está sem
   * câmera" são escolhas desta sessão, como o palco/grade.
   */
  let focoDaCamera: string | null = null;
  let esconderSemCamera = false;
  let ajustesDaCamera = loadCameraSettings();
  onCameraSettings((v) => {
    const trocou = v.cameraId !== ajustesDaCamera.cameraId && v.cameraId !== '';
    ajustesDaCamera = v;
    // Trocou de câmera nas Configurações com ela ligada: troca na chamada também.
    if (trocou && store.getState().cameraOn) {
      void store.startCamera(v.cameraId).then((motivo) => {
        if (motivo !== null) showToast(motivo);
      });
    }
    redesenharSala();
  });
  const celularComCamera = (): boolean => emAppAndroid() || /Android|iPhone|iPad/i.test(navigator.userAgent);

  /** O meu <video> da câmera: um só, reaproveitado (recriar piscaria a imagem). */
  let meuVideoDaCamera: HTMLVideoElement | null = null;
  function meuVideo(stream: MediaStream): HTMLVideoElement {
    if (meuVideoDaCamera === null) {
      meuVideoDaCamera = document.createElement('video');
      meuVideoDaCamera.autoplay = true;
      meuVideoDaCamera.playsInline = true;
      // Mudo sempre: é só a imagem (o som vai pelo microfone).
      meuVideoDaCamera.muted = true;
    }
    if (meuVideoDaCamera.srcObject !== stream) meuVideoDaCamera.srcObject = stream;
    return meuVideoDaCamera;
  }

  /** Por que eu não posso ligar a câmera agora (ou null). */
  function cameraTravada(state: AppState): string | null {
    const voice = state.voice;
    if (voice === null) return 'Entre numa chamada para ligar a câmera.';
    if (navigator.mediaDevices?.getUserMedia === undefined) return 'Este aparelho não deixa usar a câmera.';
    if (!state.voiceReady) return 'Conectando à sala…';
    if (!possoNaChamada(state, 'camera')) return 'Seu cargo não deixa ligar a câmera nesta sala.';
    const ligadas = state.voiceParticipants.filter((p) => p.channelId === voice.channelId && p.camera && p.uid !== user.uid).length;
    if (!state.cameraOn && ligadas >= MAX_CAMERAS) {
      return `Já tem ${MAX_CAMERAS} câmeras ligadas nesta sala. Espere alguém desligar a dele.`;
    }
    return null;
  }

  /*
   * Celular: com o app atrás, o Android corta a câmera (e mostrar a câmera de
   * alguém que saiu do app seria estranho). A câmera PAUSA — os outros veem
   * "Câmera pausada" — e volta sozinha quando a pessoa volta. A voz continua.
   * No computador trocar de janela não pausa nada.
   */
  document.addEventListener('visibilitychange', () => {
    if (!celularComCamera() || !store.getState().cameraOn) return;
    void store.setCameraPaused(document.visibilityState === 'hidden');
  });

  /* --- ligação no PV chegando (0.9.5) ------------------------------------------ */

  let cartaoDeChamada: HTMLElement | null = null;
  store.onAvisoDeChamada((texto) => showToast(texto));

  function atualizarChamadaRecebida(state: AppState): void {
    const c = state.chamadaRecebida;
    cartaoDeChamada?.remove();
    cartaoDeChamada = null;
    if (c === null) {
      pararChamada();
      return;
    }
    const f = friendView(state, c.de);
    cartaoDeChamada = renderChamadaRecebida({
      uid: c.de,
      nome: f.displayName,
      initials: f.initials,
      photo: f.photo,
      comCamera: c.comCamera,
      telaCheia: isMobileLayout(),
      aoAtender: (comCamera) =>
        void store.atenderChamada(comCamera).then((motivo) => {
          if (motivo !== null) showToast(motivo);
        }),
      aoRecusar: () => store.recusarChamada(),
    });
    document.body.append(cartaoDeChamada);
    tocarChamada();
  }

  function alternarCamera(): void {
    const state = store.getState();
    if (state.cameraOn) {
      void store.stopCamera();
      return;
    }
    const motivo = cameraTravada(state);
    if (motivo !== null) {
      showToast(motivo);
      return;
    }
    abrirPreviaDaCamera((cameraId, frente) => store.startCamera(cameraId, frente));
  }

  function virarCamera(): void {
    const frente = !ajustesDaCamera.frente;
    // Virando, vale a da frente/de trás — não um aparelho escolhido antes.
    saveCameraSettings({ ...ajustesDaCamera, frente, cameraId: '' });
    void store.startCamera('', frente).then((motivo) => {
      if (motivo !== null) showToast(motivo);
    });
  }

  function focarCamera(uid: string | null): void {
    focoDaCamera = uid;
    redesenharSala();
  }

  function alternarEsconderSemCamera(): void {
    esconderSemCamera = !esconderSemCamera;
    redesenharSala();
  }

  /** A sala, com quem está mesmo nela. */
  function buildVoiceRoom(state: AppState): HTMLElement | null {
    const voice = state.voice;
    if (voice === null || (voice.groupId !== state.activeGroupId && voice.pv === undefined)) return null;
    if (entradaNaSala?.canal !== voice.channelId) entradaNaSala = { canal: voice.channelId, em: Date.now() };

    const here = state.voiceParticipants.filter((p) => p.channelId === voice.channelId);

    const participants: VoiceParticipantView[] = here.map((participant) => {
      const view = presenceView(state, participant);
      const isSelf = participant.uid === user.uid;
      return {
        member: {
          id: view.uid,
          displayName: view.displayName,
          initials: view.initials,
          status: 'online',
          ...(view.photo === undefined ? {} : { photo: view.photo }),
          ...(view.insignia === undefined ? {} : { insignia: view.insignia }),
        },
        // O meu bloco segue o estado local do botão, não o documento: o botão
        // tem que responder na hora, sem esperar o round-trip da escrita.
        muted: isSelf ? state.voiceMuted : participant.muted,
        isSelf,
        failed: state.voiceFailedPeers.includes(participant.uid),
        // A MINHA câmera segue o estado local (o botão responde na hora).
        camera: isSelf
          ? state.cameraOn
            ? state.cameraPaused
              ? 'pausada'
              : 'on'
            : 'off'
          : participant.camera
            ? participant.cameraPausada
              ? 'pausada'
              : 'on'
            : 'off',
      };
    });

    /*
     * Quem transmite vem do roster VIVO — é o que faz a transmissão de um
     * fantasma sumir do palco sozinha.
     *
     * A MINHA transmissão é a exceção: vale o estado local, não o documento.
     * Esperar o round-trip do Firestore deixaria o meu próprio botão parecendo
     * travado por um instante depois de eu clicar.
     */
    const outrasTelas = here.filter((p) => p.sharingScreen && p.uid !== user.uid);
    const sharerIsMe = state.screenSharing;

    const parts = renderVoiceRoom({
      channelName: voiceChannelName(state),
      joinedAt: entradaNaSala.em,
      layout: jeitoDaSala,
      onToggleLayout: alternarJeitoDaSala,
      onTogglePanel: alternarPainel,
      onOpenVoiceSettings: () => handleOpenSettings('voz'),
      onAviso: (texto) => showToast(texto),
      participants,
      muted: state.voiceMuted,
      micDenied: state.voiceMicDenied,
      audioBlocked: state.voiceAudioBlocked,
      engineError: state.voiceEngineError,
      screen: {
        // Vem do roster VIVO: quem fecha o navegador some daqui em até 45s e o
        // palco volta ao placeholder sozinho, sem transmissão fantasma.
        outras: outrasTelas.map((p) => ({ uid: p.uid, nome: presenceView(state, p).displayName })),
        isMine: sharerIsMe,
        // 1.0: até 3 pessoas, 1 tela; 4–5, 2; 6 ou mais, 3.
        limite: limiteDeTelas(Math.max(here.length, 1)),
        emFoco: telaEmFoco,
        label: state.screenLabel,
        audioMissing: state.screenAudioMissing,
        maximized: state.screenMaximized,
        supported: screenShareSupported(),
        ...(emAppAndroid()
          ? {
              unsupportedReason:
                'Este celular não deixa transmitir a tela: atualize o "Android System WebView" na Play Store.',
              audioMissingText: 'Vai só a imagem: este celular não deixou mandar o som (precisa do Android 10 ou mais novo).',
            }
          : {}),
        ready: state.voiceReady,
      },
      onToggleMute: () => alternarMicrofone(),
      onRetryAudio: () => store.retryVoiceAudio(),
      onOpenChannels: () => setDrawer('left'),
      onOpenMembers: () => setDrawer('right'),
      onToggleScreenShare: handleToggleScreenShare,
      onFocarTela: focarTela,
      onToggleMaximize: () => setMaximized(!state.screenMaximized),
      onLeave: () => store.disconnectVoice(),
      camera: {
        ligada: state.cameraOn,
        travada: cameraTravada(state),
        podeVirar: celularComCamera(),
        espelhar: ajustesDaCamera.espelhar,
        foco: focoDaCamera,
        esconderSemCamera,
      },
      onToggleCamera: alternarCamera,
      onVirarCamera: virarCamera,
      // 0.17.0: mesa de sons e filtros da câmera.
      onSons: (botao) => abrirMesaDeSons(botao),
      onFiltros: (botao) => abrirFiltros(botao),
      onFoco: focarCamera,
      onToggleEsconderSemCamera: alternarEsconderSemCamera,
      chamando: state.chamandoPv === null ? null : voice.channelName,
    });

    /*
     * ENCAIXA os elementos de vídeo, que são do motor e vivem fora da árvore de
     * componentes. Mover preserva a reprodução; recriar reiniciaria a imagem a
     * cada mudança de estado da sala.
     */
    for (const [uid, slot] of parts.stageSlots) {
      const video = store.screenVideoElementOf(uid);
      if (video !== null) {
        slot.append(video);
        // Mover um elemento no DOM pode pausá-lo em alguns navegadores.
        void video.play().catch(() => {});
      }
    }
    if (parts.previewSlot !== null) {
      const stream = store.localScreenStream();
      if (stream !== null) {
        const meu = localPreview(stream);
        parts.previewSlot.append(meu);
        void meu.play().catch(() => {});
      }
    }
    // 0.9.5: as câmeras — a minha (local) e a de cada pessoa (do motor).
    for (const [uid, slot] of parts.camSlots) {
      const video =
        uid === user.uid
          ? (() => {
              const meu = store.localCameraStream();
              return meu === null ? null : meuVideo(meu);
            })()
          : store.cameraElementOf(uid);
      if (video === null) continue;
      slot.append(video);
      void video.play().catch(() => {});
    }

    // A sala foi reconstruída: reaplica quem está falando. O anel vive numa
    // classe posta de fora, e uma reconstrução o apagaria.
    for (const uid of speaking) {
      parts.element
        .querySelector(`.room__person[data-uid="${uid}"]`)
        ?.classList.add('is-speaking');
    }
    return parts.element;
  }

  /**
   * O `<video>` da minha própria transmissão.
   *
   * MUDO obrigatoriamente: sem isso eu ouviria de volta o som da minha própria
   * tela, com atraso. `playsinline` para o iOS não abrir em tela cheia sozinho.
   */
  let previewEl: HTMLVideoElement | null = null;
  function localPreview(stream: MediaStream): HTMLVideoElement {
    if (previewEl === null) {
      previewEl = document.createElement('video');
      previewEl.autoplay = true;
      previewEl.muted = true;
      previewEl.playsInline = true;
    }
    if (previewEl.srcObject !== stream) previewEl.srcObject = stream;
    return previewEl;
  }

  /*
   * CHAT DA SALA (etapa 8b). Com a sala na tela e o chat da sala ligado, a
   * coluna 4 vira o painel da sala: Chat da sala, Membros e Fixadas (as duas
   * últimas seguem as abas escolhidas em Aparência). A casca é montada uma vez
   * por sala — trocar de aba e chegar mensagem não apagam o que se digita.
   */
  let chatDaSalaLigado = accountAppearance().roomChat;
  let painelDaSala: RoomPanelParts | null = null;
  let painelDaSalaChave = '';
  /** A casca acabou de nascer: a lista entra rolada para o fim. */
  let painelDaSalaNovo = false;
  let abaDaSala: AbaDaSala = 'chat';
  let replyingToSala: ReplyTo | null = null;
  let renderedRoomEditingId: string | null = null;

  function painelDaSalaNaTela(state: AppState): boolean {
    return chatDaSalaLigado && isViewingRoom(state);
  }

  function montarPainelDaSala(state: AppState): HTMLElement {
    const canal = state.voice?.channelId ?? '';
    const abas: AbaDaSala[] = [
      'chat',
      ...abasDoPainel.filter((a): a is 'membros' | 'fixadas' => a === 'membros' || a === 'fixadas'),
    ];
    if (!abas.includes(abaDaSala)) abaDaSala = 'chat';
    const chave = `${canal}|${abas.join()}`;
    if (painelDaSala === null || chave !== painelDaSalaChave) {
      // Outra sala: começa no chat e sem resposta pendente.
      if (!painelDaSalaChave.startsWith(`${canal}|`)) {
        abaDaSala = 'chat';
        replyingToSala = null;
      }
      painelDaSalaChave = chave;
      painelDaSala = renderRoomPanel({
        canal: voiceChannelName(state),
        abas,
        aba: abaDaSala,
        onAba: (aba) => {
          abaDaSala = aba;
          painelDaSala?.setAba(aba);
          if (painelDaSala !== null) preencherOutraAbaDaSala(store.getState(), painelDaSala);
        },
        onSend: handleSendSala,
        aoArquivos: handleArquivosSala,
        aoDocumentos: handleDocumentosSala,
        aoFigurinha: handleFigurinhaSala,
        aoVoz: handleVozSala,
        comandos: () => comandosParaMim(store.getState(), store.getState().voice?.channelId ?? ''),
        mencoes: () => mencionaveisNoCanal(store.getState(), store.getState().voice?.channelId ?? ''),
        pessoas: () => store.getState().members.map((m) => m.displayName),
        ...(state.roomChatChannelId === null ? {} : { destino: `canal:${state.roomChatChannelId}` }),
      });
      painelDaSalaNovo = true;
      renderReplySala();
    }
    preencherOutraAbaDaSala(state, painelDaSala);
    return painelDaSala.element;
  }

  /** O conteúdo de Membros ou Fixadas (o chat tem a casca dele). */
  function preencherOutraAbaDaSala(state: AppState, painel: RoomPanelParts): void {
    if (abaDaSala === 'chat') {
      painel.outroSlot.replaceChildren();
      return;
    }
    const group = activeGroup(state) ?? null;
    if (abaDaSala === 'membros') {
      painel.outroSlot.replaceChildren(
        ...memberListContent({ members: state.members, membersLoaded: state.membersLoaded, ownerId: group?.ownerId ?? null }).filter(
          (n): n is HTMLElement => n !== false,
        ),
      );
      return;
    }
    painel.outroSlot.replaceChildren(
      renderPinnedList({
        pins: state.roomPinnedMessages,
        pinnedLoaded: state.roomPinnedMessagesLoaded,
        reachabilityOf: (pin) => pinReachabilityIn(pin, state.roomMessages, state.roomMessagesAtStart),
        canUnpin: group !== null && posso(state, 'desafixar', state.voice?.channelId),
        onJumpTo: handleJumpToPin,
      }),
    );
  }

  /** As mensagens do chat da sala: erro > carregando > vazio > lista. */
  function buildRoomMessages(state: AppState): HTMLElement {
    if (state.roomMessagesError !== null) return renderMessagesError(state.roomMessagesError);
    if (!state.roomMessagesLoaded) return renderLoading('Carregando mensagens…');
    if (state.roomMessages.length === 0) return renderNoMessages('Escreva aqui o que não dá para falar: links, nomes, combinados.');

    const authors = new Map<MemberId, Member>(state.members.map((member) => [member.id, member]));
    const nome = voiceChannelName(state);
    return renderMessageList({
      messages: state.roomMessages,
      authors,
      currentMemberId: user.uid,
      loadingOlder: state.roomMessagesLoadingOlder,
      atStart: state.roomMessagesAtStart,
      atPageCap: state.roomMessagesAtPageCap,
      channelName: nome,
      startLabel: `Começo do chat de ${nome}`,
      dataContext: 'room-message',
      bloqueados: new Set(state.blockedUids),
      nomesDosCargos: new Map(state.cargos.map((c) => [c.id, c.nome])),
      onReachTop: () => store.loadOlderRoomMessages(),
      onJumpTo: jumpToMessage,
      editingId,
      onEdit: (messageId, body) => {
        editingId = null;
        const message = state.roomMessages.find((m) => m.id === messageId);
        if (message !== undefined) void editMessage(message, body).catch((error: unknown) => {
          console.error('Falha ao editar a mensagem.', error);
          showToast('Não foi possível salvar a edição.');
        });
        render(store.getState());
      },
      onCancelEdit: () => {
        editingId = null;
        render(store.getState());
      },
    });
  }

  /** Liga/desliga o chat da sala (preferência da conta, aqui ou em outro aparelho). */
  function acompanharChatDaSala(ligado: boolean): void {
    if (ligado === chatDaSalaLigado) return;
    chatDaSalaLigado = ligado;
    const state = store.getState();
    if (isViewingRoom(state) && memberListEl !== null) memberListEl = swap(memberListEl, buildMemberList(state));
    sincronizarChatDaSala(state);
    render(store.getState());
  }

  /**
   * O chat da sala só CARREGA enquanto estou conectado e com ele ligado. Fora
   * do render (que é ouvinte do store): ligar a assinatura muda o store.
   */
  function sincronizarChatDaSala(state: AppState): void {
    const quero = chatDaSalaLigado && state.voice !== null ? state.voice.channelId : null;
    if (quero === state.roomChatChannelId) return;
    queueMicrotask(() => {
      const agora = store.getState();
      // 0.9.5: a ligação no PV não tem chat de sala (o chat é o próprio PV).
      store.watchRoomChat(chatDaSalaLigado && agora.voice !== null && agora.voice.pv === undefined ? agora.voice.channelId : null);
    });
  }

  /** Coluna 4 do grupo: o painel com abas Agora, Membros e Fixadas (proposta A). */
  function buildMemberList(state: AppState): HTMLElement {
    if (painelDaSalaNaTela(state)) return montarPainelDaSala(state);
    // Saiu da sala (ou desligou o chat): a próxima entrada monta uma casca nova.
    painelDaSala = null;
    painelDaSalaChave = '';
    replyingToSala = null;
    const group = activeGroup(state) ?? null;
    return renderGroupPanel({
      aba: abaDoPainel,
      // 0.8.5: sem "Ver a galeria", sem a aba Mídia.
      abas: abasDoPainel.filter((a) => a !== 'midia' || posso(state, 'ver-galeria')),
      onAba: (aba) => {
        abaDoPainel = aba;
        memberListEl = swap(memberListEl, buildMemberList(store.getState()));
      },
      membros: {
        members: state.members,
        membersLoaded: state.membersLoaded,
        ownerId: group?.ownerId ?? null,
      },
      fixadas: buildGroupPins(state, group !== null && posso(state, 'desafixar', state.activeChannelId ?? undefined)),
      ...(group === null
        ? {}
        : {
            // A galeria do grupo (0.8.0).
            midia: () =>
              abaMidia({
                groupId: group.id,
                nomeDoGrupo: group.name,
                membros: state.members,
                canais: state.channels.filter((c) => posso(state, 'ver-galeria', c.id) && posso(state, c.kind === 'voice' ? 'ver-chat-sala' : 'ver-canal', c.id)),
              }),
          }),
    });
  }

  /** 1.0: redesenha a página do servidor, se ela estiver na tela (jogo, presença e "há 5 min" mudam fora do store). */
  function atualizarPagina(state: AppState): void {
    const group = activeGroup(state);
    if (centerMode === 'pagina' && pagina !== null && group !== undefined && paginaDe === group.id) pagina.atualizar(dadosDaPagina(state, group));
  }

  /** 1.0: o que a página do servidor mostra. */
  function dadosDaPagina(state: AppState, group: Group): PaginaDados {
    const sala = channelSections(state.channels, group.categories ?? [])
      .flatMap((b) => b.voice)
      .find((c) => posso(state, 'ver-sala', c.id) && posso(state, 'entrar', c.id));
    return {
      servidor: { id: group.id, name: group.name, photo: group.photo, accentId: group.accentId, description: group.description },
      online: quantosAqui(state),
      membros: state.members.length,
      salas: salasAgora(state),
      salaVazia: sala === undefined ? null : { id: sala.id, nome: sala.name },
      jogando: state.members.flatMap((m) => {
        const jogo = jogandoDe(m.id);
        return jogo === null ? [] : [{ uid: m.id, nome: m.displayName, initials: m.initials, photo: m.photo, jogo }];
      }),
      podeConvidar: posso(state, 'criar-convites'),
      temCargosLivres: cargosLivres(state.cargos).length > 0,
      eventos: dadosDosEventos(state, group),
    };
  }

  /** 1.0: os eventos do servidor prontos para a tela. O de um canal que eu não vejo não aparece. */
  function dadosDosEventos(state: AppState, group: Group): DadosDosEventos {
    const membros = new Set(state.members.map((m) => m.id));
    const podeCriar = posso(state, 'criar-eventos');
    const agora = Date.now();
    return {
      groupId: group.id,
      eu: user.uid,
      podeCriar,
      eventos: eventosQueValem(eventosDoGrupo.filter((e) => e.groupId === group.id), agora).flatMap((e) => {
        const canal = e.tipo === 'fora' ? undefined : state.channels.find((c) => c.id === e.canal);
        if (canal !== undefined && !posso(state, canal.kind === 'voice' ? 'ver-sala' : 'ver-canal', canal.id)) return [];
        return [
          {
            ...e,
            vao: e.vao.filter((u) => membros.has(u)),
            agora: Date.parse(e.quando) <= agora,
            onde: e.tipo === 'fora' ? e.lugar : (canal?.name ?? ''),
            naCall: state.voiceParticipants.filter((p) => p.channelId === e.canal).map((p) => p.uid),
            estouNaCall: state.voice?.channelId === e.canal && e.canal !== '',
            podeMexer: podeCriar || e.criador === user.uid,
          },
        ];
      }),
    };
  }

  const acoesDosEventos: AcoesDosEventos = {
    pessoa: (uid) => {
      const m = store.getState().members.find((x) => x.id === uid);
      return m === undefined ? { nome: 'Alguém que saiu', initials: '?' } : { nome: m.displayName, initials: m.initials, photo: m.photo };
    },
    canais: (tipo) => {
      const st = store.getState();
      return st.channels
        .filter((c) => (c.kind === 'voice') === (tipo === 'voz') && posso(st, tipo === 'voz' ? 'ver-sala' : 'ver-canal', c.id))
        .map((c) => ({ id: c.id, nome: c.name }));
    },
    onEntrar: (canal) => handleEnterVoice(canal),
    onAbrirCanal: (canal) => store.setActiveChannel(canal),
  };

  function handleMeusCargos(): void {
    const state = store.getState();
    const group = activeGroup(state);
    if (group === undefined) return;
    const eu = state.members.find((m) => m.id === user.uid);
    abrirMeusCargos({
      servidor: group,
      banner: bannerDoGrupo(group.id),
      cargos: cargosLivres(state.cargos),
      marcados: eu?.cargos ?? [],
      naLista: eu?.naListaMinha,
      perguntar: (marcados) => {
        // O dono tem o bloco dele; e o que a moderação deu ou escolheu vence a minha escolha.
        if (eu === undefined || group.ownerId === user.uid) return false;
        const meus = state.cargos.filter((c) => c.livre === true ? marcados.includes(c.id) : eu.cargos?.includes(c.id));
        const agora = cargoNaLista(eu, meus);
        return agora?.livre === true && !meus.some((c) => c.separado && c.id === eu.naLista);
      },
      onContinuar: async (ids, naLista) => {
        await escolherMeusCargos(group.id, ids, naLista);
        showToast('Cargos salvos.');
      },
    });
  }

  /** As salas de voz do servidor com alguém dentro (as que eu vejo). */
  function salasAgora(state: AppState): SalaComGente[] {
    const salas: SalaComGente[] = [];
    for (const channel of state.channels) {
      if (channel.kind !== 'voice' || !posso(state, 'ver-sala', channel.id)) continue;
      const aqui = state.voiceParticipants.filter((p) => p.channelId === channel.id);
      if (aqui.length === 0) continue;
      salas.push({
        id: channel.id,
        nome: channel.name,
        pessoas: aqui.map((p) => {
          const v = presenceView(state, p);
          return { uid: v.uid, displayName: v.displayName, initials: v.initials, photo: v.photo, transmitindo: p.sharingScreen };
        }),
        estouAqui: state.voice?.channelId === channel.id,
      });
    }
    return salas;
  }

  /**
   * Coluna 4 na aba Amigos sem PV aberto — espaço RESERVADO de propósito
   * (ajuste pós-etapa-19), para uma feature futura. Mesma `.members` das
   * outras duas variantes (largura, superfície, borda esquerda), sem
   * cabeçalho e sem texto de estado vazio — é isso que o pedido pede:
   * "só o espaço", nada para confundir com bug ou com "carregando".
   */
  function buildReservedAside(): HTMLElement {
    return el('aside', { class: 'members', 'aria-hidden': 'true' }, []);
  }

  /** Conteúdo do slot de mensagens: erro > carregando > vazio > lista. */
  function buildMessages(state: AppState): HTMLElement {
    // Erro primeiro: "índice construindo" e "sem permissão" não podem virar
    // uma lista vazia, que seria indistinguível de canal realmente sem mensagem.
    if (state.messagesError !== null) return renderMessagesError(state.messagesError);
    if (!state.messagesLoaded) return renderLoading('Carregando mensagens…');
    if (state.messages.length === 0) return renderNoMessages();

    const authors = new Map<MemberId, Member>(state.members.map((member) => [member.id, member]));
    return renderMessageList({
      messages: state.messages,
      authors,
      currentMemberId: user.uid,
      loadingOlder: state.messagesLoadingOlder,
      atStart: state.messagesAtStart,
      atPageCap: state.messagesAtPageCap,
      channelName: activeChannelName(state),
      // 0.14.5: as de quem eu bloqueei ficam escondidas.
      bloqueados: new Set(state.blockedUids),
      nomesDosCargos: new Map(state.cargos.map((c) => [c.id, c.nome])),
      ...(mostrandoVisto()
        ? {
            vistos: {
              ...vistosDaLista(state.messages, user.uid, vistos, false),
              pessoas: authors,
              aoTocar: (mensagem, alvo) => mostrarQuemViu(state, mensagem, alvo),
            },
          }
        : {}),
      onReachTop: () => store.loadOlderMessages(),
      onJumpTo: jumpToMessage,
      editingId,
      onEdit: (messageId, body) => {
        editingId = null;
        const message = state.messages.find((m) => m.id === messageId);
        if (message !== undefined) void editMessage(message, body).catch((error: unknown) => {
          console.error('Falha ao editar a mensagem.', error);
          showToast('Não foi possível salvar a edição.');
        });
        render(store.getState());
      },
      onCancelEdit: () => {
        editingId = null;
        render(store.getState());
      },
    });
  }

  /** 0.20: tocou nas fotinhas debaixo de uma mensagem do grupo: quem viu e quem não. */
  function mostrarQuemViu(state: AppState, mensagem: string, alvo: HTMLElement): void {
    const m = state.messages.find((x) => x.id === mensagem);
    if (m === undefined) return;
    const viram: { pessoa: Member; em: string }[] = [];
    const naoViram: Member[] = [];
    for (const pessoa of state.members) {
      if (pessoa.id === user.uid || pessoa.id === m.authorId) continue;
      const v = vistos.get(pessoa.id);
      if (v !== undefined && v.ate >= m.sentAt) viram.push({ pessoa, em: v.em });
      else naoViram.push(pessoa);
    }
    viram.sort((a, b) => a.em.localeCompare(b.em));
    abrirCartaoDeVistos({ alvo, viram, naoViram });
  }

  /** Nome de exibição do amigo, pelo perfil já carregado para a tela de amigos. */
  function friendDisplayName(state: AppState, uid: MemberId): string {
    return state.friendProfiles.get(uid)?.displayName ?? 'Usuário';
  }

  /** O cabeçalho do PV — o que `dm-chat.ts` conhece, sem saber de `UserProfile`. */
  /**
   * 0.16.0: o 🔥 e o 🎂 ao lado do nome no privado, e a faixa embaixo do
   * cabeçalho: aniversário (com "Mandar parabéns"), foguinho apagando hoje,
   * ou o foguinho que apagou ontem (reacender por 50 moedas).
   */
  let faixaDesenhada = '';
  function desenharExtrasDoPv(parts: DmChatParts, state: AppState, friendUid: MemberId): void {
    const perfil = state.friendProfiles.get(friendUid);
    const nome = perfil?.displayName ?? 'seu amigo';
    parts.seloSlot.replaceChildren(...[seloDoFoguinho(friendUid), seloDeAniversario(perfil?.aniversario)].filter((x): x is HTMLElement => x !== null));
    const fogo = foguinhoCom(friendUid);
    const aniversario = ehAniversarioHoje(perfil?.aniversario);
    const chave = `${friendUid}|${fogo.tipo}|${fogo.tipo === 'vivo' ? `${fogo.dias}${fogo.risco}${fogo.hojeEu}` : fogo.tipo === 'apagou' ? fogo.dias : ''}|${aniversario}`;
    if (chave === faixaDesenhada && parts.faixaSlot.isConnected) return;
    faixaDesenhada = chave;
    const faixas: HTMLElement[] = [];
    if (aniversario && !state.blockedUids.includes(friendUid)) {
      const parabens = el('button', { class: 'pv-faixa__botao', type: 'button' }, ['Mandar parabéns 🎉']);
      parabens.addEventListener('click', () => {
        parabens.setAttribute('disabled', '');
        void handleSend('Feliz aniversário! 🎂🎉').finally(() => parabens.removeAttribute('disabled'));
      });
      faixas.push(el('div', { class: 'pv-faixa pv-faixa--aniversario' }, [el('span', {}, [`🎂 Hoje é aniversário de ${nome}!`]), parabens]));
    }
    if (fogo.tipo === 'vivo' && fogo.risco && !fogo.hojeEu) {
      faixas.push(el('div', { class: 'pv-faixa pv-faixa--fogo' }, [`🔥 O foguinho de ${fogo.dias} dias apaga hoje! Mande uma mensagem.`]));
    }
    if (fogo.tipo === 'apagou') {
      const reacenderBtn = el('button', { class: 'pv-faixa__botao', type: 'button' }, ['Reacender · ', moeda(), ` ${PRECO_REACENDER}`]);
      reacenderBtn.addEventListener('click', () => {
        reacenderBtn.setAttribute('disabled', '');
        void reacender(friendUid)
          .then(() => showToast('Foguinho reacendido! Conversem hoje para ele continuar.'))
          .catch((e: unknown) => {
            reacenderBtn.removeAttribute('disabled');
            showToast(e instanceof Error ? e.message : 'Não deu para reacender.');
          });
      });
      faixas.push(el('div', { class: 'pv-faixa pv-faixa--apagou' }, [el('span', {}, [`💨 O foguinho de ${fogo.dias} dias apagou ontem.`]), reacenderBtn]));
    }
    parts.faixaSlot.replaceChildren(...faixas);
  }

  function friendView(state: AppState, uid: MemberId): DmFriendView {
    const profile = state.friendProfiles.get(uid);
    return {
      uid,
      displayName: profile?.displayName ?? 'Usuário',
      initials: profile?.initials ?? '?',
      photo: profile?.photo,
      nameColor: profile?.nameColor,
      brilho: profile?.brilho,
      ...(profile?.username === undefined ? {} : { username: profile.username }),
    };
  }

  /**
   * Conteúdo do slot de mensagens do PV — mesmo formato de `buildMessages`,
   * a fatia de estado é que muda (`dmMessages*` em vez de `messages*`).
   */
  function buildDmMessages(state: AppState): HTMLElement {
    const friendUid = state.activeDmUid;
    if (friendUid === null) return renderNoMessages();

    if (state.dmMessagesError !== null) return renderMessagesError(state.dmMessagesError);
    if (!state.dmMessagesLoaded) return renderLoading('Carregando mensagens…');
    if (state.dmMessages.length === 0) return renderNoMessages();

    const friend = friendView(state, friendUid);
    const authors = new Map<MemberId, Member>([
      [user.uid, me],
      [
        friendUid,
        {
          id: friendUid,
          displayName: friend.displayName,
          initials: friend.initials,
          status: 'online',
          ...(friend.photo === undefined ? {} : { photo: friend.photo }),
          ...(friend.nameColor === undefined ? {} : { nameColor: friend.nameColor }),
          ...(friend.brilho === undefined ? {} : { brilho: friend.brilho }),
        },
      ],
    ]);

    return renderMessageList({
      messages: state.dmMessages,
      authors,
      currentMemberId: user.uid,
      loadingOlder: state.dmMessagesLoadingOlder,
      atStart: state.dmMessagesAtStart,
      atPageCap: state.dmMessagesAtPageCap,
      // Sem uso real: `startLabel` abaixo sempre vence quando atStart é true.
      channelName: friendDisplayName(state, friendUid),
      startLabel: `Início da conversa com ${friendDisplayName(state, friendUid)}`,
      dataContext: 'dm-message',
      ...(mostrandoVisto() ? { vistos: { ...vistosDaLista(state.dmMessages, user.uid, vistos, true), pessoas: authors } } : {}),
      onReachTop: () => store.loadOlderDmMessages(),
      onJumpTo: jumpToMessage,
      editingId,
      onEdit: (messageId, body) => {
        editingId = null;
        void editDmMessage(messageId, body).catch((error: unknown) => {
          console.error('Falha ao editar a mensagem.', error);
          showToast('Não foi possível salvar a edição.');
        });
        render(store.getState());
      },
      onCancelEdit: () => {
        editingId = null;
        render(store.getState());
      },
    });
  }

  /** Id do vínculo de amizade aceito com esta pessoa, para "Desfazer amizade" no cartão — `null` se por algum motivo não existir mais. */
  function friendshipIdWith(state: AppState, uid: MemberId): string | null {
    return (
      state.friendships.find((f) => f.status === 'accepted' && f.members.includes(uid))?.id ??
      null
    );
  }

  /** Como saber se a mensagem original de uma fixada ainda está alcançável — mesma `citationState` da citação (etapa 17). */
  function pinReachabilityIn(
    pin: PinnedMessage,
    messages: AppState['messages'] | AppState['dmMessages'],
    atStart: boolean,
  ): 'carregada' | 'apagada' | 'fora-da-janela' {
    return citationState(pin, messages, atStart);
  }

  /**
   * Salta até a mensagem original de uma fixada — usado pelo clique direto
   * no item (grupo e PV) E pelo "Ir para a mensagem" do menu de contexto
   * (`pinnedItemItems`, context-menus.ts). No grupo, fecha o painel
   * flutuante primeiro se estiver aberto; no PV não há painel para fechar.
   */
  function handleJumpToPin(messageId: string): void {
    // Fixada do chat da sala: volta para a aba do chat e rola até ela.
    if (painelDaSala !== null && memberListEl === painelDaSala.element && abaDaSala === 'fixadas') {
      abaDaSala = 'chat';
      painelDaSala.setAba('chat');
      preencherOutraAbaDaSala(store.getState(), painelDaSala);
      jumpToMessage(messageId);
      return;
    }
    if (pvAberto(store.getState()) === null) {
      pinsPanel?.close();
      // 1.0: estava na página do servidor — volta para o chat antes de rolar.
      store.mostrarPagina(false);
    }
    jumpToMessage(messageId);
  }

  /** Coluna 4 no PV — perfil da pessoa (terço de cima) + fixadas da conversa (dois terços de baixo). */
  function buildDmSidePanel(state: AppState, friendUid: MemberId): HTMLElement {
    return renderDmSidePanel({
      profileCard: {
        friendUid,
        profile: state.friendProfiles.get(friendUid),
        friendshipId: friendshipIdWith(state, friendUid),
        blocked: state.blockedUids.includes(friendUid),
        onBlock: handleBlock,
        onUnblock: (uid) => {
          void unblockUser(user.uid, uid).catch(() => showToast('Não foi possível desbloquear.'));
        },
        onRemove: (friendshipId) => handleRemoveFriend(friendshipId, friendUid),
      },
      pinnedList: {
        pins: state.pinnedDmMessages,
        pinnedLoaded: state.pinnedDmMessagesLoaded,
        reachabilityOf: (pin) => pinReachabilityIn(pin, state.dmMessages, state.dmMessagesAtStart),
        onJumpTo: handleJumpToPin,
      },
    });
  }

  /** Chamado tanto pelo painel do PV quanto pelo painel flutuante do grupo. */
  function handleUnpin(pinIds: string[]): void {
    void unpinMessages(pinIds).catch((error: unknown) => {
      console.error('Falha ao desafixar a mensagem.', error);
      showToast('Não foi possível desafixar.');
    });
  }

  /** Conteúdo do painel flutuante de fixadas do grupo — reconstruído a cada atualização enquanto está aberto. */
  function buildGroupPins(state: AppState, canUnpin: boolean) {
    return {
      pins: state.pinnedMessages,
      pinnedLoaded: state.pinnedMessagesLoaded,
      reachabilityOf: (pin: PinnedMessage) =>
        pinReachabilityIn(pin, state.messages, state.messagesAtStart),
      canUnpin,
      onJumpTo: handleJumpToPin,
    };
  }

  const handleOpenPins = (): void => {
    const state = store.getState();
    const group = activeGroup(state) ?? null;
    if (group === null) return;
    pinsPanel = openPinnedMessagesPanel(buildGroupPins(state, posso(state, 'desafixar', state.activeChannelId ?? undefined)));
  };

  /**
   * Troca o conteúdo da coluna 3.
   *
   * Na primeira montagem ela precisa entrar ANTES da lista de membros: a ordem
   * das colunas no grid vem da ordem no DOM, e appendar aqui jogaria o chat para
   * depois dos membros.
   */
  function swapCenter(current: HTMLElement | null, next: HTMLElement): HTMLElement {
    // 0.19.5: saiu de uma tela do Privado (Início, Loja…): ela para de ouvir.
    if (telaMontada !== null && telaMontada.parte.element !== next) pararTelaMontada();
    if (current === null) root.insertBefore(next, memberListEl);
    // Toda troca da coluna 3 é troca de visão: transição 1 (etapa 20).
    else trocarComTransicao(current, next, () => current.replaceWith(next));
    return next;
  }

  /**
   * `transicao`: só quando a troca é de VISÃO (casinha ↔ grupo, outro grupo,
   * outro PV). As colunas 2 e 4 também são trocadas a cada dado novo — uma
   * mensagem de PV, alguém entrando no grupo —, e isso não pode piscar.
   */
  function swap(current: HTMLElement | null, next: HTMLElement, transicao = false): HTMLElement {
    // A mesma casca (o painel da sala): tirar e pôr de volta perderia o foco e a rolagem.
    if (current === next) return next;
    if (current === null) {
      root.append(next);
      return next;
    }
    if (transicao) trocarComTransicao(current, next, () => current.replaceWith(next));
    else current.replaceWith(next);
    return next;
  }

  /**
   * Troca a lista preservando a leitura.
   *
   * Se eu estava no fim, acompanha a mensagem nova. Se eu estava lendo mais
   * acima, mantém a posição exata — não me arranca de onde eu estava.
   */
  /**
   * Mensagem em edição, e mensagem sendo respondida.
   *
   * Estado de INTERAÇÃO, não de dados: não vem do Firestore, não sobrevive a
   * trocar de canal, e não tem por que passar pelo store — o mesmo critério que
   * mantém "quem está falando" fora do estado no motor de voz.
   */
  /** Aba da tela de amigos. Interação pura: não vai para o store. */
  let friendsTab: FriendsTab = 'amigos';
  /** A aba desenhada por último — a aba em si é local e o store não a vê. */
  let friendsTabRendered: FriendsTab | null = null;

  let editingId: string | null = null;
  let renderedEditingId: string | null = null;

  /*
   * 0.20 "VISTO": quem viu a conversa aberta (menos eu), ao vivo. Uma escuta
   * só, a da conversa na tela; mudou = a lista redesenha (`vistosVersao`).
   * Com "Mostrar quando eu vi" desligado não escuta nada (regra do WhatsApp).
   */
  let vistos = new Map<MemberId, Visto>();
  let vistosChave = '';
  let pararVistos: (() => void) | null = null;
  let vistosVersao = 0;
  /* 1.0: mudou hora, data, links, emoji... nas Configurações: as listas redesenham já. */
  let versaoDasPrefs = 0;
  let prefsDesenhadas = 0;
  const redesenharPelasPrefs = (): void => {
    vistosVersao += 1;
    versaoDasPrefs += 1;
    render(store.getState());
  };
  pararPrefsDoAparelho.push(aoMudarPrefAparelho(redesenharPelasPrefs), aoMudarPrefMensagens(redesenharPelasPrefs));
  let renderedVistosVersao = -1;
  function sincronizarVistos(state: AppState): void {
    let chave = '';
    if (mostrandoVisto()) {
      if (state.view === 'home' && state.activeDmUid !== null) chave = `pv:${state.activeDmUid}`;
      else if (state.view !== 'home' && state.activeGroupId !== null && state.activeChannelId !== null)
        chave = `canal:${state.activeChannelId}:${state.activeGroupId}`;
    }
    if (chave === vistosChave) return;
    vistosChave = chave;
    pararVistos?.();
    pararVistos = null;
    fecharCartaoDeVistos();
    if (vistos.size > 0) {
      vistos = new Map();
      vistosVersao += 1;
    }
    if (chave === '') return;
    const [tipo, id, grupo] = chave.split(':') as [string, string, string | undefined];
    pararVistos = ouvirVistos(
      user.uid,
      tipo === 'pv' ? { tipo: 'pv', amigo: id } : { tipo: 'canal', canal: id, grupo: grupo ?? '' },
      (novos) => {
        if (vistosChave !== chave) return;
        vistos = novos;
        vistosVersao += 1;
        queueMicrotask(() => render(store.getState()));
      },
    );
  }
  aoMudarPrivacidadeDoVisto(() => {
    vistosVersao += 1;
    queueMicrotask(() => render(store.getState()));
  });
  let replyingTo: ReplyTo | null = null;

  /** Nome do canal de TEXTO aberto agora — para o "Início de #geral". */
  function activeChannelName(state: AppState): string {
    return state.channels.find((c) => c.id === state.activeChannelId)?.name ?? 'canal';
  }

  /**
   * Troca a lista preservando a leitura.
   *
   * UMA REGRA SÓ, ancorada numa mensagem: mede quanto conteúdo entrou ACIMA de
   * uma mensagem que existe nas duas listas, e soma isso ao `scrollTop`.
   *
   * Isso cobre de uma vez três coisas que pareciam casos separados:
   *   - histórico entrando no topo (o motivo da etapa 13);
   *   - o próprio indicador "Carregando mensagens anteriores…" aparecendo, que
   *     empurra a lista 52px sem que nenhuma mensagem tenha entrado — foi ele
   *     que sobrou depois de eu consertar só o primeiro caso;
   *   - separador de data novo abrindo acima da leitura.
   *
   * E mensagem chegando EMBAIXO cai na mesma regra sozinha: o que está acima da
   * âncora não mudou, o delta dá zero, e a posição fica onde estava.
   */
  /*
   * `animarNovas` (chegada 1, etapa 20): só quem chama sabe se esta troca é
   * "chegou coisa ao vivo" — falso ao abrir canal/PV e enquanto a lista ainda
   * carrega. O histórico ("carregar anteriores", rolar ao topo) não precisa
   * de flag: ele entra ACIMA das mensagens que já estavam, e só anima o que
   * entra DEPOIS da última delas.
   */
  function swapMessages(slot: HTMLElement, next: HTMLElement, forceBottom: boolean, animarNovas = false): void {
    const old = slot.querySelector<HTMLElement>('.messages');
    const idsAntes = new Set(
      Array.from(old?.querySelectorAll<HTMLElement>('.message[data-message-id]') ?? [], (m) => m.dataset['messageId']),
    );
    const wasAtBottom =
      old === null ||
      old.scrollHeight - old.scrollTop - old.clientHeight <= STICK_TO_BOTTOM_PX;
    const previousScrollTop = old?.scrollTop ?? 0;

    /*
     * A PRIMEIRA mensagem da lista antiga.
     *
     * Ela é a fronteira com o que vai entrar, e é de propósito: fixar a
     * fronteira fixa tudo o que vem depois dela, que é o texto que a pessoa
     * está lendo. Medi a alternativa — ancorar na última — e é pior: o erro
     * subiu de 5px para 16px, porque aí a fronteira flutua livre.
     *
     * RESÍDUO CONHECIDO, de uns 5px: a própria âncora muda de forma quando
     * mensagens do MESMO autor entram logo acima — ela deixa de abrir bloco,
     * perde a linha do nome e troca a margem (`--space-3` vira 2px). Isso é
     * mudança de layout NA âncora, não acima dela, e nenhuma compensação de
     * rolagem pode desfazer: a mensagem realmente tem outro tamanho agora.
     * Cinco pixels são imperceptíveis; os 457 originais é que inutilizavam.
     */
    const anchor = old?.querySelector<HTMLElement>('.message[data-message-id]') ?? null;
    const anchorId = anchor?.dataset['messageId'] ?? null;
    const anchorTopBefore = anchor?.offsetTop ?? 0;

    slot.replaceChildren(next);

    const list = slot.querySelector<HTMLElement>('.messages');
    if (list === null) return;

    if (animarNovas) {
      const agora = Array.from(list.querySelectorAll<HTMLElement>('.message[data-message-id]'));
      // Posição, na lista nova, da mais nova das que já estavam.
      let ultimaQueJaEstava = -1;
      agora.forEach((m, i) => {
        if (idsAntes.has(m.dataset['messageId'])) ultimaQueJaEstava = i;
      });
      for (const m of agora.slice(ultimaQueJaEstava + 1)) {
        if (!idsAntes.has(m.dataset['messageId'])) animarChegada(m);
      }
    }

    /*
     * Gruda no fim (message-list.css, `.messages--short`) só quando a
     * lista de VERDADE não rola — nunca durante "carregar anteriores"
     * (só existe com a lista já rolando). `slot.replaceChildren(next)` diz
     * que `list` é um nó NOVO sem essa classe ainda, então isto mede o
     * overflow bruto, sem o próprio ajuste interferindo na medida.
     */
    list.classList.toggle('messages--short', list.scrollHeight <= list.clientHeight);

    if (forceBottom || wasAtBottom) {
      list.scrollTop = list.scrollHeight;
      return;
    }

    /*
     * O ajuste roda no MESMO turno síncrono da troca do DOM, antes do paint —
     * dentro de um requestAnimationFrame o salto apareceria por um quadro.
     */
    const again =
      anchorId === null
        ? null
        : list.querySelector<HTMLElement>(`.message[data-message-id="${anchorId}"]`);

    list.scrollTop =
      again === null
        ? previousScrollTop
        : previousScrollTop + (again.offsetTop - anchorTopBefore);
  }

  /**
   * Rola até uma mensagem e a destaca por um instante.
   *
   * A classe é removida no fim da animação... que não existe: o projeto não tem
   * animação por regra de estilo. Um `setTimeout` faz o mesmo papel e é honesto
   * sobre o que está acontecendo.
   */
  function jumpToMessage(messageId: string): void {
    const alvo = root.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`);
    if (alvo === null) return;
    alvo.scrollIntoView({ block: 'center' });
    alvo.classList.add('is-highlighted');
    window.setTimeout(() => alvo.classList.remove('is-highlighted'), HIGHLIGHT_MS);
  }

  /*
   * PREFERÊNCIAS PRIVADAS, ao vivo (lib/private-prefs.ts): as boas-vindas já
   * dispensadas (etapa 3c) e os apelidos dos grupos (etapa 3d). Até chegarem,
   * o cartão de boas-vindas não aparece (sem piscar).
   */
  let boasVistas: Set<string> | null = null;
  let boasChave = '';
  let rotulosDosGrupos = new Map<string, string>();
  let jeitoDasAbas: TabMode = 'nomes';
  let ordemDosGrupos: string[] = [];
  let pastas: GroupFolder[] = [];
  /** Pastas abertas: conforto DESTE aparelho (localStorage), não vai para a conta. */
  const CHAVE_PASTAS = 'loft.pastasAbertas';
  const pastasAbertas = new Set<string>(
    (() => {
      try {
        const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE_PASTAS) ?? '[]');
        return Array.isArray(salvo) ? salvo.filter((x): x is string => typeof x === 'string') : [];
      } catch {
        return [];
      }
    })(),
  );
  const pararPrefs = watchPrivatePrefs(user.uid, (prefs) => {
    const barraMudou =
      JSON.stringify([...prefs.groupLabels]) !== JSON.stringify([...rotulosDosGrupos]) ||
      prefs.tabMode !== jeitoDasAbas ||
      prefs.groupOrder.join() !== ordemDosGrupos.join() ||
      JSON.stringify(prefs.groupFolders) !== JSON.stringify(pastas);
    boasVistas = prefs.welcomeSeen;
    rotulosDosGrupos = prefs.groupLabels;
    jeitoDasAbas = prefs.tabMode;
    ordemDosGrupos = prefs.groupOrder;
    pastas = prefs.groupFolders;
    setAccountAppearance(prefs.appearance);
    acompanharPainel(prefs.appearance.panelTabs, prefs.appearance.panelFirst);
    acompanharChatDaSala(prefs.appearance.roomChat);
    if (barraMudou && groupBarEl !== null) groupBarEl = swap(groupBarEl, buildGroupBar(store.getState()));
    render(store.getState());
  });

  /**
   * Soltou uma aba arrastada: a ordem nova vale na hora e vai para a conta.
   * Uma pasta arrastada (`pasta:<id>`) leva os grupos dela juntos, na ordem
   * em que já estavam.
   */
  function reordenarGrupos(itens: string[]): void {
    const atuais = sortGroups(store.getState().groups, ordemDosGrupos).map((g) => g.id);
    const ids = itens.flatMap((item) => {
      if (!item.startsWith('pasta:')) return [item];
      const membros = new Set(pastas.find((p) => `pasta:${p.id}` === item)?.groupIds ?? []);
      return atuais.filter((id) => membros.has(id));
    });
    salvarOrdem(ids);
  }

  /** Arrastou DENTRO de uma pasta aberta: os grupos dela trocam de lugar entre si. */
  function reordenarNaPasta(idsDaPasta: string[]): void {
    const atuais = sortGroups(store.getState().groups, ordemDosGrupos).map((g) => g.id);
    const membros = new Set(idsDaPasta);
    const fila = [...idsDaPasta];
    salvarOrdem(atuais.map((id) => (membros.has(id) ? fila.shift()! : id)));
  }

  function alternarPasta(id: string): void {
    if (pastasAbertas.has(id)) pastasAbertas.delete(id);
    else pastasAbertas.add(id);
    try {
      localStorage.setItem(CHAVE_PASTAS, JSON.stringify([...pastasAbertas]));
    } catch {
      // Sem armazenamento (aba anônima): a pasta abre e fecha só nesta visita.
    }
    if (groupBarEl !== null) groupBarEl = swap(groupBarEl, buildGroupBar(store.getState()));
  }

  function salvarOrdem(ids: string[]): void {
    ordemDosGrupos = ids;
    if (groupBarEl !== null) groupBarEl = swap(groupBarEl, buildGroupBar(store.getState()));
    void saveTabPrefs(user.uid, { groupOrder: ids }).catch(() =>
      showToast('Não deu para guardar a ordem das abas. Confira a internet.'),
    );
  }

  function atualizarBoasVindas(state: AppState, parts: ChatParts, recriado: boolean): void {
    const group = state.view === 'group' ? activeGroup(state) : undefined;
    const mostrar =
      group !== undefined &&
      group.welcome !== undefined &&
      boasVistas !== null &&
      !boasVistas.has(group.id) &&
      !isOwner(group, user.uid);
    const chave = mostrar ? `${group.id}|${group.welcome}|${group.name}|${group.photo ?? ''}` : '';
    if (!recriado && chave === boasChave) return;
    boasChave = chave;
    if (!mostrar) {
      parts.welcomeSlot.replaceChildren();
      return;
    }
    parts.welcomeSlot.replaceChildren(
      renderWelcomeCard({
        group,
        text: group.welcome!,
        onDismiss: () => {
          boasVistas?.add(group.id);
          boasChave = '';
          parts.welcomeSlot.replaceChildren();
          // O "já vi" vai para a conta; se a rede falhar, some só nesta sessão.
          void markWelcomeSeen(user.uid, group.id).catch(() => undefined);
          document.querySelector<HTMLTextAreaElement>('.composer__input')?.focus();
        },
      }),
    );
  }

  /*
   * FUNDO DO CHAT (etapa 5c): o geral é escutado sempre; o do canal aberto,
   * enquanto ele estiver aberto (no Privado vale só o geral). O do canal
   * ganha do geral.
   */
  let fundoGeral: ChatBackground | null = null;
  let fundoDoCanal: ChatBackground | null = null;
  let chaveDoFundo: string | null = null;
  let pararFundoDoCanal: (() => void) | null = null;
  const pintarFundo = (): void => paintChatBackground(document.documentElement, fundoDoCanal ?? fundoGeral);
  const pararFundoGeral = watchChatBackground(user.uid, CHAVE_GERAL, (f) => {
    fundoGeral = f;
    pintarFundo();
  });
  function acompanharFundo(state: AppState): void {
    const chave = state.view === 'home' ? null : state.activeChannelId;
    if (chave === chaveDoFundo) return;
    chaveDoFundo = chave;
    pararFundoDoCanal?.();
    pararFundoDoCanal = null;
    fundoDoCanal = null;
    pintarFundo();
    if (chave === null) return;
    pararFundoDoCanal = watchChatBackground(user.uid, chave, (f) => {
      if (chaveDoFundo !== chave) return;
      fundoDoCanal = f;
      pintarFundo();
    });
  }

  /** As abas do painel mudaram (aqui ou em outro aparelho): o painel do grupo acompanha. */
  function acompanharPainel(abas: AbaDoPainel[], primeira: AbaDoPainel): void {
    const antes = `${abasDoPainel.join()}|${abaDoPainel}`;
    abasDoPainel = abas;
    // Escolheu outra "abre primeiro": já abre nela.
    if (primeira !== primeiraAba) abaDoPainel = primeira;
    primeiraAba = primeira;
    if (!abas.includes(abaDoPainel)) abaDoPainel = primeira;
    const state = store.getState();
    if (`${abasDoPainel.join()}|${abaDoPainel}` !== antes && state.view === 'group' && activeGroup(state) !== undefined && memberListEl !== null) {
      memberListEl = swap(memberListEl, buildMemberList(state));
    }
    atualizarBotaoDoPainel();
  }

  // Painel por cima do chat (janela estreita): clicar fora ou Esc fecha.
  const fecharPainelEstreito = (): void => {
    if (document.documentElement.dataset['painelEstreito'] !== 'aberto') return;
    delete document.documentElement.dataset['painelEstreito'];
    atualizarBotaoDoPainel();
  };
  document.addEventListener('pointerdown', (ev) => {
    const alvo = ev.target as Element | null;
    if (alvo?.closest?.('.app > .members, .chat__panel-button, .person-popover, .context-menu, dialog') != null) return;
    fecharPainelEstreito();
  }, true);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') fecharPainelEstreito();
  });
  janelaEstreita.addEventListener('change', () => {
    delete document.documentElement.dataset['painelEstreito'];
    atualizarBotaoDoPainel();
  });
  function atualizarBotaoDoPainel(): void {
    const visivel = janelaEstreita.matches && getComputedStyle(document.documentElement).getPropertyValue('--layout').trim() !== 'mobile'
      ? document.documentElement.dataset['painelEstreito'] === 'aberto'
      : document.documentElement.dataset['painel'] !== 'escondido';
    for (const b of document.querySelectorAll('.chat__panel-button')) b.setAttribute('aria-pressed', String(visivel));
  }

  /** O botão do cabeçalho (computador): mostra/esconde o painel na hora e guarda na conta. */
  function alternarPainel(): void {
    // Janela estreita: só abre/fecha por cima do chat (a escolha salva fica).
    if (janelaEstreita.matches && getComputedStyle(document.documentElement).getPropertyValue('--layout').trim() !== 'mobile') {
      const raiz = document.documentElement;
      if (raiz.dataset['painelEstreito'] === 'aberto') delete raiz.dataset['painelEstreito'];
      else raiz.dataset['painelEstreito'] = 'aberto';
      atualizarBotaoDoPainel();
      return;
    }
    const a = accountAppearance();
    a.panelHidden = !a.panelHidden;
    setAccountAppearance(a);
    atualizarBotaoDoPainel();
    saveAppearance(user.uid, a).catch(() => showToast('Não deu para guardar. Confira a internet.'));
  }

  function handleChannelBackground(channelId: string): void {
    const state = store.getState();
    const canal = state.channels.find((c) => c.id === channelId);
    const grupo = state.groups.find((g) => g.id === state.activeGroupId);
    if (canal === undefined) return;
    const label = `#${canal.name}${grupo === undefined ? '' : ` · ${grupo.name}`}`.slice(0, 80);
    handleOpenSettings('aparencia', { id: channelId, label });
  }

  function render(state: AppState): void {
    acompanharFundo(state);
    sincronizarChatDaSala(state);
    sincronizarVistos(state);
    // Saiu da chamada: a próxima entrada começa o relógio do zero.
    if (state.voice === null) entradaNaSala = null;
    // Ainda carregando os grupos: não pinta nada; o splash de fora segue valendo.
    if (!state.groupsLoaded && groupBarEl === null) {
      previous = state;
      return;
    }

    const prev = groupBarEl === null ? null : previous;
    // Não lidas (0.4.5): mudou alguma bolinha desde o último desenho.
    const bolinhasMudaram = versaoDasBolinhas !== bolinhasDesenhadas;
    bolinhasDesenhadas = versaoDasBolinhas;

    const groupsChanged =
      prev === null ||
      bolinhasMudaram ||
      prev.groups !== state.groups ||
      prev.activeGroupId !== state.activeGroupId;

    // A voz mexe na coluna de canais porque a faixa de chamada mora nela.
    const voiceChanged =
      prev === null ||
      prev.voice !== state.voice ||
      prev.centerView !== state.centerView ||
      prev.voiceMuted !== state.voiceMuted ||
      prev.voiceParticipants !== state.voiceParticipants ||
      prev.screenSharing !== state.screenSharing ||
      prev.screenLabel !== state.screenLabel ||
      prev.screenAudioMissing !== state.screenAudioMissing ||
      prev.screenMaximized !== state.screenMaximized ||
      prev.voiceReady !== state.voiceReady ||
      prev.voiceVideoPeers !== state.voiceVideoPeers ||
      prev.voiceEngineError !== state.voiceEngineError ||
      // Os dois avisos da sala: sem eles aqui, o aviso só aparecia/sumia quando
      // OUTRA coisa mudava — "Ativar áudio" resolvia o som e o aviso ficava.
      prev.voiceAudioBlocked !== state.voiceAudioBlocked ||
      prev.voiceMicDenied !== state.voiceMicDenied ||
      // 0.9.5: a minha câmera e o "Chamando…" da ligação no PV.
      prev.cameraOn !== state.cameraOn ||
      prev.cameraPaused !== state.cameraPaused ||
      prev.chamandoPv !== state.chamandoPv;

    // 0.9.5: alguém me ligando no PV — o cartão (PC) ou a tela cheia (celular).
    if (prev === null || prev.chamadaRecebida !== state.chamadaRecebida) atualizarChamadaRecebida(state);

    const viewChanged = prev === null || prev.view !== state.view;
    /* Troca de visão para a transição 1 (etapa 20): outra tela ou outro grupo. */
    const visaoMudou = viewChanged || prev.activeGroupId !== state.activeGroupId;

    const friendsChanged =
      prev === null ||
      // 0.14.5/0.16.0: bolinha de status, foguinho e aniversário também estão na tela de Amigos.
      bolinhasMudaram ||
      prev.friendships !== state.friendships ||
      prev.blockedUids !== state.blockedUids ||
      prev.friendProfiles !== state.friendProfiles ||
      friendsTabRendered !== friendsTab;

    /*
     * Só importa NA TELA INICIAL — é lá que `buildHomeColumn` lê essas quatro
     * fatias (a lista de conversas privadas). Fora dela, `buildChannelList`
     * nem olha para nenhuma das quatro.
     */
    const homeColumnChanged =
      state.view === 'home' &&
      (prev === null ||
        prev.dmThreads !== state.dmThreads ||
        prev.dmThreadsLoaded !== state.dmThreadsLoaded ||
        prev.activeDmUid !== state.activeDmUid ||
        prev.friendProfiles !== state.friendProfiles ||
        // 0.19.5: o menu do Privado (a tela marcada e as bolinhas).
        prev.telaDoPrivado !== state.telaDoPrivado ||
        prev.friendships !== state.friendships ||
        versaoDoMenuDesenhada !== versaoDoMenu);

    const channelsChanged =
      prev === null ||
      groupsChanged ||
      voiceChanged ||
      viewChanged ||
      homeColumnChanged ||
      prev.channels !== state.channels ||
      prev.channelsLoaded !== state.channelsLoaded ||
      prev.activeChannelId !== state.activeChannelId ||
      // O cabeçalho mostra quantos membros o grupo tem (proposta A).
      prev.members !== state.members ||
      prev.membersLoaded !== state.membersLoaded;

    const membersChanged =
      prev === null ||
      groupsChanged ||
      viewChanged ||
      prev.members !== state.members ||
      prev.membersLoaded !== state.membersLoaded ||
      // As abas Agora e Fixadas do painel (proposta A).
      prev.voiceParticipants !== state.voiceParticipants ||
      prev.channels !== state.channels ||
      prev.voice !== state.voice ||
      // Sala ↔ chat troca o painel da direita (etapa 8b), e as fixadas da sala.
      prev.centerView !== state.centerView ||
      prev.roomPinnedMessages !== state.roomPinnedMessages ||
      prev.roomPinnedMessagesLoaded !== state.roomPinnedMessagesLoaded ||
      (abaDaSala === 'fixadas' && prev.roomMessages !== state.roomMessages) ||
      prev.pinnedMessages !== state.pinnedMessages ||
      prev.pinnedMessagesLoaded !== state.pinnedMessagesLoaded ||
      (abaDoPainel === 'fixadas' &&
        (prev.messages !== state.messages || prev.messagesAtStart !== state.messagesAtStart));

    // `viewChanged` também importa aqui: trocar para a tela inicial (ou
    // voltar) não mexe em `groups`/`activeGroupId`, e sem este termo o rail
    // ficava com o DOM velho — o grupo anterior e a casinha "ativos" ao
    // mesmo tempo (achado usando o app, não lendo o código).
    pintarCapa(state);
    if (groupsChanged || viewChanged) groupBarEl = swap(groupBarEl, buildGroupBar(state));
    if (channelsChanged) {
      channelListEl = swap(
        channelListEl,
        state.view === 'home' ? buildHomeColumn(state) : buildChannelList(state),
        visaoMudou,
      );
    }

    /*
     * Coluna 4 aparece sempre que há ALGUMA coisa para mostrar nela: a
     * tela inicial inteira (perfil+fixadas no PV, ou — ajuste pós-etapa-19
     * — o espaço reservado da aba Amigos sem PV nenhum aberto, ver
     * `buildReservedAside`) ou a visão de grupo com um grupo selecionado
     * (membros). Só fica oculta de verdade quando não há grupo NENHUM — aí
     * não existe nem lista de membros nem PV para preencher o espaço.
     *
     * `hidden` em vez de não montar: o `swapCenter` usa `memberListEl` como
     * ÂNCORA para inserir a coluna do meio antes dela. Sumindo com o nó, a
     * coluna do meio perderia a referência de posição e apareceria no lugar
     * errado ao voltar para um grupo.
     *
     * `no-member-column` no `.app` é o conserto da borda do cabeçalho (ver
     * layout.css): sem ela, a faixa reservada da coluna 4 fica sem nenhuma
     * linha por cima quando não há painel nenhum — na prática, só o caso
     * "sem grupo nenhum" ainda cai nisso.
     *
     * E fica ANTES dos retornos antecipados abaixo — depois deles esta linha
     * nunca rodaria justamente nos casos em que ela existe para tratar.
     */
    const showAside = state.view === 'home' || (state.view === 'group' && state.groups.length > 0);
    if (memberListEl !== null) memberListEl.hidden = !showAside;
    root.classList.toggle('no-member-column', !showAside);
    // 0.19.5: Início, Loja, Missões e Eventos usam a largura toda (sem a coluna 4).
    root.classList.toggle('tela-cheia', state.view === 'home' && state.activeDmUid === null && state.telaDoPrivado !== 'amigos' && !vendoLigacaoDoPv(state));

    /* --- coluna do meio: o chat OU a sala de voz ------------------------- */

    /*
     * A condição é avaliada ANTES de montar, e montar só acontece quando a sala
     * vai mesmo entrar na tela.
     *
     * Montar tem EFEITO COLATERAL: `buildVoiceRoom` move o <video> do motor
     * para o palco. Construir uma sala que seria descartada arrancava o vídeo da
     * sala visível — quem entrava no meio de uma transmissão via a legenda
     * "fulano está transmitindo" sobre um palco vazio.
     */
    /*
     * NA TELA INICIAL a coluna do meio é a de amigos, e pronto.
     *
     * Sai antes de qualquer decisão sobre sala de voz ou chat — e sair aqui NÃO
     * derruba a chamada: o motor de voz vive no store e nos elementos fora da
     * árvore de componentes, não nesta coluna. É a mesma razão pela qual
     * atravessar os 720px na etapa 8 não derrubava nada.
     */
    if (state.view === 'home') {
      /*
       * PV ABERTO: a coluna 3 é o PV, não a tela de amigos — mesmo raciocínio
       * de "montar uma vez, trocar o slot" do chat de grupo, só que a casca
       * nasce por PESSOA (`dmChatFriendUid`) em vez de por canal.
       */
      // 0.9.5: na ligação com esta pessoa, a sala ocupa o lugar do PV.
      if (vendoLigacaoDoPv(state)) {
        if (centerMode !== 'voice' || voiceChanged) {
          const room = buildVoiceRoom(state);
          if (room !== null) {
            centerEl = swapCenter(centerEl, room);
            centerMode = 'voice';
            chat = null;
            chatChannelId = null;
            dmChat = null;
            dmChatFriendUid = null;
          }
        }
        previous = state;
        return;
      }

      if (state.activeDmUid !== null) {
        const friendUid = state.activeDmUid;
        const dmChanged =
          centerMode !== 'dm' || dmChat === null || dmChatFriendUid !== friendUid || (dmChatSemPerfil && state.friendProfiles.has(friendUid));

        let parts: DmChatParts;
        if (dmChanged) {
          parts = renderDmChat({
            friend: friendView(state, friendUid),
            onOpenChannels: () => setDrawer('left'),
            onOpenPanel: () => setDrawer('right'),
            onTogglePanel: alternarPainel,
            onLigar: (comCamera) =>
              void store.ligarNoPv(friendUid, comCamera).then((motivo) => {
                if (motivo !== null) showToast(motivo);
              }),
          });
          centerEl = swapCenter(centerEl, parts.element);
          dmChat = parts;
          dmChatFriendUid = friendUid;
          dmChatSemPerfil = !state.friendProfiles.has(friendUid);
          centerMode = 'dm';
          chat = null;
          chatChannelId = null;
        } else {
          parts = dmChat!;
        }
        // 0.16.0: o foguinho e o aniversário no cabeçalho e na faixa.
        desenharExtrasDoPv(parts, state, friendUid);

        const editingChanged = renderedEditingId !== editingId;
        renderedEditingId = editingId;
        const vistosChanged = renderedVistosVersao !== vistosVersao;
        renderedVistosVersao = vistosVersao;

        const dmMessagesChanged =
          dmChanged ||
          vistosChanged ||
          prev === null ||
          prev.dmMessages !== state.dmMessages ||
          prev.dmMessagesLoaded !== state.dmMessagesLoaded ||
          prev.dmMessagesLoadingOlder !== state.dmMessagesLoadingOlder ||
          prev.dmMessagesAtStart !== state.dmMessagesAtStart ||
          prev.dmMessagesError !== state.dmMessagesError ||
          prev.friendProfiles !== state.friendProfiles ||
          editingChanged;

        if (dmMessagesChanged) {
          swapMessages(
            parts.messagesSlot,
            buildDmMessages(state),
            dmChanged,
            !dmChanged && prev !== null && prev.dmMessagesLoaded && state.dmMessagesLoaded,
          );
        }

        /*
         * Composer OU aviso de bloqueio — troca sempre que `blockedUids` muda,
         * não só ao (re)montar a casca: bloquear/desbloquear pode acontecer
         * com o PV já aberto (item 5 da etapa 18).
         */
        if (dmChanged || prev === null || prev.blockedUids !== state.blockedUids) {
          const blocked = state.blockedUids.includes(friendUid);
          parts.composerSlot.replaceChildren(
            blocked
              ? renderDmBlockedNotice(friendDisplayName(state, friendUid))
              : renderComposer({
                  channelName: friendDisplayName(state, friendUid),
                  hashPrefix: false,
                  onSend: handleSend,
                  painel: {},
                  aoArquivos: handleArquivos,
                  aoDocumentos: handleDocumentos,
                  aoFigurinha: handleFigurinha,
                  aoVoz: handleVoz,
                  aoEnquete: () => handleEnquete(),
                  destino: `pv:${friendUid}`,
                }),
          );
        }

        /*
         * A MESMA faixa de chamada de grupo, só no mobile — no desktop ela já
         * mora na coluna 2 (home-column), que continua por trás do PV. Ver o
         * comentário equivalente na visão de grupo, mais abaixo.
         */
        if (dmChanged || voiceChanged) {
          const callBar = isMobileLayout() ? buildCallBar(state) : undefined;
          parts.callBarSlot.replaceChildren(
            ...(callBar === undefined ? [] : [renderCallBar(callBar, 'mobile')]),
          );
        }

        /*
         * Coluna 4 no PV: perfil + fixadas — etapa 19. `memberListEl` é o
         * MESMO nó âncora que o grupo usa para os membros (`swap`, mesma
         * função); aqui ele recebe o painel do PV em vez do painel de
         * membros. Reconstrói sempre que algo que o cartão OU a lista de
         * fixadas mostram muda — inclusive `dmMessages`/`dmMessagesAtStart`,
         * porque é deles que vem "alcançável" de cada fixada.
         */
        const asideChanged =
          dmChanged ||
          prev === null ||
          prev.friendProfiles !== state.friendProfiles ||
          prev.friendships !== state.friendships ||
          prev.blockedUids !== state.blockedUids ||
          prev.pinnedDmMessages !== state.pinnedDmMessages ||
          prev.pinnedDmMessagesLoaded !== state.pinnedDmMessagesLoaded ||
          prev.dmMessages !== state.dmMessages ||
          prev.dmMessagesAtStart !== state.dmMessagesAtStart;
        if (asideChanged) {
          memberListEl = swap(memberListEl, buildDmSidePanel(state, friendUid), dmChanged);
        }

        previous = state;
        return;
      }

      // 0.19.5: Início, Loja, Missões e Eventos.
      if (state.telaDoPrivado !== 'amigos') {
        const celular = isMobileLayout();
        if (centerMode !== 'tela' || telaMontada === null || telaMontada.tela !== state.telaDoPrivado || telaMontada.celular !== celular || viewChanged) {
          const parte = montarTela(state.telaDoPrivado);
          centerEl = swapCenter(centerEl, parte.element);
          telaMontada = { tela: state.telaDoPrivado, parte, celular };
          centerMode = 'tela';
          chat = null;
          chatChannelId = null;
          dmChat = null;
          dmChatFriendUid = null;
          friends = null;
          memberListEl = swap(memberListEl, buildReservedAside(), true);
        } else if (friendsChanged || prev === null || prev.dmThreads !== state.dmThreads || prev.groups !== state.groups || prev.groupsLoaded !== state.groupsLoaded) {
          telaMontada.parte.atualizar();
        }
        previous = state;
        return;
      }

      if (centerMode !== 'friends' || viewChanged) {
        friends = renderFriendsScreen(friendsScreenProps(state));
        // 0.19.5: no celular, os botões das telas do Privado no alto.
        const chips = contextoDoPrivado.chips();
        if (chips !== null) friends.element.prepend(chips);
        centerEl = swapCenter(centerEl, friends.element);
        friendsTabRendered = friendsTab;
        centerMode = 'friends';
        chat = null;
        chatChannelId = null;
        dmChat = null;
        dmChatFriendUid = null;
        // Espaço reservado da coluna 4 — estático, monta uma vez por
        // transição para cá (ver buildReservedAside).
        memberListEl = swap(memberListEl, buildReservedAside(), true);
      } else if (friendsChanged) {
        // A CASCA fica — só o `update()` decide o que repintar. É o que
        // impede um dado novo de arrancar o formulário de adicionar de
        // debaixo de um pedido que acabei de mandar (ver friends-screen.ts).
        friends?.update(friendsScreenProps(state));
        friendsTabRendered = friendsTab;
      }
      previous = state;
      return;
    }

    /*
     * SEM GRUPO NENHUM a coluna do meio é o convite para criar ou entrar num,
     * e pronto — mesma regra da tela inicial acima: sai antes de qualquer
     * decisão sobre sala de voz ou chat, e não derruba nada porque o motor de
     * voz não mora nesta coluna.
     *
     * `groupsLoaded` evita piscar este convite antes dos dados chegarem — a
     * mesma checagem que existia no retorno antecipado que este ramo
     * substituiu.
     */
    if (state.groupsLoaded && state.groups.length === 0) {
      if (centerMode !== 'no-groups') {
        centerEl = swapCenter(centerEl, buildNoGroupsCenter());
        centerMode = 'no-groups';
        chat = null;
        chatChannelId = null;
      }
      previous = state;
      return;
    }

    // Chegar até aqui já garante `state.view !== 'home'` (ver o retorno
    // antecipado acima) — `isViewingRoom` inclui a checagem mesmo assim, para
    // que esta condição e a de `buildCallBar` nunca voltem a divergir.
    const showRoom = isViewingRoom(state);
    const grupoDaPagina = state.centerView === 'pagina' ? activeGroup(state) : undefined;

    if (grupoDaPagina !== undefined) {
      const dados = dadosDaPagina(state, grupoDaPagina);
      const nova = centerMode !== 'pagina' || pagina === null || paginaDe !== grupoDaPagina.id;
      if (nova) {
        pagina = renderPagina(dados, {
          onEntrar: (canal) => handleEnterVoice(canal),
          onConvidar: handleInvite,
          onMeusCargos: handleMeusCargos,
          onAbrirCanais: () => setDrawer('left'),
          onAbrirMembros: () => setDrawer('right'),
          eventos: acoesDosEventos,
        });
        paginaDe = grupoDaPagina.id;
        centerEl = swapCenter(centerEl, pagina.element);
        centerMode = 'pagina';
        chat = null;
        chatChannelId = null;
      }
      pagina!.atualizar(dados);
      if (nova || voiceChanged) {
        const callBar = isMobileLayout() ? buildCallBar(state) : undefined;
        pagina!.callBarSlot.replaceChildren(...(callBar === undefined ? [] : [renderCallBar(callBar, 'mobile')]));
      }
    } else if (showRoom) {
      // Na sala, a casca do chat é descartada. Não há texto de composer para
      // preservar aqui, então reconstruir a sala inteira é barato e honesto.
      if (centerMode !== 'voice' || voiceChanged || channelsChanged) {
        const room = buildVoiceRoom(state);
        if (room !== null) {
          centerEl = swapCenter(centerEl, room);
          centerMode = 'voice';
          chat = null;
          chatChannelId = null;
        }
      }
    } else {
      const channel = state.channels.find((c) => c.id === state.activeChannelId) ?? null;
      const carregandoCanais = channel === null && !state.channelsLoaded;
      const channelChanged =
        centerMode !== 'chat' || chat === null || chatChannelId !== state.activeChannelId || (chatCarregando && !carregandoCanais);

      // `parts` recebe a casca desta passada, seja a recém-montada ou a que já
      // estava — assim o TypeScript prova que ela não é nula daqui para baixo.
      let parts: ChatParts;
      if (channelChanged) {
        chatCarregando = carregandoCanais;
        parts = renderChat({
          channel,
          carregando: carregandoCanais,
          onSend: handleSend,
          aoArquivos: handleArquivos,
          aoDocumentos: handleDocumentos,
          aoFigurinha: handleFigurinha,
          aoVoz: handleVoz,
          aoEnquete: () => handleEnquete(),
          comandos: () => comandosParaMim(store.getState(), store.getState().activeChannelId ?? ''),
          mencoes: () => mencionaveisNoCanal(store.getState(), store.getState().activeChannelId ?? ''),
          pessoas: () => store.getState().members.map((m) => m.displayName),
          onOpenChannels: () => setDrawer('left'),
          onOpenMembers: () => setDrawer('right'),
          onTogglePanel: alternarPainel,
          pinnedCount: state.pinnedMessages.length,
          onOpenPins: handleOpenPins,
        });
        centerEl = swapCenter(centerEl, parts.element);
        chat = parts;
        chatChannelId = state.activeChannelId;
        centerMode = 'chat';
      } else {
        parts = chat!;
      }

      if (channelChanged || prev === null || prev.pinnedMessages !== state.pinnedMessages) {
        parts.setPinnedCount(state.pinnedMessages.length);
      }
      atualizarBoasVindas(state, parts, channelChanged);
      // Canal renomeado ou com emoji novo (etapa 3b): só o título muda.
      if (!channelChanged && prev !== null && prev.channels !== state.channels) parts.setTitle(channel);

      // A edição é estado LOCAL: o store não muda quando entro em edição, então
      // a comparação de `prev` não perceberia — e o balão não viraria campo.
      const editingChanged = renderedEditingId !== editingId;
      renderedEditingId = editingId;
      const vistosChanged = renderedVistosVersao !== vistosVersao;
      renderedVistosVersao = vistosVersao;

      const messagesChanged =
        channelChanged ||
        vistosChanged ||
        prev === null ||
        prev.messages !== state.messages ||
        prev.messagesLoaded !== state.messagesLoaded ||
        prev.messagesLoadingOlder !== state.messagesLoadingOlder ||
        prev.messagesAtStart !== state.messagesAtStart ||
        prev.messagesError !== state.messagesError ||
        prev.members !== state.members ||
        // 0.14.5: bloqueou/desbloqueou alguém — as mensagens dela somem/voltam.
        prev.blockedUids !== state.blockedUids ||
        editingChanged;

      if (messagesChanged) {
        swapMessages(
          parts.messagesSlot,
          buildMessages(state),
          channelChanged,
          !channelChanged && prev !== null && prev.messagesLoaded && state.messagesLoaded,
        );
      }

      /*
       * O painel flutuante de fixadas (etapa 19), SE estiver aberto —
       * `.isConnected` cai para false sozinho quando fecha (Escape, clique
       * fora ou o botão: os três chamam `dialog.close()`, que remove o nó do
       * DOM em `modal.ts`), sem precisar de um listener aqui para saber.
       */
      if (pinsPanel !== null) {
        if (pinsPanel.element.isConnected) {
          if (messagesChanged || prev === null || prev.pinnedMessages !== state.pinnedMessages || prev.pinnedMessagesLoaded !== state.pinnedMessagesLoaded) {
            const group = activeGroup(state) ?? null;
            if (group !== null) pinsPanel.update(buildGroupPins(state, posso(state, 'desafixar', state.activeChannelId ?? undefined)));
          }
        } else {
          pinsPanel = null;
        }
      }

      /*
       * A MESMA faixa de chamada, montada acima do composer.
       *
       * No desktop ela vive no rodapé da coluna de canais; no mobile essa coluna
       * é gaveta e a faixa sumiria justamente durante uma chamada. O CSS mostra
       * exatamente uma das duas.
       */
      if (channelChanged || voiceChanged) {
        const callBar = isMobileLayout() ? buildCallBar(state) : undefined;
        parts.callBarSlot.replaceChildren(
          ...(callBar === undefined ? [] : [renderCallBar(callBar, 'mobile')]),
        );
      }
    }

    if (membersChanged) memberListEl = swap(memberListEl, buildMemberList(state), visaoMudou);

    /* --- chat da sala (etapa 8b), no painel da direita ------------------- */
    if (painelDaSala !== null && memberListEl === painelDaSala.element) {
      const novo = painelDaSalaNovo;
      painelDaSalaNovo = false;
      const editandoMudou = renderedRoomEditingId !== editingId;
      renderedRoomEditingId = editingId;
      const prefsMudaram = prefsDesenhadas !== versaoDasPrefs;
      prefsDesenhadas = versaoDasPrefs;
      if (
        novo ||
        editandoMudou ||
        prefsMudaram ||
        prev === null ||
        prev.roomMessages !== state.roomMessages ||
        prev.roomMessagesLoaded !== state.roomMessagesLoaded ||
        prev.roomMessagesLoadingOlder !== state.roomMessagesLoadingOlder ||
        prev.roomMessagesAtStart !== state.roomMessagesAtStart ||
        prev.roomMessagesError !== state.roomMessagesError ||
        prev.members !== state.members
      ) {
        swapMessages(
          painelDaSala.messagesSlot,
          buildRoomMessages(state),
          novo,
          !novo && prev !== null && prev.roomMessagesLoaded && state.roomMessagesLoaded,
        );
      }
    }

    aplicarLimitesDoCargo(state);
    desenharSilencioNoTopo(state);
    desenharVerComo(state);
    // 0.8.5: o canal aberto ficou escondido para mim (cargo mudou, ou é o
    // primeiro canal e eu não vejo): vai para o primeiro que eu vejo.
    if (state.view === 'group' && state.channelsLoaded && state.membersLoaded && state.activeChannelId !== null) {
      const aberto = state.activeChannelId;
      if (!posso(state, 'ver-canal', aberto)) {
        const outro = state.channels.find((c) => c.kind === 'text' && c.id !== aberto && posso(state, 'ver-canal', c.id));
        // focusGroup troca só o canal: quem está na página do servidor (ou na sala) continua nela.
        if (outro !== undefined) queueMicrotask(() => store.focusGroup(outro.groupId, outro.id));
      }
    }
    previous = state;
  }

  /**
   * 0.8.5: a caixa de mensagem do canal e a do chat da sala seguem o que o
   * cargo deixa (e o castigo). O banco cobra o mesmo.
   */
  /** 0.11.0: "Silenciado até 21:30" no topo da conversa silenciada (clicar reativa). */
  function desenharSilencioNoTopo(state: AppState): void {
    const header = root.querySelector<HTMLElement>('main.chat .chat__header');
    header?.querySelector('.silenciado-topo')?.remove();
    if (header === null || header === undefined) return;
    const amigo = pvAberto(state);
    const alvos: Alvo[] =
      amigo !== null
        ? [`p_${amigo}`]
        : state.view === 'group' && state.activeChannelId !== null
          ? [`c_${state.activeChannelId}`, ...(state.activeGroupId !== null ? [`g_${state.activeGroupId}` as Alvo] : [])]
          : [];
    const alvo = alvos.find((a) => silenciadoAte(a) !== null);
    if (alvo === undefined) return;
    const ate = silenciadoAte(alvo)!;
    const chip = el('button', { class: 'silenciado-topo', type: 'button', title: 'Reativar notificações' }, [
      iconEl(bellOffIcon(14)),
      el('span', { class: 'silenciado-topo__texto' }, [`Silenciado ${textoDoSilencio(ate)}`]),
    ]);
    chip.addEventListener('click', () => {
      void reativar(alvo).then(() => showToast('Notificações reativadas.'));
    });
    const painel = header.querySelector('.chat__panel-button');
    if (painel !== null) painel.before(chip);
    else header.append(chip);
  }

  function aplicarLimitesDoCargo(state: AppState): void {
    if (state.view !== 'group') return;
    // 0.10.5: "Usar transcrição" — o botão do balão de voz segue o cargo.
    // 28/11: canal que não é do grupo aberto (a sala de outro grupo, a
    // ligação do privado) não usa os cargos daqui — o servidor confere.
    const doGrupoAberto = (canal: string): boolean => store.getState().channels.some((c) => c.id === canal);
    definirPermissaoDeTranscrever((canal) => !doGrupoAberto(canal) || posso(store.getState(), 'transcricao', canal));
    // 0.11.0: "Reagir".
    definirPermissaoDeReagir((canal) => !doGrupoAberto(canal) || posso(store.getState(), 'reagir', canal));
    // 0.18.5: "Votar em enquetes" e "Encerrar enquetes dos outros".
    definirPermissoesDeEnquete({
      votar: (canal) => !doGrupoAberto(canal) || posso(store.getState(), 'votar-enquetes', canal),
      encerrarDosOutros: (canal) => doGrupoAberto(canal) && posso(store.getState(), 'encerrar-enquetes', canal),
    });
    const castigo = meuCastigo(ctxPerm(state), user.uid);
    const ate = castigo === null ? '' : new Date(castigo).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const limites = (canal: string, escrever: string): LimitesDoComposer => ({
      motivo:
        castigo !== null
          ? `Você está de castigo até ${ate}.`
          : posso(state, escrever, canal)
            ? null
            : 'Você não tem permissão para escrever aqui.',
      fotos: posso(state, 'mandar-fotos', canal),
      gifs: posso(state, 'mandar-gifs', canal),
      videos: posso(state, 'mandar-videos', canal),
      audio: posso(state, 'mandar-audio', canal),
      figurinhas: posso(state, 'mandar-figurinhas', canal),
      unica: posso(state, 'visualizacao-unica', canal),
      arquivos: posso(state, 'mandar-arquivos', canal),
      enquetes: posso(state, 'mandar-enquetes', canal),
    });
    if (state.activeChannelId !== null) {
      const canal = state.activeChannelId;
      const l = limites(canal, 'mandar-mensagens');
      // Modo lento: depois de mandar, espera os segundos do canal (com contagem).
      const lento = canalLento(state, canal);
      const falta = lento === 0 ? 0 : Math.ceil(((minhaUltimaEm.get(canal) ?? 0) + lento * 1000 - Date.now()) / 1000);
      if (l.motivo === null && falta > 0) {
        l.motivo = `Modo lento: espere ${falta >= 60 ? `${Math.ceil(falta / 60)} min` : `${falta} s`} para mandar de novo.`;
        clearTimeout(relogioDoLento);
        relogioDoLento = window.setTimeout(() => aplicarLimitesDoCargo(store.getState()), 1000);
      }
      limitarComposer(root.querySelector<HTMLElement>('main.chat .composer'), l);
    }
    if (state.voice !== null) {
      // 28/11: chamada do privado ou de outro grupo: sem os cargos daqui.
      const daqui = state.voice.groupId === state.activeGroupId && !state.voice.groupId.startsWith('pv_');
      limitarComposer(
        root.querySelector<HTMLElement>('.room-panel__chat .composer'),
        daqui ? limites(state.voice.channelId, 'escrever-chat-sala') : { motivo: null, fotos: true, gifs: true, videos: true, audio: true, figurinhas: true, unica: true, arquivos: true, enquetes: true },
      );
    }
  }

  /** 0.8.5 etapa 4: moderação pelo menu do membro (o carteiro confere tudo). */
  function moderar(memberId: MemberId, acao: 'apelido' | 'castigo' | 'tirar-castigo' | 'banir' | 'dono'): void {
    const st = store.getState();
    const group = activeGroup(st);
    const membro = st.members.find((m) => m.id === memberId);
    if (group === undefined || membro === undefined) return;
    const nome = membro.nomeReal ?? membro.displayName;
    if (acao === 'apelido') {
      abrirApelido(nome, membro.apelido ?? '', memberId === user.uid, async (apelido) => {
        await mudarApelido(group.id, memberId, apelido);
        showToast(apelido === '' ? 'Apelido tirado.' : 'Apelido salvo.');
      });
    } else if (acao === 'castigo') {
      abrirCastigo(nome, async (segundos, motivo) => {
        await porDeCastigo(group.id, memberId, segundos, motivo);
        showToast(`${nome} está de castigo.`);
      });
    } else if (acao === 'tirar-castigo') {
      void tirarCastigo(group.id, memberId)
        .then(() => showToast(`O castigo de ${nome} acabou.`))
        .catch((e) => showToast(textoDoErro(e, 'Não deu para tirar o castigo.')));
    } else if (acao === 'banir') {
      abrirBanir(nome, async (motivo) => {
        await banir(group.id, memberId, motivo);
        showToast(`${nome} foi banido.`);
      });
    } else {
      abrirPassarDono(nome, async () => {
        await passarDono(group.id, memberId);
        showToast(`Agora ${nome} é o dono do servidor.`);
      });
    }
  }

  /** 0.8.5 etapa 3: a tela de permissões de um canal ou de uma categoria (grupo aberto). */
  function abrirPermissoes(alvo: { canal: string } | { categoria: string; nome: string }): void {
    const st = store.getState();
    const group = activeGroup(st);
    if (group === undefined) return;
    const base = { groupId: group.id, cargos: st.cargos, membros: st.members };
    if ('canal' in alvo) {
      const canal = st.channels.find((c) => c.id === alvo.canal);
      if (canal === undefined) return;
      const cat = group.categories?.find((c) => c.id === canal.categoryId);
      abrirPermissoesDoCanal({
        ...base,
        canal,
        regras: canal.permissoes ?? {},
        ...(cat === undefined ? {} : { nomeDaCategoria: cat.name, regrasDaCategoria: group.permsCategorias?.[cat.id] ?? {} }),
      });
    } else {
      abrirPermissoesDoCanal({ ...base, categoria: { id: alvo.categoria, nome: alvo.nome }, regras: group.permsCategorias?.[alvo.categoria] ?? {} });
    }
  }

  /**
   * Permissão DENTRO da chamada: no privado não tem cargo (vale tudo); num
   * grupo que não está aberto na tela, os cargos dele não estão carregados —
   * quem já entrou na sala segue com o que tinha (a entrada já conferiu).
   */
  function possoNaChamada(st: AppState, perm: string): boolean {
    const v = st.voice;
    if (v === null || v.pv !== undefined || v.groupId.startsWith('pv_')) return true;
    if (st.view !== 'group' || st.activeGroupId !== v.groupId) return true;
    return posso(st, perm, v.channelId);
  }

  /** 0.8.5: ligar o microfone pede "Falar" na sala. */
  const alternarMicrofone = (): void => {
    const st = store.getState();
    if (st.voiceMuted && !possoNaChamada(st, 'falar')) {
      showToast('Você não tem permissão para falar nesta sala.');
      return;
    }
    store.toggleMute();
  };

  /*
   * 1.0 ATALHOS (Configurações → Atalhos, só no PC): o programa escuta o
   * teclado e avisa aqui. "Apertar para falar" abre o microfone fechado
   * enquanto a tecla está apertada (o tempinho ao soltar vem do programa).
   */
  let abriuSegurando = false;
  ouvirAtalhos((acao, fase) => {
    const st = store.getState();
    if (acao === 'falar') {
      if (st.voice === null) return;
      if (fase === 'aperta' && st.voiceMuted && possoNaChamada(st, 'falar')) {
        abriuSegurando = true;
        store.toggleMute();
      } else if (fase === 'solta' && abriuSegurando) {
        abriuSegurando = false;
        if (!store.getState().voiceMuted) store.toggleMute();
      }
      return;
    }
    if (fase !== 'aperta') return;
    if (acao === 'mic' && st.voice !== null) {
      abriuSegurando = false;
      alternarMicrofone();
    } else if (acao === 'surdo' && st.voice !== null) {
      showToast(store.toggleSurdo() ? 'Você parou de ouvir a sala. Aperte de novo para voltar.' : 'Você voltou a ouvir a sala.');
    } else if (acao === 'sons' && st.voice !== null) {
      store.openVoiceRoom();
      requestAnimationFrame(() => {
        const botao = document.querySelector<HTMLElement>('.room__btn--sons');
        if (botao !== null) abrirMesaDeSons(botao);
      });
    } else if (acao === 'atender' && st.chamadaRecebida !== null) {
      void store.atenderChamada(false).then((motivo) => {
        if (motivo !== null) showToast(motivo);
      });
    } else if (acao === 'desligar') {
      if (st.chamadaRecebida !== null) store.recusarChamada();
      else if (st.voice !== null) store.disconnectVoice();
    }
  });

  const handleToggleScreenShare = (): void => {
    const st = store.getState();
    if (!st.screenSharing && !possoNaChamada(st, 'transmitir')) {
      showToast('Você não tem permissão para transmitir a tela nesta sala.');
      return;
    }
    // Na janela do Loft não existe seletor do navegador: entra o nosso.
    const desktop = loftDesktop();
    const janela =
      desktop === null
        ? undefined
        : {
            escolherFonte: () => openScreenPicker(desktop),
            audioDoPc: () => capturarAudioDoPc(desktop),
          };
    void store.toggleScreenShare(janela).then((refusal) => {
      if (refusal !== null) showToast(refusal);
    });
  };

  /* --- tela cheia ---------------------------------------------------------- */

  let idleTimer = 0;

  /** Mouse parado esconde os controles; mexer traz de volta. */
  const onPointerMove = (): void => {
    const room = centerEl?.querySelector('.room');
    room?.classList.remove('is-idle');
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => room?.classList.add('is-idle'), 2500);
  };

  function setMaximized(maximized: boolean): void {
    store.setScreenMaximized(maximized);

    if (maximized) {
      document.addEventListener('pointermove', onPointerMove);
      onPointerMove();
      // No app Android a tela cheia da página quebra (sumia tudo, botões
      // mortos): o Android esconde as barras e deita a tela.
      if (emAppAndroid()) {
        telaCheiaNoAndroid(true);
        return;
      }
      /*
       * Fullscreen no elemento RAIZ, que nunca é reconstruído. Pedir no vídeo
       * ou na sala cairia toda vez que alguém entrasse ou apertasse mudo — o
       * elemento sairia do documento e o navegador encerraria o fullscreen.
       * A sobreposição em CSS é que garante o efeito; isto é complemento.
       */
      /*
       * No celular, ver a tela de alguém em retrato é quase inútil. Depois do
       * fullscreen, tenta girar para paisagem — só funciona COM fullscreen, e o
       * iOS não tem a API. Degrada em silêncio para só o fullscreen.
       */
      void root
        .requestFullscreen?.()
        .then(() => {
          const orientation = screen.orientation as ScreenOrientation & {
            lock?: (o: string) => Promise<void>;
          };
          return orientation.lock?.('landscape');
        })
        .catch(() => {});
      return;
    }

    document.removeEventListener('pointermove', onPointerMove);
    window.clearTimeout(idleTimer);
    centerEl?.querySelector('.room')?.classList.remove('is-idle');
    if (emAppAndroid()) telaCheiaNoAndroid(false);
    const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
    orientation.unlock?.();
    if (document.fullscreenElement !== null) void document.exitFullscreen().catch(() => {});
  }

  // Sair do fullscreen pelo Escape ou pelo navegador precisa desmaximizar junto,
  // senão a sobreposição continuaria cobrindo a tela.
  const onFullscreenChange = (): void => {
    if (document.fullscreenElement === null && store.getState().screenMaximized) {
      setMaximized(false);
    }
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);

  /** Painel de diagnóstico: só pelo atalho escondido (Ctrl+Alt+V), para depurar. */
  const handleOpenDiagnostics = (): void => {
    const state = store.getState();
    if (state.voice === null) return;
    openVoiceDiagnostics(
      () => store.voiceDiagnostics(),
      (uid) => state.members.find((m) => m.id === uid)?.displayName ?? 'Usuário',
    );
  };

  const onShortcut = (event: KeyboardEvent): void => {
    // Ctrl+Alt+V: não colide com nada do navegador, ao contrário de Ctrl+Shift+D.
    if (event.ctrlKey && event.altKey && event.key.toLowerCase() === 'v') {
      event.preventDefault();
      handleOpenDiagnostics();
      return;
    }
    // Escape sai da tela cheia. Com fullscreen de verdade o navegador já trata,
    // mas a sobreposição em CSS precisa disto quando o fullscreen foi recusado.
    if (event.key === 'Escape' && store.getState().screenMaximized) {
      event.preventDefault();
      setMaximized(false);
    }
  };
  document.addEventListener('keydown', onShortcut);

  /*
   * O anel de "falando" é ligado DIRETO no bloco.
   *
   * Passar por estado significaria re-renderizar a coluna do meio a cada
   * transição de voz de cada pessoa. Aqui é uma classe num elemento.
   */
  const unsubscribeSpeaking = store.onSpeaking((uid, isSpeaking) => {
    if (isSpeaking) speaking.add(uid);
    else speaking.delete(uid);
    centerEl
      ?.querySelector(`.room__person[data-uid="${uid}"]`)
      ?.classList.toggle('is-speaking', isSpeaking);
  });

  // 0.20: no celular, arrastar a mensagem para o lado responde (lado na Aparência).
  const desligarArrastar = instalarArrastarParaResponder(user.uid, (id, sala) => handleReplyToMessage(id, sala));
  const uninstallMenus = installContextMenus({
    getState: () => store.getState(),
    uid: user.uid,
    copyInviteLink: handleCopyInvite,
    groupSettings: handleGroupSettings,
    groupNickname: () => handleOpenSettings('grupos'),
    channelBackground: handleChannelBackground,
    editChannel: (channelId) => handleEditarCanal(channelId),
    createChannelIn: (categoryId) => handleCreateChannel(categoryId),
    editCategory: handleEditarCategoria,
    deleteCategory: handleApagarCategoria,
    memberNickname: (memberId) => moderar(memberId, 'apelido'),
    memberTimeout: (memberId) => moderar(memberId, 'castigo'),
    memberEndTimeout: (memberId) => moderar(memberId, 'tirar-castigo'),
    memberBan: (memberId) => moderar(memberId, 'banir'),
    transferOwnership: (memberId) => moderar(memberId, 'dono'),
    leaveGroup: handleLeaveGroup,
    deleteGroup: handleDeleteGroup,
    deleteChannel: handleDeleteChannel,
    removeMember: handleRemoveMember,
    deleteMessage: handleDeleteMessage,
    replyToMessage: handleReplyToMessage,
    forwardMessage: (id, tipo, sala) => void handleForwardMessage(id, tipo, sala),
    markRead: (conversa) => naoLidas.marcarLida(conversa),
    bloquear: (uid) => handleBlock(uid),
    desbloquear: (uid) => {
      void unblockUser(user.uid, uid).then(
        () => showToast('Desbloqueado.'),
        () => showToast('Não foi possível desbloquear.'),
      );
    },
    openProfile: (uid, anchor) => {
      // O cartão abre colado na linha da conversa.
      anchor.dataset['profileUid'] = uid;
      abrirCartao(anchor);
      delete anchor.dataset['profileUid'];
    },
    editMessage: handleEditMessage,
    openDm: (uid) => store.openDm(uid),
    togglePinMessage: handleTogglePinMessage,
    jumpToPinnedMessage: handleJumpToPin,
    unpinMessage: handleUnpin,
  });

  /* --- cartão da pessoa (etapa 2c) ---------------------------------------- */

  /**
   * Clique no nome ou na foto de alguém (qualquer elemento com
   * `data-profile-uid`) abre o cartão flutuante dela. Um ouvinte só, na raiz,
   * como os menus de contexto — os componentes só marcam o elemento.
   */
  function abrirCartao(anchor: HTMLElement): void {
    const uid = anchor.dataset['profileUid'] ?? '';
    if (uid === '') return;
    const state = store.getState();
    /*
     * 0.14.0: o "Meu perfil" do canto de baixo é o perfil do LOFT — sem
     * cargos, "+" ou "Membro desde". Isso é só no cartão aberto de dentro do
     * grupo (lista de membros, nome no chat…).
     */
    const doGrupo = anchor.closest('.session-footer') === null;
    const conhecido =
      uid === user.uid
        ? me
        : (state.members.find((m) => m.id === uid) ??
          (() => {
            const perfil = state.friendProfiles.get(uid);
            return perfil === undefined
              ? undefined
              : { displayName: perfil.displayName, initials: perfil.initials, photo: perfil.photo };
          })());
    const amizade = state.friendships.find((f) => f.members.includes(uid) && f.members.includes(user.uid));
    const vinculo: Vinculo =
      uid === user.uid
        ? 'eu'
        : state.blockedUids.includes(uid)
          ? 'bloqueado'
          : amizade?.status === 'accepted'
            ? 'amigo'
            : amizade !== undefined
              ? 'pedido'
              : 'nada';

    openPersonPopover({
      uid,
      anchor,
      fallback: {
        displayName: conhecido?.displayName ?? 'Usuário',
        initials: conhecido?.initials ?? '?',
        photo: conhecido?.photo,
      },
      vinculo,
      onMessage: () => {
        setDrawer(null);
        store.setView('home');
        store.openDm(uid);
      },
      onAddFriend: async () => {
        try {
          const resultado = await sendFriendRequest(user.uid, uid);
          showToast(resultado === 'accepted' ? 'Agora vocês são amigos.' : 'Pedido de amizade enviado.');
        } catch (error) {
          showToast(textoDoErro(error, 'Não foi possível mandar o pedido.'));
          throw error;
        }
      },
      onEditProfile: () => handleOpenSettings(),
      onVerPerfil: () => abrirPerfilDe(uid, vinculo, conhecido, undefined, doGrupo ? grupoDoPerfil(state, uid) : undefined),
      ...(() => {
        const extra = doGrupo ? perfilNoServidor(state, uid) : null;
        return extra === null ? {} : { noServidor: extra };
      })(),
      ...(() => {
        const fila = doGrupo ? filaDoGrupoNoCartao(state, uid) : null;
        return fila === null ? {} : { insigniasDoServidor: fila };
      })(),
    });
  }

  /** 0.12.5: o perfil aberto de dentro de um grupo leva o grupo (a aba com as insígnias de lá). */
  function grupoDoPerfil(state: AppState, uid: string): { id: string; nome: string; extras: Extras } | undefined {
    if (state.view !== 'group') return undefined;
    const group = activeGroup(state);
    const membro = state.members.find((m) => m.id === uid);
    if (group === undefined || membro === undefined) return undefined;
    return {
      id: group.id,
      nome: group.name,
      extras: { ...(membro.entrouEm === undefined ? {} : { entrou: membro.entrouEm }), cargos: membro.cargos ?? [] },
    };
  }

  /** 0.12.5: a fileira "Insígnias do grupo" do cartão (chega um pouco depois; o "+" para quem pode dar). */
  function filaDoGrupoNoCartao(state: AppState, uid: string): HTMLElement | null {
    const g = grupoDoPerfil(state, uid);
    if (g === undefined) return null;
    const caixa = el('div', { class: 'isv-perfil-slot' });
    const podeDar = posso(state, 'dar-insignias');
    const preencher = (): void => {
      void Promise.all([insigniasDoGrupoUmaVez(g.id), doMembro(g.id, uid)]).then(([defs, dele]) => {
        const fila = filaDoServidor({ grupo: g.id, nomeDoGrupo: g.nome, membro: uid, defs, dele, podeDar, aoMudar: preencher });
        caixa.replaceChildren(...(fila === null ? [] : [fila]));
      });
    };
    preencher();
    return caixa;
  }

  /** 0.12.0: o perfil completo (Jogos, Insígnias, Amigos em comum). */
  function abrirPerfilDe(
    uid: string,
    vinculo: Vinculo,
    conhecido: { displayName: string; initials: string; photo?: string | undefined } | undefined,
    aba?: AbaDoPerfil,
    grupo?: { id: string; nome: string; extras: Extras },
  ): void {
    const acao =
      vinculo === 'eu'
        ? { rotulo: 'Editar perfil', fazer: () => handleOpenSettings() }
        : vinculo === 'amigo'
          ? {
              rotulo: 'Enviar mensagem',
              fazer: () => {
                setDrawer(null);
                store.setView('home');
                store.openDm(uid);
              },
            }
          : undefined;
    abrirPerfilCompleto({
      uid,
      souEu: vinculo === 'eu',
      fallback: { displayName: conhecido?.displayName ?? 'Usuário', initials: conhecido?.initials ?? '?', photo: conhecido?.photo },
      ...(acao === undefined ? {} : { acao }),
      ...(aba === undefined ? {} : { aba }),
      ...(grupo === undefined ? {} : { grupo }),
      abrirOutro: (outro) => {
        const st = store.getState();
        const amizade = st.friendships.find((f) => f.members.includes(outro) && f.members.includes(user.uid));
        const perfil = st.friendProfiles.get(outro);
        abrirPerfilDe(
          outro,
          outro === user.uid ? 'eu' : amizade?.status === 'accepted' ? 'amigo' : amizade !== undefined ? 'pedido' : 'nada',
          perfil === undefined ? undefined : { displayName: perfil.displayName, initials: perfil.initials, photo: perfil.photo },
        );
      },
    });
  }

  /**
   * 0.8.5: no perfil de alguém DENTRO de um grupo — os cargos (o dono dá e
   * tira pelas etiquetas) e desde quando a pessoa está no grupo.
   */
  function perfilNoServidor(state: AppState, uid: string): HTMLElement | null {
    if (state.view !== 'group') return null;
    const group = activeGroup(state);
    const membro = state.members.find((m) => m.id === uid);
    if (group === undefined || membro === undefined) return null;
    const dono = isOwner(group, user.uid);
    const normais = state.cargos.filter((c) => c.todos !== true);
    /*
     * 0.14.0: o "+" (e o × das etiquetas) é de quem pode DAR CARGOS — o dono
     * ou quem tem a permissão —, e só nos cargos abaixo do cargo mais alto
     * dele (a mesma regra da aba Membros das configurações e do carteiro).
     */
    const ctx = ctxPerm(state);
    const topo = meuTopo(ctx, user.uid);
    const pessoaAcima = membro.id === group.ownerId ? !dono : !dono && membro.id !== user.uid && (membro.topo ?? 99999) <= topo;
    const podeDar = posso(state, 'dar-cargos') && !pessoaAcima;
    const caixa = el('div', { class: 'perfil-servidor' });
    if (normais.length > 0 && (podeDar || (membro.cargos ?? []).some((id) => normais.some((c) => c.id === id)))) {
      caixa.append(
        el('span', { class: 'cg-rotulo' }, ['Cargos']),
        chipsDeCargos({
          membro,
          cargos: normais,
          podeEditar: podeDar,
          travado: (c) => !dono && c.posicao <= topo,
          aoDar: (cargoId, dar) =>
            darCargo(group.id, uid, cargoId, dar).catch((e) => {
              showToast(textoDoErro(e, 'Não deu para mudar o cargo.'));
              throw e;
            }),
        }),
      );
    }
    if (membro.castigoAte !== undefined && Date.parse(membro.castigoAte) > Date.now()) {
      const ate = new Date(membro.castigoAte).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      caixa.append(el('span', { class: 'perfil-servidor__castigo' }, [`⏳ De castigo até ${ate}`]));
    }
    if (membro.nomeReal !== undefined) caixa.append(el('span', { class: 'perfil-servidor__desde' }, [`Apelido neste servidor · nome: ${membro.nomeReal}`]));
    // 0.13.5: o dono também mostra a data (a de quando criou o grupo).
    const quando = membro.id === group.ownerId ? (membro.entrouEm ?? group.createdAt) : membro.entrouEm;
    if (quando !== undefined && quando !== '') {
      const data = new Date(quando);
      const dia = Number.isNaN(data.getTime()) ? '' : data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
      const texto = membro.id === group.ownerId ? (dia === '' ? 'Criou o servidor' : `${dia} · criou o servidor`) : dia;
      const desde = el('span', { class: 'perfil-servidor__desde' }, [texto]);
      caixa.append(el('span', { class: 'cg-rotulo' }, ['Membro desde']), desde);
      // Quem convidou: o convite guarda quem criou.
      if (membro.convite !== undefined && membro.id !== group.ownerId) {
        void quemConvidou(membro.convite).then((criador) => {
          if (criador === null) return;
          const nome = state.members.find((m) => m.id === criador)?.displayName;
          if (nome !== undefined) desde.textContent = `${texto} · entrou pelo convite de ${nome}`;
        });
      }
    }
    return caixa.childElementCount === 0 ? null : caixa;
  }

  const onProfileClick = (event: MouseEvent): void => {
    const alvo = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-profile-uid]');
    if (alvo === null || alvo === undefined) return;
    abrirCartao(alvo);
  };
  const onProfileKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const alvo = event.target as HTMLElement;
    if (alvo.dataset['profileUid'] === undefined) return;
    event.preventDefault();
    abrirCartao(alvo);
  };
  root.addEventListener('click', onProfileClick);

  /*
   * 0.12.5: ABRIR O PRESENTE (insígnia especial no privado). O carteiro
   * confere que o presente é meu e grava a insígnia e o brilho do nome.
   */
  const onAbrirPresente = (event: MouseEvent): void => {
    const botao = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-abrir-presente]');
    if (botao === null || botao === undefined || botao.disabled) return;
    const id = botao.dataset['abrirPresente'] ?? '';
    botao.disabled = true;
    botao.textContent = 'Abrindo…';
    const st = store.getState();
    const de = st.activeDmUid === null ? 'Lelokz' : (st.friendProfiles.get(st.activeDmUid)?.displayName ?? 'Lelokz');
    void abrirPresente(id)
      .then((r) => {
        if (r.brilho !== null) {
          me.brilho = r.brilho;
          notarBrilho(user.uid, r.brilho);
        }
        mostrarAbertura({ insignia: r.insignia, meuNome: me.displayName, brilho: r.brilho, de, onVer: () => abrirPerfilDe(user.uid, 'eu', me, 'insignias') });
        previous = null;
        render(store.getState());
      })
      .catch((e: unknown) => {
        botao.disabled = false;
        botao.textContent = 'Abrir presente';
        showToast(e instanceof Error ? e.message : 'Não deu para abrir agora.');
      });
  };
  root.addEventListener('click', onAbrirPresente);

  /* 1.0: ABRIR O PRESENTE DO CRIADOR (Loft Coins, cosmético ou insígnia). O carteiro entrega; o cartão vira "aberto" sozinho. */
  const onAbrirPresenteDoCriador = (event: MouseEvent): void => {
    const botao = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-abrir-presente-criador]');
    if (botao === null || botao === undefined || botao.disabled) return;
    botao.disabled = true;
    botao.textContent = 'Abrindo…';
    void abrirPresenteDoCriador(botao.dataset['abrirPresenteCriador'] ?? '')
      .then(() => showToast('Presente aberto!'))
      .catch((e: unknown) => {
        botao.disabled = false;
        botao.textContent = 'Abrir presente';
        showToast(e instanceof Error ? e.message : 'Não deu para abrir agora.');
      });
  };
  root.addEventListener('click', onAbrirPresenteDoCriador);
  root.addEventListener('keydown', onProfileKey);

  // Android (etapa 10b): a notificação "Em chamada" enquanto há chamada aberta.
  const acompanharChamada = acompanharChamadaNoAndroid(
    () => {
      const state = store.getState();
      return state.voice === null ? null : voiceChannelName(state);
    },
    () => store.disconnectVoice(),
  );
  /*
   * NOTIFICAÇÕES (0.4.0): tocar numa notificação abre a conversa dela; e a
   * conversa que está aberta não gera aviso.
   */
  const abrirConversa = (rota: string): void => {
    const [tipo, a, b] = rota.split('/');
    setDrawer(null);
    if (tipo === 'pv' && a !== undefined && a !== '') {
      store.setView('home');
      store.openDm(a);
    } else if (tipo === 'grupo' && a !== undefined && b !== undefined && b !== '') {
      store.setView('group');
      store.focusGroup(a, b);
      if (store.getState().activeGroupId === a) store.setActiveChannel(b);
    } else if (tipo === 'grupo' && a !== undefined && a !== '') {
      // 1.0: aviso de evento abre a página do servidor.
      store.setView('group');
      store.focusGroup(a);
      store.mostrarPagina(true);
    } else if (tipo === 'eventos' || tipo === 'missoes' || tipo === 'loja' || tipo === 'inicio') {
      // 0.19.5: os avisos do evento ("começou o Natal no Loft").
      store.abrirTela(tipo);
    }
  };
  const conversaAberta = (state: AppState): string => {
    if (state.view === 'home') return state.activeDmUid === null ? '' : `pv:${state.activeDmUid}`;
    // Na página do servidor não estou lendo canal nenhum.
    if (state.centerView === 'pagina') return '';
    if (state.centerView === 'chat') return state.activeChannelId === null ? '' : `canal:${state.activeChannelId}`;
    return state.roomChatChannelId === null ? '' : `canal:${state.roomChatChannelId}`;
  };
  const avisos = ligarAvisos(user.uid, abrirConversa);
  // A janela do PC sabe como nasceu: a barra de cima ganha os botões.
  void quandoAJanelaLigar().then((info) => {
    if (info !== null && root.isConnected) render(store.getState());
  });
  const pararFigurinhas = ligarFigurinhas(user.uid);

  /*
   * JOGANDO AGORA (0.12.0): o meu (só no programa do PC) e o de quem eu vejo —
   * os membros do grupo aberto e os amigos. Trocou o jogo de alguém: redesenha
   * a coluna da direita do grupo.
   */
  const pararMeuJogo = ligarMeuJogo(user.uid, capaPeloNome);

  /*
   * INSÍGNIAS (0.12.0): o aviso de insígnia nova (no canto), a conferida ao
   * abrir (amigos, grupos, tempo de conta…) e, a cada 5 min em chamada, o
   * "ainda estou aqui" que conta os minutos de voz.
   */
  const pararAvisosDeInsignias = ligarAvisosDeInsignias(user.uid, () => abrirPerfilDe(user.uid, 'eu', me, 'insignias'));
  // 0.12.5: insígnia nova de um GRUPO — o mesmo aviso, com o nome do grupo.
  const pararAvisosDosGrupos = ouvirMinhasDosGrupos(user.uid, (grupo, ids) => {
    void insigniasDoGrupoUmaVez(grupo).then((defs) => {
      const novas = ids.map((id) => defs.find((d) => d.id === id)).filter((d): d is InsigniaDoGrupo => d !== undefined);
      const primeira = novas[novas.length - 1];
      if (primeira === undefined) return;
      const nome = store.getState().groups.find((g) => g.id === grupo)?.name ?? 'Servidor';
      mostrarAvisoDeInsignia(comoInsignia(primeira), {
        grupo: nome,
        ...(novas.length > 1 ? { mais: novas.length - 1 } : {}),
        onVer: () => abrirPerfilDe(user.uid, 'eu', me, 'grupo', { id: grupo, nome, extras: {} }),
      });
    });
  });
  contarConquista({ evento: 'conferir' });
  // 0.20: de 1 em 1 minuto (era de 5 em 5): call curta (uma ligação de 2 min)
  // não contava NADA nas missões, e os últimos minutos de toda call se perdiam.
  const batidaDaVoz = window.setInterval(() => {
    if (store.getState().voice !== null) contarConquista({ evento: 'voz' });
    atualizarPagina(store.getState());
    redesenharEventos(store.getState());
  }, 60_000);
  const acompanharQuemJoga = (state: AppState): void => {
    const uids = new Set([
      user.uid,
      ...state.members.map((m) => m.id),
      ...state.friendships.filter((f) => f.status === 'accepted').flatMap((f) => f.members),
    ]);
    acompanharJogando(uids);
    // 0.14.5: a mesma gente tem bolinha de status.
    acompanharPresenca(uids);
  };
  const pararOuvirJogando = aoMudarJogando(() => {
    const st = store.getState();
    // 0.20: a lista de amigos mostra o "Jogando…" também.
    if (centerMode === 'friends' && friends !== null) friends.update(friendsScreenProps(st));
    atualizarPagina(st);
    if (st.view !== 'group' || memberListEl === null || painelDaSalaNaTela(st)) return;
    const escondida = memberListEl.hidden;
    memberListEl = swap(memberListEl, buildMemberList(st));
    memberListEl.hidden = escondida;
  });

  /*
   * NÃO LIDAS (0.4.5): mudou uma contagem → redesenha (uma vez só, logo
   * depois) as abas e a coluna da esquerda.
   */
  let versaoDasBolinhas = 0;
  let bolinhasDesenhadas = 0;
  let desenhoMarcado = false;
  let naoLidasAntes = -1;
  const bolinhasMudaram = (): void => {
    versaoDasBolinhas += 1;
    // Aviso no ícone (bandeja/barra de tarefas no PC, ícone do app no celular).
    const st = store.getState();
    const total = naoLidas.privado() + st.groups.reduce((s, g) => s + naoLidas.grupo(g.id), 0);
    avisarBandeja(total);
    // 0.17.5: som de mensagem nova com o Loft aberto (se ligado).
    if (naoLidasAntes >= 0 && total > naoLidasAntes && document.hasFocus() && ajustesDosSons().mensagem) {
      // 0.19.5: o som da Loja que eu uso, se tiver.
      const som = somQueEuUso();
      if (som === undefined || !tocarSomDaLoja(som)) tocarSomDoLoft('mensagem');
    }
    naoLidasAntes = total;
    if (desenhoMarcado) return;
    desenhoMarcado = true;
    setTimeout(() => {
      desenhoMarcado = false;
      if (root.isConnected) render(store.getState());
    }, 0);
  };
  const naoLidas = criarNaoLidas(user.uid, () => bolinhasMudaram());
  // 0.11.0: o que eu silenciei — mudou, redesenha as bolinhas.
  const pararSilencios = ligarSilencios(user.uid);
  const pararOuvirSilencios = ouvirSilencios(() => bolinhasMudaram());
  // 0.14.0: conversas fixadas — mudou, redesenha a lista do privado.
  const pararFixadas = ligarFixadas(user.uid);
  const pararOuvirFixadas = ouvirFixadas(() => bolinhasMudaram());
  // 0.14.5: as bolinhas de status — a minha (bate a cada 90 s) e a dos outros.
  const pararMinhaPresenca = ligarMinhaPresenca(user.uid);
  // Patch 9: qual aparelho a conta usa (só a contagem do Criador; uma vez por dia).
  void anotarAparelho(user.uid);
  // 0.15.5: o que eu tenho da loja (o tema do evento aparece em Aparência).
  const pararMeusCosmeticos = ligarMeusCosmeticos(user.uid);
  // 0.19.5: o que as telas do Privado ouvem (moedas, itens, evento, missões); o menu redesenha junto.
  const pararDadosDoPrivado = ligarDadosDoPrivado(user.uid);
  // 0.19.5: o que o criador lançou (o evento só começa assim) e o modo de teste (faixa + painel).
  const pararLancamentos = ligarLancamentos();
  // 1.0 PODERES DO CRIADOR: sem os limites na conta dele; o aviso para todo mundo; a conta banida.
  ligarSemLimiteDeArquivo(souCriador(username));
  ligarTelasSemLimite(souCriador(username));
  const pararAviso = ouvirAvisoDoLoft((a) => {
    if (souCriador(me.username)) return marcarAvisoVisto(a.id);
    mostrarAvisoDoLoft({ titulo: a.titulo, texto: a.texto, quando: new Date(a.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }, () => marcarAvisoVisto(a.id));
  });
  const pararBanimento = ouvirBanimento(user.uid, (banido) => mostrarContaBanida(banido, onSignOut));
  // 29/11: no Android, as sessões de jogo (histórico de uso) vão para as missões.
  const pararJogosDoCelular = ligarJogosDoCelular();
  const pararControleDoTeste = ligarControleDoTeste(
    user.uid,
    () => dadosDoPrivado.perfil(),
    () => abrirPerfilDe(user.uid, 'eu', me, 'insignias'),
  );
  const redesenharMenu = (): void => {
    versaoDoMenu += 1;
    if (root.isConnected && store.getState().view === 'home') render(store.getState());
  };
  const pararMenuPrivado = aoMudarPrivado(redesenharMenu);
  const pararMenuMissoes = aoMudarMissoes(redesenharMenu);
  // 0.16.0: os meus foguinhos (uma consulta só) — mudou, redesenha.
  const pararFoguinhos = ligarFoguinhos(user.uid);
  // 0.16.5: as promoções do dia (uma leitura).
  const pararPromocoes = ligarPromocoes();
  // 0.16.5: o que chega pelo "Compartilhar" do Android abre o "Mandar para…".
  const pararCompartilhado = ouvirCompartilhado((c) => void handleCompartilhado(c));
  /*
   * 0.17.0 NA CHAMADA: os sons da mesa (cada um toca aqui) e quem está na
   * sala de espera (a faixa "Fulano quer entrar"). Liga ao entrar numa sala,
   * desliga ao sair.
   */
  let salaOuvida = '';
  let pararSonsDaSala: (() => void) | null = null;
  let pararEsperas: (() => void) | null = null;
  const faixaDeEspera = el('div', { class: 'espera-faixa', role: 'status', 'aria-live': 'polite' });
  const desenharEsperas = (lista: Esperando[], canal: string): void => {
    faixaDeEspera.replaceChildren(
      ...lista.slice(0, 4).map((p) => {
        const deixar = el('button', { class: 'espera-faixa__sim', type: 'button' }, ['Deixar entrar']);
        const nao = el('button', { class: 'espera-faixa__nao', type: 'button' }, ['Agora não']);
        deixar.addEventListener('click', () => void deixarEntrar(canal, p.uid, user.uid).catch(() => showToast('Não deu agora.')));
        nao.addEventListener('click', () => void recusarEntrada(canal, p.uid).catch(() => showToast('Não deu agora.')));
        return el('div', { class: 'espera-faixa__item' }, [el('span', {}, [`🚪 ${p.nome} quer entrar`]), deixar, nao]);
      }),
    );
    if (lista.length > 0 && !faixaDeEspera.isConnected) document.body.append(faixaDeEspera);
    if (lista.length === 0) faixaDeEspera.remove();
  };
  /*
   * 0.17.5 SONS DO LOFT: alguém entrou ou saiu da MINHA chamada, e mensagem
   * nova com o Loft aberto (as não lidas subiram com a janela em foco).
   */
  let naSalaAntes: Set<string> | null = null;
  let salaDosSons = '';
  const pararSonsDaChamada = store.subscribe((st) => {
    const sala = st.voice === null ? '' : st.voice.channelId;
    const agora = new Set(st.voiceParticipants.filter((p) => p.channelId === sala && p.uid !== user.uid).map((p) => p.uid));
    if (sala !== salaDosSons) {
      if (sala !== '' && ajustesDosSons().entrouSaiu) tocarSomDoLoft('entrou');
      salaDosSons = sala;
      naSalaAntes = sala === '' ? null : agora;
      return;
    }
    if (naSalaAntes === null || sala === '') return;
    if (ajustesDosSons().entrouSaiu) {
      if ([...agora].some((u) => !naSalaAntes!.has(u))) tocarSomDoLoft('entrou');
      else if ([...naSalaAntes].some((u) => !agora.has(u))) tocarSomDoLoft('saiu');
    }
    naSalaAntes = agora;
  });

  /* 1.0 EVENTOS DO SERVIDOR: os do servidor aberto, ao vivo (a página e as janelas abertas). */
  let grupoDosEventos = '';
  let pararEventosDoGrupo: (() => void) | null = null;
  function redesenharEventos(st: AppState): void {
    const g = st.view === 'group' ? activeGroup(st) : undefined;
    atualizarEventos(g === undefined ? null : dadosDosEventos(st, g), acoesDosEventos);
  }
  const pararOuvirEventos = store.subscribe((st) => {
    const g = st.activeGroupId ?? '';
    if (g !== grupoDosEventos) {
      grupoDosEventos = g;
      pararEventosDoGrupo?.();
      pararEventosDoGrupo = null;
      eventosDoGrupo = [];
      if (g !== '') {
        pararEventosDoGrupo = ouvirEventosDoGrupo(g, (lista) => {
          eventosDoGrupo = lista;
          atualizarPagina(store.getState());
          redesenharEventos(store.getState());
        });
      }
    }
    redesenharEventos(st);
  });

  const pararSalaAoVivo = store.subscribe((st) => {
    const chave = st.voice === null ? '' : `${st.voice.groupId}/${st.voice.channelId}`;
    if (chave === salaOuvida) return;
    salaOuvida = chave;
    pararSonsDaSala?.();
    pararEsperas?.();
    pararSonsDaSala = null;
    pararEsperas = null;
    faixaDeEspera.remove();
    if (st.voice === null) return;
    const { groupId, channelId } = st.voice;
    pararSonsDaSala = ouvirSonsDaSala(groupId, channelId, (quem, som) => {
      if (quem === user.uid) return; // o meu já tocou aqui
      tocarSom(som);
      const nome = store.getState().members.find((m) => m.id === quem)?.displayName ?? store.getState().friendProfiles.get(quem)?.displayName ?? 'Alguém';
      const s = SONS.find((x) => x.id === som);
      if (s !== undefined) showToast(`${s.emoji} ${nome} tocou ${s.nome}`);
    });
    // Sala de espera só em canal de grupo.
    if (!groupId.startsWith('pv_')) pararEsperas = ouvirQuemEspera(groupId, channelId, (lista) => desenharEsperas(lista, channelId));
  });

  // Só nos testes (emulador): simula algo chegando pelo Compartilhar.
  if (USING_EMULATOR) {
    (window as unknown as { __loftCompartilhar?: (c: Compartilhado) => void }).__loftCompartilhar = (c) => void handleCompartilhado(c);
  }
  // E as conversas mais usadas viram atalhos no Compartilhar (quando mudam).
  let atalhosFeitos = '';
  const pararAtalhos = store.subscribe((st) => {
    const conversas = [...st.dmThreads]
      .sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? ''))
      .map((t) => t.members.find((m) => m !== user.uid) ?? '')
      .filter((u) => u !== '' && st.friendProfiles.has(u))
      .slice(0, 4)
      .map((u) => ({ id: `pv:${u}`, nome: st.friendProfiles.get(u)!.displayName }));
    const chave = conversas.map((c) => `${c.id}=${c.nome}`).join('|');
    if (chave === atalhosFeitos || conversas.length === 0) return;
    atalhosFeitos = chave;
    atualizarAtalhos(conversas);
  });
  const pararOuvirFoguinho = aoMudarFoguinho(() => bolinhasMudaram());
  const pararOuvirPresenca = aoMudarPresenca(() => bolinhasMudaram());
  const sincronizarNaoLidas = (state: AppState): void =>
    naoLidas.sincronizar(
      state.groups.map((g) => g.id),
      state.dmThreads,
      conversaAberta(state),
    );

  const unsubscribe = store.subscribe((state) => {
    acompanharQuemJoga(state);
    render(state);
    acompanharChamada.aoMudar();
    avisos.conversa(conversaAberta(state));
    sincronizarNaoLidas(state);
  });
  avisos.conversa(conversaAberta(store.getState()));
  sincronizarNaoLidas(store.getState());
  acompanharQuemJoga(store.getState());
  render(store.getState());

  return {
    element: root,
    focusGroup(groupId: string, naPagina = false): void {
      // Quem entra pelo convite vai para o grupo (o Loft abre no Início, ver store).
      store.setView('group');
      store.focusGroup(groupId);
      // 1.0: quem acabou de entrar cai na página do servidor.
      if (naPagina) store.mostrarPagina(true);
    },
    destroy(): void {
      closeGroupMenu();
      closePersonPopover();
      root.removeEventListener('click', onProfileClick);
      root.removeEventListener('click', onAbrirPresente);
      root.removeEventListener('keydown', onProfileKey);
      uninstallMenus();
      desligarArrastar();
      document.removeEventListener('keydown', onShortcut);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('pointerdown', onPointerDownOutside);
      stopLayoutWatch();
      stopViewportWatch();
      document.removeEventListener('pointermove', onPointerMove);
      window.clearTimeout(idleTimer);
      unsubscribeSpeaking();
      hideToast();
      unsubscribe();
      bannerAtual?.parar();
      pararPrefs();
      pararFundoGeral();
      pararFundoDoCanal?.();
      paintChatBackground(document.documentElement, null);
      acompanharChamada.desligar();
      avisos.parar();
      naoLidas.parar();
      pararSilencios();
      pararOuvirSilencios();
      pararFixadas();
      pararOuvirFixadas();
      pararFigurinhas();
      pararMeuJogo();
      pararOuvirJogando();
      pararOuvirPresenca();
      pararMinhaPresenca();
      pararMeusCosmeticos();
      pararDadosDoPrivado();
      pararLancamentos();
      pararAviso();
      pararBanimento();
      mostrarContaBanida(false, onSignOut);
      pararJogosDoCelular();
      pararControleDoTeste();
      pararMenuPrivado();
      pararMenuMissoes();
      pararTelaMontada();
      pararFoguinhos();
      pararPromocoes();
      pararCompartilhado();
      pararSalaAoVivo();
      pararOuvirEventos();
      pararEventosDoGrupo?.();
      pararSonsDaChamada();
      pararSonsDaSala?.();
      pararEsperas?.();
      faixaDeEspera.remove();
      cancelarEspera?.();
      pararAtalhos();
      pararOuvirFoguinho();
      pararPresenca();
      pararAvisosDeInsignias();
      pararAvisosDosGrupos();
      window.clearInterval(batidaDaVoz);
      fecharPerfilCompleto();
      pararJogando();
      store.dispose();
      for (const parar of pararPrefsDoAparelho) parar();
    },
  };
}
