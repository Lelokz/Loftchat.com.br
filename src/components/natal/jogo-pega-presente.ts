import { COR, carvaoNovo, ctx2d, casinha, pinheiro, poste, presenteNovo, sorteador, tela, trenoDeLadoNovo } from './arte';
import type { CorDoPresenteNovo, Desenho } from './arte';
import type { Efeito } from './som';
import { escrever } from './texto-pixel';

/**
 * PEGA-PRESENTE — o mini-jogo 1 do Natal no Loft, em pixel art.
 *
 * - O trenó anda para a esquerda e para a direita (A/D ou setas; no celular,
 *   as duas setas grandes, uma para cada polegar).
 * - Caem PRESENTES (vermelho, verde, azul, roxo) e PEDRAS DE CARVÃO (escuras,
 *   redondas, com brasa: nunca parecem presente).
 * - PERDE se uma pedra bater no trenó ou se um presente cair no chão.
 * - MARCOS (10, 25, 50, 100, 200, 500, depois dobrando): a cada marco tudo
 *   fica mais rápido.
 *
 * JUSTO (29/11):
 * - Presente é fácil de pegar (a área de pegar é o trenó inteiro, mais metade
 *   do presente); a pedra só bate se o MIOLO dela encostar no CORPO do trenó.
 * - Antes de soltar qualquer coisa o jogo simula o caminho: a partir de onde o
 *   trenó está, com a velocidade dele, tem que existir um jeito de pegar TODOS
 *   os presentes no ar sem encostar em nenhuma pedra. Se não existir, aquilo
 *   não cai (`temCaminho`). O teste do robô joga milhares de partidas.
 *
 * A mesma tela no PC e no celular (240×400), então o recorde vale igual.
 */

export const LARGURA = 240;
export const ALTURA = 400;
const CHAO = 378; // onde o presente "cai no chão"
// 0.19.5: o trenó ficou 20% menor (46×33 com o contorno; era 56×41). Grande
// demais, ele pegava o presente E o carvão do lado sem dar tempo de desviar.
const TRENO_Y = 348; // topo do desenho do trenó (o saco); o esqui continua no chão
const LINHA_DE_PEGAR = TRENO_Y + 9; // a boca do trenó
const PEGA = 19; // |dx| até onde pega (trenó ~ 22 de cada lado + folga do presente)
const CORPO = { esq: -16, dir: 13, cima: TRENO_Y + 11, baixo: TRENO_Y + 21 }; // onde a pedra bate (sem o saco, o esqui e a ponta)
const MIOLO = 4.5; // raio do miolo da pedra
export const MARGEM_X = 24; // o trenó nunca passa daqui (metade dele)

/** Os marcos: 10, 25, 50, 100, 200, 500 e depois dobrando. */
export function marco(n: number): number {
  const fixos = [10, 25, 50, 100, 200, 500];
  return n < fixos.length ? fixos[n]! : 500 * 2 ** (n - fixos.length + 1);
}

/** O nível pelo total pego (0 = começo). */
export function nivelPor(pegos: number): number {
  let n = 0;
  while (pegos >= marco(n)) n++;
  return n;
}

/** Velocidades de cada nível (pixels por segundo; intervalo em segundos). */
export function ritmo(nivel: number, semFim = false): { queda: number; treno: number; intervalo: number; chanceRuim: number } {
  // Quanto mais alta a fase, menos presentes (mais carvão). No sem fim, o carvão
  // e o ritmo continuam subindo bem depois do teto do modo normal.
  return {
    queda: 62 * 1.17 ** nivel,
    treno: 160 * 1.13 ** nivel,
    intervalo: Math.max(semFim ? 0.2 : 0.26, 1.05 * 0.86 ** nivel),
    chanceRuim: Math.min(semFim ? 0.6 : 0.42, 0.22 + 0.035 * nivel),
  };
}

/** Presentes numa partida para ZERAR o Pega-presente (o modo normal acaba aí). */
export const PARA_ZERAR_O_PEGA = 200;


interface Coisa {
  x: number;
  /** Centro do desenho. */
  y: number;
  /** Velocidade de queda dela (fixa desde que soltou). */
  vy: number;
  bom: boolean;
  desenho: Desenho;
  /** Quando a base chega na boca do trenó (segundos do jogo). */
  chega: number;
  /** Fase do balanço (os presentes balançam de leve ao cair). */
  fase: number;
}

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vida: number;
  cor: string;
  tam: number;
}

