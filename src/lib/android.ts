import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';

import { conferirTransmissaoDoAndroid } from './android-tela';

/**
 * O APP ANDROID (etapa 10a, Capacitor). Só faz algo dentro do app; no site e
 * no programa não liga nada.
 *
 * O botão VOLTAR do Android segue a ordem que a pessoa espera:
 *   0. vendo uma transmissão em tela cheia → sai da tela cheia;
 *   1. uma janela aberta (Configurações, confirmação…) → fecha ela, pelo
 *      mesmo caminho do Esc (o evento `cancel` do <dialog>);
 *   2. senão, volta no histórico — é assim que as gavetas fecham (elas
 *      empilham um estado no histórico ao abrir) e que se sai de uma rota;
 *   3. senão, minimiza o app (nunca fecha: a chamada continua).
 */
/** Rodando dentro do app Android? */
export function emAppAndroid(): boolean {
  return Capacitor.isNativePlatform();
}

export function ligarAndroid(): void {
  if (!Capacitor.isNativePlatform()) return;
  document.documentElement.classList.add('app-android');
  conferirTransmissaoDoAndroid();
  lerCelular();
  /*
   * A BARRA DE CIMA DO SISTEMA: o app pede para escondê-la (MainActivity).
   * Se o celular obedeceu, o Loftchat vai até a borda de cima, sem folga
   * nenhuma (pedido do Leo); se não, os botões ficam abaixo da barra, como
   * antes. Quem sabe é o `PluginDaTela.java`.
   */
  const marcar = (): void => document.documentElement.classList.add('barra-escondida');
  void tela.addListener('escondida', marcar);
  // 0.20: a pessoa escolheu a barra à mostra: os botões descem a altura dela.
  void tela.addListener('mostrada', () => document.documentElement.classList.remove('barra-escondida'));
  void tela.estado().then(({ escondida, querEsconder }) => {
    if (escondida) marcar();
    if (typeof querEsconder === 'boolean') escolhaDaBarra = querEsconder;
  });

  void App.addListener('backButton', ({ canGoBack }) => {
    // Vendo uma transmissão em tela cheia: VOLTAR sai da tela cheia.
    const sairDaTelaCheia = document.querySelector<HTMLButtonElement>('.room.is-maximized .room__maximize');
    if (sairDaTelaCheia !== null) {
      sairDaTelaCheia.click();
      return;
    }
    // Gravando mensagem de voz (0.5.5): VOLTAR joga fora, como a lixeira.
    const lixeira = document.querySelector<HTMLButtonElement>('.gravando-voz .composer__lixo');
    if (lixeira !== null) {
      lixeira.click();
      return;
    }
    // O painel de emojis e figurinhas (0.5.0) aberto: VOLTAR fecha ele.
    const painel = document.querySelector<HTMLElement>('.painel:not([hidden])');
    if (painel !== null) {
      painel.closest('.composer')?.dispatchEvent(new Event('loft:fechar-painel'));
      return;
    }
    const janelas = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
    const deCima = janelas[janelas.length - 1];
    if (deCima !== undefined) {
      const pedido = new Event('cancel', { cancelable: true });
      if (deCima.dispatchEvent(pedido)) deCima.close();
      return;
    }
    if (canGoBack) {
      window.history.back();
      return;
    }
    void App.minimizeApp();
  });
}

/*
 * 0.20 "ESCONDER A BARRA DE CIMA DO CELULAR" (Aparência, vale no aparelho).
 * null = fora do app ou APK velho (sem o método): a opção nem aparece.
 */
let escolhaDaBarra: boolean | null = null;

export function barraDeCimaEscondida(): boolean | null {
  return escolhaDaBarra;
}

export function mudarBarraDeCima(esconder: boolean): Promise<void> {
  escolhaDaBarra = esconder;
  return tela.barraDeCima({ esconder });
}

