import './figurinha.css';

import { el } from '../../lib/dom';
import { arquivoDoLoft } from '../../lib/midia';
import { volumeDosSons } from '../../lib/soundboard';
import type { Figurinha } from '../../lib/figurinhas';
import type { Attachment } from '../../types/models';

/**
 * A FIGURINHA NA TELA (0.19.0) — no chat e no painel.
 *
 * - Imagem: a de sempre.
 * - Vídeo / com áudio: fica na CAPA. No PC toca (sem som) só com o mouse em
 *   cima; no celular, a de vídeo toca em loop quando aparece na tela e a com
 *   áudio fica parada. O 🔊 (canto de cima, à esquerda) recomeça o vídeo COM
 *   som, 3 vezes seguidas, e volta para a capa. Só uma toca com som por vez,
 *   no volume dos sons do Loft (Voz e áudio).
 */

/** Os dados da figurinha (o menu "Favoritar" e o painel leem daqui). */
export function figurinhaDoAnexo(a: Attachment): Figurinha {
  const video = a.mimeType.startsWith('video/') && arquivoDoLoft(a.capaUrl);
  return {
    url: a.url,
    largura: a.largura ?? 512,
    altura: a.altura ?? 512,
    ...(video ? { tipo: a.comSom === true ? 'audio' : 'video', capa: a.capaUrl! } : {}),
    ...(video && a.durationMs !== undefined ? { duracaoMs: a.durationMs } : {}),
    ...(video && a.forma !== undefined ? { forma: a.forma } : {}),
  };
}

/** A mensagem de figurinha (o que vai no banco). */
export function anexoDaFigurinha(f: Figurinha): Attachment {
  if (f.tipo === undefined) {
    return { url: f.url, fileName: 'figurinha', mimeType: 'image/webp', sizeBytes: 0, largura: f.largura, altura: f.altura };
  }
  return {
    url: f.url,
    fileName: 'figurinha',
    mimeType: 'video/webm',
    sizeBytes: 0,
    largura: f.largura,
    altura: f.altura,
    capaUrl: f.capa!,
    ...(f.duracaoMs === undefined ? {} : { durationMs: f.duracaoMs }),
    ...(f.tipo === 'audio' ? { comSom: true } : {}),
    ...(f.forma === undefined ? {} : { forma: f.forma }),
  };
}

const temMouse = (): boolean => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** O recorte do vídeo (o vídeo não tem fundo transparente; a capa tem). */
function cantos(f: Figurinha): string {
  if (f.forma === 'circulo') return '50%';
  if (f.forma === 'original' || f.forma === undefined) return '0';
  const menor = Math.min(f.largura, f.altura);
  return `${(18 * menor) / f.largura}% / ${(18 * menor) / f.altura}%`;
}

/** A que está tocando COM som agora (só uma por vez). */
let comSomAgora: (() => void) | null = null;

/** Figurinhas de vídeo já montadas: um redesenho da conversa reaproveita (não corta o som). */
const montadas = new Map<string, HTMLElement>();

const vistas =
  typeof IntersectionObserver === 'undefined'
    ? null
    : new IntersectionObserver((entradas) => {
        for (const e of entradas) (e.target as HTMLElement).dispatchEvent(new CustomEvent(e.isIntersecting ? 'figurinha-aparece' : 'figurinha-some'));
      });

/**
 * A figurinha. `chave` (o id da mensagem) deixa reaproveitar a mesma no
 * redesenho; sem chave (painel), sempre nova. `noPainel`: menor, sem 🔊.
 */