interface Aviso {
  texto: string;
  x: number;
  y: number;
  vida: number;
  cor: string;
}

export interface Fim {
  pegos: number;
  nivel: number;
  segundos: number;
  motivo: 'carvao' | 'chao' | 'zerou';
}

const BONS: CorDoPresenteNovo[] = ['vermelho', 'verde', 'azul', 'roxo'];

/** O que a simulação do caminho precisa saber de cada coisa no ar. */
export interface NoAr {
  x: number;
  bom: boolean;
  /** Quando a base chega na boca do trenó. */
  chega: number;
  vy: number;
  meiaAltura: number;
}

/** O tempo em que uma pedra fica na altura do corpo do trenó: [entra, sai]. */
function janelaDaPedra(c: NoAr): [number, number] {
  // O miolo (centro) passa pela faixa do corpo, com o raio do miolo.
  const centroNaBoca = LINHA_DE_PEGAR - c.meiaAltura; // y do centro quando a base está na boca
  const entra = c.chega + (CORPO.cima - MIOLO - centroNaBoca) / c.vy;
  const sai = c.chega + (CORPO.baixo + MIOLO - centroNaBoca) / c.vy;
  return [entra, sai];
}

/**
 * Existe um jeito de pegar TODOS os presentes e não encostar em nenhuma pedra?
 * Guarda as FAIXAS de x onde o trenó pode estar e anda no tempo: a cada
 * momento as faixas crescem (o trenó anda no máximo `velocidade` por
 * segundo), uma pedra na altura do corpo corta um buraco nelas, e quando um
 * presente chega só sobra o pedaço embaixo dele. Se sumir tudo, não há
 * caminho. `folga` < 1 deixa a conta mais difícil que o jogo de verdade
 * (tempo de reação de gente).
 */
export function temCaminho(xTreno: number, agora: number, velocidade: number, coisas: readonly NoAr[], folga = 0.8): boolean {
  const bons = coisas.filter((c) => c.bom && c.chega > agora).sort((a, b) => a.chega - b.chega);
  const pedras = coisas
    .filter((c) => !c.bom)
    .map((c) => {
      const [entra, sai] = janelaDaPedra(c);
      // Onde o centro do trenó não pode estar enquanto ela passa.
      return { entra, sai, de: c.x - CORPO.dir - MIOLO - 2, ate: c.x - CORPO.esq + MIOLO + 2 };
    })
    .filter((p) => p.sai > agora);
  if (bons.length === 0 && pedras.length === 0) return true;
  // Até o último presente chegar E a última pedra passar.
  const fim = Math.max(bons[bons.length - 1]?.chega ?? agora, ...pedras.map((p) => p.sai));
  const v = velocidade * folga;
  const raio = PEGA * 0.8; // a área de pegar na conta é mais justa que a do jogo
  let faixas: Array<[number, number]> = [[xTreno, xTreno]];

  const crescer = (d: number): void => {
    const novas: Array<[number, number]> = [];
    for (const [a, b] of faixas) {
      const f: [number, number] = [Math.max(MARGEM_X, a - d), Math.min(LARGURA - MARGEM_X, b + d)];
      const u = novas[novas.length - 1];
      if (u !== undefined && f[0] <= u[1]) u[1] = Math.max(u[1], f[1]);
      else novas.push(f);
    }
    faixas = novas;
  };
  const tirar = (de: number, ate: number): void => {
    const novas: Array<[number, number]> = [];
    for (const [a, b] of faixas) {
      if (b < de || a > ate) novas.push([a, b]);
      else {
        if (a < de) novas.push([a, de - 0.01]);
        if (b > ate) novas.push([ate + 0.01, b]);
      }
    }
    faixas = novas;
  };

  let t = agora;
  for (const p of pedras) if (p.entra <= t) tirar(p.de, p.ate);
  if (faixas.length === 0) return false;
  let i = 0;
  while (t < fim - 1e-9 || i < bons.length) {
    const chega = i < bons.length ? bons[i]!.chega : fim;
    // Anda até a chegada do próximo presente, em passinhos só enquanto há pedra passando.
    while (t < chega) {
      const ativas = pedras.some((p) => p.entra <= t && p.sai > t);
      let ate = ativas ? Math.min(chega, t + 0.01) : chega;
      // Para exatamente quando uma pedra entra na altura do corpo.
      for (const p of pedras) if (p.entra > t && p.entra < ate) ate = p.entra;
      const antes = t;
      crescer(v * (ate - t));
      t = ate;
      // Toda pedra que esteve na altura do corpo neste trecho corta o buraco.
      for (const p of pedras) if (p.entra <= t && p.sai >= antes) tirar(p.de, p.ate);
      if (faixas.length === 0) return false;
    }
    // Chegou o presente (ou mais de um junto): só sobra quem está embaixo.
    while (i < bons.length && bons[i]!.chega <= t + 1e-9) {
      const x = bons[i]!.x;
      faixas = faixas.map(([a, b]) => [Math.max(a, x - raio), Math.min(b, x + raio)] as [number, number]).filter(([a, b]) => a <= b);
      if (faixas.length === 0) return false;
      i++;
    }
  }
  return true;
}

