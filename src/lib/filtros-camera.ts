/**
 * 0.17.0 FILTROS NA CÂMERA (ideia do Arthur, "tipo os do Google Meet").
 *
 * A câmera passa por um "pintor" antes de ir para as conexões: cada quadro é
 * desenhado num canvas com o filtro (preto e branco, sépia, quente…) e sai
 * como uma faixa nova. Quando o navegador tem os quadros diretos
 * (MediaStreamTrackProcessor — Chrome, Electron e o WebView do Android), usa
 * eles: continua andando com o app atrás. Senão, desenha a cada quadro.
 *
 * Sem filtro, nada disso roda (a câmera vai direta, como antes).
 * O filtro escolhido fica neste aparelho.
 */

export const FILTROS = {
  nenhum: { nome: 'Sem filtro', css: 'none' },
  pb: { nome: 'Preto e branco', css: 'grayscale(1) contrast(1.08)' },
  sepia: { nome: 'Sépia', css: 'sepia(0.85) contrast(1.05)' },
  vintage: { nome: 'Vintage', css: 'sepia(0.35) contrast(1.12) saturate(0.8) brightness(1.06)' },
  quente: { nome: 'Quente', css: 'saturate(1.25) hue-rotate(-10deg) brightness(1.05)' },
  frio: { nome: 'Frio', css: 'saturate(1.1) hue-rotate(14deg) brightness(1.02)' },
  neon: { nome: 'Neon', css: 'saturate(2.2) contrast(1.25)' },
  dramatico: { nome: 'Dramático', css: 'contrast(1.45) brightness(0.92) saturate(0.7)' },
  sonho: { nome: 'Sonho', css: 'blur(0.6px) brightness(1.12) saturate(1.3) contrast(0.92)' },
} as const;

export type FiltroId = keyof typeof FILTROS;
export const FILTRO_IDS = Object.keys(FILTROS) as FiltroId[];

const CHAVE = 'loft:filtro-camera';
const EVENTO = 'loft:filtro-camera-mudou';

export function filtroAtual(): FiltroId {
  try {
    const v = localStorage.getItem(CHAVE);
    return v !== null && v in FILTROS ? (v as FiltroId) : 'nenhum';
  } catch {
    return 'nenhum';
  }
}

export function mudarFiltro(f: FiltroId): void {
  try {
    localStorage.setItem(CHAVE, f);
  } catch {
    // sem localStorage: vale até fechar
  }
  window.dispatchEvent(new Event(EVENTO));
}

export function aoMudarFiltro(f: () => void): () => void {
  window.addEventListener(EVENTO, f);
  return () => window.removeEventListener(EVENTO, f);
}

interface Pintor {
  stream: MediaStream;
  /** A faixa da câmera de verdade (o Android pode encerrar com o app atrás). */
  original: MediaStreamTrack;
  parar(): void;
}

type Processador = new (o: { track: MediaStreamTrack }) => { readable: ReadableStream<VideoFrame> };
type Gerador = new (o: { kind: 'video' }) => MediaStreamTrack & { writable: WritableStream<VideoFrame> };

/**
 * A câmera com o filtro. Devolve null quando o filtro é "Sem filtro" (aí
 * a câmera vai direta). O filtro pode mudar com ela ligada (o pintor lê a
 * escolha a cada quadro).
 */
export function pintarCamera(original: MediaStream): Pintor | null {
  if (filtroAtual() === 'nenhum') return null;
  const faixa = original.getVideoTracks()[0];
  if (faixa === undefined) return null;
  const w = window as unknown as { MediaStreamTrackProcessor?: Processador; MediaStreamTrackGenerator?: Gerador };
  const ajustes = faixa.getSettings();
  const largura = ajustes.width ?? 640;
  const altura = ajustes.height ?? 480;

  // O caminho bom: quadro a quadro, sem depender da tela estar desenhando.
  if (w.MediaStreamTrackProcessor !== undefined && w.MediaStreamTrackGenerator !== undefined && typeof OffscreenCanvas !== 'undefined') {
    const processador = new w.MediaStreamTrackProcessor({ track: faixa });
    const gerador = new w.MediaStreamTrackGenerator({ kind: 'video' });
    const tela = new OffscreenCanvas(largura, altura);
    const ctx = tela.getContext('2d')!;
    let parado = false;
    const transformar = new TransformStream<VideoFrame, VideoFrame>({
      transform(quadro, saida) {
        if (tela.width !== quadro.displayWidth || tela.height !== quadro.displayHeight) {
          tela.width = quadro.displayWidth;
          tela.height = quadro.displayHeight;
        }
        ctx.filter = FILTROS[filtroAtual()].css;
        ctx.drawImage(quadro, 0, 0, tela.width, tela.height);
        const novo = new VideoFrame(tela, { timestamp: quadro.timestamp });
        quadro.close();
        saida.enqueue(novo);
      },
    });
    void processador.readable
      .pipeThrough(transformar)
      .pipeTo(gerador.writable)
      .catch(() => undefined);
    const stream = new MediaStream([gerador]);
    return {
      stream,
      original: faixa,
      parar: () => {
        if (parado) return;
        parado = true;
        gerador.stop();
        faixa.stop();
      },
    };
  }

  // O caminho de sempre: um <video> escondido desenhado num canvas.
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = original;
  void video.play().catch(() => undefined);
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext('2d')!;
  let quadro = 0;
  const desenhar = (): void => {
    if (video.videoWidth > 0 && (tela.width !== video.videoWidth || tela.height !== video.videoHeight)) {
      tela.width = video.videoWidth;
      tela.height = video.videoHeight;
    }
    ctx.filter = FILTROS[filtroAtual()].css;
    ctx.drawImage(video, 0, 0, tela.width, tela.height);
    quadro = requestAnimationFrame(desenhar);
  };
  quadro = requestAnimationFrame(desenhar);
  const stream = tela.captureStream(30);
  return {
    stream,
    original: faixa,
    parar: () => {
      cancelAnimationFrame(quadro);
      stream.getTracks().forEach((t) => t.stop());
      faixa.stop();
      video.srcObject = null;
    },
  };
}
