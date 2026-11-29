import { COR, ctx2d, casinha, meiaDeCarvao, pinheiro, poste, presente, sorteador, tela, trenoDeLado } from './arte';
import type { CorDoPresente, Desenho } from './arte';
import { escrever } from './texto-pixel';

/**
 * PEGA-PRESENTE (0.19.5) — o mini-jogo 1 do Natal no Loft, em pixel art.
 *
 * - O trenó anda para a esquerda e para a direita (A/D ou setas; no celular,
 *   as duas setas grandes, uma para cada polegar).
 * - Caem presentes BONS (vermelho, verde, amarelo) e RUINS (preto de carvão e
 *   a meia de carvão).
 * - PERDE se um ruim encostar no trenó (explode) ou se um bom cair no chão.
 * - MARCOS (10, 25, 50, 100, 200, 500, depois dobrando): a cada marco tudo
 *   fica mais rápido — os presentes caem mais rápido e o trenó anda mais
 *   rápido.
 * - JUSTO: antes de soltar um presente o jogo confere que dá para chegar nele
 *   (a distância que o trenó anda até ele cair) e que um ruim nunca cai no
 *   caminho obrigatório entre dois bons.
 *
 * O jogo é o mesmo no PC e no celular (a mesma tela de 180×300), então o
 * recorde vale igual para todo mundo.
 */

export const LARGURA = 180;
export const ALTURA = 300;
const CHAO = 284; // onde o presente bom "cai no chão"
const TRENO_Y = 262; // topo do trenó
const MEIA_TRENO = 14; // metade da boca da sacola (onde pega)
const MEIA_CORPO = 17; // metade do corpo (onde o ruim bate)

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
export function ritmo(nivel: number): { queda: number; treno: number; intervalo: number; chanceRuim: number } {
  return {
    queda: 46 * 1.17 ** nivel,
    treno: 118 * 1.13 ** nivel,
    intervalo: Math.max(0.26, 1.05 * 0.86 ** nivel),
    chanceRuim: Math.min(0.42, 0.22 + 0.035 * nivel),
  };
}

interface Coisa {
  x: number;
  y: number;
  bom: boolean;
  desenho: Desenho;
  /** Quando chega na altura do trenó (segundos do jogo). */
  chega: number;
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
  motivo: 'carvao' | 'chao';
}

const BONS: CorDoPresente[] = ['vermelho', 'verde', 'amarelo'];

export class PegaPresente {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly fundo: HTMLCanvasElement;
  private readonly treno = trenoDeLado();
  private readonly bons = BONS.map((c) => presente(c));
  private readonly ruins = [presente('carvao'), meiaDeCarvao()];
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

  constructor(private readonly aoAcabar: (f: Fim) => void = () => undefined, semente = Date.now()) {
    this.canvas = tela(LARGURA, ALTURA);
    this.canvas.className = 'natal-jogo__tela';
    this.ctx = ctx2d(this.canvas);
    this.sortear = sorteador(semente);
    this.fundo = desenharFundo();
    const r = sorteador(7);
    for (let i = 0; i < 46; i++) this.flocos.push({ x: r() * LARGURA, y: r() * ALTURA, v: 6 + r() * 14, tam: r() < 0.2 ? 2 : 1 });
  }