export class PegaPresente {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly fundo: HTMLCanvasElement;
  private treno = trenoDeLadoNovo();
  /** O trenó dourado (quem chegou na Vila no Rumo à Vila). */
  set dourado(sim: boolean) {
    this.treno = trenoDeLadoNovo(sim);
  }
  private readonly bons = BONS.map((c) => presenteNovo(c));
  private readonly pedra = carvaoNovo();
  private readonly sortear: () => number;

  private x = LARGURA / 2;
  private t = 0;
  private proxima = 0.6;
  private coisas: Coisa[] = [];
  private particulas: Particula[] = [];
  private avisos: Aviso[] = [];
  private flocos: Array<{ x: number; y: number; v: number; tam: number }> = [];
  private pegos = 0;
  private nivel = 0;
  private tremor = 0;
  private faixaDoNivel = 0;
  private apertado = 0;
  private acabou: Fim | null = null;
  private fimEm = 0;
  esquerda = false;
  direita = false;
  /** Sem o placar (o banner do Início usa a cena sem números). */
  mostrarPlacar = true;
  /** Os efeitos sonoros (a tela liga em som.ts). */
  som: (e: Efeito) => void = () => undefined;
  /** Só para o teste do robô: quantas vezes o jogo deixou de soltar algo por não ser justo. */
  recusas = 0;

  /** Modo sem fim (liberado para quem zerou): não para nos 200 e fica cada vez mais difícil. */
  readonly semFim: boolean;

  constructor(private readonly aoAcabar: (f: Fim) => void = () => undefined, semente = Date.now(), opcoes: { semFim?: boolean } = {}) {
    this.semFim = opcoes.semFim === true;
    this.canvas = tela(LARGURA, ALTURA);
    this.canvas.className = 'natal-jogo__tela';
    this.ctx = ctx2d(this.canvas);
    this.sortear = sorteador(semente);
    this.fundo = desenharFundo();
    const r = sorteador(7);
    for (let i = 0; i < 60; i++) this.flocos.push({ x: r() * LARGURA, y: r() * ALTURA, v: 8 + r() * 18, tam: r() < 0.2 ? 2 : 1 });
  }

  get placar(): { pegos: number; nivel: number; proximo: number } {
    return { pegos: this.pegos, nivel: this.nivel, proximo: marco(this.nivel) };
  }

  /** Para o robô do teste: onde está o trenó, o tempo e o que está no ar. */
  get estado(): { x: number; t: number; velocidade: number; coisas: NoAr[]; acabou: Fim | null } {
    return { x: this.x, t: this.t, velocidade: ritmo(this.nivel, this.semFim).treno, coisas: this.coisas.map((c) => this.noAr(c)), acabou: this.acabou };
  }

  private noAr(c: Coisa): NoAr {
    return { x: c.x, bom: c.bom, chega: c.chega, vy: c.vy, meiaAltura: c.desenho.height / 2 };
  }

