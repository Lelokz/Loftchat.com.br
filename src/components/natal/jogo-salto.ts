import { COR, bonecoDeNeve, carvaoNovo, casinha, contornar, ctx2d, deTexto, pinheiro, pintar, presenteNovo, sorteador, tela, trenoDeLadoNovo } from './arte';
import type { Desenho } from './arte';
import type { Efeito } from './som';
import { escrever } from './texto-pixel';
import { bengalaDoce, bonecoDeGengibre, casaDeGengibre, cercaDeMadeira, coruja, placa, posteDeLuz, rocha } from './arte-vila';

/**
 * RUMO À VILA (0.19.5, o 3º jogo do Natal, ideia do Léo): o trenó corre sozinho
 * para a direita e PULA (toque = pulinho; segurar = pula mais alto) por cima de
 * 5 tipos de obstáculo, pegando os presentes do caminho, até a Vila do Papai
 * Noel, 5.000 m adiante.
 *
 * - O caminho é SEMPRE O MESMO (semente fixa): dá para aprender e melhorar, e
 *   o recorde de todo mundo vale igual.
 * - 5 trechos de 1.000 m (floresta, lago, vilarejo, montanha, vila) e o dia
 *   vira noite pelo caminho; a chegada é de noite, com as luzes acesas.
 * - 3 vidas (gorrinhos): bateu, perde um e pisca sem poder bater de novo.
 * - A velocidade sobe aos poucos e tem teto; cada obstáculo tem distância
 *   para o pulo que ele pede naquela velocidade (o teste do robô confere).
 */

export const LARGURA = 320;
export const ALTURA = 180;
/** Metros até a Vila. */
export const META = 5000;
/** Pixels por metro (a distância do placar). */
const PX = 8;
/** Onde fica o chão (topo da neve). */
const CHAO = 150;
/** Onde fica o trenó na tela. */
const TRENO_X = 54;
/** A fábrica fica a isto da linha de chegada (na tela, quando a câmera para). */
const FABRICA_X = 176;
/** Onde o trenó para, na porta da fábrica. */
const PORTA_X = FABRICA_X + 66 - 24;

// O pulo: toque = ~37 px (passa o carvão e a bola); segurando até 0,25 s = ~70 px (o pinheiro).
const GRAVIDADE = 750;
const GRAVIDADE_SEGURANDO = 260;
const IMPULSO = 236;
const SEGURAR_MAX = 0.25;

export type Obstaculo = 'carvao' | 'bola' | 'boneco' | 'pinheiro' | 'lago' | 'bengala' | 'gengibre' | 'casa' | 'cerca' | 'arremesso' | 'coruja';

/** Os obstáculos do ar: passa por baixo, no chão (pular é bater). */
export const NO_AR: readonly Obstaculo[] = ['arremesso', 'coruja'];

/** Os obstáculos de cada mapa (o primeiro de cada lista aparece mais). */
export const OBSTACULOS_DO_TRECHO: Obstaculo[][] = [
  ['carvao', 'carvao', 'boneco', 'boneco'],
  ['lago', 'lago', 'carvao', 'bola'],
  ['boneco', 'cerca', 'bola', 'arremesso'],
  ['pinheiro', 'pinheiro', 'lago', 'coruja'],
  ['gengibre', 'casa', 'bengala', 'arremesso'],
];

interface Coisa {
  tipo: Obstaculo | 'presente';
  /** Posição no mundo (pixels, a borda esquerda). */
  x: number;
  /** Altura do pé acima do chão (presentes no ar). */
  y: number;
  l: number;
  a: number;
  d: Desenho | null;
  /** Bola de neve: anda sozinha para a esquerda. */
  vx?: number;
  pego?: boolean;
}

export interface FimDoSalto {
  metros: number;
  presentes: number;
  segundos: number;
  chegou: boolean;
  semFim: boolean;
  /** O bônus em Loft Coins (antes do teto): presentes + metros, cada um pelos gorros que tinha na hora. */
  bonus: number;
}

/** O modo sem fim (liberado para quem chegou na Vila): começa mais rápido e acelera até este teto. */
const SEM_FIM_DE = 190;
const SEM_FIM_ATE = 260;

/** A velocidade (px/s) em cada ponto do caminho: 15 m/s no começo, 26 m/s no fim. */
export function velocidadeEm(xMundo: number): number {
  return 150 + 70 * Math.min(1, xMundo / (META * PX));
}

/** Os 5 trechos do caminho. */
export const TRECHOS = ['Floresta', 'Lago congelado', 'Vilarejo', 'Montanha', 'Vila do Papai Noel'] as const;

/** 0 = dia, 1 = noite, pela distância (o entardecer fica no meio do caminho). */
export function noite(metros: number): number {
  const s = (a: number, b: number): number => Math.max(0, Math.min(1, (metros - a) / (b - a)));
  const t = s(1700, 2900);
  return t * t * (3 - 2 * t);
}

/* -------------------------------- desenhos -------------------------------- */

const LETRAS: Record<string, string> = {
  W: '#ffffff', w: '#c4cdf0', R: '#e43b44', r: '#9e2438', G: '#3cb44b', g: '#1e6f3c', Y: '#ffcd3c', K: '#2a2736', k: '#47445a',
  S: '#f2c79b', s: '#c98b6a', B: '#9a5b2d',
};

/** Gorrinho do Papai Noel (as vidas). */
function gorro(cheio: boolean): Desenho {
  const g = ['.......WW', '.....RRWW', '...RRRRr.', '..RRRRRr.', '.RRRRRRr.', 'WWWWWWWWW', 'wwwwwwwww'];
  return contornar(deTexto(g, cheio ? LETRAS : { ...LETRAS, R: '#47445a', r: '#2a2736', W: '#6a6782', w: '#47445a' }));
}

/** Bola de neve rolando (o desenho gira em 4 quadros). */
function bolaDeNeve(quadro: number): Desenho {
  const r = 7.5;
  const d = pintar(16, 16, (x, y) => {
    const dx = x - 7.5;
    const dy = y - 7.5;
    if (dx * dx + dy * dy > r * r) return null;
    // Manchinhas de neve mais escura que giram com a bola.
    const a = Math.atan2(dy, dx) + (quadro * Math.PI) / 2;
    const raio = Math.hypot(dx, dy);
    if (raio > 3 && raio < 6 && Math.cos(a * 3) > 0.75) return COR.neveSombra;
    if (dx + dy > 6) return COR.neveSombra;
    return dx + dy < -5 ? COR.branco : COR.neve;
  });
  return contornar(d);
}

/** A entrega na chegada: começa em 1,9 s e leva 3 s; cada presente voa 0,5 s. */
const ENTREGA_DE = 1.9;
const ENTREGA_DURA = 3;
const VOO = 0.5;

/** A beira do lago rachado (o buraco é desenhado na hora). */
const LAGO_L = 100;

