import { cartaoDoPresente } from "../../insignias/presente";
import { cartaoDoPresenteDoCriador, lerPresenteDoCriador } from "../../criador/outros";
import "./message-list.css";
import "./chamada.css";

import { avatarEl, el, iconEl } from "../../../lib/dom";
import { nameColorId } from "../../../lib/person-theme";
import { iconeDoCargo, corDoCargo } from "../../../lib/dom";
import { cameraIcon, downloadIcon, encaminharIcon, phoneIcon } from "../../../lib/icons";
import { baixaSozinho, nivelDeMovimento } from "../../../lib/pref-aparelho";
import { prefMensagens } from "../../../lib/pref-mensagens";
import { anotarBaixado } from "../../../lib/espaco";
import { formatar, temSinal } from "../../../lib/formatacao";
import { previaDoLink } from "../../../lib/previa-link";
import "../../encaminhar/encaminhar.css";
import { duracaoDaLigacao } from "../../../lib/chamadas";
import {
  formatBytes,
  formatDayLabel,
  formatDuration,
  formatTime,
  localDayKey,
} from "../../../lib/format";
import { dadosDoYouTube, idDoYouTube, linkDoYouTube, thumbDoYouTube } from "../../../lib/youtube";
import { abrirVisualizador } from "../../visualizador/visualizador";
import { renderVoz } from "../../voz/voz";
import { buildReplyTo } from "../../../lib/firestore";
import { previaDaCitacao, textoDaCitacao } from "../citacao";
import { montarTranscricao } from "../../voz/transcricao";
import { renderBalaoUnica } from "../../unica/balao";
import { renderReacoes } from "../../reacoes/reacoes";
import { renderArquivo } from "../../arquivo/arquivo";
import { renderEnquete } from "../../enquete/enquete";
import { figurinhaDoAnexo, renderFigurinha } from "../../figurinhas/figurinha";
import type {
  Attachment,
  Member,
  MemberId,
  MessageBase,
  MessageId,
} from "../../../types/models";
import { meMenciona, separarMencoes } from "../../../lib/mencoes";
import type { VistosDaLista } from "../../../lib/vistos";

export interface MessageListProps {
  messages: MessageBase[];
  /** Perfis vindos da coleção `users`, pelo authorId. */
  authors: Map<MemberId, Member>;
  /** Meu uid. Acabaram as duas noções de "eu": esta é a única. */
  currentMemberId: MemberId;
  /** Uma página de histórico está em voo. */
  loadingOlder: boolean;
  /** Não há mais nada antes: é o começo do canal. */
  atStart: boolean;
  /** Parei de paginar pelo TETO, não por ter chegado ao começo. */
  atPageCap: boolean;
  /** Nome do canal, para o "Início de #geral". */
  channelName: string;
  /**
   * Substitui o "Início de #{channelName}" quando fornecido — para o PV
   * (etapa 18), onde "#Fulano" não faz sentido nenhum. Ausente = o padrão
   * de canal, sem mudança para quem já chama isto hoje.
   */
  startLabel?: string;
  /**
   * Estampado em `data-context` de cada balão — é o que o menu de contexto
   * (`context-menus.ts`) usa para decidir QUAL função de permissão chamar.
   * Ausente = `'message'` (grupo, dono pode apagar). PV usa `'dm-message'`
   * (etapa 18): não tem dono, só o autor apaga.
   */
  dataContext?: 'message' | 'dm-message' | 'room-message';
  /** Rolou perto do topo — quem chama decide se busca. */
  onReachTop: () => void;
  /** Clique numa citação cuja original está carregada. */
  onJumpTo: (messageId: MessageId) => void;
  /** Salvar uma edição. Texto vazio já foi filtrado por quem chama. */
  onEdit: (messageId: MessageId, body: string) => void;
  /** Mensagem em edição agora, ou null. */
  editingId: MessageId | null;
  /** Sai do modo de edição sem salvar. */
  onCancelEdit: () => void;
  /**
   * 0.14.5: quem EU bloqueei. No grupo, as mensagens dessas pessoas viram
   * "Mensagem de pessoa bloqueada · Mostrar" (várias seguidas viram uma linha).
   */
  bloqueados?: ReadonlySet<MemberId>;
  /** 1.0: o nome de agora dos cargos (id → nome), para as menções. */
  nomesDosCargos?: ReadonlyMap<string, string>;
  /**
   * 0.20 "Visto": no PV, "Visto às 21:42" debaixo da minha mensagem que a
   * pessoa viu; no grupo, as fotinhas de quem viu debaixo da última que cada
   * um viu (tocar abre "Visto por").
   */
  vistos?: VistosDaLista & {
    pessoas: ReadonlyMap<MemberId, Member>;
    aoTocar?: (mensagem: MessageId, alvo: HTMLElement) => void;
  };
}

/** 0.14.5: as mensagens de bloqueado que a pessoa pediu para ver (valem até fechar o app). */
const reveladas = new Set<MessageId>();

/** A que distância do topo o histórico começa a carregar. */
const LOAD_MORE_MARGIN_PX = 200;

/** Quanto esperar sem uma renderização nova antes de medir overflow. */
const SETTLE_MS = 400;

/**
 * Autor sem doc em `users` — saiu do grupo, ou o perfil ainda não chegou.
 * Fallback discreto em vez de tela quebrada.
 */
function authorOf(authors: Map<MemberId, Member>, authorId: MemberId): Member {
  const known = authors.get(authorId);
  if (known !== undefined) return known;
  return {
    id: authorId,
    displayName: "Usuário",
    initials: "?",
    status: "offline",
  };
}


/** Janela de agrupamento: mensagens seguidas do mesmo autor dentro disso viram um bloco. */
const GROUP_WINDOW_MS = 5 * 60 * 1000;

/**
 * A mensagem abre um dia novo? É o que decide onde entra o separador.
 *
 * A primeira mensagem carregada abre dia por definição — e é assim que o
 * separador do topo sai do mesmo caminho, sem caso especial.
 */
function startsNewDay(
  current: MessageBase,
  previous: MessageBase | undefined,
): boolean {
  if (previous === undefined) return true;
  return localDayKey(current.sentAt) !== localDayKey(previous.sentAt);
}