  /** Um passo do jogo (`dt` em segundos). */
  passo(dt: number): void {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    for (const f of this.flocos) {
      f.y += f.v * dt;
      f.x += Math.sin((this.t + f.y) * 0.8) * 4 * dt;
      if (f.y > ALTURA) {
        f.y = -2;
        f.x = this.sortear() * LARGURA;
      }
    }
    this.particulas = this.particulas.filter((p) => {
      p.vida -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      return p.vida > 0;
    });
    this.avisos = this.avisos.filter((a) => {
      a.vida -= dt;
      a.y -= 22 * dt;
      return a.vida > 0;
    });
    this.tremor = Math.max(0, this.tremor - dt);
    this.faixaDoNivel = Math.max(0, this.faixaDoNivel - dt);
    this.apertado = Math.max(0, this.apertado - dt);
    if (this.acabou !== null) {
      if (this.t - this.fimEm > 1.1 && this.fimEm > 0) {
        this.fimEm = -1;
        this.aoAcabar(this.acabou);
      }
      return;
    }

    const r = ritmo(this.nivel, this.semFim);
    const dir = (this.direita ? 1 : 0) - (this.esquerda ? 1 : 0);
    this.x = Math.max(MARGEM_X, Math.min(LARGURA - MARGEM_X, this.x + dir * r.treno * dt));

    this.proxima -= dt;
    if (this.proxima <= 0) {
      this.soltar();
      this.proxima = r.intervalo * (0.75 + this.sortear() * 0.5);
    }

    const restam: Coisa[] = [];
    for (const c of this.coisas) {
      const antes = c.y + c.desenho.height / 2;
      c.y += c.vy * dt;
      const baixo = c.y + c.desenho.height / 2;
      const dx = c.x - this.x;
      // Presente: pega quando a base cruza a boca do trenó, em qualquer parte dele.
      if (c.bom && antes <= LINHA_DE_PEGAR + 6 && baixo >= LINHA_DE_PEGAR && Math.abs(dx) <= PEGA) {
        this.pegar(c);
        continue;
      }
      // Pedra: só o miolo contra o corpo (sem o saco, o esqui e a ponta).
      if (!c.bom) {
        const px = Math.max(CORPO.esq, Math.min(CORPO.dir, dx));
        const py = Math.max(CORPO.cima, Math.min(CORPO.baixo, c.y));
        if ((dx - px) ** 2 + (c.y - py) ** 2 <= MIOLO * MIOLO) {
          this.explodir(c.x, c.y, 'carvao');
          return;
        }
        // Fumacinha subindo da brasa.
        if (this.sortear() < dt * 10) { const brasa = this.sortear() < 0.4; this.particulas.push({ x: c.x + (this.sortear() - 0.5) * 8, y: c.y - 7, vx: (this.sortear() - 0.5) * 10, vy: -c.vy - 30, vida: 0.4, cor: brasa ? (this.sortear() < 0.5 ? '#ff4d2e' : '#ffb03a') : this.sortear() < 0.5 ? '#5d5876' : '#3b3650', tam: brasa ? 1 : 2 }); }
      }
      if (baixo >= CHAO) {
        if (c.bom) {
          this.explodir(c.x, CHAO - 4, 'chao');
          return;
        }
        this.fumaca(c.x, CHAO - 2);
        continue;
      }
      restam.push(c);
    }
    this.coisas = restam;
  }

  private pegar(c: Coisa): void {
    this.pegos++;
    this.apertado = 0.12;
    this.som('pegar');
    this.avisos.push({ texto: '+1', x: c.x, y: TRENO_Y - 8, vida: 0.6, cor: COR.amareloClaro });
    for (let i = 0; i < 8; i++) this.particulas.push({ x: c.x, y: TRENO_Y + 4, vx: (this.sortear() - 0.5) * 80, vy: -50 - this.sortear() * 60, vida: 0.45, cor: [COR.amareloClaro, COR.branco, COR.amarelo][i % 3]!, tam: 1 + (i % 2) });
    // Zerou (modo normal): 200 presentes numa partida. Fogos dourados e fim.
    if (!this.semFim && this.pegos >= PARA_ZERAR_O_PEGA) {
      this.som('recorde');
      for (let i = 0; i < 70; i++) {
        const a = this.sortear() * Math.PI * 2;
        const v = 40 + this.sortear() * 150;
        this.particulas.push({ x: this.x, y: TRENO_Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, vida: 0.8 + this.sortear() * 0.8, cor: [COR.amareloClaro, COR.amarelo, COR.branco, COR.vermelho][i % 4]!, tam: this.sortear() < 0.3 ? 3 : 2 });
      }
      this.acabou = { pegos: this.pegos, nivel: this.nivel, segundos: Math.round(this.t), motivo: 'zerou' };
      this.fimEm = this.t;
      return;
    }
    const novo = nivelPor(this.pegos);
    if (novo !== this.nivel) {
      this.nivel = novo;
      this.faixaDoNivel = 1.6;
      this.som('fase');
    }
  }

