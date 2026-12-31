/**
 * Estado da aplicação e as assinaturas do Firestore que o alimentam.
 *
 * O store é o único dono dos listeners: quem troca o grupo ativo não precisa
 * saber que existem inscrições para cancelar.
 */

import { prefAparelho } from '../lib/pref-aparelho';
import { firstTextChannel } from '../lib/channel-layout';
import { comInsignias, ouvirCargos, ouvirComandos, recalcularDepois } from '../lib/cargos';
import { emTeste } from '../lib/modo-teste';
import type { ComandoDoGrupo } from '../lib/cargos';
import type { ChannelCategory } from '../lib/channel-layout';
import type { User } from 'firebase/auth';
import type { Unsubscribe } from 'firebase/firestore';

import { isPermissionDenied, messagesErrorMessage } from '../lib/firestore-errors';
import { pairId, subscribeBlocks, subscribeFriendships, perfilDosDados } from '../lib/friends';
import { db } from '../lib/firebase';
import { doc as docRef, onSnapshot as ouvirDoc } from 'firebase/firestore';
import { loadProfileArt } from '../lib/profile';
import {
  subscribeChannels,
  subscribeDmMessages,
  subscribeDmThreads,
  subscribeGroupMembers,
  subscribeMessages,
  subscribeMyGroups,
  subscribePinnedChannelMessages,
  subscribePinnedDmMessages,
  subscribeVoiceParticipants,
  sendDmMessage,
  MAX_MESSAGE_PAGES,
} from '../lib/firestore';
import {
  askOtherTabs,
  isLive,
  joinVoiceChannel,
  VOICE_ROOM_LIMIT,
} from '../lib/voice-presence';
import type { PresenceSession } from '../lib/voice-presence';
import { clearMySignals, clearPairSignals } from '../lib/voice-signaling';
import { MAX_CAMERAS, limiteDeTelas, possoSempreCompartilhar, startVoiceEngine } from '../lib/voice-engine';
import { loadCameraSettings } from '../lib/camera-settings';
import { avisarCarteiro } from '../lib/avisos';
import {
  duracaoDaLigacao,
  grupoDoPv,
  ligar,
  mudarEstado,
  ouvirChamada,
  ouvirChamadasParaMim,
  tocandoAgora,
  TEMPO_DE_TOQUE_MS,
} from '../lib/chamadas';
import type { Chamada } from '../lib/chamadas';
import { emAppAndroid } from '../lib/android';
import { capturarTelaDoAndroid, transmissaoDoAndroidDisponivel } from '../lib/android-tela';
import { ligarUnicas } from '../lib/unicas';
import type { PeerDiagnostic, ScreenAudioExtra, VoiceEngine } from '../lib/voice-engine';
import type {
  Channel,
  DmMessage,
  DmThread,
  Friendship,
  Group,
  Cargo,
  Member,
  MemberId,
  Message,
  PinnedMessage,
  UserProfile,
  VoiceParticipant,
} from '../types/models';

/**
 * A chamada de voz em andamento.
 *
 * Guarda o GRUPO junto porque a chamada sobrevive à troca de grupo: estando em
 * outro grupo, os canais daquele não estão carregados e nada mais saberia dizer
 * de onde é a chamada.
 *
 * `channelName` é uma cópia congelada no momento de conectar, pelo mesmo motivo.
 * Quando o grupo ativo É o da chamada, quem mostra usa o nome ao vivo da lista
 * de canais — assim renomear aparece na hora, e o congelado só vale quando não
 * há alternativa.
 */
export interface VoiceSession {
  groupId: string;
  channelId: string;
  channelName: string;
  /** 0.9.5: ligação no PV — o uid da outra pessoa (aí groupId = channelId = `pv_{par}`). */
  pv?: string;
}

/** 0.19.5: as telas do menu do Privado. */
export type TelaDoPrivado = 'inicio' | 'amigos' | 'loja' | 'missoes' | 'eventos';

export interface AppState {
  user: User;

  /**
   * A casinha ou um grupo.
   *
   * É uma VISÃO, não uma rota: trocar entre elas troca o conteúdo das colunas e
   * nada mais. Em especial não desmonta o app nem chama `dispose()` — que é o
   * que derrubaria uma chamada de voz em andamento (a lição da etapa 8).
   */
  view: 'home' | 'group';

  /** Vínculos de amizade onde eu apareço: aceitos e pendentes, nos dois sentidos. */
  friendships: Friendship[];
  /** Uids que eu bloqueei. Só EU leio a minha lista. */
  blockedUids: MemberId[];
  /** Perfis públicos de quem aparece na tela de amigos, pelo uid. */
  friendProfiles: Map<MemberId, UserProfile>;

  /**
   * Minhas conversas privadas, mais recente primeiro — a coluna 2 lê daqui,
   * sem nunca tocar em `dmMessages` (ver `subscribeDmThreads`).
   */
  dmThreads: DmThread[];
  dmThreadsLoaded: boolean;
  /**
   * Uid do amigo cujo PV está aberto na coluna 3 — ou `null` (tela de
   * amigos). Fica DENTRO de `view === 'home'`: não é um terceiro valor de
   * `view`, é o que decide o que a home mostra na coluna 3.
   */
  activeDmUid: MemberId | null;

  /**
   * 0.19.5: o que a tela inicial mostra quando nenhum PV está aberto — o
   * Início (o Loft abre aqui), Amigos, Loja, Missões ou Eventos (o menu da
   * coluna da esquerda do Privado; no celular, os botões no alto).
   */
  telaDoPrivado: TelaDoPrivado;

  /**
   * Histórico do PV aberto. Fatia PRÓPRIA, separada de `messages` — um
   * canal de grupo pode continuar carregado ao mesmo tempo (a chamada de
   * voz de grupo sobrevive à troca para o PV), e as duas não podem
   * colidir na mesma fatia.
   */
  dmMessages: DmMessage[];
  dmMessagesLoaded: boolean;
  /** Mesma ideia de `messagePages`, só que para o PV. */
  dmMessagePages: number;
  dmMessagesLoadingOlder: boolean;
  dmMessagesAtStart: boolean;
  dmMessagesAtPageCap: boolean;
  dmMessagesError: string | null;

  /**
   * Fixadas do PV aberto — etapa 19. Fatia PRÓPRIA, separada de
   * `pinnedMessages` (grupo), pelo MESMO motivo de `dmMessages` vs.
   * `messages`: as duas assinaturas podem estar vivas ao mesmo tempo
   * (`activeDmUid` sobrevive a uma troca de `view`, ver `openDm`/`closeDm`),
   * então uma fatia só não bastaria sem perder dado de um dos dois lados.
   */
  pinnedDmMessages: PinnedMessage[];
  pinnedDmMessagesLoaded: boolean;

  groups: Group[];
  groupsLoaded: boolean;
  activeGroupId: string | null;

  channels: Channel[];
  channelsLoaded: boolean;
  /** Canal de TEXTO que estou lendo. */
  activeChannelId: string | null;

  /** Chamada em andamento, ou null. Independente do canal de texto. */
  voice: VoiceSession | null;
  /**
   * Quem está nos canais de voz do grupo ativo — só os VIVOS.
   *
   * Fantasma (lastSeen além de 45s) já sai daqui filtrado, para nenhuma tela
   * precisar lembrar de filtrar. Ver lib/voice-presence.ts.
   */
  voiceParticipants: VoiceParticipant[];
  /**
   * O que a coluna do meio mostra.
   *
   * É isto que separa "estou conectado" de "estou olhando a sala". Com a sala
   * aberta, `activeChannelId` continua apontando para o canal de texto — e é
   * exatamente por isso que voltar para o chat não desconecta.
   */
  centerView: 'chat' | 'voice' | 'pagina';
  /** Meu microfone está mudo? Estado local, espelhado no documento de presença. */
  voiceMuted: boolean;
  /** 1.0: parou de ouvir a sala (atalho). */
  voiceSurdo: boolean;
  /** Entrei sem microfone: ouço, mas não falo. */
  voiceMicDenied: boolean;
  /** O navegador recusou tocar o áudio sozinho; a sala oferece um botão. */
  voiceAudioBlocked: boolean;
  /**
   * Uids com quem a conexão direta não fechou.
   *
   * Mesmo com TURN (etapa 11) isto acontece, e ficar em silêncio seria o pior
   * desfecho: você veria a pessoa na sala e não entenderia por que não ouve.
   */
  voiceFailedPeers: string[];
  /**
   * Uids de quem está mandando vídeo para mim.
   *
   * Existe para a sala re-renderizar quando a FAIXA chega. O roster diz quem
   * está transmitindo, mas a conexão de vídeo pode ficar pronta depois — e sem
   * um render nesse momento o elemento de vídeo nunca seria encaixado no palco.
   * Foi exatamente o que quebrou quem entrava no meio de uma transmissão.
   */
  voiceVideoPeers: string[];
  /** Estou transmitindo a tela? */
  screenSharing: boolean;
  /** O que estou compartilhando ("Tela inteira", "Janela"…), para eu conferir. */
  screenLabel: string | null;
  /** Pedi o som do sistema e o navegador não deu. */
  screenAudioMissing: boolean;
  /** A transmissão ocupa a tela toda. */
  screenMaximized: boolean;
  /** 0.9.5: minha câmera está ligada? E pausada (app do celular atrás)? */
  cameraOn: boolean;
  cameraPaused: boolean;
  /** 0.9.5: alguém me ligando agora no PV (o cartão/tela de chamada). */
  chamadaRecebida: Chamada | null;
  /** 0.9.5: eu ligando para alguém, ainda sem atender. */
  chamandoPv: { para: string; comCamera: boolean } | null;
  /**
   * O motor de voz terminou de subir?
   *
   * A sala aparece assim que o roster chega, mas o motor ainda está pedindo o
   * microfone e limpando a sinalização velha. Sem este campo, o botão de
   * compartilhar tela fica clicável nesse intervalo e NÃO FAZ NADA — o pior
   * desfecho possível, porque não há nem erro para explicar.
   */
  voiceReady: boolean;
  /**
   * O motor de voz não subiu.
   *
   * Sem isto a sala aparecia com gente na lista e nenhum áudio, sem nada
   * explicando — o pior tipo de meio-funcionando. Fica na tela até sair e
   * entrar de novo.
   */
  voiceEngineError: string | null;