/**
 * A mensagem continua o bloco da anterior?
 * Mesmo autor e no máximo GROUP_WINDOW_MS de distância da mensagem imediatamente
 * anterior (não do início do bloco — assim uma conversa contínua não é quebrada
 * só porque o bloco já dura mais de cinco minutos).
 *
 * DIA NOVO SEMPRE QUEBRA, mesmo dentro da janela de cinco minutos: um bloco que
 * atravessa a meia-noite ficaria com o separador no meio dele, e a mensagem
 * logo abaixo do separador apareceria sem nome e sem horário — órfã. Como
 * `isBlockEnd` também sai daqui, o balão de bico acerta sozinho nos dois lados.
 */
function continuesBlock(
  current: MessageBase,
  previous: MessageBase | undefined,
): boolean {
  if (previous === undefined) return false;
  if (previous.authorId !== current.authorId) return false;
  if (startsNewDay(current, previous)) return false;
  const gap =
    new Date(current.sentAt).getTime() - new Date(previous.sentAt).getTime();
  return gap >= 0 && gap <= GROUP_WINDOW_MS;
}

/**
 * O topo da lista: carregando, começo do canal, ou o teto de páginas.
 *
 * Os três são exclusivos e SILENCIOSO NÃO É OPÇÃO em nenhum deles. Sem o aviso
 * do teto, a pessoa rolaria até parar e concluiria que chegou ao começo da
 * conversa — quando na verdade o app desistiu para não gastar leitura.
 */
function historyTop(props: MessageListProps): HTMLElement | false {
  if (props.loadingOlder) {
    return el('li', { class: 'messages__top' }, [
      el('span', { class: 'messages__top-note' }, ['Carregando mensagens anteriores…']),
    ]);
  }

  if (props.atStart) {
    return el('li', { class: 'messages__top' }, [
      el('span', { class: 'messages__top-note' }, [
        props.startLabel ?? `Início de #${props.channelName}`,
      ]),
    ]);
  }

  if (props.atPageCap) {
    return el('li', { class: 'messages__top' }, [
      el('span', { class: 'messages__top-note' }, [
        'Para ver mensagens mais antigas, use a busca.',
      ]),
    ]);
  }

  return false;
}

/**
 * A GARANTIA que não depende de rolar — flutua por cima, não empurra nada.
 *
 * Numa janela alta ou com mensagens curtas, a página carregada pode não
 * estourar a área visível — e sem estourar, `scrollTop` nunca sai de zero,
 * nenhum evento de `scroll` dispara, e o histórico mais antigo fica
 * inacessível para sempre. O carregamento automático em `renderMessageList`
 * cobre o caso comum; este botão é o caminho que funciona sempre, com ou sem
 * mouse e sem depender de nenhuma medida de layout.
 *
 * `position: absolute` DE PROPÓSITO — não é um item de `historyTop` como os
 * outros três. Testado como item de lista primeiro, e media: aparecer e
 * sumir do FLUXO a cada `renderOlder`/`atStart` mexe no `offsetTop` de toda
 * mensagem abaixo dele — e isso interferia direto na compensação de rolagem
 * do `swapMessages` (`app.ts`), que mede a posição da mensagem-âncora antes
 * e depois. Numa bateria de dez execuções, aquele teste saltava a âncora em
 * ~1 de cada 2; flutuando por cima (fora do fluxo), o item mais próximo do
 * topo nunca perde nem ganha altura por causa dele, e voltou a ~1 em 10 —
 * a mesma instabilidade de fundo que já existia antes, sem ligação com este
 * botão.
 */
function loadMoreOverlay(props: MessageListProps): HTMLElement | false {
  if (props.loadingOlder || props.atStart || props.atPageCap) return false;

  const botao = el(
    'button',
    { class: 'messages__load-more', type: 'button' },
    ['Carregar mensagens anteriores'],
  );
  botao.addEventListener('click', () => props.onReachTop());
  return botao;
}

/**
 * O que dá para dizer sobre a mensagem citada, sem adivinhar.
 *
 * `carregada`  → está na lista: dá para rolar até ela.
 * `apagada`    → não está, e a janela PROVADAMENTE cobre o tempo dela.
 * `fora-da-janela` → pode existir mais atrás; não vale um laço de leituras
 *                para descobrir, e chutar "apagada" seria mentir.
 *
 * São DUAS as provas de cobertura, e a segunda foi descoberta quebrando:
 *
 *   1. temos mensagens mais ANTIGAS que a citada — a janela passou por ali;
 *   2. o canal inteiro está carregado (`atStart`) — não há mais nada em lugar
 *      nenhum. Sem esta, apagar a mensagem mais antiga de um canal caía em
 *      "fora-da-janela": some a única coisa mais velha que ela, e a regra 1
 *      deixa de valer justamente no caso em que a certeza é maior.
 */
/**
 * Exportada para a lista de FIXADAS (etapa 19) reaproveitar sem duplicar:
 * `PinnedMessage` tem `messageId`/`authorId`/`authorName`/`excerpt`/`sentAt`
 * com os mesmos nomes e tipos de `ReplyTo` (mais campos próprios, que esta
 * função ignora), então a tipagem estrutural aceita passar uma fixada aqui
 * direto, sem cast.
 */
export function citationState(
  reply: NonNullable<MessageBase['replyTo']>,
  messages: MessageBase[],
  atStart: boolean,
): 'carregada' | 'apagada' | 'fora-da-janela' {
  if (messages.some((message) => message.id === reply.messageId)) return 'carregada';
  if (atStart) return 'apagada';
  const oldest = messages[0];
  if (oldest !== undefined && oldest.sentAt <= reply.sentAt) return 'apagada';
  return 'fora-da-janela';
}

