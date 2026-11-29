import './criador.css';

import { el } from '../../lib/dom';
import { favoritar, MAX_NOME, MAX_SEGUNDOS } from '../../lib/figurinhas';
import type { Figurinha, FormaDaFigurinha } from '../../lib/figurinhas';
import { abrirVideo, destravar, duracaoDe, gravarFigurinha, irPara } from '../../lib/figurinha-video';
import { subirArquivo } from '../../lib/midia';
import { showToast } from '../toast/toast';

/**
 * CRIAR FIGURINHA — o criador NOVO (0.19.0, maquete aprovada em 29/11).
 *
 * Uma tela só (janela grande no PC, tela cheia no celular), com três tipos:
 *  - Imagem: a de sempre (parada);
 *  - Vídeo: vídeo SEM som (no PC toca com o mouse em cima; no celular, em loop);
 *  - Com áudio: vídeo COM som (parada na capa; o 🔊 toca 3 vezes).
 *
 * Primeiro "de onde vem" (arquivo, câmera, colar, arrastar; "da conversa" é
 * pelo menu da mensagem). Depois o palco: formato, texto de meme, borda,
 * nome (para procurar), a prévia no chat e — no vídeo — a régua de 30 s
 * (a janela arrasta, como a música dos stories) e a capa.
 */

type Tipo = 'imagem' | 'video' | 'audio';

const FORMAS: { id: FormaDaFigurinha; nome: string }[] = [
  { id: 'quadrado', nome: 'Quadrado' },
  { id: 'retangulo', nome: 'Retângulo' },
  { id: 'circulo', nome: 'Círculo' },
  { id: 'original', nome: 'Original' },
];
const BORDAS: { cor: string | null; nome: string }[] = [
  { cor: null, nome: 'Sem borda' },
  { cor: '#ffffff', nome: 'Branca' },
  { cor: '#7b3fe4', nome: 'Roxa' },
  { cor: '#f2b26b', nome: 'Laranja' },
  { cor: '#5cd6b0', nome: 'Verde' },
];
const TIPOS: { id: Tipo; nome: string; icone: string }[] = [
  { id: 'imagem', nome: 'Imagem', icone: '🖼️' },
  { id: 'video', nome: 'Vídeo', icone: '▶️' },
  { id: 'audio', nome: 'Com áudio', icone: '🔊' },
];

const PALCO_L = 520;
const PALCO_A = 400;
const LADO = 512;
const ZOOM_MAX = 4;
const QUADROS_NA_FAIXA = 14;
const CAPAS = 6;
/** Vídeo de origem: só fica no aparelho, mas um teto evita travar o celular. */
const MAX_ORIGEM = 500 * 1024 * 1024;

interface FonteImagem {
  kind: 'imagem';
  img: HTMLImageElement;
  w: number;
  h: number;
  url: string;
}
interface FonteVideo {
  kind: 'video';
  v: HTMLVideoElement;
  w: number;
  h: number;
  url: string;
  dur: number;
}
type Fonte = FonteImagem | FonteVideo;

function proporcao(forma: FormaDaFigurinha, w: number, h: number): number {
  if (forma === 'retangulo') return 4 / 3;
  if (forma === 'original') return w / h;
  return 1;
}

/** O contorno da forma, num retângulo (x, y, l, a). */
function contorno(g: CanvasRenderingContext2D, forma: FormaDaFigurinha, x: number, y: number, l: number, a: number): void {
  g.beginPath();
  if (forma === 'circulo') g.arc(x + l / 2, y + a / 2, Math.min(l, a) / 2, 0, Math.PI * 2);
  else if (forma === 'original') g.rect(x, y, l, a);
  else g.roundRect(x, y, l, a, Math.min(l, a) * 0.18);
}

function tempo(s: number): string {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** Abre o criador direto no tipo "Imagem" (o "+ Criar figurinha" do painel). */
export function escolherECriarFigurinha(aoCriar?: (f: Figurinha) => void): void {
  abrirCriador({ ...(aoCriar === undefined ? {} : { aoCriar }) });
}

/** "Transformar em figurinha" (menu da mensagem): baixa a foto/vídeo do chat e abre o criador. */
export async function criarFigurinhaDe(url: string, mime: string): Promise<void> {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error();
    const blob = await r.blob();
    const tipo = blob.type || mime;
    const arquivo = new File([blob], tipo.startsWith('video/') ? 'video' : 'imagem', { type: tipo });
    abrirCriador({ arquivo, tipo: tipo.startsWith('video/') ? 'audio' : 'imagem' });
  } catch {
    showToast('Não deu para abrir esse arquivo (talvez tenha expirado).');
  }
}