  members: Member[];
  membersLoaded: boolean;
  /** 0.8.5: os cargos do grupo aberto (o Membro junto), do mais alto ao mais baixo. */
  cargos: Cargo[];
  /** 0.8.5: os comandos personalizados do grupo aberto (o "/" lista). */
  comandos: ComandoDoGrupo[];

  messages: Message[];
  messagesLoaded: boolean;
  /**
   * Quantas páginas de 50 estão carregadas neste canal.
   *
   * Paginar é REABRIR o listener com um limite maior — uma fonte só, sem
   * mesclar e sem lacuna. Ver `MAX_MESSAGE_PAGES` em lib/firestore.ts para o
   * custo, que cresce ao quadrado.
   */
  messagePages: number;
  /** Uma página está em voo — trava o gatilho de rolagem e mostra o indicador. */
  messagesLoadingOlder: boolean;
  /** Chegamos ao começo do canal: não há mais o que buscar. */
  messagesAtStart: boolean;
  /** Bati no teto de páginas — é diferente de ter chegado ao começo. */
  messagesAtPageCap: boolean;
  /**
   * Falha ao LER as mensagens, já traduzida.
   *
   * Existe para "índice em construção" e "sem permissão" não virarem uma lista
   * vazia — que seria indistinguível de um canal realmente sem mensagens.
   */
  messagesError: string | null;

  /** Fixadas do canal ativo — etapa 19. Ver o comentário em `pinnedDmMessages`. */
  pinnedMessages: PinnedMessage[];
  pinnedMessagesLoaded: boolean;

  /**
   * CHAT DA SALA (etapa 8b): as mensagens do canal de VOZ em que estou.
   *
   * Fatia separada de `messages` porque as duas vivem ao mesmo tempo: o chat
   * da sala fica no painel da direita enquanto a coluna do meio é a sala, e
   * `activeChannelId` continua sendo o canal de texto (voltar para ele não
   * pode recarregar nada). Mesma coleção `messages`, com o id do canal de voz.
   */
  roomChatChannelId: string | null;
  roomMessages: Message[];
  roomMessagesLoaded: boolean;
  roomMessagePages: number;
  roomMessagesLoadingOlder: boolean;
  roomMessagesAtStart: boolean;
  roomMessagesAtPageCap: boolean;
  roomMessagesError: string | null;
  roomPinnedMessages: PinnedMessage[];
  roomPinnedMessagesLoaded: boolean;
}

export interface Store {
  getState(): AppState;
  subscribe(listener: (state: AppState) => void): () => void;
  /** Troca o grupo ativo. `channelId` força a seleção assim que os canais chegarem. */
  focusGroup(groupId: string, channelId?: string): void;
  setActiveChannel(channelId: string): void;
  /** 1.0: abre (ou fecha, voltando ao chat) a página do servidor na coluna do meio. */
  mostrarPagina(aberta: boolean): void;
  /** Carrega a página anterior do histórico. Idempotente e com teto. */
  loadOlderMessages(): void;
  /**
   * Liga o chat da sala neste canal de voz (do grupo da chamada), ou desliga
   * com `null`. Quem decide é o app: só enquanto estou conectado e com o chat
   * da sala ligado nas preferências.
   */
  watchRoomChat(channelId: string | null): void;
  loadOlderRoomMessages(): void;
  /**
   * Abre o PV com este amigo — não cria a conversa, só assina o histórico
   * (que pode estar vazio, se ninguém mandou a primeira mensagem ainda).
   */
  openDm(friendUid: MemberId): void;
  /** Volta para a tela de amigos, sem fechar a assinatura do PV — reabrir é instantâneo. */
  closeDm(): void;
  /** 0.19.5: abre uma das telas do menu do Privado (fecha o PV, vai para a casinha). */
  abrirTela(tela: TelaDoPrivado): void;
  /** Carrega a página anterior do histórico do PV. Idempotente e com teto. */
  loadOlderDmMessages(): void;
  /** Troca entre a tela inicial e a visão de grupo. Nunca derruba a voz. */
  setView(view: 'home' | 'group'): void;
  /**
   * Clique num canal de voz: conecta e abre a sala. Se já for este canal, só
   * volta para a sala — desconectar é pelo botão vermelho ou pela faixa.
   *
   * Devolve o motivo da RECUSA (sala cheia, outra aba) ou null quando entrou.
   * Quem chama decide como mostrar; o store não conhece toast nem tela.
   */
  enterVoice(channelId: string): Promise<string | null>;
  disconnectVoice(): void;
  /** Volta para a sala da chamada, trocando de grupo se ela for de outro. */
  openVoiceRoom(): void;
  toggleMute(): void;
  /** 1.0: parar de ouvir todo mundo (e voltar). Devolve o novo estado. */
  toggleSurdo(): boolean;
  /** Depois de um gesto da pessoa, tenta tocar o áudio de novo. */
  retryVoiceAudio(): void;
  /** Estado das conexões, para o painel de diagnóstico. */
  voiceDiagnostics(): Promise<PeerDiagnostic[]>;
  /**
   * Liga ou desliga a transmissão de tela.
   *
   * Devolve o motivo da recusa, ou null. Precisa vir de um clique:
   * `getDisplayMedia` exige gesto do usuário.
   *
   * `janela` só vem no app de computador: `escolherFonte` roda antes de
   * capturar (o seletor; `false` = desistiu) e `audioDoPc` traz o som do PC
   * quando a captura vem sem ele.
   */
  toggleScreenShare(janela?: {
    escolherFonte: () => Promise<boolean>;
    audioDoPc: () => Promise<ScreenAudioExtra | null>;
  }): Promise<string | null>;
  setScreenMaximized(maximized: boolean): void;
  /** 1.0: o elemento de vídeo da tela de quem está transmitindo (uid) — ou null. */
  screenVideoElementOf(uid: string): HTMLVideoElement | null;
  /** Meu próprio vídeo, para a miniatura de conferência. */
  localScreenStream(): MediaStream | null;
  /**
   * 0.9.5: liga a câmera (ou troca de câmera, se já estiver ligada).
   * Devolve o motivo da recusa, ou null.
   */
  startCamera(deviceId?: string, frente?: boolean): Promise<string | null>;
  stopCamera(): Promise<void>;
  /** Pausa/retoma a câmera sem desligar (app do celular foi para trás). */
  setCameraPaused(paused: boolean): Promise<void>;
  /** 0.17.0: o filtro da câmera mudou (com ela ligada, religa com o filtro). */
  reaplicarFiltroDaCamera(): Promise<void>;
  /** O <video> da câmera de outra pessoa na chamada — ou null. */
  cameraElementOf(uid: string): HTMLVideoElement | null;
  /** A minha câmera, para o meu próprio bloco. */
  localCameraStream(): MediaStream | null;
  /** 0.9.5: ligar no PV (com ou sem câmera). Devolve o motivo da recusa, ou null. */
  ligarNoPv(friendUid: string, comCamera: boolean): Promise<string | null>;
  atenderChamada(comCamera: boolean): Promise<string | null>;
  recusarChamada(): void;
  /** Avisos da ligação ("Fulano recusou"), para virar toast. */
  onAvisoDeChamada(listener: (texto: string) => void): () => void;
  /**
   * Quem começou ou parou de falar.
   *
   * Fica FORA do estado de propósito: o analisador roda a cada quadro e isso
   * re-renderizaria a sala dezenas de vezes por segundo. Quem ouve mexe na
   * classe do bloco direto.
   */
  onSpeaking(listener: (uid: string, speaking: boolean) => void): () => void;
  dispose(): void;
}

/**
 * O navegador sabe compartilhar tela?
 *
 * Navegador de CELULAR não tem `getDisplayMedia` — compartilhar tela é exclusivo
 * de desktop, e não adianta oferecer um botão que só pode falhar.
 */
export function screenShareSupported(): boolean {
  // O app Android não tem getDisplayMedia: quem captura é o Android (etapa 10c).
  if (emAppAndroid()) return transmissaoDoAndroidDisponivel();
  return typeof navigator.mediaDevices?.getDisplayMedia === 'function';
}

/** "Tela inteira", "Janela" ou "Aba" — o que confirma que compartilhei o certo. */
function describeSurface(surface: string, label: string): string {
  const kind =
    surface === 'monitor'
      ? 'Tela inteira'
      : surface === 'window'
        ? 'Janela'
        : surface === 'browser'
          ? 'Aba do navegador'
          : surface === 'celular'
            ? 'Tela do celular'
            : 'Compartilhando';
  // O label do navegador ajuda quando existe, mas é cru ("screen:0:0").
  return label === '' || label.startsWith('screen:') ? kind : `${kind} — ${label}`;
}

/**
 * Primeiro canal de texto NA ORDEM DA TELA (categorias da etapa 3b
 * incluídas); se não houver, o primeiro de qualquer tipo.
 */
function pickDefaultChannel(channels: Channel[], categories: ChannelCategory[] = []): string | null {
  const firstText = firstTextChannel(channels, categories);
  return (firstText ?? channels[0])?.id ?? null;
}

/** Servidores em que já pedi o cargo Membro ao carteiro (ver watchGroup). */
const membroPedido = new Set<string>();

/**
 * 0.19.5 ONDE EU ESTAVA, nesta aba (sessionStorage): abrir o Loft (o programa,
 * o app, uma aba nova) cai no Início; recarregar a página (F5) volta para onde
 * a pessoa estava — a tela do Privado ou o grupo.
 */
interface Onde {
  view?: 'home' | 'group';
  tela?: TelaDoPrivado;
  grupo?: string;
}
const ONDE = 'loft:onde';
const TELAS: TelaDoPrivado[] = ['inicio', 'amigos', 'loja', 'missoes', 'eventos'];
function lerOnde(): Onde {
  try {
    const o = JSON.parse(sessionStorage.getItem(ONDE) ?? '{}') as Record<string, unknown>;
    return {
      ...(o['view'] === 'home' || o['view'] === 'group' ? { view: o['view'] } : {}),
      ...(TELAS.includes(o['tela'] as TelaDoPrivado) ? { tela: o['tela'] as TelaDoPrivado } : {}),
      ...(typeof o['grupo'] === 'string' ? { grupo: o['grupo'] } : {}),
    };
  } catch {
    return {};
  }
}
function guardarOnde(o: Onde): void {
  try {
    sessionStorage.setItem(ONDE, JSON.stringify(o));
  } catch {
    // sem sessionStorage: recarregar volta para o Início
  }
}