/** A citação acima do texto: quem escreveu e o começo do que disse. */
function citation(
  guardada: NonNullable<MessageBase['replyTo']>,
  messages: MessageBase[],
  atStart: boolean,
  onJumpTo: (messageId: MessageId) => void,
): HTMLElement {
  const estado = citationState(guardada, messages, atStart);
  // Resposta antiga (guardou só "Mensagem de voz"): com a original na tela, dá
  // para mostrar a duração, a miniatura e o nome do arquivo.
  const original = messages.find((m) => m.id === guardada.messageId);
  const reply = original !== undefined && original.kind !== 'text' ? buildReplyTo(original, guardada.authorName) : guardada;

  const corpo =
    estado === 'apagada'
      ? el('span', { class: 'quote__gone' }, ['mensagem apagada'])
      : el('span', { class: reply.tipo === 'audio' ? 'quote__text quote__text--inteiro' : 'quote__text' }, [textoDaCitacao(reply)]);

  const linhas: HTMLElement[] = [el('span', { class: 'quote__author' }, [reply.authorName]), corpo];

  // Fora da janela a citação continua LEGÍVEL — é para isso que o texto é
  // copiado dentro da resposta —, só não é clicável.
  if (estado === 'fora-da-janela') {
    linhas.push(
      el('span', { class: 'quote__gone' }, [
        `de ${formatDayLabel(reply.sentAt)} — antiga demais para abrir aqui`,
      ]),
    );
  }

  const previa = estado === 'apagada' ? null : previaDaCitacao(reply);
  if (previa !== null) linhas.splice(0, linhas.length, el('div', { class: 'quote__linhas' }, [...linhas]), previa);
  const classe = previa === null ? 'quote' : 'quote quote--previa';

  if (estado !== 'carregada') return el('div', { class: classe }, linhas);

  const botao = el(
    'button',
    { class: `${classe} quote--jump`, type: 'button', 'data-quote-target': reply.messageId },
    linhas,
  );
  botao.addEventListener('click', () => onJumpTo(reply.messageId));
  return botao;
}

/** Separador de dia: linha fina, rótulo no meio, linha fina. */
function dayDivider(iso: string): HTMLElement {
  return el("li", { class: "messages__day" }, [
    el("span", { class: "messages__day-label" }, [formatDayLabel(iso)]),
  ]);
}

/**
 * Lista de mensagens em balões — a ÚNICA região rolável da tela.
 *
 * Minhas mensagens (authorId === currentMemberId) vão para a direita com fundo
 * de destaque; as dos outros ficam à esquerda em superfície neutra. Não existe
 * flag `isMine` gravada no dado: quem sou eu é contexto de sessão, não do documento.
 */