  private fumaca(x: number, y: number): void {
    for (let i = 0; i < 8; i++) this.particulas.push({ x, y, vx: (this.sortear() - 0.5) * 50, vy: -20 - this.sortear() * 40, vida: 0.5, cor: i % 2 ? '#3b3650' : '#5d5876', tam: 2 });
  }

  private explodir(x: number, y: number, motivo: Fim['motivo']): void {
    this.tremor = 0.5;
    this.som(motivo === 'carvao' ? 'explodir' : 'bater');
    const cores = motivo === 'carvao' ? [COR.amarelo, '#ff8a2a', COR.vermelho, '#3b3650', COR.branco] : [COR.vermelho, COR.amarelo, COR.verde, COR.branco];
    for (let i = 0; i < 56; i++) {
      const a = this.sortear() * Math.PI * 2;
      const v = 30 + this.sortear() * 140;
      this.particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, vida: 0.6 + this.sortear() * 0.7, cor: cores[i % cores.length]!, tam: this.sortear() < 0.3 ? 3 : 2 });
    }
    this.acabou = { pegos: this.pegos, nivel: this.nivel, segundos: Math.round(this.t), motivo };
    this.fimEm = this.t;
  }

  /** Solta uma coisa nova — só se, com ela, ainda existir caminho para pegar tudo. */
  private soltar(): void {
    const r = ritmo(this.nivel, this.semFim);
    const bom = this.sortear() >= r.chanceRuim;
    const desenho = bom ? this.bons[Math.floor(this.sortear() * this.bons.length)]! : this.pedra;
    const y = -desenho.height / 2;
    const chega = this.t + (LINHA_DE_PEGAR - (y + desenho.height / 2)) / r.queda;
    const meia = desenho.width / 2;
    const atuais = this.coisas.map((c) => this.noAr(c));
    for (let tentativa = 0; tentativa < 16; tentativa++) {
      const x = Math.round(meia + 4 + this.sortear() * (LARGURA - 2 * (meia + 4)));
      // O presente precisa cair onde o trenó alcança (não colado na parede).
      if (bom && (x < MARGEM_X - PEGA * 0.6 || x > LARGURA - MARGEM_X + PEGA * 0.6)) continue;
      const nova: NoAr = { x, bom, chega, vy: r.queda, meiaAltura: desenho.height / 2 };
      if (temCaminho(this.x, this.t, r.treno, [...atuais, nova])) {
        this.coisas.push({ x, y, vy: r.queda, bom, desenho, chega, fase: this.sortear() * 6 });
        return;
      }
    }
    this.recusas++;
  }

  /** Desenha o quadro atual. */
  desenhar(): void {
    const c = this.ctx;
    c.save();
    if (this.tremor > 0) c.translate(Math.round((this.sortear() - 0.5) * 6 * this.tremor * 2), Math.round((this.sortear() - 0.5) * 4 * this.tremor * 2));
    c.drawImage(this.fundo, 0, 0);
    // Estrelas piscando (por cima do fundo).
    const r = sorteador(42);
    for (let i = 0; i < 34; i++) {
      const sx = Math.floor(r() * LARGURA);
      const sy = Math.floor(r() * 200);
      const brilho = Math.sin(this.t * (1.5 + r() * 2) + i) > 0.6;
      if (!brilho) continue;
      c.fillStyle = COR.amareloClaro;
      c.fillRect(sx, sy, 1, 1);
      c.fillStyle = 'rgba(255,241,162,0.55)';
      c.fillRect(sx - 1, sy, 1, 1);
      c.fillRect(sx + 1, sy, 1, 1);
      c.fillRect(sx, sy - 1, 1, 1);
      c.fillRect(sx, sy + 1, 1, 1);
    }

    for (const p of this.coisas) {
      if (p.y < -24) continue;
      const w = p.desenho.width;
      const h = p.desenho.height;
      const x0 = Math.round(p.x - w / 2);
      const y0 = Math.round(p.y - h / 2);
      if (p.bom) {
        // O que é BOM brilha: duas estrelinhas que piscam em volta.
        const balanca = Math.round(Math.sin(this.t * 4 + p.fase) * 1);
        c.drawImage(p.desenho, x0 + balanca, y0);
        for (let k = 0; k < 2; k++) {
          const ciclo = (this.t * 1.6 + p.fase + k * 0.5) % 1;
          if (ciclo > 0.45) continue;
          const sx = k === 0 ? x0 - 3 : x0 + w + 1;
          const sy = k === 0 ? y0 + 3 : y0 + h - 6;
          c.fillStyle = COR.amareloClaro;
          c.fillRect(sx, sy, 1, 1);
          if (ciclo < 0.25) {
            c.fillStyle = 'rgba(255,241,162,0.7)';
            c.fillRect(sx - 1, sy, 1, 1);
            c.fillRect(sx + 1, sy, 1, 1);
            c.fillRect(sx, sy - 1, 1, 1);
            c.fillRect(sx, sy + 1, 1, 1);
          }
        }
      } else {
        // O que é RUIM queima: as brasas piscam (o desenho tem as brasas; aqui só o brilho delas).
        c.drawImage(p.desenho, x0, y0);
        if (Math.sin(this.t * 11 + p.fase) > 0.2) {
          c.fillStyle = 'rgba(255,120,60,0.55)';
          c.fillRect(x0 + 7, y0 + 3, 1, 1);
          c.fillRect(x0 + 4, y0 + 7, 1, 1);
          c.fillRect(x0 + 12, y0 + 10, 1, 1);
        }
      }
    }

    if (this.acabou === null || this.acabou.motivo !== 'carvao') {
      const aperta = this.apertado > 0 ? 1 : 0;
      const tw = this.treno.width;
      const th = this.treno.height;
      // Sombra no chão.
      c.fillStyle = 'rgba(70,80,150,0.35)';
      c.fillRect(Math.round(this.x - tw / 2) + 4, TRENO_Y + th - 3, tw - 8, 3);
      c.drawImage(this.treno, Math.round(this.x - tw / 2), TRENO_Y + aperta, tw, th - aperta);
    }

    for (const p of this.particulas) {
      c.fillStyle = p.cor;
      c.fillRect(Math.round(p.x), Math.round(p.y), p.tam, p.tam);
    }
    for (const f of this.flocos) {
      c.fillStyle = f.tam === 2 ? COR.branco : 'rgba(255,255,255,0.75)';
      c.fillRect(Math.round(f.x), Math.round(f.y), f.tam, f.tam);
    }
    for (const a of this.avisos) escrever(c, a.texto, a.x, a.y, { cor: a.cor }, 'meio');
    c.restore();
    if (this.mostrarPlacar) this.hud();
  }

  private hud(): void {
    const c = this.ctx;
    // Placar: presente + número grande.
    c.drawImage(this.bons[0]!, 8, 8);
    escrever(c, String(this.pegos), 30, 8, { tamanho: 16, cor: COR.branco, sombra: COR.roxo });
    if (this.semFim) escrever(c, 'SEM FIM', 8, 30, { cor: COR.amareloClaro, sombra: COR.roxo });
    // Nível e barra até o próximo marco.
    const anterior = this.nivel === 0 ? 0 : marco(this.nivel - 1);
    const proximo = marco(this.nivel);
    const k = (this.pegos - anterior) / (proximo - anterior);
    escrever(c, `FASE ${this.nivel + 1}`, LARGURA - 8, 8, { cor: COR.amareloClaro }, 'fim');
    c.fillStyle = COR.contorno;
    c.fillRect(LARGURA - 72, 20, 64, 7);
    c.fillStyle = '#2a2060';
    c.fillRect(LARGURA - 71, 21, 62, 5);
    c.fillStyle = COR.amarelo;
    c.fillRect(LARGURA - 71, 21, Math.round(62 * k), 5);
    c.fillStyle = COR.amareloClaro;
    c.fillRect(LARGURA - 71, 21, Math.round(62 * k), 1);
    escrever(c, `${proximo}`, LARGURA - 8, 30, { cor: COR.neveSombra }, 'fim');

    if (this.faixaDoNivel > 0) {
      const y = 150;
      c.fillStyle = 'rgba(20,13,36,0.78)';
      c.fillRect(0, y - 6, LARGURA, 40);
      c.fillStyle = COR.amarelo;
      c.fillRect(0, y - 6, LARGURA, 1);
      c.fillRect(0, y + 33, LARGURA, 1);
      escrever(c, `FASE ${this.nivel + 1}!`, LARGURA / 2, y, { tamanho: 16, cor: COR.amareloClaro, sombra: COR.vermelhoEscuro }, 'meio');
      escrever(c, 'ACELEROU!', LARGURA / 2, y + 20, { cor: COR.neve }, 'meio');
    }
  }

  /** Para as fotos da maquete: arruma uma cena parada (nível, pegos, coisas no ar). */
  montarCena(cena: { pegos: number; x: number; coisas: Array<{ x: number; y: number; bom: boolean; cor?: number }>; faixa?: boolean; t?: number }): void {
    this.pegos = cena.pegos;
    this.nivel = nivelPor(cena.pegos);
    this.x = cena.x;
    this.t = cena.t ?? 3.2;
    this.faixaDoNivel = cena.faixa === true ? 1 : 0;
    this.coisas = cena.coisas.map((c) => ({ x: c.x, y: c.y, vy: 0, bom: c.bom, chega: 0, fase: c.x, desenho: c.bom ? this.bons[(c.cor ?? 0) % this.bons.length]! : this.pedra }));
    this.avisos = [{ texto: '+1', x: cena.x, y: TRENO_Y - 14, vida: 0.4, cor: COR.amareloClaro }];
  }
}