/*
 * 1.0 COMEÇAR EM (Configurações → Sistema): "Última conversa" abre o Loft na
 * última conversa (grupo ou PV), guardada neste aparelho; "Início", no Início.
 * Recarregar (F5) continua voltando para onde estava (acima).
 */
const ULTIMA = 'loft:ultima-conversa';
interface Ultima {
  grupo?: string;
  pv?: string;
}
function lerUltima(): Ultima {
  try {
    const o = JSON.parse(localStorage.getItem(ULTIMA) ?? '{}') as Record<string, unknown>;
    if (typeof o['pv'] === 'string') return { pv: o['pv'] };
    if (typeof o['grupo'] === 'string') return { grupo: o['grupo'] };
  } catch {
    // estragado: Início
  }
  return {};
}
function guardarUltima(u: Ultima): void {
  try {
    localStorage.setItem(ULTIMA, JSON.stringify(u));
  } catch {
    // sem espaço: abre no Início
  }
}

export function createStore(user: User, onListenerError: (error: unknown) => void): Store {
  const ondeEstava = lerOnde();
  const criadoEm = Date.now();
  /** O grupo que o próprio Loft escolheu ao abrir (não a pessoa). */
  let grupoAutomatico: string | null = null;
  // Abriu agora (não é F5): "Começar em".
  const abriuAgora = sessionStorage.getItem(ONDE) === null;
  const ultima: Ultima = abriuAgora && prefAparelho().comecarEm === 'ultima' ? lerUltima() : {};
  if (ultima.grupo !== undefined) Object.assign(ondeEstava, { view: 'group', grupo: ultima.grupo });
  let state: AppState = {
    user,
    groups: [],
    groupsLoaded: false,
    activeGroupId: null,
    channels: [],
    channelsLoaded: false,
    activeChannelId: null,
    voice: null,
    voiceParticipants: [],
    centerView: 'chat',
    voiceMuted: false,
    voiceSurdo: false,
    voiceMicDenied: false,
    voiceAudioBlocked: false,
    // 0.19.5: o Loft abre no Início (antes abria no primeiro grupo — os amigos
    // reclamavam). Recarregar a página volta para onde estava (ver `lerOnde`).
    view: ondeEstava.view ?? 'home',
    telaDoPrivado: ondeEstava.tela ?? 'inicio',
    friendships: [],
    blockedUids: [],
    friendProfiles: new Map(),
    dmThreads: [],
    dmThreadsLoaded: false,
    activeDmUid: null,
    dmMessages: [],
    dmMessagesLoaded: false,
    dmMessagePages: 1,
    dmMessagesLoadingOlder: false,
    dmMessagesAtStart: false,
    dmMessagesAtPageCap: false,
    dmMessagesError: null,
    pinnedDmMessages: [],
    pinnedDmMessagesLoaded: false,
    voiceFailedPeers: [],
    voiceVideoPeers: [],
    screenSharing: false,
    screenLabel: null,
    screenAudioMissing: false,
    screenMaximized: false,
    cameraOn: false,
    cameraPaused: false,
    chamadaRecebida: null,
    chamandoPv: null,
    voiceReady: false,
    voiceEngineError: null,
    members: [],
    membersLoaded: false,
    cargos: [],
    comandos: [],
    messages: [],
    messagesLoaded: false,
    messagePages: 1,
    messagesLoadingOlder: false,
    messagesAtStart: false,
    messagesAtPageCap: false,
    messagesError: null,
    pinnedMessages: [],
    pinnedMessagesLoaded: false,
    roomChatChannelId: null,
    roomMessages: [],
    roomMessagesLoaded: false,
    roomMessagePages: 1,
    roomMessagesLoadingOlder: false,
    roomMessagesAtStart: false,
    roomMessagesAtPageCap: false,
    roomMessagesError: null,
    roomPinnedMessages: [],
    roomPinnedMessagesLoaded: false,
  };

  const listeners = new Set<(state: AppState) => void>();
  const notify = (): void => {
    for (const listener of listeners) listener(state);
  };
  /** Guarda onde a pessoa está (F5 volta para cá; "Começar em" abre aqui). */
  const lembrarLugar = (antes: AppState): void => {
    if (antes.view !== state.view || antes.telaDoPrivado !== state.telaDoPrivado || antes.activeGroupId !== state.activeGroupId) {
      guardarOnde({ view: state.view, tela: state.telaDoPrivado, ...(state.activeGroupId === null ? {} : { grupo: state.activeGroupId }) });
    }
    if (antes.view !== state.view || antes.activeGroupId !== state.activeGroupId || antes.activeDmUid !== state.activeDmUid) {
      if (state.view === 'home' && state.activeDmUid !== null) guardarUltima({ pv: state.activeDmUid });
      else if (state.view === 'group' && state.activeGroupId !== null) guardarUltima({ grupo: state.activeGroupId });
    }
  };
  const patch = (next: Partial<AppState>): void => {
    const antes = state;
    state = { ...state, ...next };
    lembrarLugar(antes);
    notify();
  };

  let stopChannels: Unsubscribe | null = null;
  let stopMembers: Unsubscribe | null = null;
  let stopCargos: Unsubscribe | null = null;
  let stopComandos: Unsubscribe | null = null;
  /** Os membros como chegam do banco; `state.members` = eles + a insígnia do cargo. */
  let membrosCrus: Member[] = [];
  let stopMessages: Unsubscribe | null = null;
  let stopVoiceRoster: Unsubscribe | null = null;
  /** 1.0: quando EU comecei a transmitir (ms) — a corrida do limite de telas só vale logo depois. */
  let comecouATransmitir = 0;
  let stopDmMessages: Unsubscribe | null = null;
  let stopPinnedMessages: Unsubscribe | null = null;
  let stopPinnedDmMessages: Unsubscribe | null = null;
  let stopRoomMessages: Unsubscribe | null = null;
  let stopRoomPinned: Unsubscribe | null = null;

  /* ------------------------------------------------------------------------ */
  /* Presença de voz                                                          */
  /* ------------------------------------------------------------------------ */

  /** Minha sessão de presença, enquanto conectado. */
  let presence: PresenceSession | null = null;

  /** O motor de WebRTC, enquanto conectado. */
  let engine: VoiceEngine | null = null;

  const speakingListeners = new Set<(uid: string, speaking: boolean) => void>();

  /** Reconcilia as conexões com quem está na sala. Ver decisão 2 do motor. */
  function syncEngineWithRoster(): void {
    const voice = state.voice;
    if (engine === null || voice === null) return;
    engine.syncPeers(
      state.voiceParticipants
        .filter((p) => p.channelId === voice.channelId)
        .map((p) => p.uid),
    );
  }

  /** Desliga a chamada por inteiro: motor, presença e estado. */
  async function stopVoice(): Promise<void> {
    // 0.9.5: a ligação no PV (se era uma) sai junto.
    if (pv !== null) {
      if (pv.timer !== null) window.clearTimeout(pv.timer);
      pv.pararChamada?.();
      pv = null;
    }
    stopPvRoster?.();
    stopPvRoster = null;
    rawVoicePv = [];
    const dying = engine;
    engine = null;
    await dying?.destroy().catch((error: unknown) => {
      console.error('Falha ao encerrar a chamada.', error);
    });
    await presence?.leave();
    presence = null;
  }

  /**
   * O roster CRU, como veio do banco.
   *
   * O estado guarda só os vivos, mas o filtro depende do relógio — e o relógio
   * não dispara evento no Firestore. Por isso o cru fica aqui e é reavaliado
   * também por tempo, senão um fantasma ficaria na tela até alguém mexer em
   * outra coisa.
   */
  let rawVoice: VoiceParticipant[] = [];

  /** Sobe o motor de voz (grupo ou ligação no PV). Devolve o motivo do erro, ou null. */
  async function subirMotor(groupId: string, channelId: string): Promise<string | null> {
    try {
      engine = await startVoiceEngine({
        channelId,
        groupId,
        myUid: user.uid,
        onError: onListenerError,
        callbacks: {
          onSpeaking: (uid, speaking) => {
            for (const listener of speakingListeners) listener(uid, speaking);
          },
          onPeersChanged: () => {
            const failedNow = engine?.failedPeers() ?? [];
            const videoNow = engine?.peersWithVideo() ?? [];
            // Só toca no estado quando MUDA: onconnectionstatechange dispara
            // várias vezes por conexão durante a negociação.
            const patchNext: Partial<AppState> = {};
            if (failedNow.join() !== state.voiceFailedPeers.join()) {
              patchNext.voiceFailedPeers = failedNow;
            }
            if (videoNow.join() !== state.voiceVideoPeers.join()) {
              patchNext.voiceVideoPeers = videoNow;
            }
            if (Object.keys(patchNext).length > 0) patch(patchNext);
          },
          onAudioBlocked: () => patch({ voiceAudioBlocked: true }),
          // O botão NATIVO do navegador parou a transmissão. Sem isto o app
          // continuaria dizendo que eu transmito, e o meu documento mentiria
          // para todo mundo no canal.
          onScreenShareEnded: () => {
            patch({ screenSharing: false, screenLabel: null, screenMaximized: false });
            void presence?.setSharingScreen(false);
          },
          // 0.9.5: a câmera parou sozinha — o botão e o meu bloco acompanham.
          onCameraEnded: () => {
            void engine?.stopCamera();
            patch({ cameraOn: false, cameraPaused: false });
            void presence?.setCamera(false, false);
          },
        },
      });
    } catch (error) {
      console.error('Não foi possível iniciar o áudio.', error);
      // Persistente na sala, não só um toast que some: a sala continua na
      // tela e precisa dizer por que está muda.
      patch({
        voiceEngineError:
          'Não foi possível iniciar o áudio desta sala. Saia e entre de novo.',
      });
      return 'Não foi possível iniciar o áudio da chamada.';
    }

    patch({ voiceReady: true, voiceMicDenied: engine.micDenied() });
    syncEngineWithRoster();
    return null;
  }

  /* --- LIGAÇÃO NO PV (0.9.5) ------------------------------------------------ */

  /** O roster da ligação no PV (fica à parte do roster do grupo aberto). */
  let rawVoicePv: VoiceParticipant[] = [];
  let stopPvRoster: Unsubscribe | null = null;
  let pv: {
    outro: string;
    par: string;
    grupo: string;
    souQuemLigou: boolean;
    comCamera: boolean;
    /** Quando a ligação foi atendida (ms), ou null se ainda toca. */
    atendidaEm: number | null;
    outroEntrou: boolean;
    encerrando: boolean;
    pararChamada: Unsubscribe | null;
    timer: number | null;
  } | null = null;
  const avisosDeChamada = new Set<(texto: string) => void>();
  const avisarChamada = (texto: string): void => {
    for (const ouvinte of avisosDeChamada) ouvinte(texto);
  };
  const nomeDe = (uid: string): string =>
    state.friendProfiles.get(uid)?.displayName ?? state.members.find((m) => m.id === uid)?.displayName ?? 'Seu amigo';

  /** A outra pessoa saiu da ligação (fechou o app, caiu): a ligação acaba. */
  function vigiarOutroNoPv(live: VoiceParticipant[]): void {
    if (pv === null) return;
    const aqui = live.some((p) => p.groupId === pv!.grupo && p.uid === pv!.outro);
    if (aqui) {
      pv.outroEntrou = true;
      return;
    }
    if (pv.outroEntrou) void encerrarPv('outro-saiu');
  }

  /**
   * Fim da ligação, por qualquer caminho. Quem fica sabendo PRIMEIRO escreve
   * o registro no chat ("Ligação · 12 min" ou "Chamada perdida") — o outro,
   * vendo o estado "encerrada", só sai.
   */
  async function encerrarPv(motivo: 'manual' | 'perdida' | 'recusada' | 'outro-saiu' | 'outro-encerrou'): Promise<void> {
    const p = pv;
    if (p === null || p.encerrando) return;
    p.encerrando = true;
    if (p.timer !== null) window.clearTimeout(p.timer);
    p.pararChamada?.();
    p.pararChamada = null;

    const registrar = async (perdida: boolean): Promise<void> => {
      const duracaoMs = p.atendidaEm === null ? undefined : Date.now() - p.atendidaEm;
      const texto = perdida ? 'Chamada perdida' : `Ligação · ${duracaoDaLigacao(duracaoMs ?? 0)}`;
      await sendDmMessage(user.uid, p.outro, texto, undefined, undefined, {
        perdida,
        comCamera: p.comCamera,
        ...(duracaoMs === undefined ? {} : { duracaoMs }),
      }).catch((e: unknown) => console.error('[chamadas] não deu para registrar a ligação.', e));
    };

    if (motivo === 'manual' || motivo === 'outro-saiu') {
      if (p.atendidaEm !== null) {
        await mudarEstado(p.par, 'encerrada').catch(() => {});
        await registrar(false);
      } else if (p.souQuemLigou) {
        await mudarEstado(p.par, 'cancelada').catch(() => {});
        await registrar(true);
      }
    } else if (motivo === 'perdida') {
      await mudarEstado(p.par, 'perdida').catch(() => {});
      await registrar(true);
    } else if (motivo === 'recusada') {
      await registrar(true);
    }

    await stopVoice();
    patch({
      voice: null,
      centerView: 'chat',
      chamandoPv: null,
      voiceMicDenied: false,
      voiceAudioBlocked: false,
      voiceFailedPeers: [],
      screenSharing: false,
      screenLabel: null,
      screenMaximized: false,
      cameraOn: false,
      cameraPaused: false,
      voiceReady: false,
      voiceEngineError: null,
    });
  }

  /** Liga a câmera direto (ligação "com câmera": o botão já foi a escolha). */
  async function ligarCameraDireto(): Promise<void> {
    if (engine === null) return;
    const ajustes = loadCameraSettings();
    try {
      await engine.startCamera(ajustes.cameraId, ajustes.frente);
    } catch (error) {
      console.error('Não foi possível ligar a câmera.', error);
      avisarChamada(textoDoErroDaCamera(error));
      return;
    }
    patch({ cameraOn: true, cameraPaused: false });
    await presence?.setCamera(true, false).catch(() => {});
  }

  /** Entra na "sala" da ligação com esta pessoa (os dois usam a mesma). */
  async function entrarNaVozDoPv(outro: string, comCamera: boolean, souQuemLigou: boolean): Promise<string | null> {
    if (emTeste()) return 'No modo de teste não dá para ligar.';
    await stopVoice();
    const grupo = grupoDoPv(user.uid, outro);
    // A sinalização da ligação ANTERIOR (nos dois sentidos) não pode ser lida
    // como nova — a "resposta" velha envenenava a próxima ligação. A outra
    // pessoa ainda não está aqui (ou só oferta quando eu aparecer), então
    // limpar agora não apaga nada desta ligação.
    await clearMySignals(grupo, grupo, user.uid).catch(() => {});
    await clearPairSignals(grupo, user.uid, outro).catch(() => {});
    try {
      presence = await joinVoiceChannel(user, grupo, grupo, {
        onDisplaced: () => void encerrarPv('manual'),
      });
    } catch (error) {
      console.error('Não foi possível entrar na ligação.', error);
      return 'Não foi possível entrar na ligação.';
    }
    pv = {
      outro,
      par: pairId(user.uid, outro),
      grupo,
      souQuemLigou,
      comCamera,
      atendidaEm: souQuemLigou ? null : Date.now(),
      outroEntrou: false,
      encerrando: false,
      pararChamada: null,
      timer: null,
    };
    stopPvRoster = subscribeVoiceParticipants(
      grupo,
      (participantes) => {
        rawVoicePv = participantes;
        refreshVoiceParticipants();
      },
      (erro) => console.error('[chamadas] roster da ligação falhou.', erro),
    );
    if (state.activeDmUid !== outro) {
      patch({ activeDmUid: outro });
      watchDmMessages(pairId(user.uid, outro));
    }
    patch({
      view: 'home',
      voice: { groupId: grupo, channelId: grupo, channelName: nomeDe(outro), pv: outro },
      centerView: 'voice',
      voiceMuted: false,
      voiceSurdo: false,
      voiceMicDenied: false,
      voiceAudioBlocked: false,
      voiceFailedPeers: [],
      voiceVideoPeers: [],
      voiceReady: false,
      voiceEngineError: null,
    });
    const motivo = await subirMotor(grupo, grupo);
    if (motivo !== null) return motivo;
    if (comCamera) await ligarCameraDireto();
    return null;
  }

  /* --- chamadas chegando ------------------------------------------------------ */

  let chamadasCruas: Chamada[] = [];
  function avaliarChamadaRecebida(): void {
    let agora = chamadasCruas.find((c) => tocandoAgora(c) && !state.blockedUids.includes(c.de)) ?? null;
    // Já estou nessa ligação (atendi): não toca de novo.
    if (agora !== null && state.voice?.pv === agora.de) agora = null;
    const antes = state.chamadaRecebida;
    if (agora?.par === antes?.par && agora?.criadaEm === antes?.criadaEm) return;
    patch({ chamadaRecebida: agora });
  }
  // 0.10.0: visualização única (quantas vezes abri / quem abriu as minhas).
  const pararUnicas = ligarUnicas(user.uid);
  const pararChamadasRecebidas = ouvirChamadasParaMim(user.uid, (lista) => {
    chamadasCruas = lista;
    avaliarChamadaRecebida();
  });
  const relogioDasChamadas = window.setInterval(avaliarChamadaRecebida, 3000);

  /**
   * O roster mudou de um jeito que a tela precisa notar?
   *
   * CADA CAMPO MOSTRADO PRECISA ESTAR AQUI. `sharingScreen` faltava, e o
   * sintoma foi cruel: começar a transmitir não aparecia para ninguém, porque
   * esta função dizia "nada mudou" e o estado nunca era atualizado. Ao
   * acrescentar campo ao participante, acrescente aqui também.
   */
  const sameRoster = (a: VoiceParticipant[], b: VoiceParticipant[]): boolean =>
    a.length === b.length &&
    a.every((p, i) => {
      const other = b[i];
      return (
        other !== undefined &&
        p.uid === other.uid &&
        p.channelId === other.channelId &&
        p.muted === other.muted &&
        p.sharingScreen === other.sharingScreen &&
        p.camera === other.camera &&
        p.cameraPausada === other.cameraPausada
      );
    });

  function refreshVoiceParticipants(): void {
    /*
     * Ligação no PV ainda TOCANDO: só eu conto na sala. A lista que chega
     * primeiro vem do cache do aparelho e pode ter a outra pessoa da ligação
     * ANTERIOR — e aí "ela entrou e saiu" encerrava a ligação nova sozinha.
     * Ela passa a contar quando atende de verdade (estado "atendida").
     */
    const doPv = pv !== null && pv.atendidaEm === null ? rawVoicePv.filter((p) => p.uid === user.uid) : rawVoicePv;
    const live = [...rawVoice, ...doPv].filter((participant) => isLive(participant.lastSeen));
    vigiarOutroNoPv(live);
    if (sameRoster(live, state.voiceParticipants)) return;
    patch({ voiceParticipants: live });
    // O roster é a ÚNICA fonte de quem deve ter conexão — inclusive quando
    // alguém some por fantasma expirado, que aqui é só mais um uid a menos.
    syncEngineWithRoster();
    resolveSharingCollision();
  }

  /**
   * Dois transmitindo ao mesmo tempo: o de uid MAIOR para sozinho.
   *
   * A checagem antes de começar não fecha a corrida — regra não conta
   * documentos, e duas pessoas podem clicar no mesmo instante. Mas o roster
   * mostra as duas em seguida, e a mesma regra determinística que decide quem
   * oferta resolve isto sem ninguém precisar combinar nada.
   */
  function resolveSharingCollision(): void {
    if (!state.screenSharing || state.voice === null) return;
    // 1.0 Poderes do Criador: a tela dele nunca para pelo limite.
    if (possoSempreCompartilhar()) return;
    // 1.0: vale só logo depois de EU começar (a corrida do clique). Se alguém
    // sai da chamada e o limite cai, quem já estava transmitindo continua.
    if (Date.now() - comecouATransmitir > 15_000) return;
    const naSala = state.voiceParticipants.filter((p) => p.channelId === state.voice?.channelId);
    const sharers = naSala.filter((p) => p.sharingScreen).sort((a, b) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
    const limite = limiteDeTelas(naSala.length);
    if (sharers.length <= limite) return;
    // Passou do limite: os de uid MAIOR param (a mesma regra em todo aparelho).
    const minhaVez = sharers.findIndex((p) => p.uid === user.uid);
    if (minhaVez === -1 || minhaVez < limite) return;

    void engine?.stopScreenShare();
    patch({ screenSharing: false, screenLabel: null, screenMaximized: false });
    void presence?.setSharingScreen(false).catch(() => {});
  }

  /* --- amizade e bloqueio ------------------------------------------------ */

  /**
   * Os perfis públicos de quem aparece na tela de amigos.
   *
   * Buscados sob demanda e GUARDADOS: cada um é um `getDoc`, e refazer a leitura
   * a cada snapshot de amizade transformaria a tela num moinho de leituras — o
   * mesmo cuidado que fez a etapa 13 pôr teto na paginação.
   */
  const profileCache = new Map<MemberId, UserProfile>();
  /**
   * 0.13.5: AO VIVO (um ouvinte por pessoa da tela de amigos). Antes era uma
   * leitura só, guardada para sempre: se ela falhasse (internet piscando ao
   * abrir), a pessoa virava "Usuário" até fechar o app; e o nome que passou a
   * brilhar depois não aparecia aqui.
   */
  const ouvindoPerfis = new Map<MemberId, Unsubscribe>();
  const artes = new Map<MemberId, object>();
  let avisoDePerfis: number | undefined;
  const avisarPerfis = (): void => {
    // Vários chegando juntos viram um redesenho só.
    window.clearTimeout(avisoDePerfis);
    avisoDePerfis = window.setTimeout(() => patch({ friendProfiles: new Map(profileCache) }), 30);
  };

  async function ensureProfiles(uids: MemberId[]): Promise<void> {
    const faltando = uids.filter((uid) => uid !== '' && !ouvindoPerfis.has(uid));
    for (const uid of faltando) {
      // O banner e o fundo moram em `profileArt/` (etapa 2b): vêm uma vez.
      void loadProfileArt(uid)
        .catch(() => ({}))
        .then((art) => {
          artes.set(uid, art);
          const p = profileCache.get(uid);
          if (p !== undefined) {
            Object.assign(p, art);
            avisarPerfis();
          }
        });
      ouvindoPerfis.set(
        uid,
        ouvirDoc(
          docRef(db, 'users', uid),
          (snap) => {
            const perfil = snap.exists()
              ? perfilDosDados(uid, snap.data())
              : { uid, displayName: 'Usuário', initials: '?', createdAt: '' };
            Object.assign(perfil, artes.get(uid) ?? {});
            profileCache.set(uid, perfil);
            avisarPerfis();
          },
          // Falhou: não guarda "Usuário"; tenta de novo na próxima mudança de amizades.
          () => ouvindoPerfis.delete(uid),
        ),
      );
    }
  }

  const stopFriendships = subscribeFriendships(
    user.uid,
    (friendships) => {
      patch({ friendships });
      void ensureProfiles(friendships.flatMap((f) => f.members));
    },
    (error) => console.error('Falha ao ler as amizades.', error),
  );

  const stopBlocks = subscribeBlocks(
    user.uid,
    (blocks) => {
      const blockedUids = blocks.map((block) => block.blockedUid);
      patch({ blockedUids });
      void ensureProfiles(blockedUids);
    },
    (error) => console.error('Falha ao ler a lista de bloqueados.', error),
  );

  /*
   * A lista de conversas assina SEMPRE, não só quando o PV está aberto — a
   * coluna 2 (home-column) precisa dela mesmo com um grupo ativo, e o mesmo
   * `ensureProfiles` já usado por amizade/bloqueio cobre o perfil do outro
   * lado de cada conversa, sem leitura nova.
   */
  const stopDmThreads = subscribeDmThreads(
    user.uid,
    (dmThreads) => {
      patch({ dmThreads, dmThreadsLoaded: true });
      void ensureProfiles(dmThreads.flatMap((t) => t.members));
    },
    (error) => console.error('Falha ao ler as conversas privadas.', error),
  );

  // Reavaliação por tempo: é o que faz o fantasma sumir da tela sem depender de
  // nenhuma escrita no banco.
  const ghostSweep = window.setInterval(refreshVoiceParticipants, 5000);

  /** Canal a selecionar assim que a lista de canais do grupo novo chegar. */
  let pendingChannelId: string | null = null;

  /* ------------------------------------------------------------------------ */
  /* Perder acesso a um grupo não é falha — é informação                       */
  /*                                                                          */
  /* Quando o dono apaga um grupo, a membership dos outros some ANTES do doc   */
  /* do grupo (a cascata precisa dessa ordem). No instante seguinte, os        */
  /* listeners de canais, membros e mensagens de quem estava com o grupo       */
  /* aberto passam a receber permission-denied.                                */
  /*                                                                          */
  /* Tratar isso como erro encheria o console e piscaria "Você não tem acesso" */
  /* na tela de alguém que não fez nada de errado. O significado real é outro: */
  /* eu não estou mais neste grupo. Então o store sai dele e cai no próximo.   */
  /* ------------------------------------------------------------------------ */

  /**
   * Grupos cujo acesso caiu, para não voltar a selecioná-los.
   *
   * Sem isto haveria laço infinito quando só existe um grupo: sair dele deixaria
   * activeGroupId nulo, o listener de grupos escolheria o primeiro disponível —
   * o mesmo — e o erro voltaria. Some sozinho quando o grupo deixa a lista.
   */
  const lostAccess = new Set<string>();

  function handleGroupAccessLost(groupId: string): void {
    // A chamada cai junto, mesmo que eu esteja olhando outro grupo: sem o
    // grupo, aquela sala não existe mais para mim.
    if (state.voice?.groupId === groupId) {
      void stopVoice();
      patch({ voice: null, centerView: 'chat', cameraOn: false, cameraPaused: false });
    }
    if (state.activeGroupId !== groupId) return;
    lostAccess.add(groupId);
    const next = state.groups.find((g) => g.id !== groupId && !lostAccess.has(g.id));
    selectGroup(next?.id ?? null);
  }

  /**
   * Erro de listener preso a um grupo específico.
   *
   * O erro já chega rotulado da camada de dados (ver listenerError), com o
   * `code` preservado — que é o que esta decisão examina.
   */
  const groupListenerError =
    (groupId: string) =>
    (error: unknown): void => {
      if (isPermissionDenied(error)) {
        handleGroupAccessLost(groupId);
        return;
      }
      onListenerError(error);
    };

  /**
   * Assina as fixadas do canal ativo — etapa 19.
   *
   * Chamada de DENTRO de `watchMessages`, só quando `pages === 1` (troca de
   * canal de verdade, não "carregar anteriores"): fixadas não dependem de
   * paginação do histórico, então reabrir este listener a cada página
   * carregada seria uma assinatura descartada à toa, com um pisca de
   * "carregando" no meio do caminho.
   */
  function watchPinnedMessages(groupId: string | null, channelId: string | null): void {
    stopPinnedMessages?.();
    stopPinnedMessages = null;

    if (groupId === null || channelId === null) {
      patch({ pinnedMessages: [], pinnedMessagesLoaded: true });
      return;
    }

    patch({ pinnedMessagesLoaded: false });
    stopPinnedMessages = subscribePinnedChannelMessages(
      groupId,
      channelId,
      (pinnedMessages) => patch({ pinnedMessages, pinnedMessagesLoaded: true }),
      (error) => {
        console.error('Falha ao ler as fixadas do canal.', error);
        patch({ pinnedMessages: [], pinnedMessagesLoaded: true });
      },
    );
  }

  /**
   * Assina as mensagens do canal de texto ativo.
   *
   * Precisa do grupo além do canal: a consulta restringe os dois, senão as
   * regras recusam a leitura inteira. Ver subscribeMessages.
   */
  function watchMessages(channelId: string | null, pages = 1): void {
    stopMessages?.();
    stopMessages = null;

    const groupId = state.activeGroupId;
    if (channelId === null || groupId === null) {
      patch({ messages: [], messagesLoaded: true, messagesError: null });
      if (pages === 1) watchPinnedMessages(null, null);
      return;
    }

    /*
     * TROCAR DE CANAL ZERA A PAGINAÇÃO.
     *
     * Sem isto o canal novo abriria já com N páginas — leituras que ninguém
     * pediu, no canal errado, com o custo quadrático da tabela em
     * `MAX_MESSAGE_PAGES`.
     */
    if (pages === 1) {
      patch({
        messages: [],
        messagesLoaded: false,
        messagePages: 1,
        messagesAtStart: false,
        messagesAtPageCap: false,
        messagesError: null,
      });
      watchPinnedMessages(groupId, channelId);
    }

    stopMessages = subscribeMessages(
      groupId,
      channelId,
      pages,
      (messages, atStart) =>
        patch({
          messages,
          messagesLoaded: true,
          messagesLoadingOlder: false,
          messagesAtStart: atStart,
          messagesAtPageCap: pages >= MAX_MESSAGE_PAGES,
          messagesError: null,
        }),
      (error) => {
        // Perdi o acesso ao grupo inteiro: não é erro de leitura, é saída.
        if (isPermissionDenied(error)) {
          handleGroupAccessLost(groupId);
          return;
        }
        // O listener morre no primeiro erro; a tela precisa dizer o motivo.
        console.error('Falha ao ler as mensagens do canal.', error);
        patch({
          messages: [],
          messagesLoaded: true,
          messagesLoadingOlder: false,
          messagesError: messagesErrorMessage(error),
        });
      },
    );
  }

  /**
   * Carrega a página anterior do histórico.
   *
   * Reabre o listener com o limite maior. Sai cedo em três casos, e cada um é um
   * jeito diferente de "não há o que buscar": já tem uma em voo, já chegamos ao
   * começo do canal, ou batemos no teto de páginas.
   */
  function loadOlderMessages(): void {
    if (state.messagesLoadingOlder || state.messagesAtStart) return;
    if (state.messagePages >= MAX_MESSAGE_PAGES) return;
    if (state.activeChannelId === null) return;

    const pages = state.messagePages + 1;
    patch({ messagesLoadingOlder: true, messagePages: pages });
    watchMessages(state.activeChannelId, pages);
  }

  /**
   * CHAT DA SALA (etapa 8b). O grupo é o DA CHAMADA, não o que estou olhando
   * — mas o app só mostra o chat com a sala na tela, e aí os dois coincidem.
   * Mesmo listener paginado do canal de texto, numa fatia própria.
   */
  function watchRoomMessages(channelId: string | null, pages = 1): void {
    stopRoomMessages?.();
    stopRoomMessages = null;

    const groupId = state.voice?.groupId ?? null;
    if (channelId === null || groupId === null) {
      stopRoomPinned?.();
      stopRoomPinned = null;
      patch({
        roomChatChannelId: null,
        roomMessages: [],
        roomMessagesLoaded: false,
        roomMessagePages: 1,
        roomMessagesLoadingOlder: false,
        roomMessagesAtStart: false,
        roomMessagesAtPageCap: false,
        roomMessagesError: null,
        roomPinnedMessages: [],
        roomPinnedMessagesLoaded: false,
      });
      return;
    }

    if (pages === 1) {
      patch({
        roomChatChannelId: channelId,
        roomMessages: [],
        roomMessagesLoaded: false,
        roomMessagePages: 1,
        roomMessagesLoadingOlder: false,
        roomMessagesAtStart: false,
        roomMessagesAtPageCap: false,
        roomMessagesError: null,
        roomPinnedMessagesLoaded: false,
      });
      stopRoomPinned?.();
      stopRoomPinned = subscribePinnedChannelMessages(
        groupId,
        channelId,
        (roomPinnedMessages) => patch({ roomPinnedMessages, roomPinnedMessagesLoaded: true }),
        (error) => {
          console.error('Falha ao ler as fixadas da sala.', error);
          patch({ roomPinnedMessages: [], roomPinnedMessagesLoaded: true });
        },
      );
    }

    stopRoomMessages = subscribeMessages(
      groupId,
      channelId,
      pages,
      (roomMessages, atStart) =>
        patch({
          roomMessages,
          roomMessagesLoaded: true,
          roomMessagesLoadingOlder: false,
          roomMessagesAtStart: atStart,
          roomMessagesAtPageCap: pages >= MAX_MESSAGE_PAGES,
          roomMessagesError: null,
        }),
      (error) => {
        // Sem acesso ao grupo da chamada: a saída do grupo cuida do resto.
        console.error('Falha ao ler o chat da sala.', error);
        patch({
          roomMessages: [],
          roomMessagesLoaded: true,
          roomMessagesLoadingOlder: false,
          roomMessagesError: messagesErrorMessage(error),
        });
      },
    );
  }

  function selectChannel(channelId: string | null): void {
    if (channelId === state.activeChannelId) return;
    patch({ activeChannelId: channelId });
    watchMessages(channelId);
  }

  /* --- conversas privadas -------------------------------------------------- */

  /** Assina as fixadas do PV aberto. Mesma disciplina de `watchPinnedMessages`, ver lá. */
  function watchPinnedDmMessages(threadId: string | null): void {
    stopPinnedDmMessages?.();
    stopPinnedDmMessages = null;

    if (threadId === null) {
      patch({ pinnedDmMessages: [], pinnedDmMessagesLoaded: true });
      return;
    }

    patch({ pinnedDmMessagesLoaded: false });
    stopPinnedDmMessages = subscribePinnedDmMessages(
      threadId,
      (pinnedDmMessages) => patch({ pinnedDmMessages, pinnedDmMessagesLoaded: true }),
      (error) => {
        console.error('Falha ao ler as fixadas da conversa.', error);
        patch({ pinnedDmMessages: [], pinnedDmMessagesLoaded: true });
      },
    );
  }

  /**
   * Assina o histórico de UM PV. Fatia própria (`dmMessages*`), separada da
   * de grupo — ver o comentário em `AppState.dmMessages`.
   *
   * Sem `handleGroupAccessLost`-equivalente aqui de propósito: `dmMessages`
   * não tem cascata de grupo para perder acesso a. Se aparecer
   * permission-denied na LEITURA, é falha de verdade — a regra de `read` não
   * depende de bloqueio nenhum (a conversa antiga continua legível depois de
   * bloquear; só a ESCRITA é que a regra nega).
   */
  function watchDmMessages(threadId: string | null, pages = 1): void {
    stopDmMessages?.();
    stopDmMessages = null;

    if (threadId === null) {
      patch({ dmMessages: [], dmMessagesLoaded: true, dmMessagesError: null });
      if (pages === 1) watchPinnedDmMessages(null);
      return;
    }

    if (pages === 1) {
      patch({
        dmMessages: [],
        dmMessagesLoaded: false,
        dmMessagePages: 1,
        dmMessagesAtStart: false,
        dmMessagesAtPageCap: false,
        dmMessagesError: null,
      });
      watchPinnedDmMessages(threadId);
    }

    stopDmMessages = subscribeDmMessages(
      threadId,
      pages,
      (dmMessages, atStart) =>
        patch({
          dmMessages,
          dmMessagesLoaded: true,
          dmMessagesLoadingOlder: false,
          dmMessagesAtStart: atStart,
          dmMessagesAtPageCap: pages >= MAX_MESSAGE_PAGES,
          dmMessagesError: null,
        }),
      (error) => {
        console.error('Falha ao ler as mensagens do PV.', error);
        patch({
          dmMessages: [],
          dmMessagesLoaded: true,
          dmMessagesLoadingOlder: false,
          dmMessagesError: messagesErrorMessage(error),
        });
      },
    );
  }

  function selectGroup(groupId: string | null): void {
    if (groupId === state.activeGroupId) return;

    // 1. derruba os listeners do grupo anterior
    stopChannels?.();
    stopChannels = null;
    stopMembers?.();
    stopMembers = null;
    stopCargos?.();
    stopCargos = null;
    stopComandos?.();
    stopComandos = null;
    membrosCrus = [];
    stopMessages?.();
    stopMessages = null;
    stopPinnedMessages?.();
    stopPinnedMessages = null;
    stopVoiceRoster?.();
    stopVoiceRoster = null;
    rawVoice = [];

    // 2. zera as fatias do grupo e volta os `loaded` para false — é isto que
    //    impede piscar "grupo vazio" durante a troca.
    //
    //    A VOZ NÃO CAI AQUI. A chamada é de um grupo, não do grupo que eu estou
    //    olhando: sair para dar uma espiada em outro grupo não derruba ninguém
    //    da chamada. A coluna do meio volta para o chat, e a faixa no rodapé é o
    //    caminho de volta para a sala.
    const antesDaTroca = state;
    state = {
      ...state,
      activeGroupId: groupId,
      channels: [],
      channelsLoaded: false,
      activeChannelId: null,
      voiceParticipants: [],
      centerView: 'chat',
      members: [],
      membersLoaded: false,
      cargos: [],
      comandos: [],
      messages: [],
      messagesLoaded: false,
      messagesError: null,
      pinnedMessages: [],
      pinnedMessagesLoaded: false,
    };
    lembrarLugar(antesDaTroca);
    notify();

    if (groupId === null) return;

    // 3. abre os listeners do grupo novo
    stopChannels = subscribeChannels(
      groupId,
      (channels, loaded) => {
        let activeChannelId = state.activeChannelId;

        if (pendingChannelId !== null && channels.some((c) => c.id === pendingChannelId)) {
          activeChannelId = pendingChannelId;
          pendingChannelId = null;
        }

        // 4. se não há canal de texto ativo válido (troca de grupo, ou o canal
        //    foi apagado), escolhe de novo pela mesma regra
        const stillThere =
          activeChannelId !== null && channels.some((c) => c.id === activeChannelId);
        if (!stillThere) {
          const grupo = state.groups.find((g) => g.id === state.activeGroupId);
          activeChannelId = pickDefaultChannel(channels, grupo?.categories);
        }

        // O canal da chamada pode ter sido apagado — mas só dá para saber isso
        // do grupo dela. Se a chamada é de outro grupo, ela fica como está.
        let voice = state.voice;
        let centerView = state.centerView;
        if (
          voice !== null &&
          voice.groupId === groupId &&
          !channels.some((c) => c.id === voice?.channelId && c.kind === 'voice')
        ) {
          voice = null;
          centerView = 'chat';
        }

        const channelChanged = activeChannelId !== state.activeChannelId;
        patch({ channels, channelsLoaded: loaded, activeChannelId, voice, centerView });
        if (channelChanged) watchMessages(activeChannelId);
      },
      groupListenerError(groupId),
    );

    const dono = (): string | null => state.groups.find((g) => g.id === groupId)?.ownerId ?? null;
    stopMembers = subscribeGroupMembers(
      groupId,
      (members, loaded) => {
        membrosCrus = members;
        patch({ members: comInsignias(members, state.cargos, dono()), membersLoaded: loaded });
      },
      groupListenerError(groupId),
    );
    // 0.8.5: cargos — mudou um cargo, a cor/ícone de todo mundo acompanha.
    stopCargos = ouvirCargos(
      groupId,
      (cargos) => {
        patch({ cargos, members: comInsignias(membrosCrus, cargos, dono()) });
        // 1.0: servidor novo, ou de antes do cargo Membro: o carteiro prepara (uma vez).
        if (!membroPedido.has(groupId) && !cargos.some((c) => c.entrada === true)) {
          membroPedido.add(groupId);
          recalcularDepois(groupId);
        }
      },
      groupListenerError(groupId),
    );
    stopComandos = ouvirComandos(groupId, (comandos) => patch({ comandos }), groupListenerError(groupId));

    // Uma assinatura para TODOS os canais de voz do grupo: a coluna mostra a
    // lista sob cada canal ao mesmo tempo, e a checagem de sala cheia precisa
    // do canal antes de eu entrar nele.
    stopVoiceRoster = subscribeVoiceParticipants(
      groupId,
      (participants) => {
        rawVoice = participants;
        refreshVoiceParticipants();
      },
      groupListenerError(groupId),
    );
  }

  const stopGroups = subscribeMyGroups(
    user.uid,
    (groups, loaded) => {
      patch({ groups, groupsLoaded: loaded });

      // Um grupo que saiu da lista já não precisa da marca de acesso perdido.
      for (const id of lostAccess) {
        if (!groups.some((g) => g.id === id)) lostAccess.delete(id);
      }

      /*
       * NÃO decida o grupo ativo com a lista incompleta.
       *
       * `loaded` é falso enquanto há membership esperando confirmação do
       * servidor. Um grupo recém-criado fica invisível nesse intervalo — e sem
       * esta linha o bloco abaixo concluiria "o grupo ativo sumiu" e jogaria a
       * pessoa de volta no grupo anterior. Criar o segundo grupo não levava
       * você para ele.
       */
      if (!loaded) return;

      // O grupo ativo sumiu (fui removido, ou ele foi apagado) — ou ainda não
      // há nenhum selecionado. Cai para o primeiro disponível, ou para nada.
      const available = groups.filter((g) => !lostAccess.has(g.id));
      const activeStillThere =
        state.activeGroupId !== null && available.some((g) => g.id === state.activeGroupId);
      // 0.19.5: depois de recarregar, o grupo em que estava (se ainda existe).
      // 1.0: a lista pode chegar aos pedaços (primeiro o que está guardado no
      // aparelho): se o grupo ainda não veio, espera um pouco por ele e troca
      // quando chegar — desde que a pessoa não tenha ido para outro.
      const queria = ondeEstava.grupo;
      const estava = queria !== undefined && available.some((g) => g.id === queria) ? queria : undefined;
      if (estava !== undefined || Date.now() - criadoEm > 10_000) delete ondeEstava.grupo;
      if (!activeStillThere) {
        grupoAutomatico = estava ?? available[0]?.id ?? null;
        selectGroup(grupoAutomatico);
      } else if (estava !== undefined && estava !== state.activeGroupId && state.activeGroupId === grupoAutomatico) {
        selectGroup(estava);
      }
    },
    onListenerError,
  );

  // Começar na última conversa de PV.
  if (ultima.pv !== undefined) {
    state = { ...state, activeDmUid: ultima.pv };
    watchDmMessages(pairId(user.uid, ultima.pv));
  }

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    focusGroup(groupId, channelId) {
      pendingChannelId = channelId ?? null;
      if (groupId === state.activeGroupId) {
        // Já estou nele: aplica o canal direto, se ele já existe na lista.
        if (channelId !== undefined && state.channels.some((c) => c.id === channelId)) {
          pendingChannelId = null;
          selectChannel(channelId);
        }
        return;
      }
      selectGroup(groupId);
    },

    /** Trocar o canal de texto devolve a coluna do meio ao chat, sem desconectar. */
    loadOlderMessages,

    watchRoomChat(channelId) {
      // Já está assim: nada a fazer (o app chama isto a cada render).
      if (channelId === state.roomChatChannelId) return;
      watchRoomMessages(channelId);
    },

    loadOlderRoomMessages() {
      if (state.roomMessagesLoadingOlder || state.roomMessagesAtStart) return;
      if (state.roomMessagePages >= MAX_MESSAGE_PAGES) return;
      if (state.roomChatChannelId === null) return;
      const pages = state.roomMessagePages + 1;
      patch({ roomMessagesLoadingOlder: true, roomMessagePages: pages });
      watchRoomMessages(state.roomChatChannelId, pages);
    },

    openDm(friendUid) {
      if (friendUid === state.activeDmUid) {
        // 0.9.5: na ligação com essa pessoa, tocar na conversa volta ao chat
        // de texto (a faixa da chamada leva de volta para a ligação).
        if (state.voice?.pv === friendUid && state.centerView === 'voice') patch({ centerView: 'chat' });
        return;
      }
      patch({ activeDmUid: friendUid });
      watchDmMessages(pairId(user.uid, friendUid));
    },

    /*
     * NÃO desliga `stopDmMessages` — só troca de PV para OUTRO PV (ou para o
     * grupo) faz isso, em `openDm`/`dispose`. Voltar para a tela de amigos é
     * navegação, não saída: a mesma regra que já vale para grupo e canal.
     */
    closeDm() {
      patch({ activeDmUid: null });
    },

    abrirTela(tela) {
      patch({ view: 'home', activeDmUid: null, telaDoPrivado: tela });
    },

    loadOlderDmMessages() {
      if (state.dmMessagesLoadingOlder || state.dmMessagesAtStart) return;
      if (state.dmMessagePages >= MAX_MESSAGE_PAGES) return;
      if (state.activeDmUid === null) return;

      const pages = state.dmMessagePages + 1;
      patch({ dmMessagesLoadingOlder: true, dmMessagePages: pages });
      watchDmMessages(pairId(user.uid, state.activeDmUid), pages);
    },

    setView(view) {
      if (state.view === view) return;
      patch({ view });
    },

    mostrarPagina(aberta) {
      if (aberta) patch({ view: 'group', centerView: 'pagina' });
      else if (state.centerView === 'pagina') patch({ centerView: 'chat' });
    },

    setActiveChannel(channelId) {
      patch({ centerView: 'chat' });
      selectChannel(channelId);
    },

    /**
     * Clique num canal de voz.
     *
     * Não mexe no canal de texto: são duas seleções simultâneas. E clicar no
     * canal JÁ conectado não desconecta — só volta para a sala. Desconectar é um
     * ato explícito, pelo botão vermelho ou pela faixa; um clique a mais na
     * lista não pode derrubar uma conversa em andamento.
     */
    async enterVoice(channelId) {
      const groupId = state.activeGroupId;
      if (groupId === null) return null;

      // Já estou neste canal: só volta para a sala.
      if (state.voice?.channelId === channelId) {
        patch({ centerView: 'voice' });
        return null;
      }

      const channel = state.channels.find((c) => c.id === channelId);
      if (channel === undefined || channel.kind !== 'voice') return null;

      /*
       * Duas abas da mesma conta escreveriam no MESMO documento
       * ({channelId}_{uid}) e disputariam o heartbeat, deixando a sinalização
       * ambígua. Perguntar às outras abas acerta o caso que uma checagem por
       * documento erraria: recarregar a página deixa o documento fresco por até
       * 45s, e a aba nova acusaria "outra aba" sem haver outra aba.
       *
       * Limite honesto: enxerga só o mesmo navegador.
       */
      if (await askOtherTabs(channelId)) {
        return 'Você já está conectado neste canal em outra aba.';
      }

      const here = state.voiceParticipants.filter((p) => p.channelId === channelId);
      if (here.length >= VOICE_ROOM_LIMIT && !here.some((p) => p.uid === user.uid)) {
        return `Sala cheia — o limite é ${VOICE_ROOM_LIMIT} pessoas.`;
      }

      // 0.19.5: no modo de teste ninguém pode me ver entrando numa chamada.
      if (emTeste()) return 'No modo de teste não dá para entrar em chamada.';
      // Trocar de canal de voz é sair de um e entrar no outro.
      await stopVoice();

      /*
       * LIMPA A SINALIZAÇÃO VELHA ANTES DE ANUNCIAR PRESENÇA.
       *
       * A ordem aqui é o conserto de uma corrida real: quem já está na sala vê
       * o recém-chegado aparecer no roster e oferta NA HORA. Se a limpeza
       * rodasse depois, essa oferta cairia dentro da janela de exclusão — o
       * recém-chegado apagaria a oferta que acabou de receber e ficaria
       * esperando para sempre, sem áudio e sem vídeo.
       *
       * Fazendo antes, não há o que apagar por engano: eu ainda não existo para
       * ninguém. E o listener, ao subir, entrega os documentos que já estavam
       * lá — atraso não perde nada, só exclusão perde.
       */
      await clearMySignals(channelId, groupId, user.uid).catch((error: unknown) => {
        console.error('Falha ao limpar a sinalização anterior.', error);
      });

      try {
        presence = await joinVoiceChannel(user, groupId, channelId, {
          onDisplaced: () => {
            void stopVoice();
            patch({ voice: null, centerView: 'chat', cameraOn: false, cameraPaused: false });
          },
        });
      } catch (error) {
        console.error('Não foi possível entrar no canal de voz.', error);
        return 'Não foi possível entrar no canal de voz.';
      }

      patch({
        voice: { groupId, channelId, channelName: channel.name },
        centerView: 'voice',
        voiceMuted: false,
        voiceSurdo: false,
        voiceMicDenied: false,
        voiceAudioBlocked: false,
        voiceFailedPeers: [],
        voiceVideoPeers: [],
        voiceReady: false,
        voiceEngineError: null,
      });

      return subirMotor(groupId, channelId);
    },

    disconnectVoice() {
      if (state.voice === null) return;
      if (state.voice.pv !== undefined && pv !== null) {
        void encerrarPv('manual');
        return;
      }
      void stopVoice();
      patch({
        voice: null,
        centerView: state.centerView === 'pagina' ? 'pagina' : 'chat',
        voiceMicDenied: false,
        voiceAudioBlocked: false,
        voiceFailedPeers: [],
        // Sair do canal é o terceiro caminho de parar a transmissão.
        screenSharing: false,
        screenLabel: null,
        screenMaximized: false,
        cameraOn: false,
        cameraPaused: false,
        voiceReady: false,
        voiceEngineError: null,
      });
    },

    /**
     * Volta para a sala. Estando em outro grupo, troca de grupo antes; estando
     * na tela inicial, sai dela — sem isto a faixa clicada de lá ficava presa
     * atrás da tela de amigos, com `centerView` já apontando para a sala que
     * ninguém via.
     */
    openVoiceRoom() {
      const voice = state.voice;
      if (voice === null) return;
      // 0.9.5: a ligação no PV mora no PV daquela pessoa.
      if (voice.pv !== undefined) {
        if (state.activeDmUid !== voice.pv) {
          patch({ activeDmUid: voice.pv });
          watchDmMessages(pairId(user.uid, voice.pv));
        }
        patch({ view: 'home', centerView: 'voice' });
        return;
      }
      if (voice.groupId !== state.activeGroupId) selectGroup(voice.groupId);
      patch({ view: 'group', centerView: 'voice' });
    },

    toggleSurdo() {
      const surdo = !state.voiceSurdo;
      patch({ voiceSurdo: surdo });
      engine?.setSurdo(surdo);
      return surdo;
    },

    toggleMute() {
      const muted = !state.voiceMuted;
      patch({ voiceMuted: muted });
      // Desliga a faixa de áudio DE VERDADE — o ícone sozinho não cala ninguém.
      engine?.setMuted(muted);
      // E publica: é assim que os outros veem.
      void presence?.setMuted(muted).catch((error: unknown) => {
        console.error('Não foi possível publicar o estado do microfone.', error);
      });
    },

    retryVoiceAudio() {
      void engine?.retryAudio().then(() => patch({ voiceAudioBlocked: false }));
    },

    async voiceDiagnostics() {
      return (await engine?.diagnostics()) ?? [];
    },

    async toggleScreenShare(janela) {
      if (engine === null) return null;

      if (engine.isSharing()) {
        await engine.stopScreenShare();
        patch({ screenSharing: false, screenLabel: null, screenMaximized: false });
        await presence?.setSharingScreen(false).catch(() => {});
        return null;
      }

      if (!screenShareSupported()) {
        return 'Este navegador não permite compartilhar tela. Use o Loftchat no computador.';
      }

      // 1.0: até 3 pessoas, 1 tela; 4–5, 2; 6 ou mais, 3 (limiteDeTelas).
      const naSala = state.voiceParticipants.filter((p) => p.channelId === state.voice?.channelId);
      const outras = naSala.filter((p) => p.sharingScreen && p.uid !== user.uid).length;
      const limite = limiteDeTelas(Math.max(naSala.length, 1));
      if (outras >= limite && !possoSempreCompartilhar()) {
        return limite === 1
          ? 'Alguém já está transmitindo neste canal.'
          : `Já tem ${outras} telas sendo transmitidas. Com ${naSala.length} pessoas na chamada, o limite é ${limite}.`;
      }

      if (janela !== undefined && !(await janela.escolherFonte())) return null;

      let capture;
      try {
        capture = await engine.startScreenShare(
          janela?.audioDoPc,
          emAppAndroid() ? capturarTelaDoAndroid : undefined,
        );
      } catch (error) {
        console.error('Não foi possível compartilhar a tela.', error);
        return 'Não foi possível compartilhar a tela.';
      }
      // Fechar o seletor é desistência, não falha: nada de erro na tela.
      if (capture === null) return null;

      comecouATransmitir = Date.now();
      patch({
        screenSharing: true,
        screenLabel: describeSurface(capture.surface, capture.label),
        screenAudioMissing: !capture.hasAudio,
      });
      await presence?.setSharingScreen(true).catch(() => {});
      return null;
    },

    setScreenMaximized(maximized) {
      patch({ screenMaximized: maximized });
    },

    /**
     * O vídeo de quem o ROSTER diz que está transmitindo.
     *
     * Perguntar ao motor "quem tem vídeo" parece mais direto e está ERRADO: com
     * transceiver fixo o `ontrack` de vídeo dispara já na primeira negociação,
     * com faixa ainda sem mídia, então todo par conectado responde que sim. Ver
     * o `ontrack` em lib/voice-engine.ts.
     *
     * A faixa pode chegar depois do documento; quem cobre esse intervalo é
     * `voiceVideoPeers`, que re-renderiza a sala quando ela chega.
     */
    screenVideoElementOf(uid) {
      const sharer = state.voiceParticipants.find(
        (p) => p.channelId === state.voice?.channelId && p.sharingScreen && p.uid === uid && p.uid !== user.uid,
      );
      if (sharer === undefined || engine === null) return null;
      return engine.videoElementOf(sharer.uid);
    },

    localScreenStream: () => engine?.localScreen() ?? null,

    async startCamera(deviceId, frente) {
      if (engine === null || state.voice === null) return 'Entre numa chamada para ligar a câmera.';
      if (!state.cameraOn) {
        // Limite da sala: na malha cada câmera vai para cada pessoa.
        const ligadas = state.voiceParticipants.filter(
          (p) => p.channelId === state.voice?.channelId && p.camera && p.uid !== user.uid,
        ).length;
        if (ligadas >= MAX_CAMERAS) {
          return `Já tem ${MAX_CAMERAS} câmeras ligadas nesta sala. Espere alguém desligar a dele.`;
        }
      }
      try {
        await engine.startCamera(deviceId, frente);
      } catch (error) {
        console.error('Não foi possível ligar a câmera.', error);
        return textoDoErroDaCamera(error);
      }
      patch({ cameraOn: true, cameraPaused: false });
      await presence?.setCamera(true, false).catch(() => {});
      return null;
    },

    async stopCamera() {
      if (engine === null) return;
      await engine.stopCamera();
      patch({ cameraOn: false, cameraPaused: false });
      await presence?.setCamera(false, false).catch(() => {});
    },

    async setCameraPaused(paused) {
      if (engine === null || !state.cameraOn || state.cameraPaused === paused) return;
      await engine.setCameraPaused(paused);
      patch({ cameraPaused: paused });
      await presence?.setCamera(true, paused).catch(() => {});
    },

    async reaplicarFiltroDaCamera() {
      if (engine === null || !state.cameraOn) return;
      await engine.reaplicarFiltro().catch((e: unknown) => console.error('Filtro da câmera.', e));
    },

    cameraElementOf: (uid) => engine?.cameraElementOf(uid) ?? null,
    localCameraStream: () => engine?.localCamera() ?? null,

    async ligarNoPv(friendUid, comCamera) {
      if (state.blockedUids.includes(friendUid)) return 'Não dá para ligar para quem está bloqueado.';
      if (state.voice?.pv === friendUid) {
        patch({ view: 'home', centerView: 'voice' });
        return null;
      }
      let chamada: Chamada;
      try {
        chamada = await ligar(user.uid, friendUid, comCamera);
      } catch (error) {
        console.error('[chamadas] não deu para ligar.', error);
        return 'Não deu para ligar agora. Vocês precisam ser amigos.';
      }
      // Avisa o celular/PC da outra pessoa (com o app fechado também).
      avisarCarteiro('chamada', chamada.par);
      const motivo = await entrarNaVozDoPv(friendUid, comCamera, true);
      if (motivo !== null) {
        void mudarEstado(chamada.par, 'cancelada').catch(() => {});
        return motivo;
      }
      if (pv === null) return null;
      patch({ chamandoPv: { para: friendUid, comCamera } });
      // 30 s tocando sem resposta: chamada perdida.
      pv.timer = window.setTimeout(() => {
        if (pv !== null && pv.atendidaEm === null) void encerrarPv('perdida');
      }, TEMPO_DE_TOQUE_MS);
      pv.pararChamada = ouvirChamada(chamada.par, (c) => {
        if (pv === null || c === null) return;
        if (c.estado === 'atendida' && pv.atendidaEm === null) {
          pv.atendidaEm = Date.now();
          if (pv.timer !== null) window.clearTimeout(pv.timer);
          pv.timer = null;
          patch({ chamandoPv: null });
          // Agora a outra pessoa conta na sala (ver refreshVoiceParticipants).
          refreshVoiceParticipants();
        } else if (c.estado === 'recusada') {
          avisarChamada(`${nomeDe(friendUid)} recusou a ligação.`);
          void encerrarPv('recusada');
        } else if (c.estado === 'encerrada') {
          void encerrarPv('outro-encerrou');
        }
      });
      return null;
    },

    async atenderChamada(comCamera) {
      const c = state.chamadaRecebida;
      if (c === null) return null;
      patch({ chamadaRecebida: null });
      await mudarEstado(c.par, 'atendida').catch(() => {});
      const motivo = await entrarNaVozDoPv(c.de, comCamera, false);
      if (motivo !== null) return motivo;
      if (pv !== null) {
        pv.comCamera = c.comCamera || comCamera;
        pv.pararChamada = ouvirChamada(c.par, (x) => {
          if (x?.estado === 'encerrada') void encerrarPv('outro-encerrou');
        });
      }
      return null;
    },

    recusarChamada() {
      const c = state.chamadaRecebida;
      if (c === null) return;
      patch({ chamadaRecebida: null });
      void mudarEstado(c.par, 'recusada').catch(() => {});
    },

    onAvisoDeChamada(listener) {
      avisosDeChamada.add(listener);
      return () => avisosDeChamada.delete(listener);
    },

    onSpeaking(listener) {
      speakingListeners.add(listener);
      return () => speakingListeners.delete(listener);
    },

    dispose() {
      pararChamadasRecebidas();
      pararUnicas();
      window.clearInterval(relogioDasChamadas);
      stopFriendships();
      for (const parar of ouvindoPerfis.values()) parar();
      ouvindoPerfis.clear();
      window.clearTimeout(avisoDePerfis);
      stopBlocks();
      stopDmThreads();
      stopDmMessages?.();
      stopPinnedDmMessages?.();
      stopGroups();
      stopChannels?.();
      stopMembers?.();
      stopCargos?.();
      stopComandos?.();
      stopMessages?.();
      stopPinnedMessages?.();
      stopRoomMessages?.();
      stopRoomPinned?.();
      stopVoiceRoster?.();
      window.clearInterval(ghostSweep);
      // Sair da conta com uma chamada aberta tem que tirar você da sala dos
      // outros — senão você vira fantasma até os 45s do heartbeat.
      void stopVoice();
      speakingListeners.clear();
      listeners.clear();
    },
  };
}

/** O erro da câmera em português (o navegador diz em inglês e técnico). */
function textoDoErroDaCamera(error: unknown): string {
  const nome = (error as { name?: string } | null)?.name ?? '';
  if (nome === 'NotAllowedError' || nome === 'SecurityError') {
    return 'O Loftchat não tem permissão para usar a câmera. Libere nas configurações do aparelho.';
  }
  if (nome === 'NotFoundError' || nome === 'OverconstrainedError') return 'Nenhuma câmera encontrada.';
  if (nome === 'NotReadableError' || nome === 'AbortError') {
    return 'A câmera está sendo usada por outro programa. Feche ele e tente de novo.';
  }
  return 'Não foi possível ligar a câmera.';
}