/** A barra de cima do sistema sumiu de verdade? (`PluginDaTela.java`) */
interface Tela {
  estado(): Promise<{ escondida: boolean; querEsconder?: boolean }>;
  /** 0.20: esconder ou mostrar a barra de cima (guardado no aparelho). */
  barraDeCima(opcoes: { esconder: boolean }): Promise<void>;
  telaCheia(opcoes: { ligar: boolean }): Promise<void>;
  /** 0.10.0: print e gravação de tela saem pretos (FLAG_SECURE). */
  proteger(opcoes: { ligar: boolean }): Promise<void>;
  addListener(evento: 'escondida' | 'mostrada', ouvinte: () => void): Promise<{ remove: () => Promise<void> }>;
  /** 0.14.0: marca e modelo (APK novo; o velho não tem o método). */
  aparelho(): Promise<{ marca: string; modelo: string; android: string; sdk: number }>;
}

const tela = registerPlugin<Tela>('Tela');

/** 0.14.0: "Motorola moto g54 5G · Android 14" — pego uma vez ao abrir o app. */
let celularGuardado: { modelo: string; android: string } | null = null;

export function lerCelular(): void {
  if (!Capacitor.isNativePlatform()) return;
  void tela
    .aparelho()
    .then((a) => {
      const marca = a.marca.trim();
      const modelo = a.modelo.trim();
      // "Samsung SM-A546E", mas "motorola moto g54" não repete a marca.
      const junto = modelo.toLowerCase().startsWith(marca.toLowerCase()) ? modelo : `${marca} ${modelo}`.trim();
      if (junto !== '') celularGuardado = { modelo: junto.slice(0, 60), android: a.android };
    })
    .catch(() => undefined);
}

/** Marca + modelo e a versão do Android, se o app (APK novo) disse. */
export function celularAtual(): { modelo: string; android: string } | null {
  return celularGuardado;
}

/** O "Em chamada" do Android (etapa 10b): `android/.../PluginDaChamada.java`. */
interface Chamada {
  iniciar(opcoes: { sala: string }): Promise<void>;
  parar(): Promise<void>;
  addListener(evento: 'sair', ouvinte: () => void): Promise<{ remove: () => Promise<void> }>;
}

const chamada = registerPlugin<Chamada>('Chamada');

/**
 * Liga a notificação fixa "Em chamada" enquanto há uma chamada aberta — é o
 * que mantém o microfone vivo com o app atrás ou a tela apagada (sem ela o
 * Android corta). O botão Sair da notificação sai da sala pelo chat.
 *
 * `sala` é chamado a cada mudança; devolve o nome da sala da chamada, ou
 * null sem chamada. Só o NOME mudar também atualiza a notificação.
 */
export function acompanharChamadaNoAndroid(
  sala: () => string | null,
  sair: () => void,
): { aoMudar: () => void; desligar: () => void } {
  if (!Capacitor.isNativePlatform()) return { aoMudar: () => {}, desligar: () => {} };
  let atual: string | null = null;
  const ouvinte = chamada.addListener('sair', sair);
  return {
    aoMudar: () => {
      const agora = sala();
      if (agora === atual) return;
      atual = agora;
      if (agora === null) void chamada.parar().catch(() => {});
      else void chamada.iniciar({ sala: agora }).catch((erro: unknown) => console.warn('[chamada]', erro));
    },
    // Saiu da conta (o chat desmonta): a notificação não fica para trás.
    desligar: () => {
      void ouvinte.then((o) => o.remove());
      if (atual !== null) void chamada.parar().catch(() => {});
      atual = null;
    },
  };
}

/**
 * Tela cheia da transmissão no app Android: quem faz é o Android (esconde as
 * barras e deita a tela). A tela cheia da página não funciona dentro do app.
 */
/** 0.10.0: visualização única aberta — o Android não deixa tirar print nem gravar a tela. */
export function protegerNoAndroid(ligar: boolean): void {
  if (!Capacitor.isNativePlatform()) return;
  void tela.proteger({ ligar }).catch((erro: unknown) => console.warn('[proteger a tela]', erro));
}

export function telaCheiaNoAndroid(ligar: boolean): void {
  if (!Capacitor.isNativePlatform()) return;
  void tela.telaCheia({ ligar }).catch((erro: unknown) => console.warn('[tela cheia]', erro));
}
