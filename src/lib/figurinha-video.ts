/**
 * FIGURINHA DE VÍDEO (0.19.0): o trecho escolhido vira um vídeo pequeno
 * (até 512 px, até 30 s, até 5 MB) feito NO APARELHO — só a figurinha pronta
 * sobe. O vídeo toca uma vez do começo ao fim do trecho, cada quadro é
 * desenhado numa tela (o recorte, o texto e a borda) e o MediaRecorder grava
 * a tela (e o som, na "com áudio"). Por isso leva mais ou menos o tempo do
 * trecho.
 */

import { MAX_BYTES_VIDEO } from './figurinhas';

/** Espera um evento do vídeo (com um teto, para nunca travar). */
function esperar(v: HTMLVideoElement, evento: string, teto = 8000): Promise<void> {
  return new Promise((pronto) => {
    const fim = (): void => {
      v.removeEventListener(evento, fim);
      clearTimeout(relogio);
      pronto();
    };
    const relogio = setTimeout(fim, teto);
    v.addEventListener(evento, fim);
  });
}

/** Vai até `t` segundos e espera o quadro chegar. */
export async function irPara(v: HTMLVideoElement, t: number): Promise<void> {
  if (Math.abs(v.currentTime - t) < 0.01 && v.readyState >= 2) return;
  const chegou = esperar(v, 'seeked');
  v.currentTime = t;
  await chegou;
}

/**
 * A duração de verdade. Vídeo gravado pelo próprio navegador (a câmera, o
 * MediaRecorder) chega sem duração (`Infinity`): pular para o "fim do
 * mundo" obriga o navegador a ler até o fim e descobrir.
 */
export async function duracaoDe(v: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(v.duration) && v.duration > 0) return v.duration;
  const mudou = esperar(v, 'durationchange', 5000);
  v.currentTime = 1e7;
  await mudou;
  const d = Number.isFinite(v.duration) ? v.duration : 0;
  await irPara(v, 0);
  return d;
}

/** Abre um vídeo (sem som, para mostrar) e espera estar pronto. */
export async function abrirVideo(url: string): Promise<HTMLVideoElement> {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.crossOrigin = 'anonymous';
  const pronto = new Promise<void>((ok, falhou) => {
    v.onloadeddata = () => ok();
    v.onerror = () => falhou(new Error('Não deu para abrir esse vídeo. Tente outro (MP4 costuma ir).'));
  });
  v.src = url;
  await pronto;
  return v;
}

function formatoDeGravacao(comSom: boolean): string {
  const opcoes = comSom
    ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const ok = opcoes.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
  if (ok === undefined) throw new Error('Este aparelho não consegue gravar vídeo. Faça a figurinha de imagem.');
  return ok;
}

export interface Gravacao {
  /** O vídeo de onde sai o trecho (url local — blob:). */
  url: string;
  inicio: number;
  fim: number;
  largura: number;
  altura: number;
  comSom: boolean;
  /** Desenha um quadro (o vídeo já no ponto certo) na tela da figurinha. */
  desenhar: (g: CanvasRenderingContext2D, v: HTMLVideoElement) => void;
  aoProgresso?: (fracao: number) => void;
  /**
   * O vídeo e o som destravados no CLIQUE (antes de qualquer `await`): no
   * celular, tocar com som fora do toque da pessoa é recusado.
   */
  destravado?: Destravado;
}

export interface Destravado {
  video: HTMLVideoElement;
  som: AudioContext | null;
  fonte: MediaElementAudioSourceNode | null;
}

/**
 * Cria o vídeo e o som no MESMO toque do botão (ver `destravado`). Com som,
 * o vídeo já vai para o "fio" da gravação (e não para o alto-falante): o
 * toca-e-pausa de destravar não faz barulho.
 */
export function destravar(url: string, comSom: boolean): Destravado {
  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'auto';
  video.muted = !comSom;
  video.src = url;
  const som = comSom ? new AudioContext() : null;
  const fonte = som === null ? null : som.createMediaElementSource(video);
  void som?.resume().catch(() => undefined);
  void video.play().then(() => video.pause()).catch(() => undefined);
  return { video, som, fonte };
}

/** Grava o trecho. Devolve o vídeo pronto (webm) — ou erro se passou de 5 MB. */
export async function gravarFigurinha(o: Gravacao): Promise<{ blob: Blob; formato: string; duracaoMs: number }> {
  const formato = formatoDeGravacao(o.comSom);
  const { video: v, som, fonte } = o.destravado ?? destravar(o.url, o.comSom);
  if (v.readyState < 2) await esperar(v, 'loadeddata');
  v.pause();
  await irPara(v, o.inicio);

  const tela = document.createElement('canvas');
  tela.width = o.largura;
  tela.height = o.altura;
  const g = tela.getContext('2d')!;
  o.desenhar(g, v);
  const fluxo = tela.captureStream(30);

  if (o.comSom && som !== null && fonte !== null) {
    // O som vai para a gravação e NÃO para o alto-falante (sem ligar no destination).
    const destino = som.createMediaStreamDestination();
    fonte.connect(destino);
    for (const faixa of destino.stream.getAudioTracks()) fluxo.addTrack(faixa);
  }

  // Qualidade pela duração: o trecho inteiro cabe em ~90% dos 5 MB.
  const segundos = Math.max(0.5, o.fim - o.inicio);
  const somBps = o.comSom ? 64_000 : 0;
  const videoBps = Math.max(250_000, Math.min(2_500_000, (MAX_BYTES_VIDEO * 8 * 0.88) / segundos - somBps));
  const gravador = new MediaRecorder(fluxo, {
    mimeType: formato,
    videoBitsPerSecond: Math.round(videoBps),
    ...(o.comSom ? { audioBitsPerSecond: somBps } : {}),
  });
  const pedacos: Blob[] = [];
  gravador.ondataavailable = (e) => {
    if (e.data.size > 0) pedacos.push(e.data);
  };
  const terminou = new Promise<void>((pronto) => (gravador.onstop = () => pronto()));

  let parar = false;
  const quadro = (): void => {
    if (parar) return;
    o.desenhar(g, v);
    o.aoProgresso?.(Math.min(1, Math.max(0, (v.currentTime - o.inicio) / segundos)));
    if (v.currentTime >= o.fim || v.ended) {
      parar = true;
      v.pause();
      gravador.stop();
      return;
    }
    if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(quadro);
    else requestAnimationFrame(quadro);
  };
  gravador.start(250);
  await v.play();
  quadro();
  // Rede de segurança: se o vídeo emperrar, para no tempo do trecho + folga.
  const teto = setTimeout(() => {
    if (!parar) {
      parar = true;
      v.pause();
      if (gravador.state !== 'inactive') gravador.stop();
    }
  }, (segundos + 10) * 1000);
  await terminou;
  clearTimeout(teto);
  for (const f of fluxo.getTracks()) f.stop();
  void som?.close().catch(() => undefined);
  v.removeAttribute('src');
  v.load();

  const blob = new Blob(pedacos, { type: formato.split(';')[0] });
  if (blob.size > MAX_BYTES_VIDEO) throw new Error('A figurinha passou de 5 MB. Escolha um trecho menor.');
  if (blob.size === 0) throw new Error('Não deu para gravar a figurinha. Tente de novo.');
  return { blob, formato: 'video/webm', duracaoMs: Math.round(segundos * 1000) };
}