function abrirCriador(op: { arquivo?: File; tipo?: Tipo; aoCriar?: (f: Figurinha) => void }): void {
  let tipo: Tipo = op.tipo ?? 'imagem';
  let fonte: Fonte | null = null;
  let forma: FormaDaFigurinha = 'quadrado';
  let quadro = { x: 0, y: 0, l: 1, a: 1 };
  let minimo = 1;
  let zoom = 1;
  let escala = 1;
  let ox = 0;
  let oy = 0;
  let borda: string | null = '#ffffff';
  let inicio = 0;
  let capaT = 0;
  let criando = false;
  let fechado = false;
  let laco = 0;
  let camera: MediaStream | null = null;
  const urls: string[] = [];

  /* --- a janela ----------------------------------------------------------- */
  const janela = el('dialog', { class: 'cfz', 'aria-labelledby': 'cfz-titulo' }) as HTMLDialogElement;
  const botoesTipo = TIPOS.map((t) => {
    const b = el('button', { class: 'cfz__tipo', type: 'button', 'aria-pressed': String(t.id === tipo) }, [
      el('span', { class: 'emoji', 'aria-hidden': 'true' }, [t.icone]),
      t.nome,
    ]);
    b.addEventListener('click', () => mudarTipo(t.id));
    return b;
  });
  const fechar = el('button', { class: 'cfz__x', type: 'button', 'aria-label': 'Fechar' }, ['✕']);
  fechar.addEventListener('click', () => sair());
  const corpo = el('div', { class: 'cfz__corpo' });
  janela.append(
    el('header', { class: 'cfz__topo' }, [
      el('h2', { id: 'cfz-titulo' }, ['Criar figurinha']),
      el('div', { class: 'cfz__tipos', role: 'group', 'aria-label': 'Tipo de figurinha' }, botoesTipo),
      fechar,
    ]),
    corpo,
  );

  function sair(): void {
    if (criando) return;
    janela.close();
  }
  janela.addEventListener('cancel', (e) => {
    if (criando) e.preventDefault();
  });
  janela.addEventListener('close', () => {
    fechado = true;
    cancelAnimationFrame(laco);
    pararCamera();
    if (fonte?.kind === 'video') fonte.v.pause();
    for (const u of urls) URL.revokeObjectURL(u);
    document.removeEventListener('paste', ouvirColar);
    janela.remove();
  });

  function mudarTipo(novo: Tipo): void {
    if (criando) return;
    tipo = novo;
    for (const [i, b] of botoesTipo.entries()) b.setAttribute('aria-pressed', String(TIPOS[i]!.id === tipo));
    if (fonte === null) mostrarOrigem();
    else mostrarEditor();
  }

  /* --- de onde vem -------------------------------------------------------- */
  const escolher = el('input', { type: 'file', accept: 'image/*,video/*', hidden: '' }) as HTMLInputElement;
  escolher.addEventListener('change', () => {
    const f = escolher.files?.[0];
    escolher.value = '';
    if (f !== undefined) void usarArquivo(f);
  });
  janela.append(escolher);

  async function aoColar(e: ClipboardEvent): Promise<void> {
    const f = [...(e.clipboardData?.files ?? [])].find((x) => /^(image|video)\//.test(x.type));
    if (f === undefined || criando) return;
    e.preventDefault();
    await usarArquivo(f);
  }
  const ouvirColar = (e: ClipboardEvent): void => void aoColar(e);
  document.addEventListener('paste', ouvirColar);

  janela.addEventListener('dragover', (e) => {
    e.preventDefault();
    janela.classList.add('is-soltando');
  });
  janela.addEventListener('dragleave', () => janela.classList.remove('is-soltando'));
  janela.addEventListener('drop', (e) => {
    e.preventDefault();
    janela.classList.remove('is-soltando');
    const f = [...(e.dataTransfer?.files ?? [])].find((x) => /^(image|video)\//.test(x.type));
    if (f !== undefined && !criando) void usarArquivo(f);
  });

  const aviso = el('p', { class: 'cfz__aviso', role: 'status' });
  const avisar = (texto: string): void => {
    aviso.textContent = texto;
  };

  function mostrarOrigem(): void {
    cancelAnimationFrame(laco);
    pararCamera();
    const cartao = (icone: string, nome: string, desc: string, acao: () => void): HTMLElement => {
      const b = el('button', { class: 'cfz__origem', type: 'button' }, [
        el('span', { class: 'cfz__origem-icone emoji', 'aria-hidden': 'true' }, [icone]),
        el('b', {}, [nome]),
        el('small', {}, [desc]),
      ]);
      b.addEventListener('click', acao);
      return b;
    };
    avisar('');
    corpo.replaceChildren(
      el('div', { class: 'cfz__inicio' }, [
        el('h3', {}, ['De onde vem a figurinha?']),
        el('p', {}, [
          tipo === 'imagem'
            ? 'Uma foto, um print ou um quadro de um vídeo.'
            : `Um vídeo de até ${MAX_SEGUNDOS} segundos (se for maior, você escolhe o trecho).`,
        ]),
        el('div', { class: 'cfz__origens' }, [
          cartao('📁', 'Arquivo', 'Foto ou vídeo do PC (ou da galeria no celular)', () => escolher.click()),
          cartao('📷', 'Câmera', tipo === 'imagem' ? 'Tira uma foto agora' : `Grava até ${MAX_SEGUNDOS} s`, () => void abrirCamera()),
          cartao('📋', 'Colar', 'Ctrl+V de algo que você copiou', () => void colarDoBotao()),
          cartao('💬', 'Da conversa', 'Botão direito (ou segurar) numa foto ou vídeo do chat → "Transformar em figurinha"', () =>
            avisar('Feche esta janela, clique com o botão direito (ou segure) numa foto ou vídeo do chat e escolha "Transformar em figurinha".'),
          ),
        ]),
        el('div', { class: 'cfz__soltar' }, ['…ou arraste um arquivo pra cá']),
        aviso,
      ]),
    );
  }

  async function colarDoBotao(): Promise<void> {
    try {
      const itens = await navigator.clipboard.read();
      for (const item of itens) {
        const t = item.types.find((x) => x.startsWith('image/'));
        if (t !== undefined) {
          const blob = await item.getType(t);
          await usarArquivo(new File([blob], 'colado', { type: t }));
          return;
        }
      }
      avisar('Não achei imagem copiada. Copie uma imagem e aperte Ctrl+V aqui.');
    } catch {
      avisar('Copie uma imagem (ou vídeo) e aperte Ctrl+V com esta janela aberta.');
    }
  }

  /* --- câmera ------------------------------------------------------------- */
  function pararCamera(): void {
    for (const f of camera?.getTracks() ?? []) f.stop();
    camera = null;
  }

  async function abrirCamera(): Promise<void> {
    try {
      camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: tipo === 'audio' });
    } catch {
      avisar('Não deu para abrir a câmera (o Loft precisa da permissão).');
      return;
    }
    if (fechado) return pararCamera();
    const ao = el('video', { class: 'cfz__camera-video', autoplay: '', muted: '', playsinline: '' }) as HTMLVideoElement;
    ao.muted = true;
    ao.srcObject = camera;
    const acao = el('button', { class: 'cfz__botao cfz__botao--forte', type: 'button' }, [tipo === 'imagem' ? 'Tirar foto' : 'Gravar']);
    const voltar = el('button', { class: 'cfz__botao', type: 'button' }, ['Voltar']);
    voltar.addEventListener('click', () => mostrarOrigem());
    let gravador: MediaRecorder | null = null;
    let relogio = 0;
    acao.addEventListener('click', () => {
      if (tipo === 'imagem') {
        const t = document.createElement('canvas');
        t.width = ao.videoWidth || 640;
        t.height = ao.videoHeight || 480;
        t.getContext('2d')!.drawImage(ao, 0, 0);
        t.toBlob((b) => {
          if (b !== null) void usarArquivo(new File([b], 'foto', { type: 'image/png' }));
        }, 'image/png');
        return;
      }
      if (gravador !== null) {
        gravador.stop();
        return;
      }
      const pedacos: Blob[] = [];
      gravador = new MediaRecorder(camera!);
      gravador.ondataavailable = (e) => {
        if (e.data.size > 0) pedacos.push(e.data);
      };
      gravador.onstop = () => {
        clearInterval(relogio);
        const blob = new Blob(pedacos, { type: gravador?.mimeType.split(';')[0] || 'video/webm' });
        void usarArquivo(new File([blob], 'camera', { type: blob.type }));
      };
      const comecou = Date.now();
      gravador.start(250);
      relogio = window.setInterval(() => {
        const s = (Date.now() - comecou) / 1000;
        acao.textContent = `Parar (${tempo(s)})`;
        if (s >= MAX_SEGUNDOS) gravador?.stop();
      }, 250);
      acao.textContent = 'Parar (0:00)';
    });
    corpo.replaceChildren(
      el('div', { class: 'cfz__camera' }, [ao, el('div', { class: 'cfz__camera-acoes' }, [voltar, acao])]),
    );
  }

  /* --- a fonte ------------------------------------------------------------ */
  async function usarArquivo(arquivo: File): Promise<void> {
    pararCamera();
    if (arquivo.size > MAX_ORIGEM) {
      avisar('Esse arquivo é grande demais (mais de 500 MB).');
      return;
    }
    const url = URL.createObjectURL(arquivo);
    urls.push(url);
    try {
      if (arquivo.type.startsWith('video/')) {
        const v = await abrirVideo(url);
        const dur = await duracaoDe(v);
        if (dur <= 0) throw new Error('Não deu para ler a duração desse vídeo.');
        v.loop = false;
        fonte = { kind: 'video', v, w: v.videoWidth || 512, h: v.videoHeight || 512, url, dur };
        inicio = 0;
        capaT = Math.min(0.3, dur / 2);
      } else {
        const img = await new Promise<HTMLImageElement>((ok, falhou) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = () => falhou(new Error('Não deu para abrir essa imagem.'));
          i.src = url;
        });
        fonte = { kind: 'imagem', img, w: img.naturalWidth, h: img.naturalHeight, url };
        if (tipo !== 'imagem') {
          tipo = 'imagem';
          for (const [i, b] of botoesTipo.entries()) b.setAttribute('aria-pressed', String(TIPOS[i]!.id === tipo));
          showToast('Era uma imagem: virou figurinha de imagem. Para vídeo, escolha um vídeo.');
        }
      }
    } catch (e) {
      if (fonte === null) mostrarOrigem();
      avisar(e instanceof Error ? e.message : 'Não deu para abrir esse arquivo.');
      return;
    }
    if (fechado) return;
    mudarForma(forma);
    mostrarEditor();
  }

  /* --- o palco ------------------------------------------------------------ */
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const palco = el('canvas', {
    class: 'cfz__palco',
    width: Math.round(PALCO_L * dpr),
    height: Math.round(PALCO_A * dpr),
    tabindex: 0,
    role: 'img',
    'aria-label': 'Figurinha: arraste para mover, use + e − para aproximar',
  }) as HTMLCanvasElement;
  const g = palco.getContext('2d')!;
  const barra = el('input', { class: 'cfz__zoom', type: 'range', min: 1, max: ZOOM_MAX, step: 0.01, value: 1, 'aria-label': 'Aproximar' }) as HTMLInputElement;
  const previa = el('canvas', { class: 'cfz__previa', width: 240, height: 240, 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const somNaPrevia = el('span', { class: 'cfz__previa-som', 'aria-hidden': 'true' }, ['🔊']);
  const textoCima = el('input', { class: 'cfz__campo', type: 'text', maxlength: 40, placeholder: 'Texto em cima', 'aria-label': 'Texto em cima' }) as HTMLInputElement;
  const textoBaixo = el('input', { class: 'cfz__campo', type: 'text', maxlength: 40, placeholder: 'Texto embaixo', 'aria-label': 'Texto embaixo' }) as HTMLInputElement;
  const nome = el('input', { class: 'cfz__campo', type: 'text', maxlength: MAX_NOME, placeholder: 'Ex.: lucas errando', 'aria-label': 'Nome da figurinha' }) as HTMLInputElement;
  for (const c of [textoCima, textoBaixo]) c.addEventListener('input', () => desenhar());

  const botoesForma = FORMAS.map(({ id, nome: n }) => {
    const b = el('button', { class: `cfz__forma cfz__forma--${id}`, type: 'button', 'aria-pressed': String(id === forma) }, [el('i', { 'aria-hidden': 'true' }), n]);
    b.addEventListener('click', () => mudarForma(id));
    return b;
  });
  const botoesBorda = BORDAS.map(({ cor, nome: n }) => {
    const b = el('button', {
      class: `cfz__cor${cor === null ? ' cfz__cor--sem' : ''}`,
      type: 'button',
      title: n,
      'aria-label': `Borda: ${n}`,
      'aria-pressed': String(cor === borda),
      ...(cor === null ? {} : { style: `background:${cor}` }),
    });
    b.addEventListener('click', () => {
      borda = cor;
      for (const [i, x] of botoesBorda.entries()) x.setAttribute('aria-pressed', String(BORDAS[i]!.cor === borda));
      desenhar();
    });
    return b;
  });

  const fonteDesenho = (): CanvasImageSource | null => (fonte === null ? null : fonte.kind === 'imagem' ? fonte.img : fonte.v);

  function mudarForma(nova: FormaDaFigurinha): void {
    forma = nova;
    for (const [i, b] of botoesForma.entries()) b.setAttribute('aria-pressed', String(FORMAS[i]!.id === forma));
    if (fonte === null) return;
    const p = proporcao(forma, fonte.w, fonte.h);
    const maxL = PALCO_L - 60;
    const maxA = PALCO_A - 60;
    const l = p >= maxL / maxA ? maxL : maxA * p;
    quadro = { l, a: l / p, x: (PALCO_L - l) / 2, y: (PALCO_A - l / p) / 2 };
    minimo = Math.max(quadro.l / fonte.w, quadro.a / fonte.h);
    zoom = 1;
    escala = minimo;
    ox = (quadro.l - fonte.w * escala) / 2;
    oy = (quadro.a - fonte.h * escala) / 2;
    barra.value = '1';
    barra.disabled = forma === 'original';
    desenhar();
  }

  function prender(): void {
    if (fonte === null) return;
    ox = Math.min(0, Math.max(quadro.l - fonte.w * escala, ox));
    oy = Math.min(0, Math.max(quadro.a - fonte.h * escala, oy));
  }

  function aproximar(novo: number, cx = quadro.l / 2, cy = quadro.a / 2): void {
    if (forma === 'original' || fonte === null) return;
    const z = Math.min(ZOOM_MAX, Math.max(1, novo));
    const s = minimo * z;
    ox = cx - ((cx - ox) * s) / escala;
    oy = cy - ((cy - oy) * s) / escala;
    zoom = z;
    escala = s;
    barra.value = String(z);
    prender();
    desenhar();
  }

  /** O texto de meme (letra Anton, contorno preto), encolhendo até caber. */
  function escreverTexto(s: CanvasRenderingContext2D, W: number, H: number): void {
    const linhas: { texto: string; cima: boolean }[] = [
      { texto: textoCima.value.trim(), cima: true },
      { texto: textoBaixo.value.trim(), cima: false },
    ];
    const largura = (forma === 'circulo' ? 0.7 : 0.88) * W;
    for (const { texto, cima } of linhas) {
      if (texto === '') continue;
      let tam = H * 0.13;
      s.font = `${tam}px Anton, Impact, 'Arial Black', sans-serif`;
      while (s.measureText(texto).width > largura && tam > H * 0.05) {
        tam *= 0.92;
        s.font = `${tam}px Anton, Impact, 'Arial Black', sans-serif`;
      }
      const margem = forma === 'circulo' ? H * 0.14 : H * 0.06;
      const y = cima ? margem + tam : H - margem;
      s.textAlign = 'center';
      s.textBaseline = 'alphabetic';
      s.lineJoin = 'round';
      s.lineWidth = tam * 0.16;
      s.strokeStyle = '#000000';
      s.strokeText(texto, W / 2, y, largura);
      s.fillStyle = '#ffffff';
      s.fillText(texto, W / 2, y, largura);
    }
  }

  /** A figurinha pronta num retângulo W×H (k = escala do palco para a saída). */
  function pintar(s: CanvasRenderingContext2D, W: number, H: number, k: number, src: CanvasImageSource): void {
    if (fonte === null) return;
    s.clearRect(0, 0, W, H);
    const b = borda === null ? 0 : Math.max(1, Math.round(Math.min(W, H) * 0.025));
    if (b > 0) {
      contorno(s, forma, 0, 0, W, H);
      s.fillStyle = borda!;
      s.fill();
    }
    s.save();
    contorno(s, forma, b, b, W - b * 2, H - b * 2);
    s.clip();
    s.imageSmoothingQuality = 'high';
    s.drawImage(src, ox * k, oy * k, fonte.w * escala * k, fonte.h * escala * k);
    s.restore();
    escreverTexto(s, W, H);
  }

  function tamanhoFinal(): { W: number; H: number; k: number } {
    const k = LADO / Math.max(quadro.l, quadro.a);
    // Vídeo pede lados pares.
    const par = (n: number): number => Math.max(2, Math.round(n / 2) * 2);
    return { W: par(quadro.l * k), H: par(quadro.a * k), k };
  }

  function desenhar(): void {
    const src = fonteDesenho();
    if (src === null) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, PALCO_L, PALCO_A);
    // A imagem inteira (o que fica de fora, escurecido)…
    g.save();
    g.translate(quadro.x, quadro.y);
    g.drawImage(src, ox, oy, fonte!.w * escala, fonte!.h * escala);
    g.restore();
    g.save();
    g.fillStyle = 'rgba(10, 6, 24, 0.72)';
    g.fillRect(0, 0, PALCO_L, PALCO_A);
    g.restore();
    // …e a figurinha como vai ficar, por cima.
    g.save();
    g.translate(quadro.x, quadro.y);
    pintar(g, quadro.l, quadro.a, 1, src);
    g.restore();
    g.save();
    contorno(g, forma, quadro.x - 5, quadro.y - 5, quadro.l + 10, quadro.a + 10);
    g.setLineDash([6, 6]);
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.stroke();
    g.restore();
    // A prévia no chat.
    const p = previa.getContext('2d')!;
    p.clearRect(0, 0, previa.width, previa.height);
    const k = Math.min(previa.width / quadro.l, previa.height / quadro.a);
    p.save();
    p.translate((previa.width - quadro.l * k) / 2, (previa.height - quadro.a * k) / 2);
    pintar(p, quadro.l * k, quadro.a * k, k, src);
    p.restore();
  }

  /* --- mexer: arrastar, pinçar, rodinha, teclado --------------------------- */
  const pontos = new Map<number, { x: number; y: number }>();
  let pinca: { d: number; z: number } | null = null;
  const distancia = (): number => {
    const [a, b] = [...pontos.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  palco.addEventListener('pointerdown', (e) => {
    palco.setPointerCapture(e.pointerId);
    pontos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pontos.size === 2) pinca = { d: distancia(), z: zoom };
  });
  palco.addEventListener('pointermove', (e) => {
    const antes = pontos.get(e.pointerId);
    if (antes === undefined || forma === 'original') return;
    const k = PALCO_L / palco.getBoundingClientRect().width;
    pontos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinca !== null && pontos.size === 2) {
      const d = distancia();
      if (pinca.d > 0) aproximar((pinca.z * d) / pinca.d);
      return;
    }
    ox += (e.clientX - antes.x) * k;
    oy += (e.clientY - antes.y) * k;
    prender();
    desenhar();
  });
  const soltar = (e: PointerEvent): void => {
    pontos.delete(e.pointerId);
    if (pontos.size < 2) pinca = null;
  };
  palco.addEventListener('pointerup', soltar);
  palco.addEventListener('pointercancel', soltar);
  palco.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const r = palco.getBoundingClientRect();
      const k = PALCO_L / r.width;
      aproximar(zoom * Math.exp(-e.deltaY * 0.0015), (e.clientX - r.left) * k - quadro.x, (e.clientY - r.top) * k - quadro.y);
    },
    { passive: false },
  );
  palco.addEventListener('keydown', (e) => {
    const passo = 10;
    const acoes: Record<string, () => void> = {
      ArrowLeft: () => (ox += passo),
      ArrowRight: () => (ox -= passo),
      ArrowUp: () => (oy += passo),
      ArrowDown: () => (oy -= passo),
      '+': () => aproximar(zoom + 0.1),
      '=': () => aproximar(zoom + 0.1),
      '-': () => aproximar(zoom - 0.1),
    };
    const acao = acoes[e.key];
    if (acao === undefined || forma === 'original') return;
    e.preventDefault();
    acao();
    prender();
    desenhar();
  });
  barra.addEventListener('input', () => aproximar(Number(barra.value)));

  /* --- a régua (trecho de 30 s) e a capa ------------------------------------ */
  const faixa = el('div', { class: 'cfz__faixa', role: 'slider', tabindex: 0, 'aria-label': 'Trecho do vídeo' });
  const janelaDoTrecho = el('span', { class: 'cfz__janela' });
  const cabeca = el('span', { class: 'cfz__cabeca', 'aria-hidden': 'true' });
  const quadrosDaFaixa = el('div', { class: 'cfz__quadros', 'aria-hidden': 'true' });
  faixa.append(quadrosDaFaixa, janelaDoTrecho, cabeca);
  const rotuloTrecho = el('span', { class: 'cfz__trecho-tempo' });
  const rotuloInteiro = el('span', { class: 'cfz__trecho-inteiro' });
  const capas = el('div', { class: 'cfz__capas', role: 'group', 'aria-label': 'Capa' });
  const tituloCapas = el('span', { class: 'cfz__capas-titulo' }, ['Capa']);

  const comTrecho = (): boolean => fonte?.kind === 'video' && tipo !== 'imagem';
  const duracaoDoTrecho = (): number => (fonte?.kind === 'video' ? Math.min(MAX_SEGUNDOS, fonte.dur) : 0);
  const fimDoTrecho = (): number => inicio + duracaoDoTrecho();

  function atualizarTrecho(): void {
    if (fonte?.kind !== 'video') return;
    const d = fonte.dur;
    if (comTrecho()) {
      janelaDoTrecho.hidden = false;
      janelaDoTrecho.style.left = `${(inicio / d) * 100}%`;
      janelaDoTrecho.style.width = `${(duracaoDoTrecho() / d) * 100}%`;
      janelaDoTrecho.dataset['segundos'] = `${Math.round(duracaoDoTrecho())} s`;
      rotuloTrecho.textContent = `${tempo(inicio)} – ${tempo(fimDoTrecho())} · ${Math.round(duracaoDoTrecho())} s`;
      rotuloInteiro.textContent = d > MAX_SEGUNDOS ? `vídeo inteiro: ${tempo(d)} · arraste a janela` : `vídeo inteiro: ${tempo(d)}`;
      faixa.setAttribute('aria-valuetext', rotuloTrecho.textContent);
    } else {
      janelaDoTrecho.hidden = true;
      rotuloTrecho.textContent = `quadro em ${tempo(capaT)}`;
      rotuloInteiro.textContent = 'toque na faixa para escolher o quadro';
      faixa.setAttribute('aria-valuetext', rotuloTrecho.textContent);
    }
  }

  const levas = new WeakMap<HTMLElement, number>();
  async function miniaturas(alvo: HTMLElement, tempos: number[], classe: string, aoEscolher?: (t: number, b: HTMLElement) => void): Promise<void> {
    if (fonte?.kind !== 'video') return;
    // Uma leva nova cancela a anterior (andar o trecho várias vezes seguidas).
    const vez = (levas.get(alvo) ?? 0) + 1;
    levas.set(alvo, vez);
    const v = await abrirVideo(fonte.url).catch(() => null);
    if (v === null || levas.get(alvo) !== vez) return;
    const itens: HTMLElement[] = [];
    alvo.replaceChildren();
    for (const t of tempos) {
      if (fechado || levas.get(alvo) !== vez) break;
      await irPara(v, Math.min(t, Math.max(0, fonte.dur - 0.05)));
      if (levas.get(alvo) !== vez) break;
      const c = document.createElement('canvas');
      c.width = 72;
      c.height = 72;
      const x = c.getContext('2d')!;
      const lado = Math.min(v.videoWidth, v.videoHeight) || 1;
      x.drawImage(v, (v.videoWidth - lado) / 2, (v.videoHeight - lado) / 2, lado, lado, 0, 0, 72, 72);
      const item = aoEscolher === undefined
        ? el('span', { class: classe }, [c])
        : el('button', { class: classe, type: 'button', 'aria-label': `Quadro em ${tempo(t)}`, 'aria-pressed': 'false', 'data-t': String(t) }, [c]);
      if (aoEscolher !== undefined) item.addEventListener('click', () => aoEscolher(t, item));
      alvo.append(item);
      itens.push(item);
    }
    v.removeAttribute('src');
    v.load();
  }

  function escolherCapa(t: number): void {
    capaT = t;
    for (const b of capas.querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-pressed', String(Number(b.dataset['t']) === t));
    if (tipo === 'imagem' && fonte?.kind === 'video') void irPara(fonte.v, t).then(() => desenhar());
  }

  function refazerCapas(): void {
    if (!comTrecho()) return;
    const d = duracaoDoTrecho();
    const tempos = Array.from({ length: CAPAS }, (_, i) => inicio + ((i + 0.5) * d) / CAPAS);
    capaT = tempos[1] ?? inicio;
    void miniaturas(capas, tempos, 'cfz__capa', (t) => escolherCapa(t)).then(() => escolherCapa(capaT));
  }

  // Arrastar a janela (ou, no tipo imagem, escolher o quadro).
  let arrastando: { desde: number; inicio: number } | null = null;
  const fracaoDe = (x: number): number => {
    const r = faixa.getBoundingClientRect();
    return Math.min(1, Math.max(0, (x - r.left) / r.width));
  };
  faixa.addEventListener('pointerdown', (e) => {
    if (fonte?.kind !== 'video') return;
    faixa.setPointerCapture(e.pointerId);
    const t = fracaoDe(e.clientX) * fonte.dur;
    if (!comTrecho()) {
      capaT = t;
      void irPara(fonte.v, t).then(() => desenhar());
      atualizarTrecho();
      arrastando = { desde: e.clientX, inicio: t };
      return;
    }
    // Clicou fora da janela: ela pula para lá (centrada).
    if (t < inicio || t > fimDoTrecho()) inicio = Math.min(Math.max(0, t - duracaoDoTrecho() / 2), fonte.dur - duracaoDoTrecho());
    arrastando = { desde: e.clientX, inicio };
    atualizarTrecho();
  });
  faixa.addEventListener('pointermove', (e) => {
    if (arrastando === null || fonte?.kind !== 'video') return;
    if (!comTrecho()) {
      capaT = fracaoDe(e.clientX) * fonte.dur;
      void irPara(fonte.v, capaT).then(() => desenhar());
      atualizarTrecho();
      return;
    }
    const r = faixa.getBoundingClientRect();
    const delta = ((e.clientX - arrastando.desde) / r.width) * fonte.dur;
    inicio = Math.min(Math.max(0, arrastando.inicio + delta), fonte.dur - duracaoDoTrecho());
    atualizarTrecho();
  });
  const soltarFaixa = (): void => {
    if (arrastando === null) return;
    arrastando = null;
    if (fonte?.kind === 'video' && comTrecho()) {
      fonte.v.currentTime = inicio;
      refazerCapas();
    }
  };
  faixa.addEventListener('pointerup', soltarFaixa);
  faixa.addEventListener('pointercancel', soltarFaixa);
  faixa.addEventListener('keydown', (e) => {
    if (fonte?.kind !== 'video' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    const passo = e.key === 'ArrowLeft' ? -1 : 1;
    if (comTrecho()) {
      inicio = Math.min(Math.max(0, inicio + passo), fonte.dur - duracaoDoTrecho());
      fonte.v.currentTime = inicio;
      refazerCapas();
    } else {
      capaT = Math.min(Math.max(0, capaT + passo), fonte.dur);
      void irPara(fonte.v, capaT).then(() => desenhar());
    }
    atualizarTrecho();
  });

  /** No vídeo, a prévia toca o trecho em loop (sem som); no tipo imagem, fica no quadro. */
  function animar(): void {
    cancelAnimationFrame(laco);
    if (fonte?.kind !== 'video') return;
    const v = fonte.v;
    if (comTrecho()) {
      if (v.currentTime < inicio || v.currentTime >= fimDoTrecho()) v.currentTime = inicio;
      void v.play().catch(() => undefined);
    } else {
      v.pause();
      void irPara(v, capaT).then(() => desenhar());
    }
    const passo = (): void => {
      if (fechado || fonte?.kind !== 'video') return;
      if (comTrecho()) {
        if (v.currentTime >= fimDoTrecho() || v.ended) {
          v.currentTime = inicio;
          void v.play().catch(() => undefined);
        }
        cabeca.style.left = `${(v.currentTime / fonte.dur) * 100}%`;
        if (!criando) desenhar();
      } else {
        cabeca.style.left = `${(capaT / fonte.dur) * 100}%`;
      }
      laco = requestAnimationFrame(passo);
    };
    laco = requestAnimationFrame(passo);
  }

  /* --- o editor ----------------------------------------------------------- */
  const progresso = el('span', { class: 'cfz__progresso', hidden: '' });
  const criar = el('button', { class: 'cfz__botao cfz__botao--forte', type: 'button' }, ['Criar figurinha']);
  const cancelar = el('button', { class: 'cfz__botao', type: 'button' }, ['Cancelar']);
  cancelar.addEventListener('click', () => sair());
  const trocar = el('button', { class: 'cfz__botao cfz__botao--leve', type: 'button' }, ['Trocar arquivo']);
  trocar.addEventListener('click', () => {
    if (!criando) mostrarOrigem();
  });
  const erro = el('p', { class: 'cfz__erro', role: 'alert', hidden: '' });

  // No celular, as ferramentas viram botões e uma seção aparece por vez.
  const secoes: Record<string, HTMLElement> = {
    formato: el('section', { class: 'cfz__secao', 'data-secao': 'formato' }, [
      el('h4', {}, ['Formato']),
      el('div', { class: 'cfz__formas', role: 'group', 'aria-label': 'Formato da figurinha' }, botoesForma),
    ]),
    texto: el('section', { class: 'cfz__secao', 'data-secao': 'texto' }, [el('h4', {}, ['Texto']), textoCima, textoBaixo]),
    borda: el('section', { class: 'cfz__secao', 'data-secao': 'borda' }, [
      el('h4', {}, ['Borda']),
      el('div', { class: 'cfz__cores', role: 'group', 'aria-label': 'Borda' }, botoesBorda),
    ]),
    nome: el('section', { class: 'cfz__secao', 'data-secao': 'nome' }, [el('h4', {}, ['Nome (pra procurar)']), nome]),
  };
  let secaoAberta = 'formato';
  const ferramentas = el(
    'div',
    { class: 'cfz__ferramentas', role: 'group', 'aria-label': 'Ferramentas' },
    [
      { id: 'formato', icone: '⭕', nome: 'Formato' },
      { id: 'texto', icone: 'Aa', nome: 'Texto' },
      { id: 'borda', icone: '⬜', nome: 'Borda' },
      { id: 'nome', icone: '🏷️', nome: 'Nome' },
    ].map((f) => {
      const b = el('button', { class: 'cfz__ferramenta', type: 'button', 'aria-pressed': String(f.id === secaoAberta), 'data-ferramenta': f.id }, [
        el('span', { class: 'emoji', 'aria-hidden': 'true' }, [f.icone]),
        f.nome,
      ]);
      b.addEventListener('click', () => {
        secaoAberta = f.id;
        for (const x of ferramentas.querySelectorAll<HTMLElement>('button')) x.setAttribute('aria-pressed', String(x.dataset['ferramenta'] === secaoAberta));
        for (const [id, s] of Object.entries(secoes)) s.classList.toggle('is-aberta', id === secaoAberta);
      });
      return b;
    }),
  );
  secoes.formato!.classList.add('is-aberta');

  function mostrarEditor(): void {
    if (fonte === null) return mostrarOrigem();
    const precisaVideo = tipo !== 'imagem' && fonte.kind !== 'video';
    const notaDoChat =
      tipo === 'audio'
        ? 'No PC ela toca sem som quando o mouse passa por cima. O 🔊 no canto recomeça o vídeo COM som (3 vezes) e volta pra capa.'
        : tipo === 'video'
          ? 'No PC ela toca (sem som) quando o mouse passa por cima; no celular fica em loop.'
          : 'Ela fica pequena no chat, sem balão.';
    somNaPrevia.hidden = tipo !== 'audio';
    const baixo: HTMLElement[] = [];
    if (fonte.kind === 'video') {
      baixo.push(
        el('div', { class: 'cfz__trecho-topo' }, [el('b', {}, [comTrecho() ? 'Trecho' : 'Quadro']), rotuloTrecho, rotuloInteiro]),
        faixa,
      );
    }
    baixo.push(
      el('div', { class: 'cfz__acoes' }, [
        comTrecho() ? el('div', { class: 'cfz__capa-linha' }, [tituloCapas, capas]) : el('span', { class: 'cfz__vazio' }),
        el('div', { class: 'cfz__botoes' }, [progresso, trocar, cancelar, criar]),
      ]),
      erro,
    );
    corpo.replaceChildren(
      el('div', { class: 'cfz__meio' }, [
        el('div', { class: 'cfz__lado' }, Object.values(secoes)),
        el('div', { class: 'cfz__quadro' }, [
          palco,
          el('div', { class: 'cfz__zoom-linha' }, [el('span', { 'aria-hidden': 'true' }, ['−']), barra, el('span', { 'aria-hidden': 'true' }, ['+'])]),
          el('p', { class: 'cfz__dica' }, ['Arraste pra posicionar · rodinha ou dois dedos pra zoom']),
          precisaVideo
            ? el('div', { class: 'cfz__precisa' }, [
                el('p', {}, ['Figurinha de vídeo precisa de um vídeo.']),
                (() => {
                  const b = el('button', { class: 'cfz__botao cfz__botao--forte', type: 'button' }, ['Escolher vídeo']);
                  b.addEventListener('click', () => mostrarOrigem());
                  return b;
                })(),
              ])
            : false,
        ]),
        el('div', { class: 'cfz__direita' }, [
          el('h4', {}, ['Como fica no chat']),
          el('div', { class: 'cfz__chat' }, [
            el('div', { class: 'cfz__chat-linha' }, [
              el('span', { class: 'cfz__chat-av', 'aria-hidden': 'true' }, ['EU']),
              el('div', {}, [el('div', { class: 'cfz__chat-nome' }, ['Você ', el('small', {}, ['agora'])]), el('div', { class: 'cfz__chat-fig' }, [previa, somNaPrevia])]),
            ]),
          ]),
          el('p', { class: 'cfz__nota' }, [notaDoChat]),
        ]),
      ]),
      ferramentas,
      el('div', { class: 'cfz__baixo' }, baixo),
    );
    criar.disabled = precisaVideo;
    atualizarTrecho();
    if (fonte.kind === 'video') {
      const dur = fonte.dur;
      void miniaturas(quadrosDaFaixa, Array.from({ length: QUADROS_NA_FAIXA }, (_, i) => ((i + 0.5) * dur) / QUADROS_NA_FAIXA), 'cfz__quadro-faixa');
      refazerCapas();
    }
    desenhar();
    animar();
  }

  /* --- criar -------------------------------------------------------------- */
  const blobDe = (tela: HTMLCanvasElement): Promise<Blob> =>
    new Promise((ok, falhou) => tela.toBlob((b) => (b === null ? falhou(new Error('sem imagem')) : ok(b)), 'image/webp', 0.9));

  criar.addEventListener('click', () => {
    if (criando || fonte === null) return;
    const f = fonte;
    const comVideo = tipo !== 'imagem' && f.kind === 'video';
    // No MESMO toque: o vídeo e o som da gravação (celular recusa depois).
    const destravado = comVideo ? destravar(f.url, tipo === 'audio') : undefined;
    void (async () => {
      criando = true;
      erro.hidden = true;
      criar.disabled = true;
      cancelar.disabled = true;
      trocar.disabled = true;
      progresso.hidden = false;
      progresso.textContent = 'Preparando…';
      try {
        const { W, H, k } = tamanhoFinal();
        const tela = document.createElement('canvas');
        tela.width = W;
        tela.height = H;
        const s = tela.getContext('2d')!;
        const n = nome.value.trim().slice(0, MAX_NOME);
        let figurinha: Figurinha;
        if (!comVideo) {
          if (f.kind === 'video') {
            f.v.pause();
            await irPara(f.v, capaT);
          }
          pintar(s, W, H, k, f.kind === 'video' ? f.v : f.img);
          const guardado = await subirArquivo(await blobDe(tela), 'image/webp', 'figurinha');
          figurinha = { url: guardado.url, largura: W, altura: H, ...(n !== '' ? { nome: n } : {}) };
        } else {
          cancelAnimationFrame(laco);
          f.v.pause();
          // A capa: o quadro escolhido, já com recorte, texto e borda.
          await irPara(f.v, capaT);
          pintar(s, W, H, k, f.v);
          const capa = await subirArquivo(await blobDe(tela), 'image/webp', 'figurinha');
          const gravado = await gravarFigurinha({
            url: f.url,
            inicio,
            fim: fimDoTrecho(),
            largura: W,
            altura: H,
            comSom: tipo === 'audio',
            destravado: destravado!,
            desenhar: (gg, v) => pintar(gg, W, H, k, v),
            aoProgresso: (x) => {
              progresso.textContent = `Gravando… ${Math.round(x * 100)}%`;
            },
          });
          progresso.textContent = 'Enviando…';
          const guardado = await subirArquivo(gravado.blob, gravado.formato, 'figurinha-video', (x) => {
            progresso.textContent = `Enviando… ${Math.round(x * 100)}%`;
          });
          figurinha = {
            url: guardado.url,
            largura: W,
            altura: H,
            tipo: tipo === 'audio' ? 'audio' : 'video',
            capa: capa.url,
            duracaoMs: gravado.duracaoMs,
            forma,
            ...(n !== '' ? { nome: n } : {}),
          };
        }
        await favoritar(figurinha);
        op.aoCriar?.(figurinha);
        criando = false;
        showToast('Figurinha criada! Ela está nas suas favoritas.');
        janela.close();
      } catch (e) {
        criando = false;
        criar.disabled = false;
        cancelar.disabled = false;
        trocar.disabled = false;
        progresso.hidden = true;
        erro.textContent = e instanceof Error && e.message !== '' ? e.message : 'Não deu para criar a figurinha. Tente de novo.';
        erro.hidden = false;
        animar();
      }
    })();
  });

  /* --- abrir -------------------------------------------------------------- */
  document.body.append(janela);
  janela.showModal();
  // A letra do texto: quando chegar, redesenha.
  void document.fonts?.load('64px Anton').then(() => desenhar()).catch(() => undefined);
  if (op.arquivo !== undefined) {
    mostrarOrigem();
    void usarArquivo(op.arquivo);
  } else {
    mostrarOrigem();
  }
}