/** A fábrica de presentes da Vila (a chegada). */
function fabrica(): Desenho {
  const L = 132;
  const A = 104;
  const d = pintar(L, A, (x, y) => {
    // Chaminé grande (com fumaça desenhada à parte).
    if (x >= 98 && x <= 110 && y >= 6 && y <= 40) return y <= 9 ? COR.neve : (x + Math.floor(y / 4)) % 6 === 0 ? '#5a2830' : '#7a3238';
    // Telhado de neve em duas águas.
    const cx = x - 66;
    const telhado = 26 + Math.abs(cx) * 0.42;
    if (y < telhado) return null;
    if (y < telhado + 4) return y < telhado + 2 ? COR.branco : COR.neve;
    if (y < telhado + 6) return COR.neveSombra;
    // Colunas listradas de bengala nas pontas.
    if (x < 8 || x > L - 9) return (y + (x < 8 ? x : L - x)) % 8 < 4 ? COR.vermelho : COR.branco;
    // Porta grande, aberta e iluminada.
    if (Math.abs(cx) <= 13 && y >= 70) return y <= 71 ? COR.marromEscuro : Math.abs(cx) <= 11 ? (y < 76 ? COR.janelaBrilho : COR.janela) : COR.marrom;
    // Janelas redondas acesas em duas fileiras.
    for (const [jx, jy] of [[24, 52], [46, 52], [86, 52], [108, 52], [24, 80], [108, 80]] as const) {
      const r = Math.hypot(x - jx, y - jy);
      if (r <= 6) return r > 5 ? COR.marromEscuro : y < jy - 1 ? COR.janelaBrilho : COR.janela;
    }
    if (y >= A - 3) return COR.neve;
    return (Math.floor(y / 5) + (Math.floor(y / 5) % 2 === 0 ? 0 : Math.floor(x / 6))) % 2 === 0 ? '#b8323c' : '#a52a36';
  });
  const c = tela(L + 2, A + 2);
  const x = ctx2d(c);
  x.drawImage(contornar(d), 0, 0);
  // Placa em cima da porta.
  x.fillStyle = COR.contorno;
  x.fillRect(38, 58, 58, 12);
  x.fillStyle = COR.marrom;
  x.fillRect(39, 59, 56, 10);
  escrever(x, 'FABRICA', 67, 59, { cor: COR.amareloClaro }, 'meio');
  return c;
}

/** Duende (uns 9×13): gorro verde, roupa verde, braços pra cima quando comemora. */
function duende(comemora: boolean, roupa = 'G'): Desenho {
  const g = comemora
    ? ['....Y....', '...GG....', '..GGGG...', 'S.SSSS.S.', 'S.SKSK.S.', '.SSSSSS..', '..RRRR...', '..' + roupa + roupa + roupa + roupa + '...', '..' + roupa + roupa + roupa + roupa + '...', '..K..K...', '..K..K...']
    : ['....Y....', '...GG....', '..GGGG...', '..SSSS...', '..SKSK...', '..SSSS...', '..RRRR...', '.S' + roupa + roupa + roupa + roupa + 'S..', '..' + roupa + roupa + roupa + roupa + '...', '..K..K...', '..K..K...'];
  return contornar(deTexto(g, LETRAS));
}

/* --------------------------------- o jogo --------------------------------- */

export class RumoAVila {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sortear: () => number;
  private treno = trenoDeLadoNovo();
  private readonly des = {
    carvao: carvaoNovo(),
    bola: [0, 1, 2, 3].map(bolaDeNeve),
    boneco: bonecoDeNeve(),
    pinheiro: pinheiro(40, 3),
    presentes: [presenteNovo('vermelho'), presenteNovo('verde'), presenteNovo('azul'), presenteNovo('roxo')],
    gorro: gorro(true),
    gorroVazio: gorro(false),
    fabrica: fabrica(),
    duendes: [duende(false), duende(true), duende(false, 'R'), duende(true, 'R')],
    bengala: bengalaDoce(),
    gengibre: bonecoDeGengibre(),
    casa: casaDeGengibre(),
    cerca: cercaDeMadeira(),
    coruja: [coruja(0), coruja(1)],
    // O cenário em 3 camadas: longe (pequeno), meio e perto (grande).
    pinheiros: [
      [pinheiro(14, 1), pinheiro(17, 2), pinheiro(20, 3)],
      [pinheiro(24, 4), pinheiro(28, 5), pinheiro(32, 6)],
      [pinheiro(40, 7), pinheiro(46, 8), pinheiro(52, 9)],
    ],
    rochas: [[rocha(0, 1), rocha(0, 2)], [rocha(1, 3), rocha(1, 4)], [rocha(2, 5), rocha(2, 6)]],
    casas: [casinha(2), casinha(5), casinha(9)],
    poste: posteDeLuz(),
    bengalaLonge: bengalaDoce(),
  };
  private readonly placas = new Map<number, HTMLCanvasElement>();
  private coisas: Coisa[] = [];
  private readonly montanhas: HTMLCanvasElement;
  private readonly estrelas: Array<[number, number, number]> = [];

  /** Posição no mundo (px) e tempo. */
  private x = 0;
  private t = 0;
  /** O pulo: altura do trenó acima do chão e a velocidade dele. */
  private y = 0;
  private vy = 0;
  private segurando = false;
  private segurou = 0;
  vidas = 3;
  presentes = 0;
  /** O bônus: cada presente vale 1 e cada 30 m depois dos 1.000 valem 1, vezes os gorros/3 NA HORA. */
  bonus = 0;
  private piscando = 0;
  private tremor = 0;
  acabou: FimDoSalto | null = null;
  /** Chegou na Vila: a cena da chegada (segundos desde que chegou). */
  private chegada = -1;
  /** Onde o trenó está na tela (anda sozinho só na chegada, até a porta). */
  private trenoX = TRENO_X;
  private particulas: Array<{ x: number; y: number; vx: number; vy: number; vida: number; cor: string; tam: number }> = [];
  private avisos: Array<{ texto: string; vida: number; cor: string }> = [];
  som: (e: Efeito) => void = () => undefined;
  mostrarPlacar = true;

  /** Modo sem fim: caminho sorteado a cada partida, sem Vila, até acabarem os gorros. */
  readonly semFim: boolean;
  /** Onde entra o próximo obstáculo (o caminho é montado aos poucos, à frente do trenó). */
  private proximo = 70 * PX;
  /** Cópia do robô (teste): não monta caminho nem sorteia nada. */
  private simulando = false;
  /** Na chegada: quantos presentes já foram entregues na fábrica. */
  entregues = 0;