export function renderMessageList(props: MessageListProps): HTMLElement {
  const { messages, authors, currentMemberId } = props;
  const items = messages.flatMap((message, index) => {
    const isMine = message.authorId === currentMemberId;
    const author = authorOf(authors, message.authorId);

    const previous = index > 0 ? messages[index - 1] : undefined;
    const next = index + 1 < messages.length ? messages[index + 1] : undefined;

    const continued = continuesBlock(message, previous);
    // Última do bloco: só ela leva o canto "de bico", para o bloco ler como um só.
    const isBlockEnd = next === undefined || !continuesBlock(next, message);

    const classes = [
      "message",
      isMine ? "message--mine" : "",
      continued ? "" : "message--start",
      isBlockEnd ? "message--end" : "",
      // Figurinha: pequena e sem balão (0.5.0).
      message.kind === "sticker" ? "message--figurinha" : "",
      // 1.0: o presente (do criador ou especial) já é o balão.
      message.presente !== undefined || message.presenteCriador !== undefined ? "message--presente" : "",
      // 1.0: me chamaram: a mensagem fica amarela.
      !isMine && meMenciona(message.mencoes, currentMemberId, authors.get(currentMemberId)?.cargos ?? []) ? "message--me-chama" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const bubble = el(
      "li",
      {
        class: classes,
        // Ganchos do menu de contexto. O autor vai junto porque quem pode
        // apagar depende dele: o autor, ou (só em grupo) o dono. `dataContext`
        // é o que separa as duas regras — ver o comentário na prop.
        "data-context": props.dataContext ?? "message",
        "data-message-id": message.id,
        "data-author-id": message.authorId,
        // 0.11.0: a barrinha de reações lê daqui (canal = permissão; minhas = o que eu já pus).
        "data-canal": (message as { channelId?: string }).channelId,
        "data-minhas": JSON.stringify(message.reacoes?.[currentMemberId] ?? []),
      },
      [
        // Avatar: na primeira do bloco ele traz as iniciais; nas continuações
        // fica vazio, reservando a largura para o texto não desalinhar. Nas
        // MINHAS ele existe mas fica escondido no jeito padrão (balão à
        // direita) — aparece na lista e no balão à esquerda (Aparência, etapa 5b).
        el(
          "span",
          continued
            ? { class: isMine ? "message__avatar message__avatar--mine" : "message__avatar" }
            : {
                class: isMine ? "message__avatar message__avatar--mine" : "message__avatar",
                "data-profile-uid": message.authorId,
              },
          [continued ? false : avatarEl(author.initials, "sm", "", author.photo, message.authorId)],
        ),

        // D (0.7.5): nome e hora FICAM FORA do balão, em cima dele; o balão
        // leva só o conteúdo (citação, texto/mídia, "editado").
        el("div", { class: "message__corpo" }, [
          // Nome e horário só na primeira mensagem do bloco.
          !continued &&
            el("div", { class: "message__meta" }, [
              corDoCargo(el(
                "span",
                isMine
                  ? { class: "message__author" }
                  : {
                      class: "message__author",
                      "data-profile-uid": message.authorId,
                      role: "button",
                      tabindex: 0,
                      // A cor que a PESSOA escolheu (etapa 2d) — lista
                      // fechada; o CSS pinta com os --nome-* de tokens.css.
                      "data-name-color":
                        nameColorId(author.nameColor) === "padrao" ? undefined : nameColorId(author.nameColor),
                    },
                [author.displayName],
              ), author),
              // 0.8.5: o ícone do cargo mais alto, logo depois do nome.
              iconeDoCargo(author),
              el("time", { class: "message__time", datetime: message.sentAt }, [
                formatTime(message.sentAt),
              ]),
            ]),
          el("div", { class: message.enquete !== undefined && props.editingId !== message.id ? "message__bubble message__bubble--enquete" : "message__bubble" }, [
          // 0.11.0: veio de "Encaminhar".
          message.encaminhada === true &&
            el("span", { class: "message__encaminhada" }, [iconEl(encaminharIcon(13)), "Encaminhada"]),
          // A citação vem ANTES do texto: é o contexto do que se vai ler.
          message.replyTo !== undefined &&
            citation(message.replyTo, messages, props.atStart, props.onJumpTo),
          props.editingId === message.id
            ? editor(message, props)
            : message.enquete !== undefined
              ? renderEnquete(message, {
                  eu: currentMemberId,
                  tipo: props.dataContext === "dm-message" ? "pv" : "grupo",
                  pessoas: authors,
                })
            : message.unica !== undefined
              ? renderBalaoUnica(message, {
                  eu: currentMemberId,
                  tipo: props.dataContext === "dm-message" ? "pv" : "grupo",
                  pessoas: authors,
                })
              : renderContent(message, props.dataContext === "dm-message" ? "pv" : "grupo", (alvo) =>
                  alvo.startsWith("u:") ? authors.get(alvo.slice(2))?.displayName : alvo.startsWith("c:") ? props.nomesDosCargos?.get(alvo.slice(2)) : alvo,
                  { eu: authors.get(currentMemberId), minha: isMine },
                ),
          // Marca de editado, discreta e depois do texto.
          message.editedAt !== undefined &&
            props.editingId !== message.id &&
            el("span", { class: "message__edited", title: `Editada às ${formatTime(message.editedAt)}` }, [
              "editado",
            ]),
          ]),
          // 0.11.0: as reações, embaixo do balão.
          renderReacoes(message, {
            eu: currentMemberId,
            tipo: props.dataContext === "dm-message" ? "pv" : "grupo",
            pessoas: authors,
          }),
        ]),
      ],
    );

    // 0.14.5: mensagem de quem eu bloqueei (no grupo) — escondida atrás de uma linha.
    const escondida = (m: MessageBase | undefined): boolean =>
      m !== undefined && props.bloqueados?.has(m.authorId) === true && m.authorId !== currentMemberId && !reveladas.has(m.id);
    const extras: HTMLElement[] = [];
    if (escondida(message)) {
      bubble.hidden = true;
      // O trecho: começa na primeira escondida de uma sequência (o dia novo também quebra).
      const novoDia = startsNewDay(message, previous);
      const inicio = novoDia || !escondida(previous) ? message.id : null;
      let grupoId = inicio;
      if (grupoId === null) {
        for (let i = index - 1; i >= 0; i--) {
          const m = messages[i]!;
          const anterior = i > 0 ? messages[i - 1] : undefined;
          if (startsNewDay(m, anterior) || !escondida(anterior)) {
            grupoId = m.id;
            break;
          }
        }
      }
      bubble.dataset["bloqueio"] = grupoId ?? message.id;
      if (inicio !== null) {
        let quantas = 0;
        for (let i = index; i < messages.length; i++) {
          const m = messages[i]!;
          if (i > index && (startsNewDay(m, messages[i - 1]) || !escondida(m))) break;
          if (escondida(m)) quantas++;
        }
        const mostrar = el("button", { class: "message-bloqueada__mostrar", type: "button" }, ["Mostrar"]);
        const linha = el("li", { class: "message-bloqueada" }, [
          el("span", {}, [quantas === 1 ? "Mensagem de pessoa bloqueada" : `${quantas} mensagens de pessoa bloqueada`]),
          el("span", { "aria-hidden": "true" }, ["·"]),
          mostrar,
        ]);
        mostrar.addEventListener("click", () => {
          const lista = linha.parentElement;
          for (const li of lista?.querySelectorAll<HTMLElement>(`[data-bloqueio="${message.id}"]`) ?? []) {
            li.hidden = false;
            const id = li.dataset["messageId"];
            if (id !== undefined) reveladas.add(id as MessageId);
          }
          linha.remove();
        });
        extras.push(linha);
      }
    }

    const linhaDoVisto = vistoDaMensagem(message.id, props);
    if (linhaDoVisto !== null) {
      bubble.classList.add("message--com-visto");
      bubble.append(linhaDoVisto);
    }

    // O separador entra ANTES da mensagem que abre o dia.
    return startsNewDay(message, previous)
      ? [dayDivider(message.sentAt), ...extras, bubble]
      : [...extras, bubble];
  });

  const topo = historyTop(props);
  const carregarMais = loadMoreOverlay(props);

  const lista = el(
    "ul",
    { class: "messages column-scroll scroll-area", "aria-label": "Mensagens" },
    [
      ...(topo === false ? items : [topo, ...items]),
      // Flutua por cima (position: absolute) — não é um item da lista como
      // os outros. Ver o comentário em `loadMoreOverlay`.
      carregarMais,
    ],
  );

  /*
   * O gatilho do histórico.
   *
   * A trava de verdade é no store (`loadOlderMessages` sai cedo se já há uma em
   * voo, se chegou ao começo ou se bateu no teto). Aqui só evitamos chamar a
   * cada pixel: sem `atStart`/`atPageCap` no caminho, rolar até o topo depois
   * do fim do histórico chamaria sem parar.
   *
   * `isConnected` PRIMEIRO — medido, não suposto. `swapMessages` troca este nó
   * inteiro a cada entrega nova do listener (uma mensagem chegando já basta).
   * O nó ANTIGO, já fora do documento, pode receber um evento de scroll
   * enfileirado antes da troca — e um elemento desconectado relata
   * `scrollTop/scrollHeight/clientHeight` todos zero. Como `0 <= 200`, isso
   * satisfazia "cheguei ao topo" sem ninguém ter rolado nada, carregando uma
   * página a mais do histórico por conta própria. Medido com uma sonda:
   * dezenas desses eventos fantasma aparecem só de mensagens chegando, e nem
   * precisa ser muitas de uma vez — uma mensagem nova num canal aberto já
   * basta, então isso também atinge quem só está conversando normalmente.
   */
  lista.addEventListener("scroll", () => {
    if (!lista.isConnected) return;
    if (props.loadingOlder || props.atStart || props.atPageCap) return;
    if (lista.scrollTop <= LOAD_MORE_MARGIN_PX) props.onReachTop();
  });

  /*
   * SE A PÁGINA NÃO ESTOURA A ÁREA VISÍVEL, NÃO HÁ COMO ROLAR — e sem rolar,
   * o listener acima nunca dispara. Numa janela alta ou com mensagens
   * curtas, a pessoa ficava presa na primeira página para sempre, mesmo
   * havendo histórico de verdade logo ali: sem overflow, `scrollTop` nunca
   * sai de zero e nenhum evento de `scroll` acontece.
   *
   * Reproduzido com números: janela de 2600px, 55 mensagens curtas — as 50
   * primeiras cabem inteiras (`scrollHeight === clientHeight`), e nem
   * `scrollTop = 0` nem a roda do mouse mudam a contagem.
   *
   * ESPERA O CANAL SE ASSENTAR antes de medir — de propósito, não é
   * `requestAnimationFrame`. Um canal costuma chegar aos pedaços (cache,
   * depois servidor; ou, em teste, mensagem por mensagem escrita por REST
   * com o listener já ativo), e cada pedaço passa por aqui de novo. Medir a
   * cada quadro pega o meio do caminho — poucas mensagens ainda, óbvio que
   * "não estoura" — e adianta página que o crescimento normal preencheria
   * sozinho, sem pedir. O temporizador reagenda a cada render; como o nó
   * antigo já não está mais no documento quando o dele dispara
   * (`isConnected` cobre isso), só o ÚLTIMO render — o que ficou de pé por
   * `SETTLE_MS` sem ser substituído — chega a medir de verdade.
   *
   * SÓ AGENDA quando `atStart`/`atPageCap`/`loadingOlder` já dizem, NA HORA
   * deste render, que não há nada a fazer — nesses três casos o temporizador
   * ia disparar e sair sem medir de qualquer jeito. Não agendar é o que
   * importa: um canal enchendo aos pedaços (`seedHistory` num teste, ou o
   * cache-depois-servidor do Firestore) passa pela MAIORIA dos seus renders
   * com `atStart=true` (menos mensagens do que o limite, até a página
   * encher) — agendar um temporizador cancelado a cada um deles ainda soma
   * trabalho no laço de eventos, e foi o bastante para mudar o resultado de
   * uma corrida preexistente entre o `seedHistory` de outro teste e o
   * listener alcançando: a posição da âncora chegou a saltar 45px numa
   * fração das execuções. Cortar o agendamento nesses casos devolve o
   * comportamento de antes.
   */
  if (!props.loadingOlder && !props.atStart && !props.atPageCap) {
    window.setTimeout(() => {
      if (!lista.isConnected) return;
      if (props.loadingOlder || props.atStart || props.atPageCap) return;
      if (lista.scrollHeight <= lista.clientHeight) props.onReachTop();
    }, SETTLE_MS);
  }

  return lista;
}

/**
 * Edição NO LUGAR, dentro do próprio balão.
 *
 * Enter salva, Escape cancela, e texto vazio CANCELA em vez de apagar: apagar
 * tem caminho próprio no menu, e um Enter distraído não pode virar exclusão.
 */
/** 28/11: o texto da edição em andamento (sobrevive ao redesenho da lista). */
let rascunhoDaEdicao: { id: string; texto: string; cursor: number } | null = null;

function editor(message: MessageBase, props: MessageListProps): HTMLElement {
  /*
   * 0.17.5 EDITAR NO JEITO DO WHATSAPP (ideia do Arthur: "está difícil de ver
   * e editar"): um cartão claro no lugar do balão — "Editando mensagem", o
   * texto antigo embaixo, a caixa que cresce com o texto e os botões Cancelar
   * e Salvar (Enter salva, Esc cancela, como antes).
   */
  const campo = el("textarea", {
    class: "message__editor",
    rows: "1",
    "aria-label": "Editar mensagem",
  }) as HTMLTextAreaElement;
  // 28/11: a lista é redesenhada quando chega mensagem nova — o que já foi
  // digitado na edição (e onde estava o cursor) volta junto.
  const guardado = rascunhoDaEdicao?.id === message.id ? rascunhoDaEdicao : null;
  campo.value = guardado?.texto ?? message.body;
  campo.addEventListener("input", () => {
    rascunhoDaEdicao = { id: message.id, texto: campo.value, cursor: campo.selectionStart ?? campo.value.length };
  });
  campo.addEventListener("keyup", () => {
    if (rascunhoDaEdicao?.id === message.id) rascunhoDaEdicao.cursor = campo.selectionStart ?? campo.value.length;
  });

  const crescer = (): void => {
    campo.style.height = "auto";
    campo.style.height = `${Math.min(220, campo.scrollHeight)}px`;
  };
  campo.addEventListener("input", crescer);

  const salvar = (): void => {
    rascunhoDaEdicao = null;
    const texto = campo.value.trim();
    if (texto === "" || texto === message.body) {
      props.onCancelEdit();
      return;
    }
    props.onEdit(message.id, texto);
  };

  campo.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      salvar();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      rascunhoDaEdicao = null;
      props.onCancelEdit();
    }
  });

  const cancelar = el("button", { class: "message__editor-cancelar", type: "button" }, ["Cancelar"]);
  cancelar.addEventListener("click", () => {
    rascunhoDaEdicao = null;
    props.onCancelEdit();
  });
  const salvarBtn = el("button", { class: "message__editor-salvar", type: "button" }, ["Salvar"]);
  salvarBtn.addEventListener("click", salvar);

  const cartao = el("div", { class: "message__editando" }, [
    el("div", { class: "message__editando-topo" }, [
      el("span", { class: "message__editando-titulo" }, ["✏️ Editando mensagem"]),
      el("small", {}, ["Enter salva · Esc cancela"]),
    ]),
    el("p", { class: "message__editando-antes" }, [message.body]),
    campo,
    el("div", { class: "message__editando-acoes" }, [cancelar, salvarBtn]),
  ]);

  /*
   * O foco vai para o fim do texto, e não para o começo: quem edita quase sempre
   * quer continuar escrevendo ou corrigir o final.
   *
   * Num microtask porque o elemento ainda não está no documento — `focus()` num
   * nó solto não faz nada. 0.17.5: e o cartão aparece inteiro na tela.
   */
  queueMicrotask(() => {
    crescer();
    campo.focus();
    const pos = guardado?.cursor ?? campo.value.length;
    campo.setSelectionRange(pos, pos);
    cartao.scrollIntoView({ block: "nearest" });
  });

  return cartao;
}