/* ------------------------------------------------------------------ */
/* O CENÁRIO (desenhado uma vez)                                       */
/* ------------------------------------------------------------------ */

function desenharFundo(): HTMLCanvasElement {
  const W = LARGURA;
  const H = ALTURA;
  const c = tela(W, H);
  const x = ctx2d(c);
  const r = sorteador(2026);

  // Céu em faixas com pontilhado entre elas (o degradê do pixel art).
  const ceu = ['#0b0a26', '#110e33', '#18123f', '#20174d', '#2b1c5c', '#3a2468', '#4b2c72'];
  const faixa = 268 / ceu.length;
  for (let y = 0; y < 275; y++) {
    const i = Math.min(ceu.length - 1, Math.floor(y / faixa));
    const resto = (y % faixa) / faixa;
    for (let i2 = 0; i2 < W; i2++) {
      const prox = ceu[Math.min(ceu.length - 1, i + 1)]!;
      const pontilha = resto > 0.7 && (i2 + y) % 2 === 0;
      x.fillStyle = pontilha ? prox : ceu[i]!;
      x.fillRect(i2, y, 1, 1);
    }
  }
  // Estrelas paradas.
  for (let i = 0; i < 110; i++) {
    x.fillStyle = r() < 0.7 ? 'rgba(255,255,255,0.55)' : '#ffffff';
    x.fillRect(Math.floor(r() * W), Math.floor(r() * 225), 1, 1);
  }
  // Aurora (verde-água e roxo), em colunas que ondulam.
  for (let i = 0; i < W; i++) {
    const meio = 78 + Math.sin(i * 0.034) * 19 + Math.sin(i * 0.09 + 1) * 7;
    const alto = 27 + Math.sin(i * 0.052 + 2) * 9;
    for (let y = Math.floor(meio - alto); y < meio + 4; y++) {
      const k = (y - (meio - alto)) / (alto + 4);
      if (k < 0.15 && (i + y) % 2) continue;
      if (k < 0.3 && (i + y) % 3 === 0) continue;
      x.fillStyle = k > 0.75 ? 'rgba(76,231,178,0.42)' : k > 0.4 ? 'rgba(76,231,178,0.26)' : 'rgba(167,123,255,0.22)';
      x.fillRect(i, y, 1, 1);
    }
  }
  // Lua com brilho e crateras.
  const lx = 184;
  const ly = 50;
  for (let y = -22; y <= 22; y++) {
    for (let i = -22; i <= 22; i++) {
      const d = Math.hypot(i, y);
      if (d <= 12) x.fillStyle = (i - 4) ** 2 + (y + 3) ** 2 <= 9 || (i + 5) ** 2 + (y - 4) ** 2 <= 5 || (i - 2) ** 2 + (y - 7) ** 2 <= 2 ? '#e3d8b2' : i + y > 10 ? '#eadfbd' : '#f8f1d6';
      else if (d <= 16 && (i + y) % 2 === 0) x.fillStyle = 'rgba(248,241,214,0.12)';
      else if (d <= 20 && (i + y) % 4 === 0) x.fillStyle = 'rgba(248,241,214,0.07)';
      else continue;
      x.fillRect(lx + i, ly + y, 1, 1);
    }
  }
  // Montanhas do fundo: picos (ondas em "V" invertido) com neve abaixo do cume.
  const montanha = (base: number, amp: number, largura: number, fase: number, cor: string, sombra: string, neve: string, neveSombra: string): void => {
    const pico = (i: number): number => {
      const k = ((i + fase) % largura) / largura;
      const k2 = ((i + fase * 1.7) % (largura * 0.63)) / (largura * 0.63);
      return Math.max(1 - Math.abs(k - 0.5) * 2, 0.75 * (1 - Math.abs(k2 - 0.5) * 2));
    };
    for (let i = 0; i < W; i++) {
      const topo = Math.round(base - amp * pico(i));
      const subindo = pico(i + 1) > pico(i); // lado iluminado
      const linhaDaNeve = base - amp * 0.62 + ((i * 13) % 5) - 2;
      for (let y = topo; y < H; y++) {
        const naNeve = y < linhaDaNeve;
        x.fillStyle = naNeve ? (subindo ? neve : neveSombra) : subindo ? cor : sombra;
        x.fillRect(i, y, 1, 1);
      }
    }
  };
  montanha(267, 83, 160, 40, '#2e2766', '#241e55', '#d6ddff', '#9fa9e0', );
  montanha(293, 48, 99, 7, '#221d52', '#1b1745', '#b4bff2', '#7f8ccc');
  // Morro com pinheirinhos escuros.
  for (let i = 0; i < W; i++) {
    const topo = Math.round(301 - 8 * Math.sin(i * 0.03 + 1.3));
    x.fillStyle = '#18143d';
    x.fillRect(i, topo, 1, H - topo);
  }
  for (let i = 0; i < 22; i++) {
    const px = Math.floor(r() * W);
    const alt = 10 + Math.floor(r() * 11);
    const base = 304 - 8 * Math.sin(px * 0.03 + 1.3);
    for (let y = 0; y < alt; y++) {
      const m = Math.floor((y / alt) * 3);
      x.fillStyle = '#100d2c';
      x.fillRect(px - m, Math.round(base - alt + y), m * 2 + 1, 1);
    }
  }
  // A vila: casinhas, a árvore grande e um poste.
  const vila: Array<[Desenho, number]> = [
    [casinha(3), 6],
    [pinheiro(64, 9), 60],
    [casinha(8), 112],
    [poste(), 162],
    [casinha(5), 180],
  ];
  for (const [d, px] of vila) x.drawImage(d, px, 333 - d.height);
  // Chão de neve.
  for (let y = 330; y < H; y++) {
    for (let i = 0; i < W; i++) {
      const ondula = 332 + Math.round(Math.sin(i * 0.06) * 2);
      if (y < ondula) continue;
      const fundo = y > 386;
      x.fillStyle = y < ondula + 2 ? COR.branco : fundo ? ((i + y) % 2 ? COR.neveSombra : COR.neveFunda) : y > 373 && (i + y) % 2 === 0 ? COR.neveSombra : COR.neve;
      x.fillRect(i, y, 1, 1);
    }
  }
  // Brilhinhos na neve.
  for (let i = 0; i < 30; i++) {
    x.fillStyle = r() < 0.5 ? '#ffffff' : '#c8f0ff';
    x.fillRect(Math.floor(r() * W), 336 + Math.floor(r() * 48), 1, 1);
  }
  return c;
}