  constructor(
    private readonly aoAcabar: (f: FimDoSalto) => void = () => undefined,
    opcoes: { semFim?: boolean; semente?: number } = {},
  ) {
    this.canvas = tela(LARGURA, ALTURA);
    this.canvas.className = 'natal-jogo__tela';
    this.ctx = ctx2d(this.canvas);
    this.semFim = opcoes.semFim === true;
    // O caminho normal é sempre o mesmo (semente fixa); o sem fim muda a cada partida.
    this.sortear = sorteador(this.semFim ? (opcoes.semente ?? Math.floor(Math.random() * 1e9)) : 2026);
    if (this.semFim) this.proximo = 40 * PX;
    this.montarCaminho(this.semFim ? LARGURA * 3 : (META - 60) * PX);
    this.montanhas = this.desenharMontanhas();
    const r = sorteador(7);
    for (let i = 0; i < 70; i++) this.estrelas.push([Math.floor(r() * LARGURA * 2), Math.floor(r() * 90), r()]);
  }

  /** O trenó dourado (o prêmio de quem chegou na Vila). */
  set dourado(sim: boolean) {
    this.treno = trenoDeLadoNovo(sim);
  }

  /** Metros já andados. */
  get metros(): number {
    const m = Math.floor(this.x / PX);
    return this.semFim ? m : Math.min(META, m);
  }

  /** A velocidade aqui (px/s). */
  private velocidade(): number {
    return this.semFim ? Math.min(SEM_FIM_ATE, SEM_FIM_DE + this.x / PX / 75) : velocidadeEm(this.x);
  }

  /** O trecho do cenário (no sem fim, os 5 mapas se repetem; a fábrica não aparece). */
  private trechoEm(metros: number): number {
    const k = Math.max(0, Math.floor(metros / 1000));
    return this.semFim ? k % 5 : Math.min(4, k);
  }

  /** Dia/noite: no normal anoitece até a Vila; no sem fim vai e volta a cada 6.000 m. */
  private noiteAgora(): number {
    if (!this.semFim) return noite(this.metros);
    const k = this.metros % 6000;
    return noite(k < 3000 ? k : 6000 - k);
  }

  /* --------------------------- o caminho (fixo) --------------------------- */

  /** Monta o caminho até `ate` (px no mundo). */
  private montarCaminho(ate: number): void {
    const r = this.sortear;
    let x = this.proximo;
    while (x < ate) {
      const trecho = this.trechoEm(x / PX);
      const v = this.semFim ? Math.min(SEM_FIM_ATE, SEM_FIM_DE + x / PX / 75) : velocidadeEm(x);
      // Os primeiros 300 m só têm o carvão baixinho (aprender o toque); no sem fim, já vale tudo.
      const lista = !this.semFim && x < 300 * PX ? (['carvao'] as Obstaculo[]) : OBSTACULOS_DO_TRECHO[trecho]!;
      const tipo = lista[Math.floor(r() * lista.length)]!;
      const o = this.obstaculo(tipo, x);
      this.coisas.push(o);
      const noAr = NO_AR.includes(tipo);
      // Presentes: num arco BEM por cima do obstáculo (na altura do pulo que ele pede);
      // nada em cima do que anda (bola, bola arremessada, coruja): esses deixam uma fila no chão.
      const alto: Partial<Record<Obstaculo, number>> = { carvao: 44, bengala: 44, boneco: 58, gengibre: 58, cerca: 56, pinheiro: 70, casa: 70, lago: 40 };
      const arco = alto[tipo];
      if (arco !== undefined && r() < 0.55) {
        const meio = o.x + o.l / 2 - 8;
        for (let k = -1; k <= 1; k++) this.coisas.push(this.presente(meio + k * 18, arco - Math.abs(k) * 9));
      }
      // Espaço até o próximo: tempo de cair + reagir, e mais um pouco sorteado.
      const respiro = v * (1.05 + r() * 1.3) + o.l + (noAr || tipo === 'bola' ? v * 0.6 : 0);
      if (r() < (noAr ? 0.8 : 0.45)) {
        const n = 3 + Math.floor(r() * 3);
        const de = o.x + o.l + v * 0.5;
        for (let k = 0; k < n; k++) this.coisas.push(this.presente(de + k * 20, 0));
      }
      x += respiro + (trecho >= 3 ? 0 : v * 0.25);
    }
    this.proximo = x;
  }

  private obstaculo(tipo: Obstaculo, x: number): Coisa {
    switch (tipo) {
      case 'carvao':
        return { tipo, x, y: 0, l: this.des.carvao.width, a: this.des.carvao.height, d: this.des.carvao };
      case 'bola':
        return { tipo, x, y: 0, l: 18, a: 18, d: null, vx: -55 };
      case 'boneco':
        return { tipo, x, y: 0, l: this.des.boneco.width, a: this.des.boneco.height, d: this.des.boneco };
      case 'pinheiro':
        return { tipo, x, y: 0, l: this.des.pinheiro.width, a: this.des.pinheiro.height, d: this.des.pinheiro };
      case 'lago':
        return { tipo, x, y: 0, l: LAGO_L, a: 0, d: null };
      case 'bengala':
        return { tipo, x, y: 0, l: this.des.bengala.width, a: this.des.bengala.height, d: this.des.bengala };
      case 'gengibre':
        return { tipo, x, y: 0, l: this.des.gengibre.width, a: this.des.gengibre.height, d: this.des.gengibre };
      case 'casa':
        return { tipo, x, y: 0, l: this.des.casa.width, a: this.des.casa.height, d: this.des.casa };
      case 'cerca':
        return { tipo, x, y: 0, l: this.des.cerca.width, a: this.des.cerca.height, d: this.des.cerca };
      // Do ar: a bola arremessada vem rápido na altura do pulo; a coruja, devagar, batendo asa.
      case 'arremesso':
        return { tipo, x: x + 120, y: 25, l: 16, a: 16, d: null, vx: -120 };
      case 'coruja':
        return { tipo, x: x + 40, y: 27, l: this.des.coruja[0]!.width, a: this.des.coruja[0]!.height, d: null, vx: -35 };
    }
  }

  private presente(x: number, y: number): Coisa {
    const d = this.des.presentes[Math.floor(this.sortear() * 4)]!;
    return { tipo: 'presente', x, y, l: d.width, a: d.height, d };
  }

  /* ------------------------------- controles ------------------------------ */

  /** Apertou (espaço, clique ou dedo na tela). */
  apertar(): void {
    if (this.acabou !== null || this.chegada >= 0) return;
    this.segurando = true;
    if (this.y === 0) {
      this.vy = IMPULSO;
      this.segurou = 0;
      this.som('faixa');
    }
  }

  /** Soltou: o pulo para de subir. */
  soltar(): void {
    this.segurando = false;
  }

  /* --------------------------------- passo -------------------------------- */