/**
 * O texto da mensagem com os endereços (http/https) viram link clicável
 * (revisão 23/11/2026). Só `http(s)://` vira link — nada de `javascript:` — e
 * o texto entra como texto, nunca como HTML. Abre fora: no programa e no app,
 * no navegador do sistema; no site, em outra aba.
 */
const ENDERECO = /\bhttps?:\/\/[^\s<>"']+/g;

/** 1.0: as menções destacadas, com o nome de agora (quem saiu fica com o nome escrito). */
type NomeDaMencao = (alvo: string) => string | undefined;

function textoDaMensagem(message: MessageBase, nomeDe: NomeDaMencao): (string | HTMLElement)[] {
  const folha = (t: string): (string | HTMLElement)[] =>
    separarMencoes(t, message.mencoes).flatMap((p) => {
      if (typeof p === "string") return textoComLinks(p);
      const pessoa = p.alvo.startsWith("u:") ? p.alvo.slice(2) : undefined;
      const nome = nomeDe(p.alvo);
      // Na pessoa, o clique abre o perfil (o mesmo gancho do nome e da foto).
      return [el("span", { class: "mencao", ...(pessoa === undefined || nome === undefined ? {} : { "data-profile-uid": pessoa }) }, [nome === undefined ? p.trecho : `@${nome}`])];
    });
  // 1.0: negrito, itálico, código... (lib/formatacao.ts).
  if (!temSinal(message.body)) return folha(message.body);
  return formatar(message.body, folha, (url) => el("a", { class: "message__link", href: url, target: "_blank", rel: "noopener noreferrer" }, [url]));
}

/** 1.0: só emoji (até 3) e emoji grande escolhido → o texto fica grande. */
const SO_EMOJI = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*|\p{Regional_Indicator}{2}|\s)+$/u;
function soEmoji(texto: string): boolean {
  const t = texto.trim();
  if (t === "" || !SO_EMOJI.test(t)) return false;
  return [...new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(t.replace(/\s+/g, ""))].length <= 3;
}
function classeDoTexto(body: string): string {
  return prefMensagens().emojiSozinho === "grande" && soEmoji(body) ? "message__text message__text--emoji" : "message__text";
}

