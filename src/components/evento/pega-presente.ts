import { el } from '../../lib/dom';

/**
 * 0.15.5 PEGA-PRESENTE — o mini-jogo do Natal no Loft. 30 segundos: os
 * presentes caem, o trenó anda com o mouse, o dedo ou as setas. 🎁 = 1 ponto,
 * ⭐ = 3, carvão = −3 (e o trenó treme). Fica mais rápido com o tempo.
 *
 * Desenhado num <canvas> (sem biblioteca). Devolve os pontos quando acaba
 * (ou null se a pessoa fechou antes).
 */
interface Coisa {
  x: number;
  y: number;
  v: number;
  tipo: 'presente' | 'estrela' | 'carvao';
}

const EMOJI: Record<Coisa['tipo'], string> = { presente: '🎁', estrela: '⭐', carvao: '🪨' };
const VALOR: Record<Coisa['tipo'], number> = { presente: 1, estrela: 3, carvao: -3 };

export function jogarPegaPresente(segundos: number, aoTerminar: (pontos: number | null) => void): HTMLElement {
  const W = 360;
  const H = 480;
  const canvas = el('canvas', { class: 'pp-tela', width: W, height: H, 'aria-label': 'Pega-presente', role: 'img' }) as HTMLCanvasElement;
  const placar = el('div', { class: 'pp-placar', 'aria-live': 'polite' });
  const fechar = el('button', { class: 'pp-fechar', type: 'button', 'aria-label': 'Sair do jogo' }, ['×']);
  const caixa = el('div', { class: 'pp', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pega-presente', tabindex: -1 }, [
    el('div', { class: 'pp-quadro' }, [placar, canvas, fechar, el('p', { class: 'pp-dica' }, ['Mexa o mouse, arraste o dedo ou use as setas.'])]),
  ]);
  const ctx = canvas.getContext('2d')!;

  let treno = W / 2;
  let tremendo = 0;
  let pontos = 0;
  let coisas: Coisa[] = [];
  let inicio = 0;
  let ultimo = 0;
  let proxima = 0;
  let acabou = false;
  let quadro = 0;
  const setas = { esq: false, dir: false };

  function mover(xNaTela: number): void {
    const r = canvas.getBoundingClientRect();
    treno = Math.max(24, Math.min(W - 24, ((xNaTela - r.left) / r.width) * W));
  }
  canvas.addEventListener('pointermove', (e) => mover(e.clientX));
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    mover(e.clientX);
  });
  const tecla = (e: KeyboardEvent, apertou: boolean): void => {
    if (e.key === 'ArrowLeft' || e.key === 'a') setas.esq = apertou;
    if (e.key === 'ArrowRight' || e.key === 'd') setas.dir = apertou;
    if (apertou && e.key === 'Escape') sair(null);
  };
  const desce = (e: KeyboardEvent): void => tecla(e, true);
  const sobe = (e: KeyboardEvent): void => tecla(e, false);
  document.addEventListener('keydown', desce, true);
  document.addEventListener('keyup', sobe, true);

  function sair(resultado: number | null): void {
    if (acabou && resultado === null && caixa.isConnected === false) return;
    acabou = true;
    cancelAnimationFrame(quadro);
    document.removeEventListener('keydown', desce, true);
    document.removeEventListener('keyup', sobe, true);
    caixa.remove();
    aoTerminar(resultado);
  }
  fechar.addEventListener('click', () => sair(null));

  function sortear(t: number): void {
    const r = Math.random();
    const tipo: Coisa['tipo'] = r < 0.12 ? 'estrela' : r < 0.32 ? 'carvao' : 'presente';
    const rapidez = 140 + t * 7;
    coisas.push({ x: 20 + Math.random() * (W - 40), y: -20, v: rapidez * (0.8 + Math.random() * 0.4), tipo });
  }

  function desenhar(restam: number): void {
    // Céu de noite, neve, chão.
    const ceu = ctx.createLinearGradient(0, 0, 0, H);
    ceu.addColorStop(0, '#0b1730');
    ceu.addColorStop(1, '#1d3550');
    ctx.fillStyle = ceu;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgb(255 255 255 / 70%)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 97 + (ultimo / 30) * ((i % 3) + 1)) % W;
      const y = (i * 53 + ultimo / 12) % H;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = '#eef6ff';
    ctx.fillRect(0, H - 28, W, 28);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '28px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    for (const c of coisas) ctx.fillText(EMOJI[c.tipo], c.x, c.y);
    const tremor = tremendo > 0 ? Math.sin(ultimo / 20) * 5 : 0;
    ctx.font = '40px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.fillText('🛷', treno + tremor, H - 46);
    placar.textContent = `${pontos} ${pontos === 1 ? 'ponto' : 'pontos'} · ${Math.ceil(restam)} s`;
  }

  function passo(agora: number): void {
    if (acabou) return;
    if (inicio === 0) {
      inicio = agora;
      ultimo = agora;
    }
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    const t = (agora - inicio) / 1000;
    const restam = segundos - t;
    if (restam <= 0) {
      desenhar(0);
      acabou = true;
      document.removeEventListener('keydown', desce, true);
      document.removeEventListener('keyup', sobe, true);
      aoTerminar(pontos);
      return;
    }
    if (setas.esq) treno = Math.max(24, treno - 320 * dt);
    if (setas.dir) treno = Math.min(W - 24, treno + 320 * dt);
    proxima -= dt;
    if (proxima <= 0) {
      sortear(t);
      proxima = Math.max(0.28, 0.75 - t * 0.015);
    }
    tremendo = Math.max(0, tremendo - dt);
    const sobraram: Coisa[] = [];
    for (const c of coisas) {
      c.y += c.v * dt;
      const pegou = c.y > H - 66 && c.y < H - 26 && Math.abs(c.x - treno) < 34;
      if (pegou) {
        pontos = Math.max(0, pontos + VALOR[c.tipo]);
        if (c.tipo === 'carvao') tremendo = 0.4;
        continue;
      }
      if (c.y < H + 20) sobraram.push(c);
    }
    coisas = sobraram;
    desenhar(restam);
    quadro = requestAnimationFrame(passo);
  }

  requestAnimationFrame(() => {
    caixa.focus();
    quadro = requestAnimationFrame(passo);
  });
  return caixa;
}