export function renderFigurinha(f: Figurinha, opcoes: { chave?: string; noPainel?: boolean } = {}): HTMLElement {
  const dados = JSON.stringify(f);
  if (f.tipo === undefined) {
    const img = el('img', { class: 'figurinha', src: f.url, alt: f.nome ?? 'Figurinha', loading: 'lazy', decoding: 'async', 'data-figurinha': dados });
    if (f.largura > 0 && f.altura > 0) img.style.aspectRatio = `${f.largura} / ${f.altura}`;
    return img;
  }
  const id = opcoes.chave === undefined ? null : `${opcoes.chave}|${f.url}`;
  const pronta = id === null ? undefined : montadas.get(id);
  if (pronta !== undefined) return pronta;

  const capa = el('img', { class: 'figurinha__capa', src: f.capa!, alt: f.nome ?? 'Figurinha', loading: 'lazy', decoding: 'async', draggable: 'false' });
  const barra = el('span', { class: 'figurinha__barra', 'aria-hidden': 'true' });
  const caixa = el(
    'div',
    {
      class: `figurinha figurinha--video${f.tipo === 'audio' ? ' figurinha--audio' : ''}${opcoes.noPainel === true ? ' figurinha--painel' : ''}`,
      'data-figurinha': dados,
      style: `aspect-ratio:${f.largura} / ${f.altura}`,
    },
    [capa, barra],
  );
  let video: HTMLVideoElement | null = null;
  let comSom = false;
  let voltas = 0;

  function garantirVideo(): HTMLVideoElement {
    if (video !== null) return video;
    const v = el('video', { class: 'figurinha__video', src: f.url, muted: '', playsinline: '', preload: 'auto', 'aria-hidden': 'true' }) as HTMLVideoElement;
    v.muted = true;
    v.style.borderRadius = cantos(f);
    v.addEventListener('playing', () => caixa.classList.add('is-tocando'));
    v.addEventListener('timeupdate', () => {
      const d = (f.duracaoMs ?? 0) / 1000 || v.duration;
      if (Number.isFinite(d) && d > 0) barra.style.width = `${Math.min(100, (v.currentTime / d) * 100)}%`;
    });
    v.addEventListener('ended', () => {
      if (!comSom) {
        v.currentTime = 0;
        void v.play().catch(() => undefined);
        return;
      }
      voltas += 1;
      if (voltas < 3) {
        v.currentTime = 0;
        void v.play().catch(() => undefined);
      } else parar();
    });
    caixa.insertBefore(v, barra);
    video = v;
    return v;
  }

  function tocarSemSom(): void {
    if (comSom) return;
    const v = garantirVideo();
    v.muted = true;
    void v.play().catch(() => undefined);
  }

  function parar(): void {
    if (comSom && comSomAgora === parar) comSomAgora = null;
    comSom = false;
    caixa.classList.remove('is-com-som', 'is-tocando');
    botaoSom?.setAttribute('aria-pressed', 'false');
    if (video === null) return;
    video.pause();
    video.currentTime = 0;
    video.muted = true;
    barra.style.width = '0';
  }

  function tocarComSom(): void {
    if (comSom) return parar();
    comSomAgora?.();
    comSomAgora = parar;
    const v = garantirVideo();
    comSom = true;
    voltas = 0;
    caixa.classList.add('is-com-som');
    botaoSom?.setAttribute('aria-pressed', 'true');
    v.muted = false;
    v.volume = Math.max(0, Math.min(1, volumeDosSons() / 100));
    v.currentTime = 0;
    void v.play().catch(() => parar());
  }

  const botaoSom =
    f.tipo === 'audio' && opcoes.noPainel !== true
      ? el('button', { class: 'figurinha__som', type: 'button', title: 'Ouvir com som', 'aria-label': 'Ouvir a figurinha com som', 'aria-pressed': 'false' }, ['🔊'])
      : null;
  if (botaoSom !== null) {
    botaoSom.addEventListener('click', (e) => {
      e.stopPropagation();
      tocarComSom();
    });
    // O toque longo (menu da mensagem) não pode disparar no botão.
    botaoSom.addEventListener('contextmenu', (e) => e.stopPropagation());
    caixa.append(botaoSom);
  } else if (opcoes.noPainel === true) {
    caixa.append(el('span', { class: 'figurinha__marca', 'aria-hidden': 'true' }, [f.tipo === 'audio' ? '🔊' : '▶']));
  } else {
    caixa.append(el('span', { class: 'figurinha__tag', 'aria-hidden': 'true' }, ['▶']));
  }

  if (temMouse()) {
    caixa.addEventListener('mouseenter', tocarSemSom);
    caixa.addEventListener('mouseleave', () => {
      if (!comSom) parar();
    });
  } else if (f.tipo === 'video' && opcoes.noPainel !== true && vistas !== null) {
    // Celular: a de vídeo toca em loop enquanto aparece; a com áudio espera o 🔊.
    caixa.addEventListener('figurinha-aparece', tocarSemSom);
    caixa.addEventListener('figurinha-some', () => {
      if (!comSom) parar();
    });
    vistas.observe(caixa);
  }

  if (id !== null) {
    montadas.set(id, caixa);
    // Guarda só as últimas 150 (as que saíram da tela há tempo saem primeiro).
    if (montadas.size > 150) {
      for (const [k, no] of montadas) {
        if (!no.isConnected) montadas.delete(k);
        if (montadas.size <= 120) break;
      }
    }
  }
  return caixa;
}