function textoComLinks(texto: string): (string | HTMLElement)[] {
  const pedacos: (string | HTMLElement)[] = [];
  let desde = 0;
  for (const achado of texto.matchAll(ENDERECO)) {
    let url = achado[0];
    // Pontuação no fim ("veja https://x.com.") fica fora do link.
    while (/[.,;:!?)\]]$/.test(url)) url = url.slice(0, -1);
    const inicio = achado.index;
    if (inicio > desde) pedacos.push(texto.slice(desde, inicio));
    pedacos.push(
      el("a", { class: "message__link", href: url, target: "_blank", rel: "noopener noreferrer" }, [url]),
    );
    desde = inicio + url.length;
  }
  if (desde < texto.length) pedacos.push(texto.slice(desde));
  return pedacos;
}

/**
 * O cartão do YouTube (0.5.0): thumb, título e canal; clicar abre o vídeo
 * fora do Loftchat. O título chega depois, sem segurar a lista.
 */
/** O primeiro endereço da mensagem (fora de código). */
function primeiroLink(body: string): string | null {
  const semCodigo = body.replace(/```[\s\S]*?```|`[^`\n]+`/g, " ");
  const achado = /\bhttps?:\/\/[^\s<>"'|*~]+/.exec(semCodigo);
  if (achado === null) return null;
  let url = achado[0];
  while (/[.,;:!?)\]_]$/.test(url)) url = url.slice(0, -1);
  return url;
}

/** 1.0: a prévia de um link qualquer (só aparece se o site tiver título). */
function cartaoDoLink(url: string, jeito: "grande" | "pequena"): HTMLElement {
  const cartao = el("a", { class: `link-previa link-previa--${jeito}`, href: url, target: "_blank", rel: "noopener noreferrer" });
  cartao.hidden = true;
  void previaDoLink(url).then((p) => {
    if (p === null) return;
    const imagem = p.imagem === "" ? false : el("img", { class: "link-previa__img", src: p.imagem, alt: "", loading: "lazy", referrerpolicy: "no-referrer" });
    if (imagem !== false) imagem.addEventListener("error", () => imagem.remove());
    cartao.replaceChildren(
      ...[
        imagem,
        el("span", { class: "link-previa__texto" }, [
          el("small", {}, [p.site]),
          el("b", {}, [p.titulo]),
          p.descricao === "" ? false : el("small", { class: "link-previa__desc" }, [p.descricao]),
        ]),
      ].filter((x): x is HTMLElement => x !== false),
    );
    cartao.hidden = false;
  });
  return cartao;
}

function cartaoDoYouTube(id: string, jeito: "grande" | "pequena" = "grande"): HTMLElement {
  const titulo = el("span", { class: "youtube__titulo" }, ["Vídeo do YouTube"]);
  const canal = el("span", { class: "youtube__canal" });
  void dadosDoYouTube(id).then((dados) => {
    if (dados === null) return;
    titulo.textContent = dados.titulo;
    canal.textContent = dados.canal;
  });
  return el(
    "a",
    { class: `youtube${jeito === "pequena" ? " youtube--pequena" : ""}`, href: linkDoYouTube(id), target: "_blank", rel: "noopener noreferrer", "data-youtube": id },
    [
      el("img", { class: "youtube__thumb", src: thumbDoYouTube(id), alt: "", loading: "lazy" }),
      el("span", { class: "youtube__texto" }, [el("span", { class: "youtube__fonte" }, ["YouTube"]), titulo, canal]),
    ],
  );
}

/** Um balão por `kind`. O alinhamento e a cor vêm do balão base, então uma imagem
 *  minha também sai à direita com fundo de destaque. */
function renderContent(
  message: MessageBase,
  tipo: "pv" | "grupo" = "grupo",
  nomeDe: NomeDaMencao = () => undefined,
  quem: { eu?: Member | undefined; minha?: boolean } = {},
): HTMLElement {
  // 0.12.5: o presente (insígnia especial) no privado.
  if (message.presente !== undefined) return cartaoDoPresente(message.presente, message.id);
  // 1.0: o presente do criador (Loft Coins, cosmético ou insígnia).
  const pc = message.presenteCriador === undefined ? null : lerPresenteDoCriador(message.presenteCriador);
  if (pc !== null && message.presenteCriador !== undefined) {
    const eu = quem.eu;
    return cartaoDoPresenteDoCriador(
      pc,
      message.presenteCriador.bilhete,
      message.presenteCriador.aberto,
      { uid: eu?.id ?? "", initials: eu?.initials ?? "?", photo: eu?.photo, displayName: eu?.displayName ?? "" },
      message.id,
      quem.minha === true,
    );
  }
  // 0.9.5: registro de ligação no PV.
  if (message.chamada !== undefined) {
    const c = message.chamada;
    const titulo = c.perdida ? "Chamada perdida" : "Ligação";
    const detalhe = c.perdida
      ? c.comCamera ? "com câmera" : "de voz"
      : [c.duracaoMs === undefined ? "" : duracaoDaLigacao(c.duracaoMs), c.comCamera ? "com câmera" : ""].filter((t) => t !== "").join(" · ");
    return el("div", { class: `message__chamada${c.perdida ? " is-perdida" : ""}` }, [
      el("span", { class: "message__chamada-icone", "aria-hidden": "true" }, [iconEl(c.comCamera ? cameraIcon(18) : phoneIcon(18))]),
      el("span", { class: "message__chamada-texto" }, [el("b", {}, [titulo]), detalhe !== "" ? el("small", {}, [detalhe]) : null]),
    ]);
  }
  // 0.8.5: resultado de comando ("usou /dado" + cartão) e spoiler.
  if (message.comando !== undefined && message.kind === "text") {
    const nome = message.comando.nome;
    const texto = el("p", { class: `message__text${nome === "me" ? " message__text--acao" : ""}` }, textoDaMensagem(message, nomeDe));
    // /me: só a ação em itálico, sem o "usou".
    if (nome === "me") return el("div", { class: "message__content" }, [texto]);
    return el("div", { class: "message__content message__comando" }, [
      el("span", { class: "message__comando-uso" }, ["usou ", el("b", {}, [`/${nome}`])]),
      nome === "me" || nome === "shrug" ? texto : el("div", { class: "message__comando-cartao" }, [texto]),
    ]);
  }
  if (message.spoiler === true && message.kind === "text") {
    const texto = el("p", { class: "message__text message__spoiler", role: "button", tabindex: 0, title: "Spoiler: toque para ver" }, textoDaMensagem(message, nomeDe));
    const abrir = (): void => texto.classList.add("is-aberto");
    texto.addEventListener("click", abrir);
    texto.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") abrir();
    });
    return texto;
  }
  switch (message.kind) {
    case "text": {
      const texto = el("p", { class: classeDoTexto(message.body) }, textoDaMensagem(message, nomeDe));
      // 1.0 (Mensagens → Links): prévia grande, pequena ou só o link.
      const jeito = prefMensagens().links;
      if (jeito === "link") return texto;
      const video = idDoYouTube(message.body);
      if (video !== null) return el("div", { class: "message__content" }, [texto, cartaoDoYouTube(video, jeito)]);
      const link = primeiroLink(message.body);
      return link === null ? texto : el("div", { class: "message__content" }, [texto, cartaoDoLink(link, jeito)]);
    }

    case "image":
    case "gif":
    case "video":
    case "sticker":
      return el("div", { class: "message__content" }, [
        message.attachment && renderMidia(message.kind, message.attachment, message.id),
        message.body !== "" &&
          el("p", { class: classeDoTexto(message.body) }, textoDaMensagem(message, nomeDe)),
      ]);

    case "file":
      return el("div", { class: "message__content" }, [
        // 0.11.0: o cartão novo (etiqueta do tipo, nome, tamanho, baixar).
        message.attachment && renderArquivo(message.attachment),
        message.body !== "" &&
          el("p", { class: classeDoTexto(message.body) }, textoDaMensagem(message, nomeDe)),
      ]);

    case "audio": {
      // 0.10.5: o botão de transcrever vai dentro do balão; o texto, embaixo.
      const voz = message.attachment && renderVoz(message.attachment);
      return el("div", { class: "message__content" }, [
        voz,
        voz ? montarTranscricao(voz, message, tipo) : false,
        message.body !== "" &&
          el("p", { class: classeDoTexto(message.body) }, textoDaMensagem(message, nomeDe)),
      ]);
    }
  }
}

/**
 * IMAGEM, GIF, VÍDEO E FIGURINHA (0.5.0). O arquivo mora no R2 pelo carteiro
 * e some depois de 60 dias (figurinha não): quando ele não vem mais, o lugar
 * dele vira "Este arquivo expirou".
 */
function renderMidia(kind: "image" | "gif" | "video" | "sticker", anexo: Attachment, chave?: string): HTMLElement {
  const proporcao =
    anexo.largura !== undefined && anexo.altura !== undefined && anexo.altura > 0
      ? `${anexo.largura} / ${anexo.altura}`
      : undefined;
  const expirou = (no: HTMLElement): void => {
    const nomes = { image: "Esta imagem", gif: "Este GIF", video: "Este vídeo", sticker: "Esta figurinha" };
    no.replaceWith(el("div", { class: "midia-expirou" }, [`⏳ ${nomes[kind]} expirou (os arquivos ficam 60 dias).`]));
  };

  if (kind === "sticker") {
    // 0.19.0: imagem, vídeo ou com áudio (components/figurinhas/figurinha.ts).
    const fig = renderFigurinha(figurinhaDoAnexo(anexo), chave === undefined ? {} : { chave });
    if (fig instanceof HTMLImageElement) fig.addEventListener("error", () => expirou(fig));
    return fig;
  }

  const caixa = el("figure", { class: `midia midia--${kind}`, "data-url": anexo.url, "data-mime": anexo.mimeType });
  if (proporcao !== undefined) caixa.style.aspectRatio = proporcao;
  const tipo = kind === "video" ? "video" : "foto";
  const anotar = (): void => anotarBaixado(anexo.url, tipo, anexo.sizeBytes);
  // 1.0 (Desempenho → Baixar fotos/vídeos, Mensagens → Vídeos e GIFs).
  const liberada = midiasLiberadas.has(anexo.url) || baixaSozinho(tipo);
  const jeito = nivelDeMovimento() === "nada" ? "clique" : prefMensagens().videos === "mouse" && !podePairar() ? "clique" : prefMensagens().videos;

  if (kind === "video") {
    const capa = anexo.capaUrl === undefined ? false : el("img", { class: "midia__capa", src: anexo.capaUrl, alt: "", loading: "lazy" });
    const rotulo = [anexo.durationMs === undefined ? "" : formatDuration(anexo.durationMs), formatBytes(anexo.sizeBytes)]
      .filter((x) => x !== "")
      .join(" · ");
    const play = el("button", { class: "midia__play", type: "button", title: "Assistir" }, [
      el("span", { class: "sr-only" }, ["Assistir o vídeo"]),
    ]);
    const assistir = (): void => {
      midiasLiberadas.add(anexo.url);
      const video = el("video", { class: "midia__video", src: anexo.url, controls: "", autoplay: "", playsinline: "" });
      video.addEventListener("error", () => expirou(caixa));
      video.addEventListener("loadeddata", anotar, { once: true });
      caixa.replaceChildren(video);
    };
    if (capa !== false) capa.addEventListener("error", () => capa.remove());
    if (!liberada || jeito === "clique") {
      caixa.append(...[capa, play, el("span", { class: "midia__rotulo" }, [rotulo])].filter((x): x is HTMLElement => x !== false));
      // Só carrega o vídeo quando a pessoa toca.
      play.addEventListener("click", assistir);
      return caixa;
    }
    // Tocam sozinhos (mudos, em repetição, só quando aparecem) ou com o mouse em cima.
    const previa = el("video", { class: "midia__video", src: anexo.url, muted: "", loop: "", playsinline: "", preload: jeito === "mouse" ? "metadata" : "auto", ...(anexo.capaUrl === undefined ? {} : { poster: anexo.capaUrl }) });
    previa.muted = true;
    previa.addEventListener("error", () => expirou(caixa));
    previa.addEventListener("loadeddata", anotar, { once: true });
    caixa.classList.add("midia--previa");
    caixa.append(previa, play, el("span", { class: "midia__rotulo" }, [rotulo]));
    play.addEventListener("click", assistir);
    if (jeito === "mouse") {
      caixa.addEventListener("mouseenter", () => void previa.play().catch(() => {}));
      caixa.addEventListener("mouseleave", () => previa.pause());
    } else tocarQuandoAparece(previa);
    return caixa;
  }

  const mostrarImagem = (): void => {
    const img = el("img", { src: anexo.url, alt: anexo.fileName, loading: "lazy", decoding: "async" });
    img.addEventListener("error", () => expirou(caixa));
    img.addEventListener("load", anotar, { once: true });
    caixa.replaceChildren(img);
    if (kind === "gif") {
      caixa.append(el("span", { class: "midia__gif" }, ["GIF"]));
      if (jeito !== "sozinhos") gifParado(caixa, img, jeito);
    }
  };
  if (!liberada) {
    // Espera o toque: o tamanho e o botão de baixar no lugar da foto.
    const baixar = el("button", { class: "midia__baixar", type: "button" }, [
      iconEl(downloadIcon(22)),
      el("span", {}, [anexo.sizeBytes > 0 ? formatBytes(anexo.sizeBytes) : "Baixar"]),
    ]);
    baixar.setAttribute("aria-label", kind === "gif" ? "Baixar o GIF" : "Baixar a foto");
    baixar.addEventListener("click", (e) => {
      e.stopPropagation();
      midiasLiberadas.add(anexo.url);
      caixa.classList.remove("midia--espera");
      mostrarImagem();
    });
    caixa.classList.add("midia--espera");
    caixa.append(baixar);
  } else mostrarImagem();
  if (kind !== "gif") {
    caixa.classList.add("midia--abre");
    caixa.addEventListener("click", () => {
      if (!caixa.classList.contains("midia--espera")) abrirVisualizador(anexo.url, anexo.fileName);
    });
  }
  return caixa;
}

/** 1.0: mídias que a pessoa mandou baixar/tocar (a lista redesenha, a escolha fica). */
const midiasLiberadas = new Set<string>();

/** Tem mouse de verdade (no celular "com o mouse em cima" vira "ao tocar")? */
const podePairar = (): boolean => window.matchMedia("(hover: hover)").matches;

/** O vídeo mudo toca só enquanto está na tela (não gasta fora dela). */
let observadorDeVideo: IntersectionObserver | null = null;
function tocarQuandoAparece(video: HTMLVideoElement): void {
  observadorDeVideo ??= new IntersectionObserver((itens) => {
    for (const i of itens) {
      const v = i.target as HTMLVideoElement;
      if (i.isIntersecting) void v.play().catch(() => {});
      else v.pause();
    }
  });
  observadorDeVideo.observe(video);
}

/**
 * GIF parado (com o mouse em cima / ao clicar): o primeiro quadro desenhado
 * num canvas por cima; ele some enquanto toca.
 */
function gifParado(caixa: HTMLElement, img: HTMLImageElement, jeito: "mouse" | "clique"): void {
  const quadro = el("canvas", { class: "midia__quadro", "aria-hidden": "true" });
  const desenhar = (): void => {
    quadro.width = img.naturalWidth;
    quadro.height = img.naturalHeight;
    quadro.getContext("2d")?.drawImage(img, 0, 0);
    caixa.classList.add("midia--parada");
  };
  if (img.complete && img.naturalWidth > 0) desenhar();
  else img.addEventListener("load", desenhar, { once: true });
  caixa.append(quadro);
  if (jeito === "mouse") {
    caixa.addEventListener("mouseenter", () => caixa.classList.remove("midia--parada"));
    caixa.addEventListener("mouseleave", () => caixa.classList.add("midia--parada"));
  } else {
    caixa.classList.add("midia--abre");
    caixa.addEventListener("click", () => caixa.classList.toggle("midia--parada"));
  }
}



/** 0.20: a linha do "Visto" (PV) ou das fotinhas de quem viu (grupo), dentro da mensagem. */
function vistoDaMensagem(id: MessageId, props: MessageListProps): HTMLElement | null {
  const v = props.vistos;
  if (v === undefined) return null;
  if (v.pv !== null && v.pv.mensagem === id) {
    return el("div", { class: "message__visto" }, [el("span", { class: "message__visto-texto" }, [v.pv.texto])]);
  }
  const quem = v.porMensagem.get(id);
  if (quem === undefined || quem.length === 0) return null;
  const MAX = 5;
  const nomes = quem.map((u) => v.pessoas.get(u)?.displayName ?? "Alguém");
  const rotulo = `Visto por ${nomes.join(", ")}`;
  const rostos = el(
    v.aoTocar === undefined ? "span" : "button",
    { class: "message__vistos", ...(v.aoTocar === undefined ? {} : { type: "button" }), title: rotulo, "aria-label": rotulo },
    [
      ...quem.slice(0, MAX).map((u) => {
        const p = v.pessoas.get(u);
        return avatarEl(p?.initials ?? "?", "xs", "message__visto-rosto", p?.photo, u);
      }),
      quem.length > MAX && el("span", { class: "message__vistos-mais" }, [`+${quem.length - MAX}`]),
    ],
  );
  if (v.aoTocar !== undefined) {
    const tocar = v.aoTocar;
    rostos.addEventListener("click", (e) => {
      e.stopPropagation();
      tocar(id, rostos);
    });
  }
  return el("div", { class: "message__visto" }, [rostos]);
}