  get placar(): { pegos: number; nivel: number; proximo: number } {
    return { pegos: this.pegos, nivel: this.nivel, proximo: marco(this.nivel) };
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

    const r = ritmo(this.nivel);
    const dir = (this.direita ? 1 : 0) - (this.esquerda ? 1 : 0);
    this.x = Math.max(MEIA_CORPO + 2, Math.min(LARGURA - MEIA_CORPO - 2, this.x + dir * r.treno * dt));

    this.proxima -= dt;
    if (this.proxima <= 0) {
      this.soltar();
      this.proxima = r.intervalo * (0.75 + this.sortear() * 0.5);
    }

    for (const c of this.coisas) c.y += r.queda * dt;
    const restam: Coisa[] = [];
    for (const c of this.coisas) {
      const baixo = c.y + c.desenho.height / 2;
      const dx = Math.abs(c.x - this.x);
      if (c.bom && baixo >= TRENO_Y + 4 && baixo <= TRENO_Y + 14 && dx <= MEIA_TRENO) {
        this.pegar(c);
        continue;
      }
      if (!c.bom && baixo >= TRENO_Y + 2 && c.y - c.desenho.height / 2 <= TRENO_Y + 16 && dx <= MEIA_CORPO + 4) {
        this.explodir(c.x, TRENO_Y + 6, 'carvao');
        return;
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
    this.avisos.push({ texto: '+1', x: c.x, y: TRENO_Y - 10, vida: 0.6, cor: COR.amareloClaro });
    for (let i = 0; i < 6; i++) this.particulas.push({ x: c.x, y: TRENO_Y, vx: (this.sortear() - 0.5) * 70, vy: -40 - this.sortear() * 60, vida: 0.45, cor: [COR.amareloClaro, COR.branco, COR.amarelo][i % 3]!, tam: 1 });
    const novo = nivelPor(this.pegos);
    if (novo !== this.nivel) {
      this.nivel = novo;
      this.faixaDoNivel = 1.6;
    }
  }

  private fumaca(x: number, y: number): void {
    for (let i = 0; i < 8; i++) this.particulas.push({ x, y, vx: (this.sortear() - 0.5) * 50, vy: -20 - this.sortear() * 40, vida: 0.5, cor: i % 2 ? '#3b3650' : '#5d5876', tam: 2 });
  }

  private explodir(x: number, y: number, motivo: Fim['motivo']): void {
    this.tremor = 0.5;
    const cores = motivo === 'carvao' ? [COR.amarelo, '#ff8a2a', COR.vermelho, '#3b3650', COR.branco] : [COR.vermelho, COR.amarelo, COR.verde, COR.branco];
    for (let i = 0; i < 46; i++) {
      const a = this.sortear() * Math.PI * 2;
      const v = 30 + this.sortear() * 120;
      this.particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, vida: 0.6 + this.sortear() * 0.7, cor: cores[i % cores.length]!, tam: this.sortear() < 0.3 ? 3 : 2 });
    }
    this.acabou = { pegos: this.pegos, nivel: this.nivel, segundos: Math.round(this.t), motivo };
    this.fimEm = this.t;
  }

  /**
   * Solta um presente novo — só num lugar JUSTO:
   *  - bom: o trenó consegue sair do bom anterior e chegar neste a tempo;
   *  - ruim: não cai em cima do caminho entre dois bons (o caminho reto que
   *    o trenó faria), nem perto de um bom que chega quase junto.
   */
  private soltar(): void {
    const r = ritmo(this.nivel);
    const bom = this.sortear() >= r.chanceRuim;
    const desenho = bom ? this.bons[Math.floor(this.sortear() * 3)]! : this.ruins[this.sortear() < 0.6 ? 0 : 1]!;
    const y = -desenho.height;
    const chega = this.t + (TRENO_Y + 8 - (y + desenho.height / 2)) / r.queda;
    const margem = 10;
    const bons = this.coisas.filter((c) => c.bom).sort((a, b) => a.chega - b.chega);

    const vale = (x: number): boolean => {
      if (bom) {
        const antes = [...bons].reverse().find((c) => c.chega <= chega);
        const depois = bons.find((c) => c.chega > chega);
        const alcanca = (a: { x: number; chega: number }, b: { x: number; chega: number }): boolean => Math.abs(a.x - b.x) - MEIA_TRENO * 1.4 <= r.treno * (b.chega - a.chega) * 0.85;
        const aqui = { x, chega };
        if (antes !== undefined && !alcanca(antes, aqui)) return false;
        if (antes === undefined && !alcanca({ x: this.x, chega: this.t }, aqui)) return false;
        if (depois !== undefined && !alcanca(aqui, depois)) return false;
        // Não cair em cima de um ruim que chega quase junto.
        return !this.coisas.some((c) => !c.bom && Math.abs(c.chega - chega) < 0.5 && Math.abs(c.x - x) < MEIA_CORPO * 2 + 8);
      }
      // Ruim: longe do caminho obrigatório.
      const antes = [...bons].reverse().find((c) => c.chega <= chega);
      const depois = bons.find((c) => c.chega > chega);
      if (antes === undefined && depois === undefined) return true;
      let caminho: number;
      if (antes !== undefined && depois !== undefined) {
        const k = (chega - antes.chega) / Math.max(0.01, depois.chega - antes.chega);
        caminho = antes.x + (depois.x - antes.x) * k;
      } else caminho = (antes ?? depois)!.x;
      const perto = [antes, depois].some((c) => c !== undefined && Math.abs(c.chega - chega) < 0.7 && Math.abs(c.x - x) < MEIA_CORPO * 2 + 10);
      return !perto && Math.abs(caminho - x) > MEIA_CORPO * 2 + 8;
    };

    for (let tentativa = 0; tentativa < 14; tentativa++) {
      const x = margem + 4 + this.sortear() * (LARGURA - 2 * (margem + 4));
      if (vale(x)) {
        this.coisas.push({ x, y, bom, desenho, chega });
        return;
      }
    }
    // Nenhum lugar justo agora: espera a próxima vez.
  }