  passo(dt: number): void {
    // O primeiro quadro pode vir com o tempo "para trás" (o relógio do navegador): nunca anda para trás.
    dt = Math.max(0, Math.min(dt, 0.05));
    this.t += dt;
    this.piscando = Math.max(0, this.piscando - dt);
    this.tremor = Math.max(0, this.tremor - dt);
    this.avisos = this.avisos.filter((a) => (a.vida -= dt) > 0);
    this.particulas = this.particulas.filter((p) => {
      p.vida -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      return p.vida > 0;
    });
    if (this.acabou !== null) return;
    if (this.chegada >= 0) {
      this.passoDaChegada(dt);
      return;
    }

    const v = this.velocidade();
    const antes = this.x / PX;
    this.x += v * dt;
    const depois = this.x / PX;
    if (depois > 1000) this.bonus += ((depois - Math.max(1000, antes)) / 30) * (this.vidas / 3);
    // Sem fim: monta o caminho à frente e esquece o que ficou para trás.
    if (this.semFim && !this.simulando && this.proximo < this.x + LARGURA * 3) {
      this.montarCaminho(this.x + LARGURA * 4);
      this.coisas = this.coisas.filter((c) => c.x + c.l > this.x - LARGURA);
    }
    for (const c of this.coisas) if (c.vx !== undefined && c.x - this.x < LARGURA + 40) c.x += c.vx * dt;

    // O pulo (variável: segurando, a gravidade é menor por até 0,28 s).
    if (this.y > 0 || this.vy > 0) {
      const leve = this.segurando && this.vy > 0 && this.segurou < SEGURAR_MAX;
      if (leve) this.segurou += dt;
      this.vy -= (leve ? GRAVIDADE_SEGURANDO : GRAVIDADE) * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
      }
    }
    this.bater();
    if (!this.semFim && this.x >= META * PX) this.chegar();
  }

  /** A caixa do trenó (um pouco menor que o desenho: só o corpo e o esqui). */
  private caixa(): { esq: number; dir: number; baixo: number; cima: number } {
    const esq = this.x + 6;
    return { esq, dir: esq + this.treno.width - 14, baixo: this.y, cima: this.y + this.treno.height - 12 };
  }

  private bater(): void {
    const t = this.caixa();
    const meio = (t.esq + t.dir) / 2;
    for (const c of this.coisas) {
      if (c.pego === true) continue;
      if (c.x > t.dir + 4 || c.x + c.l < t.esq - 4) continue;
      if (c.tipo === 'presente') {
        if (c.x < t.dir && c.x + c.l > t.esq && c.y < t.cima && c.y + c.a > t.baixo) {
          c.pego = true;
          this.presentes++;
          this.bonus += this.vidas / 3;
          this.som('pegar');
          // Pegou vários seguidos: o mesmo aviso vai somando (+2, +3…) em vez de empilhar.
          const ultimo = this.avisos.find((a) => a.texto.startsWith('+'));
          if (ultimo !== undefined && ultimo.vida > 0.15) {
            ultimo.texto = `+${Number(ultimo.texto.slice(1)) + 1}`;
            ultimo.vida = 0.6;
          } else this.avisos.push({ texto: '+1', vida: 0.6, cor: COR.amareloClaro });
        }
        continue;
      }
      if (this.piscando > 0) continue;
      let bateu: boolean;
      if (c.tipo === 'lago') bateu = this.y === 0 && meio > c.x + 8 && meio < c.x + c.l - 8;
      else if (c.tipo === 'pinheiro' || c.tipo === 'casa') {
        // Pinheiro (triângulo) e casinha (parede + telhado): a altura que vale é a do ponto mais perto do trenó.
        const centro = c.x + c.l / 2;
        const longe = Math.max(0, t.esq - centro, centro - t.dir);
        const parede = c.tipo === 'casa' ? 22 : 0;
        const alto = parede + (c.a - parede) * Math.max(0, 1 - longe / (c.l / 2));
        bateu = c.x + 3 < t.dir && c.x + c.l - 3 > t.esq && t.baixo < alto - 3;
      } else if (NO_AR.includes(c.tipo)) bateu = c.x + 3 < t.dir && c.x + c.l - 3 > t.esq && t.cima > c.y + 3 && t.baixo < c.y + c.a - 3;
      else bateu = c.x + 3 < t.dir && c.x + c.l - 3 > t.esq && t.baixo < c.a - 3;
      if (!bateu) continue;
      c.pego = true;
      this.vidas--;
      this.piscando = 1.5;
      this.tremor = 0.3;
      this.som('bater');
      if (this.vidas <= 0) {
        this.som('explodir');
        this.fim(false);
        return;
      }
    }
  }

  private chegar(): void {
    this.chegada = 0;
    this.y = 0;
    this.vy = 0;
    this.som('recorde');
  }

  /**
   * A chegada: o trenó desliza até a porta da fábrica, os presentes descarregam
   * contados (voam do saco para a porta) e os duendes comemoram com fogos.
   */
  private passoDaChegada(dt: number): void {
    this.chegada += dt;
    // A câmera para; o trenó desliza freando até a porta da fábrica.
    const k = Math.min(1, this.chegada / 1.8);
    this.trenoX = TRENO_X + (PORTA_X - TRENO_X) * (1 - (1 - k) ** 3);
    // A entrega: de 1,9 s a 4,9 s, todos os presentes, um atrás do outro.
    const alvo = Math.floor(this.presentes * Math.max(0, Math.min(1, (this.chegada - ENTREGA_DE) / ENTREGA_DURA)));
    while (this.entregues < alvo) {
      this.entregues++;
      if (this.voando.length < 14) this.voando.push({ t: 0, cor: this.entregues % 4 });
      if (this.entregues % 6 === 1) this.som('pegar');
    }
    this.voando = this.voando.filter((v) => (v.t += dt) < VOO);
    if (this.chegada > 1.2 && this.sortear() < dt * 3) this.fogos(40 + this.sortear() * 240, 20 + this.sortear() * 50);
    if (this.chegada > ENTREGA_DE + ENTREGA_DURA + 1.6) this.fim(true);
  }

  /** Os presentes voando do saco para a porta da fábrica (t = segundos de voo). */
  private voando: Array<{ t: number; cor: number }> = [];

  private fogos(x: number, y: number): void {
    const cores = [COR.vermelho, COR.amarelo, COR.verdeClaro, '#5fd0ff', COR.roxoClaro, COR.branco];
    const cor = cores[Math.floor(this.sortear() * cores.length)]!;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const v = 50 + this.sortear() * 30;
      this.particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 0.9 + this.sortear() * 0.4, cor, tam: i % 3 === 0 ? 2 : 1 });
    }
    this.som('moeda');
  }

  private fim(chegou: boolean): void {
    this.acabou = { metros: this.metros, presentes: this.presentes, segundos: Math.round(this.t), chegou, semFim: this.semFim, bonus: Math.floor(this.bonus) };
    if (this.simulando) return;
    setTimeout(() => this.aoAcabar(this.acabou!), chegou ? 200 : 900);
  }

  /**
   * Uma cópia do jogo agora, para o robô do teste experimentar um pulo sem
   * mexer no jogo de verdade (só as coisas por perto; não desenha nem sorteia).
   */
  clonar(): RumoAVila {
    const k = Object.create(RumoAVila.prototype) as RumoAVila;
    Object.assign(k, this);
    const perto = (c: Coisa): boolean => c.x + c.l > this.x - 40 && c.x < this.x + LARGURA * 2;
    k.coisas = this.coisas.filter(perto).map((c) => ({ ...c }));
    k.particulas = [];
    k.avisos = [];
    k.voando = [];
    k.simulando = true;
    k.som = () => undefined;
    return k;
  }

  /** No chão? (o robô só pula do chão) */
  get noChao(): boolean {
    return this.y === 0 && this.vy === 0;
  }

  /* -------------------------------- desenho ------------------------------- */

  private desenharMontanhas(): HTMLCanvasElement {
    const W = LARGURA * 2;
    const c = tela(W, ALTURA);
    const x = ctx2d(c);
    const r = sorteador(11);
    const picos: Array<[number, number]> = [];
    const inclina: number[] = [];
    for (let px = -60; px < W + 60; px += 70 + Math.floor(r() * 60)) {
      picos.push([px, 46 + Math.floor(r() * 34)]);
      inclina.push(0.55 + r() * 0.35);
    }
    for (let i = 0; i < W; i++) {
      let topo = ALTURA;
      let qual = 0;
      picos.forEach(([px, py], k) => {
        const t = py + Math.abs(i - px) * inclina[k]!;
        if (t < topo) {
          topo = t;
          qual = k;
        }
      });
      topo = Math.round(topo);
      // A montanha (a cor vem por cima, no desenhar, com o tom do céu).
      x.fillStyle = '#000';
      x.fillRect(i, topo, 1, CHAO - topo);
      // Neve no pico: desce mais no meio e acaba em "dentinhos" de 2 px.
      const [px, py] = picos[qual]!;
      const fundo = py + 16 - Math.min(10, Math.abs(i - px) * 0.25) + (Math.floor(i / 2) % 2) * 2;
      if (fundo > topo) {
        x.fillStyle = '#fff';
        x.fillRect(i, topo, 1, Math.min(CHAO, fundo) - topo);
      }
    }
    return c;
  }

  desenhar(): void {
    const c = this.ctx;
    const W = LARGURA;
    const n = this.noiteAgora();
    const trecho = this.trechoEm(this.metros);
    c.save();
    if (this.tremor > 0) c.translate(Math.round((this.sortear() - 0.5) * 6), Math.round((this.sortear() - 0.5) * 4));

    // Céu: dia azul → entardecer laranja → noite roxa.
    const mistura = (a: string, b: string, t: number): string => {
      const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
      const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
      return `rgb(${pa.map((v, i) => Math.round(v + (pb[i]! - v) * t)).join(',')})`;
    };
    const tarde = Math.max(0, 1 - Math.abs(n - 0.5) * 2.2);
    const topo = n < 0.5 ? mistura('#4f8fe0', '#3b3a8a', n * 2) : mistura('#3b3a8a', '#0f0b2a', (n - 0.5) * 2);
    const baixo = n < 0.5 ? mistura('#cfe6ff', '#ff9e6b', n * 2) : mistura('#ff9e6b', '#3a2a6e', (n - 0.5) * 2);
    for (let y = 0; y < CHAO; y += 4) {
      c.fillStyle = mistura(rgbParaHex(topo), rgbParaHex(baixo), y / CHAO);
      c.fillRect(0, y, W, 4);
    }
    // Estrelas e lua (de noite); sol (de dia).
    if (n > 0.55) {
      const a = (n - 0.55) / 0.45;
      for (const [sx, sy, b] of this.estrelas) {
        const px = Math.floor(((sx - this.x * 0.02) % (W * 2) + W * 2) % (W * 2));
        if (px >= W) continue;
        const brilha = Math.sin(this.t * 2 + b * 9) > 0.3;
        c.fillStyle = `rgba(255,255,255,${a * (brilha ? 1 : 0.5)})`;
        c.fillRect(px, sy, 1, 1);
      }
      c.fillStyle = `rgba(255,248,210,${a})`;
      c.beginPath();
      c.arc(262, 30, 11, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(230,220,170,${a})`;
      c.fillRect(256, 26, 3, 3);
      c.fillRect(265, 33, 4, 3);
    } else {
      const altura = 30 + n * 140;
      c.fillStyle = tarde > 0.3 ? '#ffb46b' : '#fff3b0';
      c.beginPath();
      c.arc(250, altura, 13, 0, Math.PI * 2);
      c.fill();
    }

    // Montanhas ao longe (pintadas com o tom do céu).
    const mx = Math.floor(((-this.x * 0.08) % (W * 2) + W * 2) % (W * 2));
    const montanha = n < 0.5 ? mistura('#7f9fd8', '#5a4c8e', n * 2) : mistura('#5a4c8e', '#2a2152', (n - 0.5) * 2);
    const neveDaMontanha = n < 0.5 ? mistura('#f4f8ff', '#ffd9c2', n * 2) : mistura('#ffd9c2', '#8f86c4', (n - 0.5) * 2);
    const pintadas = this.montanhasPintadas(montanha, neveDaMontanha);
    for (const off of [mx - W * 2, mx]) c.drawImage(pintadas, off, 0);

    // O cenário em 3 camadas (longe, meio, perto), cada uma com o seu morro e a sua névoa.
    this.cenario(c, n);

    // O chão de neve.
    c.fillStyle = n < 0.6 ? '#eef3ff' : mistura('#eef3ff', '#9aa4d6', (n - 0.6) / 0.4);
    c.fillRect(0, CHAO, W, ALTURA - CHAO);
    c.fillStyle = n < 0.6 ? '#c9d3f3' : mistura('#c9d3f3', '#6f78b0', (n - 0.6) / 0.4);
    c.beginPath();
    for (let i = 0; i < W; i += 1) {
      const wx = Math.floor(this.x) + i;
      if ((wx * 13) % 29 === 0) c.rect(i, CHAO + 6 + ((wx * 7) % 18), 2, 1);
    }
    c.fill();
    c.fillRect(0, CHAO, W, 1);

    // Os obstáculos e os presentes.
    for (const o of this.coisas) {
      const sx = Math.round(o.x - this.x + TRENO_X);
      if (sx > W + 10 || sx + o.l < -10) continue;
      if (o.tipo === 'presente') {
        if (o.pego === true) continue;
        const flutua = o.y > 0 ? Math.round(Math.sin(this.t * 4 + o.x) * 1.5) : 0;
        c.drawImage(o.d!, sx, CHAO - o.y - o.a + flutua);
        continue;
      }
      if (o.tipo === 'lago') {
        this.lago(c, sx, n);
        continue;
      }
      if (o.tipo === 'bola') {
        const q = this.des.bola[Math.floor((this.t * 10 + o.x) % 4)]!;
        c.drawImage(q, sx + 1, CHAO - 17);
        continue;
      }
      if (o.tipo === 'arremesso') {
        // Bola de neve voando reto, com o rastro de neve atrás.
        const q = this.des.bola[Math.floor((this.t * 16) % 4)]!;
        const y = CHAO - o.y - o.a;
        c.fillStyle = n > 0.6 ? 'rgba(200,210,255,0.5)' : 'rgba(255,255,255,0.75)';
        for (let k = 1; k <= 3; k++) c.fillRect(sx + 14 + k * 5, y + 4 + k, 4, 2);
        c.drawImage(q, sx, y);
        continue;
      }
      if (o.tipo === 'coruja') {
        const q = this.des.coruja[Math.floor(this.t * 6) % 2]!;
        c.drawImage(q, sx, CHAO - o.y - o.a + Math.round(Math.sin(this.t * 6) * 1.2));
        continue;
      }
      c.drawImage(o.d!, sx, CHAO - o.a + (o.tipo === 'pinheiro' ? 2 : 1));
    }

    // A Vila no fim do caminho.
    const fx = Math.round(META * PX + FABRICA_X - this.x);
    if (!this.semFim && fx < W + 10) this.vila(c, fx);

    // O trenó.
    if (this.piscando === 0 || Math.floor(this.t * 12) % 2 === 0) {
      const tw = this.treno.width;
      const th = this.treno.height;
      const sombra = Math.max(4, tw - 10 - Math.round(this.y / 3));
      c.fillStyle = 'rgba(60,70,140,0.3)';
      c.fillRect(this.trenoX + Math.round((tw - sombra) / 2), CHAO + 1, sombra, 2);
      const balanco = this.y === 0 ? Math.round(Math.sin(this.t * 16) * 0.6) : 0;
      c.drawImage(this.treno, Math.round(this.trenoX), CHAO - th - Math.round(this.y) + 2 + balanco);
    }

    // Os presentes da entrega: pulam do saco e entram pela porta da fábrica.
    for (const v of this.voando) {
      const k = v.t / VOO;
      const de = [this.trenoX + 14, CHAO - 34];
      const ate = [FABRICA_X + 66 - 8, CHAO - 22];
      const px = de[0]! + (ate[0]! - de[0]!) * k;
      const py = de[1]! + (ate[1]! - de[1]!) * k - Math.sin(k * Math.PI) * 26;
      c.drawImage(this.des.presentes[v.cor]!, Math.round(px), Math.round(py));
    }

    for (const p of this.particulas) {
      c.fillStyle = p.cor;
      c.fillRect(Math.round(p.x), Math.round(p.y), p.tam + 1, p.tam + 1);
    }
    c.restore();
    if (this.mostrarPlacar) this.hud(trecho);
  }

  private pintura: { chave: string; c: HTMLCanvasElement } | null = null;

  /** As montanhas na cor do céu de agora (refeitas só quando a cor muda). */
  private montanhasPintadas(cor: string, neve: string): HTMLCanvasElement {
    const chave = cor + neve;
    if (this.pintura?.chave === chave) return this.pintura.c;
    const img = this.montanhas;
    const tmp = tela(img.width, img.height);
    const t = ctx2d(tmp);
    t.drawImage(img, 0, 0);
    const dados = t.getImageData(0, 0, img.width, img.height);
    const [r1, g1, b1] = rgb(cor);
    const [r2, g2, b2] = rgb(neve);
    const p = dados.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] === 0) continue;
      const branco = p[i]! > 128;
      p[i] = branco ? r2 : r1;
      p[i + 1] = branco ? g2 : g1;
      p[i + 2] = branco ? b2 : b1;
    }
    t.putImageData(dados, 0, 0);
    this.pintura = { chave, c: tmp };
    return tmp;
  }

  /**
   * O cenário em 3 camadas, cada uma com o seu morro de neve e o que tem em
   * cima (nada flutua: tudo pousa no morro da sua camada). Longe = pequeno,
   * devagar e apagado pela névoa; perto = grande e mais rápido. Cada peça é
   * do mapa do lugar onde ELA está, então o mapa novo entra pela direita aos
   * poucos (e a placa com o nome do lugar passa na troca).
   */
  private cenario(c: CanvasRenderingContext2D, n: number): void {
    const W = LARGURA;
    const nevoaCor = n < 0.5 ? '225,235,255' : '46,36,104';
    const camadas = [
      { f: 0.2, base: CHAO - 34, morro: 12, onda: 110, cor: '#d3def8', passo: 30, nevoa: n < 0.5 ? 0.5 : 0.45 },
      { f: 0.4, base: CHAO - 18, morro: 9, onda: 80, cor: '#dfe7fb', passo: 44, nevoa: n < 0.5 ? 0.32 : 0.3 },
      { f: 0.65, base: CHAO - 11, morro: 6, onda: 60, cor: '#e9effd', passo: 70, nevoa: n < 0.5 ? 0.26 : 0.3 },
    ];
    const escuro = (cor: string): string => (n > 0.6 ? misturaHex(cor, '#1a1440', (n - 0.6) * 1.2) : cor);
    camadas.forEach((cam, nivel) => {
      const off = this.x * cam.f;
      const morro = (i: number): number => {
        const wx = i + off + nivel * 977;
        return Math.round(cam.base - cam.morro * (0.5 + 0.5 * Math.sin(wx / cam.onda)) - Math.sin(wx / (cam.onda * 0.37)) * 2);
      };
      // As peças (atrás do morro: o pé delas afunda na neve).
      const primeira = Math.floor((off - 60) / cam.passo);
      for (let id = primeira; id * cam.passo - off < W + 60; id++) {
        const sorte = sorteador(id * 131 + nivel * 7919);
        const r = sorte();
        const X = id * cam.passo + Math.floor(sorte() * cam.passo * 0.5);
        const sx = Math.round(X - off);
        // De que mapa é esta peça: o do lugar onde o trenó estará quando ela passar por ele.
        const trecho = this.trechoEm((X - TRENO_X) / cam.f / PX);
        const d = this.pecaDoCenario(trecho, nivel, r, id);
        if (d === null) continue;
        const pe = morro(sx + Math.floor(d.width / 2));
        c.drawImage(d, sx, pe - d.height + 3);
      }
      // A placa do lugar novo, na camada da frente, quando o mapa troca.
      if (nivel === 2) this.placaDoLugar(c, cam.f, morro);
      // O morro desta camada (por cima do pé das peças).
      // Tudo num caminho só por cor (eram ~1.000 fillRect por quadro e travava celular fraco, 01/12).
      const ys: number[] = [];
      for (let i = 0; i < W; i++) ys.push(morro(i));
      c.fillStyle = escuro(cam.cor);
      c.beginPath();
      for (let i = 0; i < W; ) {
        const y = ys[i]!;
        let fim = i + 1;
        while (fim < W && ys[fim] === y) fim++;
        c.rect(i, y, fim - i, CHAO - y);
        i = fim;
      }
      c.fill();
      c.fillStyle = escuro('#ffffff');
      c.beginPath();
      for (let i = 0; i < W; i++) if ((i + Math.floor(off)) % 9 < 5) c.rect(i, ys[i]!, 1, 1);
      c.fill();
      // A névoa desta camada: o que está mais longe fica mais clarinho (e não parece obstáculo).
      if (cam.nevoa > 0) {
        const topo = cam.base - 70;
        const g = c.createLinearGradient(0, topo, 0, CHAO);
        g.addColorStop(0, `rgba(${nevoaCor},0)`);
        g.addColorStop(1, `rgba(${nevoaCor},${cam.nevoa})`);
        c.fillStyle = g;
        c.fillRect(0, topo, W, CHAO - topo);
      }
    });
  }

  /** O que aparece no cenário de cada mapa, em cada camada (null = um vão). */
  private pecaDoCenario(trecho: number, nivel: number, r: number, id: number): HTMLCanvasElement | null {
    const d = this.des;
    // O id pode ser negativo no começo do caminho (as peças antes do zero).
    const k = Math.abs(id);
    const pin = (): HTMLCanvasElement => d.pinheiros[nivel]![k % 3]!;
    const roc = (): HTMLCanvasElement => d.rochas[nivel]![k % 2]!;
    if (r < (nivel === 2 ? 0.35 : 0.15)) return null;
    switch (trecho) {
      case 0: // Floresta: pinheiros fechados e umas pedras.
        return r < 0.85 ? pin() : roc();
      case 1: // Lago congelado: poucas árvores, muitas pedras de beira de lago.
        return r < 0.55 ? roc() : nivel === 2 && r < 0.75 ? null : pin();
      case 2: // Vilarejo: casinhas no meio, postes de luz na frente.
        if (nivel === 0) return pin();
        if (nivel === 1) return r < 0.75 ? d.casas[k % 3]! : pin();
        return r < 0.6 ? d.poste : d.casas[k % 3]!;
      case 3: // Montanha: pinheiros grandes e rochas.
        return r < 0.6 ? pin() : roc();
      default: // Vila do Papai Noel: pinheiros com luzes, bengalas e casinhas de gengibre.
        if (nivel === 0) return pin();
        if (nivel === 1) return r < 0.5 ? d.bengalaLonge : pin();
        // Na frente, nada de bengala (igual à do caminho, confundiria com obstáculo).
        return r < 0.65 ? d.casas[k % 3]! : pin();
    }
  }

  /** A placa com o nome do lugar: passa pelo trenó logo depois de cada troca de mapa. */
  private placaDoLugar(c: CanvasRenderingContext2D, f: number, morro: (i: number) => number): void {
    const m0 = Math.floor(this.metros / 1000) * 1000;
    for (const m of [m0, m0 + 1000]) {
      if (m <= 0 || (!this.semFim && m >= META)) continue;
      const X = (m + 15) * PX * f + TRENO_X;
      const sx = Math.round(X - this.x * f);
      if (sx < -120 || sx > LARGURA + 10) continue;
      const nome = TRECHOS[this.trechoEm(m)]!.toUpperCase();
      let p = this.placas.get(m % 5000);
      if (p === undefined) {
        const largura = nome.length * 6 + 18;
        p = placa(largura);
        escrever(ctx2d(p), nome, Math.floor(p.width / 2), 4, { cor: COR.amareloClaro }, 'meio');
        this.placas.set(m % 5000, p);
      }
      c.drawImage(p, sx, morro(sx + 10) - p.height + 4);
    }
  }

  private lago(c: CanvasRenderingContext2D, sx: number, n: number): void {
    // Um lago de verdade: a margem de neve em volta, a água funda no meio (bem
    // escura), a superfície com gelo fino e brilho, e placas de gelo boiando.
    const agua = n > 0.6 ? '#152052' : '#1f4f94';
    const aguaClara = n > 0.6 ? '#2a4688' : '#3f7fd0';
    const gelo = n > 0.6 ? '#9fb6e6' : '#cfe8ff';
    const L = LAGO_L;
    const fundo = 16;
    // A margem de neve: dois montinhos nas pontas.
    c.fillStyle = n > 0.6 ? '#b9c3ea' : COR.neve;
    for (let i = -10; i < 6; i++) {
      const h = Math.round(3 * Math.cos(((i + 2) / 8) * Math.PI * 0.5));
      if (h > 0) {
        c.fillRect(sx + i, CHAO - h, 1, h);
        c.fillRect(sx + L - 1 - i, CHAO - h, 1, h);
      }
    }
    for (let i = 0; i < L; i++) {
      const u = (i + 0.5) / L * 2 - 1;
      const prof = Math.round(fundo * Math.sqrt(Math.max(0, 1 - u * u)));
      if (prof <= 0) continue;
      // Contorno da margem, água (mais escura no fundo) e a linha de gelo da superfície.
      c.fillStyle = COR.contorno;
      c.fillRect(sx + i, CHAO + prof, 1, 1);
      c.fillStyle = agua;
      c.fillRect(sx + i, CHAO + 2, 1, prof - 2);
      c.fillStyle = aguaClara;
      c.fillRect(sx + i, CHAO + 2, 1, Math.max(1, Math.floor(prof / 3)));
      c.fillStyle = gelo;
      c.fillRect(sx + i, CHAO, 1, 2);
    }
    // As pontas da margem descem em curva (a água não é um quadrado).
    c.fillStyle = COR.contorno;
    c.fillRect(sx - 1, CHAO, 1, 2);
    c.fillRect(sx + L, CHAO, 1, 2);
    // Brilhos que andam na água.
    c.fillStyle = n > 0.6 ? '#4c6cc0' : '#9fd0ff';
    for (let k = 0; k < 6; k++) {
      const bx = 12 + ((k * 17 + Math.floor(this.t * 6)) % (L - 24));
      c.fillRect(sx + bx, CHAO + 4 + (k % 3) * 3, 3 + (k % 2) * 2, 1);
    }
    // Placas de gelo boiando (sobem e descem um pouquinho).
    for (const [dx, l] of [[14, 12], [46, 8], [70, 14]] as const) {
      const sobe = Math.round(Math.sin(this.t * 2.5 + dx) * 0.6);
      c.fillStyle = COR.contorno;
      c.fillRect(sx + dx - 1, CHAO - 1 + sobe, l + 2, 3);
      c.fillStyle = COR.branco;
      c.fillRect(sx + dx, CHAO - 1 + sobe, l, 1);
      c.fillStyle = gelo;
      c.fillRect(sx + dx, CHAO + sobe, l, 1);
    }
    // Rachaduras no gelo da beira.
    c.fillStyle = n > 0.6 ? '#5f6fa8' : '#8fb7e8';
    for (const [dx, dy, l] of [[-9, 2, 5], [-14, 5, 4], [L + 3, 2, 6], [L + 8, 5, 4]] as const) c.fillRect(sx + dx, CHAO + dy, l, 1);
  }

  private vila(c: CanvasRenderingContext2D, fx: number): void {
    const f = this.des.fabrica;
    // Fumaça da chaminé.
    for (let i = 0; i < 5; i++) {
      const s = (this.t * 0.6 + i * 0.2) % 1;
      c.fillStyle = `rgba(230,230,250,${0.7 - s * 0.6})`;
      const r = 3 + s * 6;
      c.fillRect(Math.round(fx + 105 + Math.sin(s * 6 + i) * 4 - r / 2), Math.round(CHAO - f.height + 4 - s * 40), Math.round(r), Math.round(r));
    }
    c.drawImage(f, fx, CHAO - f.height + 2);
    // Duendes na porta (comemoram depois que o trenó chega).
    const festa = this.chegada >= 0;
    for (const [i, dx] of [[0, -22], [1, -10], [2, 30], [3, 96]] as const) {
      const d = this.des.duendes[festa && Math.floor(this.t * 6 + i) % 2 === 0 ? (i % 2 === 0 ? 1 : 3) : i % 2 === 0 ? 0 : 2]!;
      c.drawImage(d, fx + dx, CHAO - d.height + 1 - (festa && Math.floor(this.t * 6 + i) % 2 === 0 ? 2 : 0));
    }
  }

  private hud(trecho: number): void {
    const c = this.ctx;
    const W = LARGURA;
    // Vidas (gorros) e presentes.
    for (let i = 0; i < 3; i++) c.drawImage(i < this.vidas ? this.des.gorro : this.des.gorroVazio, 6 + i * 13, 6);
    c.drawImage(this.des.presentes[0]!, 6, 20);
    escrever(c, String(this.presentes), 26, 21, { cor: COR.branco, sombra: COR.contorno });
    // Distância e tempo (como no dinossauro, em cima à direita).
    const mm = Math.floor(this.t / 60);
    const ss = Math.floor(this.t % 60);
    escrever(c, `${this.metros.toLocaleString('pt-BR')} M`, W - 6, 6, { cor: COR.amareloClaro, sombra: COR.contorno }, 'fim');
    escrever(c, `${mm}:${String(ss).padStart(2, '0')}`, W - 6, 17, { cor: COR.branco, sombra: COR.contorno }, 'fim');
    // Na chegada: a contagem da entrega, grande no meio.
    if (this.chegada >= ENTREGA_DE - 0.2 && this.presentes > 0) {
      escrever(c, 'ENTREGUES', W / 2, 34, { cor: COR.branco, sombra: COR.contorno }, 'meio');
      escrever(c, `${this.entregues} / ${this.presentes}`, W / 2, 44, { cor: COR.amareloClaro, sombra: COR.contorno, tamanho: 16 }, 'meio');
    }
    // No sem fim não tem Vila: só o nome do modo e o trecho.
    if (this.semFim) {
      escrever(c, 'SEM FIM', W / 2, 6, { cor: COR.amareloClaro, sombra: COR.contorno }, 'meio');
      escrever(c, TRECHOS[trecho]!.toUpperCase(), W / 2, 17, { cor: COR.neveSombra, sombra: COR.contorno }, 'meio');
      this.avisosDoTreno();
      return;
    }
    // A barra do caminho até a Vila (o trenozinho anda nela).
    const bx = 92;
    const bl = 136;
    c.fillStyle = COR.contorno;
    c.fillRect(bx - 1, 9, bl + 2, 5);
    c.fillStyle = '#2a2060';
    c.fillRect(bx, 10, bl, 3);
    for (let i = 1; i < 5; i++) {
      c.fillStyle = '#5a4c8e';
      c.fillRect(bx + Math.round((bl * i) / 5), 10, 1, 3);
    }
    const k = this.metros / META;
    c.fillStyle = COR.amarelo;
    c.fillRect(bx, 10, Math.round(bl * k), 3);
    c.fillStyle = COR.vermelho;
    c.fillRect(bx + Math.round(bl * k) - 2, 8, 5, 7);
    c.fillStyle = COR.branco;
    c.fillRect(bx + Math.round(bl * k) - 2, 13, 5, 1);
    // A casinha da Vila no fim da barra.
    c.fillStyle = COR.contorno;
    c.fillRect(bx + bl + 3, 7, 9, 9);
    c.fillStyle = COR.vermelho;
    c.fillRect(bx + bl + 4, 10, 7, 5);
    c.fillStyle = COR.branco;
    c.fillRect(bx + bl + 4, 8, 7, 2);
    escrever(c, TRECHOS[trecho]!.toUpperCase(), bx + bl / 2, 17, { cor: COR.neveSombra, sombra: COR.contorno }, 'meio');
    this.avisosDoTreno();
  }

  /** O "+N" dos presentes, em cima do trenó. */
  private avisosDoTreno(): void {
    for (const a of this.avisos) {
      const topoDoTreno = CHAO - this.treno.height - Math.round(this.y);
      escrever(this.ctx, a.texto, this.trenoX + 22, Math.round(topoDoTreno - 12 - (0.6 - a.vida) * 16), { cor: a.cor, sombra: COR.contorno }, 'meio');
    }
  }

  /** Para as fotos: põe o trenó em `metros`, no ar a `altura` px, e tudo arrumado. */
  montarCena(cena: { metros: number; altura?: number; presentes?: number; vidas?: number; tempo?: number; chegada?: number }): void {
    this.x = cena.metros * PX;
    this.y = cena.altura ?? 0;
    this.presentes = cena.presentes ?? 0;
    this.vidas = cena.vidas ?? 3;
    this.t = cena.tempo ?? 0;
    if (cena.chegada !== undefined) {
      this.x = META * PX;
      this.chegada = cena.chegada;
      this.passoDaChegada(0);
      for (let i = 0; i < 4; i++) this.fogos(60 + i * 60, 24 + (i % 2) * 20);
      for (const p of this.particulas) {
        p.x += p.vx * 0.35;
        p.y += p.vy * 0.35;
      }
    }
  }

  /** Os obstáculos do caminho (para o teste do robô). */
  get caminho(): ReadonlyArray<{ tipo: Coisa['tipo']; x: number; l: number; a: number; pego?: boolean }> {
    return this.coisas;
  }

  /** Onde o trenó está no mundo (px; para o teste do robô). */
  get posicao(): number {
    return this.x;
  }
}

function rgb(cor: string): [number, number, number] {
  if (cor.startsWith('rgb')) {
    const m = cor.match(/\d+/g)!.map(Number);
    return [m[0]!, m[1]!, m[2]!];
  }
  return [parseInt(cor.slice(1, 3), 16), parseInt(cor.slice(3, 5), 16), parseInt(cor.slice(5, 7), 16)];
}

function rgbParaHex(cor: string): string {
  if (!cor.startsWith('rgb')) return cor;
  return `#${rgb(cor).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function misturaHex(a: string, b: string, t: number): string {
  const pa = rgb(a);
  const pb = rgb(b);
  const k = Math.max(0, Math.min(1, t));
  return `#${pa.map((v, i) => Math.round(v + (pb[i]! - v) * k).toString(16).padStart(2, '0')).join('')}`;
}