  /** Desenha o quadro atual. */
  desenhar(): void {
    const c = this.ctx;
    c.save();
    if (this.tremor > 0) c.translate(Math.round((this.sortear() - 0.5) * 6 * this.tremor * 2), Math.round((this.sortear() - 0.5) * 4 * this.tremor * 2));
    c.drawImage(this.fundo, 0, 0);
    // Estrelas piscando (por cima do fundo).
    const r = sorteador(42);
    for (let i = 0; i < 26; i++) {
      const sx = Math.floor(r() * LARGURA);
      const sy = Math.floor(r() * 150);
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
      if (p.y < -20) continue;
      c.drawImage(p.desenho, Math.round(p.x - p.desenho.width / 2), Math.round(p.y - p.desenho.height / 2));
    }

    if (this.acabou === null || this.acabou.motivo === 'chao') {
      const aperta = this.apertado > 0 ? 1 : 0;
      const tw = this.treno.width;
      const th = this.treno.height;
      c.drawImage(this.treno, Math.round(this.x - tw / 2), TRENO_Y - 4 + aperta, tw, th - aperta);
      // Sombra no chão.
      c.fillStyle = 'rgba(70,80,150,0.35)';
      c.fillRect(Math.round(this.x - tw / 2) + 2, TRENO_Y + th - 3, tw - 4, 2);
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
    c.drawImage(this.bons[0]!, 6, 6);
    escrever(c, String(this.pegos), 24, 5, { tamanho: 16, cor: COR.branco, sombra: COR.roxo });
    // Nível e barra até o próximo marco.
    const anterior = this.nivel === 0 ? 0 : marco(this.nivel - 1);
    const proximo = marco(this.nivel);
    const k = (this.pegos - anterior) / (proximo - anterior);
    escrever(c, `FASE ${this.nivel + 1}`, LARGURA - 6, 6, { cor: COR.amareloClaro }, 'fim');
    c.fillStyle = COR.contorno;
    c.fillRect(LARGURA - 58, 17, 52, 6);
    c.fillStyle = '#2a2060';
    c.fillRect(LARGURA - 57, 18, 50, 4);
    c.fillStyle = COR.amarelo;
    c.fillRect(LARGURA - 57, 18, Math.round(50 * k), 4);
    c.fillStyle = COR.amareloClaro;
    c.fillRect(LARGURA - 57, 18, Math.round(50 * k), 1);
    escrever(c, `${proximo}`, LARGURA - 6, 25, { cor: COR.neveSombra }, 'fim');

    if (this.faixaDoNivel > 0) {
      const y = 112;
      c.fillStyle = 'rgba(20,13,36,0.78)';
      c.fillRect(0, y - 4, LARGURA, 34);
      c.fillStyle = COR.amarelo;
      c.fillRect(0, y - 4, LARGURA, 1);
      c.fillRect(0, y + 29, LARGURA, 1);
      escrever(c, `FASE ${this.nivel + 1}!`, LARGURA / 2, y, { tamanho: 16, cor: COR.amareloClaro, sombra: COR.vermelhoEscuro }, 'meio');
      escrever(c, 'ACELEROU!', LARGURA / 2, y + 18, { cor: COR.neve }, 'meio');
    }
  }

  /** Para as fotos da maquete: arruma uma cena parada (nível, pegos, presentes no ar). */
  montarCena(cena: { pegos: number; x: number; coisas: Array<{ x: number; y: number; bom: boolean; cor?: number }>; faixa?: boolean; t?: number }): void {
    this.pegos = cena.pegos;
    this.nivel = nivelPor(cena.pegos);
    this.x = cena.x;
    this.t = cena.t ?? 3.2;
    this.faixaDoNivel = cena.faixa === true ? 1 : 0;
    this.coisas = cena.coisas.map((c) => ({ x: c.x, y: c.y, bom: c.bom, chega: 0, desenho: c.bom ? this.bons[c.cor ?? 0]! : this.ruins[c.cor ?? 0]! }));
    this.avisos = [{ texto: '+1', x: cena.x, y: TRENO_Y - 16, vida: 0.4, cor: COR.amareloClaro }];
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
  const faixa = 200 / ceu.length;
  for (let y = 0; y < 206; y++) {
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
  for (let i = 0; i < 70; i++) {
    x.fillStyle = r() < 0.7 ? 'rgba(255,255,255,0.55)' : '#ffffff';
    x.fillRect(Math.floor(r() * W), Math.floor(r() * 170), 1, 1);
  }
  // Aurora (verde-água e roxo), em colunas que ondulam.
  for (let i = 0; i < W; i++) {
    const meio = 58 + Math.sin(i * 0.045) * 14 + Math.sin(i * 0.12 + 1) * 5;
    const alto = 20 + Math.sin(i * 0.07 + 2) * 7;
    for (let y = Math.floor(meio - alto); y < meio + 4; y++) {
      const k = (y - (meio - alto)) / (alto + 4);
      if (k < 0.15 && (i + y) % 2) continue;
      if (k < 0.3 && (i + y) % 3 === 0) continue;
      x.fillStyle = k > 0.75 ? 'rgba(76,231,178,0.42)' : k > 0.4 ? 'rgba(76,231,178,0.26)' : 'rgba(167,123,255,0.22)';
      x.fillRect(i, y, 1, 1);
    }
  }
  // Lua com brilho e crateras.
  const lx = 138;
  const ly = 38;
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
  montanha(200, 62, 120, 30, '#2e2766', '#241e55', '#d6ddff', '#9fa9e0', );
  montanha(220, 36, 74, 5, '#221d52', '#1b1745', '#b4bff2', '#7f8ccc');
  // Morro com pinheirinhos escuros.
  for (let i = 0; i < W; i++) {
    const topo = Math.round(226 - 6 * Math.sin(i * 0.04 + 1.3));
    x.fillStyle = '#18143d';
    x.fillRect(i, topo, 1, H - topo);
  }
  for (let i = 0; i < 16; i++) {
    const px = Math.floor(r() * W);
    const alt = 8 + Math.floor(r() * 8);
    const base = 228 - 6 * Math.sin(px * 0.04 + 1.3);
    for (let y = 0; y < alt; y++) {
      const m = Math.floor((y / alt) * 3);
      x.fillStyle = '#100d2c';
      x.fillRect(px - m, Math.round(base - alt + y), m * 2 + 1, 1);
    }
  }
  // A vila: casinhas, a árvore grande e um poste.
  const vila: Array<[Desenho, number]> = [
    [casinha(3), 4],
    [pinheiro(52, 9), 46],
    [casinha(8), 84],
    [poste(), 122],
    [casinha(5), 136],
  ];
  for (const [d, px] of vila) x.drawImage(d, px, 250 - d.height);
  // Chão de neve.
  for (let y = 248; y < H; y++) {
    for (let i = 0; i < W; i++) {
      const ondula = 249 + Math.round(Math.sin(i * 0.08) * 1.5);
      if (y < ondula) continue;
      const fundo = y > 290;
      x.fillStyle = y < ondula + 2 ? COR.branco : fundo ? ((i + y) % 2 ? COR.neveSombra : COR.neveFunda) : y > 280 && (i + y) % 2 === 0 ? COR.neveSombra : COR.neve;
      x.fillRect(i, y, 1, 1);
    }
  }
  // Brilhinhos na neve.
  for (let i = 0; i < 22; i++) {
    x.fillStyle = r() < 0.5 ? '#ffffff' : '#c8f0ff';
    x.fillRect(Math.floor(r() * W), 252 + Math.floor(r() * 36), 1, 1);
  }
  return c;
}
