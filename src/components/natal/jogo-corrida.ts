import { COR, bonecoDeNeve, carvaoNovo, casinha, ctx2d, pinheiro, placaLoft, poste, presenteNovo, sorteador, tela, trenoDeCostasLonge, trenoDeCostasNovo, presentesPequenos, carvoesPequenos, bonecosPequenos, casinhaEm } from './arte';
import type { Desenho } from './arte';
import { marco, nivelPor } from './jogo-pega-presente';
import type { Efeito } from './som';
import { escrever } from './texto-pixel';

/**
 * CORRIDA DO TRENÓ (0.19.5) — o mini-jogo 2 do Natal no Loft: a estrada
 * "de corrida antiga" (2D que parece 3D), sem fim, em pixel art.
 *
 * - O trenó troca de faixa (3 faixas): A/D ou setas; no celular, as duas setas.
 * - Na pista: presentes BONS para pegar; presentes de carvão, bonecos de neve
 *   e trenós rivais para desviar.
 * - A SACOLA é a vida (como os anéis): bateu = perde presentes. 0.19.5: quanto
 *   perde depende DO QUE bateu (carvão < boneco < trenó) e DA FASE (tabela
 *   `PERDA`); antes dobrava a cada batida e duas batidas zeravam 400. Parte cai na
 *   pista e dá para pegar de volta. Bateu com a sacola vazia = fim.
 * - A FASE e a velocidade seguem a SACOLA (os marcos do Pega-presente): perdeu
 *   presentes e voltou para baixo de um marco = volta para a fase de antes,
 *   e o trenó desacelera (29/11: o contador e a fase sempre batem).
 * - 500 na sacola = corrida completa (troféu). Dá para continuar.
 * - RECORDE = o máximo que a sacola chegou a ter.
 *
 * Como funciona a estrada: a pista é uma fila de "segmentos" (fatias). Cada
 * fatia tem uma curva e uma altura; a cada quadro as fatias da frente são
 * projetadas na tela (as de longe ficam menores e mais perto do horizonte) e
 * pintadas LINHA POR LINHA, sem suavizar (pixel art de verdade).
 */

const SEGMENTO = 200;
const LARGURA_DA_PISTA = 1500;
const FAIXAS = [-2 / 3, 0, 2 / 3];
const ALTURA_DA_CAMERA = 820;
const PROFUNDIDADE = 1 / Math.tan(((96 / 2) * Math.PI) / 180);
const VISTA = 110;
/** Largura mínima (em pixels da tela do jogo) dos itens da pista lá longe. */
const LONGE_MINIMO = 11;
const LISTRA = 3; // fatias por listra (zebra da beira, faixa da pista)
/** O trenó fica esta distância à frente da câmera. */
const FRENTE = ALTURA_DA_CAMERA * PROFUNDIDADE;

/** O que cada fatia carrega. */
interface Coisa {
  desenho: Desenho;
  /** Lugar de lado: -1 = beira esquerda, 1 = beira direita (fora da pista: |x| > 1.15). */
  x: number;
  /** Largura no mundo. */
  largura: number;
  tipo: 'enfeite' | 'bom' | 'ruim' | 'rival';
  /** No que bate (decide quanto perde). */
  qual?: Obstaculo;
  /** Rival: anda sozinho (fatias por segundo). */
  vel?: number;
  z?: number;
}

interface Fatia {
  i: number;
  curva: number;
  y1: number;
  y2: number;
  coisas: Coisa[];
}

interface Projetado {
  x: number;
  y: number;
  w: number;
  escala: number;
}

export interface FimDaCorrida {
  recorde: number;
  pegos: number;
  segundos: number;
  completou: boolean;
  batidas: number;
}

export type Obstaculo = 'carvao' | 'boneco' | 'treno';

/**
 * Quanto cada coisa tira da sacola em cada fase (fase 1 = índice 0). Combinado
 * com o Léo (30/11): o carvão tira menos, o trenó rival mais, o boneco no meio;
 * sobe com a fase e, se a fase cair, cai junto. Das fases 4 a 6 são os números
 * dele; antes disso a sacola é pequena e a perda também.
 */
const PERDA: Record<Obstaculo, readonly number[]> = {
  carvao: [2, 4, 6, 10, 20, 35, 50],
  boneco: [3, 6, 10, 25, 45, 60, 80],
  treno: [5, 10, 15, 50, 75, 90, 120],
};

/** Quanto se perde batendo em `o` na fase `nivel` (0 = fase 1). */
export function perdaNaBatida(nivel: number, o: Obstaculo): number {
  const t = PERDA[o];
  return t[Math.max(0, Math.min(nivel, t.length - 1))]!;
}

export class CorridaDoTreno {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly W: number;
  private readonly H: number;
  private readonly sortear: () => number;
  /** Onde fica o horizonte e quanto a altura "estica" (o celular em pé mostra mais pista e menos céu). */
  private readonly centroY: number;
  private readonly escalaY: number;
  private readonly fatias: Fatia[] = [];
  private readonly ceu: HTMLCanvasElement;
  private readonly montanhas: HTMLCanvasElement;
  private readonly morros: HTMLCanvasElement;
  private jogador = trenoDeCostasNovo('vermelho');
  /** O trenó dourado (quem chegou na Vila no Rumo à Vila). */
  set dourado(sim: boolean) {
    this.jogador = trenoDeCostasNovo(sim ? 'dourado' : 'vermelho');
  }
  private readonly desenhos = {
    bons: [presenteNovo('vermelho'), presenteNovo('verde'), presenteNovo('azul'), presenteNovo('roxo')],
    carvao: carvaoNovo(),
    boneco: bonecoDeNeve(),
    rivais: [trenoDeCostasNovo('verde'), trenoDeCostasNovo('azul')],
    /** Os desenhos feitos para longe (o grande reduzido não se reconhecia). */
    longe: new Map<Desenho, Desenho[]>(),
    pinheiros: [pinheiro(48, 1), pinheiro(60, 2), pinheiro(40, 3)],
    casas: [casinha(1), casinha(5), casinha(8)],
    poste: poste(),
    placa: placaLoft(),
  };

  private z = 0;
  private faixa = 1;
  private xJogador = 0;
  private t = 0;
  private sacola = 0;
  private pegos = 0;
  private recorde = 0;
  private batidas = 0;
  private piscando = 0;
  private deslocCeu = 0;
  private particulas: Array<{ x: number; y: number; vx: number; vy: number; vida: number; d: Desenho | null; cor: string }> = [];
  private avisos: Array<{ texto: string; vida: number; cor: string; grande?: boolean }> = [];
  /** A batida (0.19.5): a tela treme, pisca vermelho, o trenó derrapa e freia. */
  private tremor = 0;
  private clarao = 0;
  private derrapa = 0;
  private freio = 0;
  /** Os presentes que saem voando do trenó: sobem girando, quicam na neve e rolam para fora. */
  private voando: Array<{ x: number; y: number; vx: number; vy: number; d: Desenho; chao: number; quiques: number; vida: number; giro: number }> = [];
  private acabou: FimDaCorrida | null = null;
  private completou = false;
  private proximaColocacao = 30;
  /** A última fileira de obstáculos: em que fatia e qual faixa ficou livre. */
  private ultimoObstaculo: { fatia: number; livres: number[] } = { fatia: -999, livres: [1] };
  /** A última fila de presentes: onde ela acabou e em que faixa (para emendar a próxima). */
  private ultimaFila: { ate: number; faixa: number } | null = null;
  /** Sem o placar (o banner do Início usa a cena sem números). */
  mostrarPlacar = true;
  /** Sem o trenó do jogador (banner). */
  mostrarTreno = true;
  /** Chegou a 500 na sacola (só o banner do Início usa; no jogo, o modo normal acaba aí). */
  aoCompletar: (() => void) | null = null;
  /** Modo sem fim (liberado para quem zerou): não para nos 500, mais obstáculos e menos presentes a cada fase. */
  readonly semFim: boolean;
  /** Os efeitos sonoros (a tela liga em som.ts). */
  som: (e: Efeito) => void = () => undefined;
  /** Parado (a pergunta da corrida completa está na tela). */
  pausado = false;

  constructor(
    largura: number,
    altura: number,
    private readonly aoAcabar: (f: FimDaCorrida) => void = () => undefined,
    semente = Date.now(),
    opcoes: { semFim?: boolean } = {},
  ) {
    this.semFim = opcoes.semFim === true;
    this.W = largura;
    this.H = altura;
    const deitado = largura > altura;
    this.centroY = Math.round(deitado ? altura / 2 : altura * 0.36);
    this.escalaY = deitado ? altura / 2 : altura * 0.42;
    this.canvas = tela(largura, altura);
    this.canvas.className = 'natal-jogo__tela';
    this.ctx = ctx2d(this.canvas);
    this.sortear = sorteador(semente);
    // As versões pequenas desenhadas à mão (do menor para o maior).
    (['vermelho', 'verde', 'azul', 'roxo'] as const).forEach((cor, i) => this.desenhos.longe.set(this.desenhos.bons[i]!, presentesPequenos(cor)));
    this.desenhos.longe.set(this.desenhos.carvao, carvoesPequenos());
    this.desenhos.longe.set(this.desenhos.boneco, bonecosPequenos());
    this.desenhos.longe.set(this.desenhos.rivais[0]!, [trenoDeCostasLonge('verde', true), trenoDeCostasLonge('verde')]);
    this.desenhos.longe.set(this.desenhos.rivais[1]!, [trenoDeCostasLonge('azul', true), trenoDeCostasLonge('azul')]);
    this.montarPista();
    this.ceu = this.desenharCeu();
    this.montanhas = this.desenharMontanhas();
    this.morros = this.desenharMorros();
  }

  /* ------------------------------ a pista ------------------------------ */

  private montarPista(): void {
    const r = sorteador(1225);
    let y = 0;
    const trecho = (entra: number, fica: number, sai: number, curva: number, subida: number): void => {
      const total = entra + fica + sai;
      const inicioY = y;
      const fimY = inicioY + subida * SEGMENTO;
      for (let n = 0; n < total; n++) {
        const k = n < entra ? (n / entra) ** 2 : n < entra + fica ? 1 : 1 - ((n - entra - fica) / sai) ** 2;
        const yAntes = y;
        y = inicioY + (fimY - inicioY) * ((1 - Math.cos(((n + 1) / total) * Math.PI)) / 2);
        this.fatias.push({ i: this.fatias.length, curva: curva * k, y1: yAntes, y2: y, coisas: [] });
      }
    };
    trecho(10, 30, 10, 0, 0);
    for (let s = 0; s < 26; s++) {
      const tipo = r();
      const lado = r() < 0.5 ? -1 : 1;
      if (tipo < 0.3) trecho(15, 25 + Math.floor(r() * 25), 15, 0, (r() - 0.5) * 50);
      else if (tipo < 0.7) trecho(20, 30 + Math.floor(r() * 30), 20, lado * (2 + r() * 3), (r() - 0.5) * 40);
      else trecho(15, 20, 15, lado * (4 + r() * 2), 0);
    }
    // Volta para a altura zero (a pista dá a volta sem degrau).
    trecho(20, 10, 20, 0, -y / SEGMENTO);
    // Enfeites dos lados.
    for (const f of this.fatias) {
      if (f.i % 5 === 0 && r() < 0.8) {
        const lado = r() < 0.5 ? -1 : 1;
        const tipo = r();
        const d =
          tipo < 0.5 ? this.desenhos.pinheiros[Math.floor(r() * 3)]! : tipo < 0.7 ? this.desenhos.casas[Math.floor(r() * 3)]! : tipo < 0.82 ? this.desenhos.poste : tipo < 0.94 ? this.desenhos.boneco : this.desenhos.placa;
        const largura = tipo < 0.5 ? 900 + r() * 500 : tipo < 0.7 ? 2000 : tipo < 0.82 ? 260 : tipo < 0.94 ? 520 : 700;
        const longe = tipo < 0.82 && tipo >= 0.7 ? 1.2 : 1.35 + r() * (tipo < 0.7 && tipo >= 0.5 ? 1.4 : 0.9);
        f.coisas.push({ desenho: d, x: lado * longe, largura, tipo: 'enfeite' });
      }
    }
  }

  private fatiaEm(z: number): Fatia {
    const n = this.fatias.length;
    return this.fatias[((Math.floor(z / SEGMENTO) % n) + n) % n]!;
  }

  /** Põe presentes e obstáculos na pista à frente (sem fim). */
  private colocar(): void {
    const aqui = Math.floor(this.z / SEGMENTO);
    while (this.proximaColocacao < aqui + VISTA) {
      const nivel = nivelPor(this.sacola);
      const r = this.sortear();
      // A cada fase, mais obstáculos e menos presentes (no sem fim, bem mais).
      const chanceObstaculo = this.semFim ? Math.min(0.72, 0.3 + nivel * 0.05) : Math.min(0.55, 0.28 + nivel * 0.04);
      const chanceFila = this.semFim ? Math.max(0.16, 0.45 - nivel * 0.035) : Math.max(0.27, 0.45 - nivel * 0.025);
      const naFila = this.semFim && nivel >= 8 ? 3 : nivel >= 6 ? 4 : 5;
      // A fila anterior acabou bem aqui (nada entre ela e o que vem agora)?
      const colada = this.ultimaFila !== null && this.ultimaFila.ate === this.proximaColocacao;
      if (r < chanceFila) {
        // Fila de presentes numa faixa (5 seguidos, de 2 em 2 fatias). 0.19.5: duas
        // filas na MESMA faixa emendam no mesmo ritmo (antes ficava um buraco a
        // cada 5, e o som de pegar "parava e recomeçava" no meio da fileira).
        const faixa = Math.floor(this.sortear() * 3);
        if (colada && this.ultimaFila!.faixa !== faixa) this.proximaColocacao += 2; // tempo de trocar de faixa
        for (let k = 0; k < naFila; k++) {
          const g = this.fatiaEm((this.proximaColocacao + k * 2) * SEGMENTO);
          g.coisas.push({ desenho: this.desenhos.bons[(k + faixa) % 4]!, x: FAIXAS[faixa]!, largura: 230, tipo: 'bom' });
        }
        this.proximaColocacao += 10;
        this.ultimaFila = { ate: this.proximaColocacao, faixa };
      } else if (r < chanceFila + chanceObstaculo) {
        if (colada) this.proximaColocacao += 2; // o mesmo respiro de antes depois de uma fila
        // Obstáculo: nunca nas 3 faixas de uma vez, e sempre com tempo de chegar
        // na faixa livre desde a fileira anterior (trocar de faixa leva ~0,13 s
        // por faixa, mais ~0,45 s de reação), na velocidade da fase seguinte.
        const garantida = Math.floor(this.sortear() * 3);
        const ocupa = [0, 1, 2].map((fx) => fx !== garantida && this.sortear() >= 0.45);
        const livres = [0, 1, 2].filter((fx) => !ocupa[fx]);
        // O pior caso: o trenó numa faixa livre da fileira anterior, a mais longe de uma livre desta.
        const faixas = Math.max(...this.ultimoObstaculo.livres.map((de) => Math.min(...livres.map((para) => Math.abs(para - de)))));
        const rapido = 15 * 1.12 ** (nivel + 1);
        const precisa = Math.ceil(rapido * (0.13 * faixas + 0.45));
        if (this.proximaColocacao - this.ultimoObstaculo.fatia < precisa) this.proximaColocacao = this.ultimoObstaculo.fatia + precisa;
        const f = this.fatiaEm(this.proximaColocacao * SEGMENTO);
        this.ultimoObstaculo = { fatia: this.proximaColocacao, livres };
        for (let fx = 0; fx < 3; fx++) {
          if (!ocupa[fx]) continue;
          const tipo = this.sortear();
          if (tipo < 0.4) f.coisas.push({ desenho: this.desenhos.carvao, x: FAIXAS[fx]!, largura: 240, tipo: 'ruim', qual: 'carvao' });
          else if (tipo < 0.75) f.coisas.push({ desenho: this.desenhos.boneco, x: FAIXAS[fx]!, largura: 420, tipo: 'ruim', qual: 'boneco' });
          else f.coisas.push({ desenho: this.desenhos.rivais[Math.floor(this.sortear() * 2)]!, x: FAIXAS[fx]!, largura: 560, tipo: 'rival', qual: 'treno' });
        }
        this.proximaColocacao += 9;
      } else this.proximaColocacao += 5;
    }
  }

  /* ------------------------------ o jogo ------------------------------- */

  /** Troca de faixa (-1 = esquerda, 1 = direita). */
  virar(lado: -1 | 1): void {
    if (this.acabou !== null) return;
    const antes = this.faixa;
    this.faixa = Math.max(0, Math.min(2, this.faixa + lado));
    if (this.faixa !== antes) this.som('faixa');
  }

  private velocidade(): number {
    // Fatias por segundo; sobe a cada marco.
    return 15 * 1.12 ** nivelPor(this.sacola) * (1 - 0.45 * this.freio);
  }

  passo(dt: number): void {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    this.piscando = Math.max(0, this.piscando - dt);
    this.avisos = this.avisos.filter((a) => (a.vida -= dt) > 0);
    this.tremor = Math.max(0, this.tremor - dt);
    this.clarao = Math.max(0, this.clarao - dt);
    this.derrapa = Math.max(0, this.derrapa - dt);
    this.freio = Math.max(0, this.freio - dt * 0.9);
    this.voando = this.voando.filter((v) => {
      v.vida -= dt;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      if (v.quiques < 2) v.vy += 520 * dt;
      if (v.y >= v.chao && v.vy > 0) {
        v.y = v.chao;
        v.quiques++;
        // Primeiro quique alto, o segundo baixinho, depois rola pela neve até sair.
        if (v.quiques === 1) v.vy *= -0.42;
        else if (v.quiques === 2) v.vy *= -0.2;
        else v.vy = 0;
        v.vx *= 0.75;
        if (v.quiques >= 2) v.vx += Math.sign(v.vx || 1) * 30;
      }
      return v.vida > 0 && v.x > -12 && v.x < this.W + 12;
    });
    this.particulas = this.particulas.filter((p) => {
      p.vida -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      return p.vida > 0;
    });
    if (this.acabou !== null || this.pausado) return;

    const antes = this.fatiaEm(this.z + FRENTE);
    const zAntes = this.z;
    this.z += this.velocidade() * SEGMENTO * dt;
    this.deslocCeu += antes.curva * this.velocidade() * dt * 0.0016;
    const alvo = FAIXAS[this.faixa]!;
    this.xJogador += Math.sign(alvo - this.xJogador) * Math.min(Math.abs(alvo - this.xJogador), 5.2 * dt);
    this.colocar();

    // O que está nas fatias que o trenó cruzou neste quadro (rápido, ele cruza mais de uma).
    // Presente pega com folga (0,42 de faixa); obstáculo só bate se o trenó estiver
    // mesmo na faixa dele (0,22): passar de raspão trocando de faixa não bate.
    const de = Math.floor((zAntes + FRENTE) / SEGMENTO);
    const ate = Math.floor((this.z + FRENTE) / SEGMENTO);
    for (let i = de; i <= ate; i++) {
      const atual = this.fatiaEm(i * SEGMENTO);
      for (const c of [...atual.coisas]) {
        if (c.tipo === 'enfeite') continue;
        const perto = Math.abs(c.x - this.xJogador);
        if (perto > (c.tipo === 'bom' ? 0.42 : 0.22)) continue;
        atual.coisas.splice(atual.coisas.indexOf(c), 1);
        if (c.tipo === 'bom') this.pegar();
        else this.bater(c.qual ?? (c.tipo === 'rival' ? 'treno' : 'carvao'));
      }
    }
    // Limpa o que ficou para trás (deixa os enfeites, que são fixos).
    const atras = this.fatiaEm(this.z + FRENTE - SEGMENTO * 2);
    atras.coisas = atras.coisas.filter((c) => c.tipo === 'enfeite');
  }

  private pegar(): void {
    this.sacola++;
    this.pegos++;
    this.som('pegar');
    this.recorde = Math.max(this.recorde, this.sacola);
    // Zerou (modo normal): 500 na sacola = corrida completa, e a partida acaba aqui.
    if (this.sacola >= 500 && !this.completou && !this.semFim) {
      this.completou = true;
      this.som('recorde');
      this.avisos.push({ texto: 'CORRIDA COMPLETA!', vida: 2.4, cor: COR.amareloClaro });
      if (this.aoCompletar !== null) this.aoCompletar();
      else this.fim();
      return;
    }
    const antes = nivelPor(this.sacola - 1);
    if (nivelPor(this.sacola) !== antes) {
      this.avisos.push({ texto: `FASE ${nivelPor(this.sacola) + 1}!`, vida: 1.6, cor: COR.amareloClaro });
      this.som('fase');
    }
  }

  private bater(qual: Obstaculo): void {
    if (this.piscando > 0) return;
    if (this.sacola === 0) {
      this.som('explodir');
      this.fim();
      return;
    }
    this.som('bater');
    const faseAntes = nivelPor(this.sacola);
    const perde = Math.min(this.sacola, perdaNaBatida(faseAntes, qual));
    this.batidas++;
    this.sacola -= perde;
    const faseAgora = nivelPor(this.sacola);
    this.piscando = 1.8;
    this.tremor = 0.35;
    this.clarao = 0.22;
    this.derrapa = 0.6;
    this.freio = 1;
    const cor = qual === 'carvao' ? '#ffb03a' : qual === 'boneco' ? '#4f9dff' : COR.vermelhoClaro;
    this.avisos.push({ texto: `-${perde}`, vida: 1.3, cor, grande: true });
    if (faseAgora < faseAntes) this.avisos.push({ texto: `VOLTOU P/ FASE ${faseAgora + 1}`, vida: 1.6, cor: COR.vermelhoClaro });
    // Os presentes saem DO TRENÓ voando para os lados, giram, quicam na neve e rolam para fora.
    const px = this.W / 2;
    const py = this.H - 22;
    const quantos = Math.max(3, Math.min(16, Math.round(perde / 3)));
    for (let i = 0; i < quantos; i++) {
      const lado = i % 2 === 0 ? -1 : 1;
      const a = -Math.PI / 2 + lado * (0.35 + this.sortear() * 0.9);
      const v = 170 + this.sortear() * 120;
      this.voando.push({
        x: px + lado * this.sortear() * 10,
        y: py,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 40,
        d: this.desenhos.bons[i % 4]!,
        chao: this.H - 8 - Math.round(this.sortear() * 14),
        quiques: 0,
        vida: 2.2,
        giro: this.sortear() * 6,
      });
    }
    // Uns poucos caem na pista à frente, espalhados (dá para pegar de volta): no
    // máximo 10, cada um numa fatia diferente e nunca em cima de um obstáculo.
    const volta = Math.min(10, Math.floor(perde / 4));
    const aqui = Math.floor(this.z / SEGMENTO);
    let onde = aqui + 14;
    for (let i = 0; i < volta; i++) {
      onde += 4 + Math.floor(this.sortear() * 3);
      const f = this.fatiaEm(onde * SEGMENTO);
      const fx = Math.floor(this.sortear() * 3);
      if (f.coisas.some((c) => c.tipo !== 'enfeite' && Math.abs(c.x - FAIXAS[fx]!) < 0.3)) continue;
      f.coisas.push({ desenho: this.desenhos.bons[i % 4]!, x: FAIXAS[fx]!, largura: 230, tipo: 'bom' });
    }
  }

  /** Parar por vontade própria (depois da corrida completa). */
  encerrar(): void {
    if (this.acabou !== null) return;
    this.pausado = false;
    // O letreiro "CORRIDA COMPLETA!" já cumpriu o papel; não fica atrás da janela do fim.
    this.avisos = [];
    this.fim();
  }

  /** O que dá para contar agora (a corrida completa manda o recorde antes do fim). */
  agora(): FimDaCorrida {
    return { recorde: this.recorde, pegos: this.pegos, segundos: Math.round(this.t), completou: this.completou, batidas: this.batidas };
  }

  private fim(): void {
    this.acabou = { recorde: this.recorde, pegos: this.pegos, segundos: Math.round(this.t), completou: this.completou, batidas: this.batidas };
    for (let i = 0; i < 40; i++) {
      const a = this.sortear() * Math.PI * 2;
      const v = 40 + this.sortear() * 120;
      this.particulas.push({ x: this.W / 2, y: this.H - 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, vida: 1, d: null, cor: [COR.vermelho, COR.amarelo, COR.branco, COR.marrom][i % 4]! });
    }
    setTimeout(() => this.aoAcabar(this.acabou!), 1100);
  }

  /* ------------------------------ desenho ------------------------------ */

  private readonly prontos = new Map<string, HTMLCanvasElement>();
  private readonly escadas = new Map<Desenho, HTMLCanvasElement[]>();

  /** Um desenho feito sob medida, guardado pela chave. */
  private feito(chave: string, fazer: (chave: string) => HTMLCanvasElement): HTMLCanvasElement {
    let d = this.prontos.get(chave);
    if (d === undefined) {
      d = fazer(chave);
      this.prontos.set(chave, d);
    }
    return d;
  }

  /** Os tamanhos prontos de um desenho: os pequenos feitos à mão, o original e ele 2×, 3× e 4× (pixel inteiro). */
  private degraus(original: Desenho): HTMLCanvasElement[] {
    let lista = this.escadas.get(original);
    if (lista === undefined) {
      const grandes = [2, 3, 4].map((k) => {
        const t = tela(original.width * k, original.height * k);
        const x = ctx2d(t);
        x.drawImage(original, 0, 0, t.width, t.height);
        return t;
      });
      lista = [...(this.desenhos.longe.get(original) ?? []), original, ...grandes];
      this.escadas.set(original, lista);
    }
    return lista;
  }

  private readonly reduzidas = new Map<Desenho, { metades: HTMLCanvasElement[]; cores: number[][]; prontas: Map<number, HTMLCanvasElement> }>();

  /**
   * O desenho para a largura `l`. Perto: ele mesmo. Longe: uma versão própria
   * naquele tamanho exato, em PIXEL NÍTIDO (0.19.5: a versão suavizada deixava
   * tudo embaçado). Ela é reduzida com média e depois "limpa": cada pixel volta
   * para a cor mais próxima do desenho original e a borda fica dura (sem
   * meio-transparente), então continua parecendo pixel art e se lê de longe.
   */
  private versao(original: Desenho, l: number): HTMLCanvasElement {
    const w = Math.max(1, Math.round(l));
    // Pinheiros e casinhas: desenhados direto no tamanho (nítidos em qualquer um).
    const ip = this.desenhos.pinheiros.indexOf(original);
    // Só ATÉ o tamanho original: perto da câmera ele ficava com milhares de pixels e
    // desenhar ponto a ponto travava o celular (01/12). Maior que isso: os degraus 2×, 3×, 4×.
    if (ip >= 0 && w <= original.width) return this.feito(`p${ip}:${Math.max(12, Math.round((w - 4) / 0.66 / 2) * 2)}`, (k) => pinheiro(Number(k.split(':')[1]), [1, 2, 3][ip]!));
    const ic = this.desenhos.casas.indexOf(original);
    if (ic >= 0 && w < original.width) return this.feito(`c${ic}:${Math.max(6, w)}`, (k) => casinhaEm(Number(k.split(':')[1]), [1, 5, 8][ic]!));
    // O resto: o degrau pronto mais perto (à mão nos pequenos; o original e 2×, 3×, 4× nos grandes),
    // sempre 1 pixel = 1 pixel. O item cresce em degraus, como nos jogos de corrida antigos.
    const degraus = this.degraus(original);
    let escolhido: HTMLCanvasElement | null = null;
    for (const d of degraus) if (d.width <= w * 1.15) escolhido = d;
    if (escolhido !== null) return escolhido;
    // Menor que o menor degrau: só os enfeites sem versão à mão chegam aqui (bem longe, pequenininhos).
    if (this.desenhos.longe.has(original)) return degraus[0]!;
    let d = original;
    let r = this.reduzidas.get(d);
    if (r === undefined) {
      const metades: HTMLCanvasElement[] = [];
      let atual: HTMLCanvasElement = d;
      while (atual.width > 4) {
        const menor = tela(Math.max(1, Math.round(atual.width / 2)), Math.max(1, Math.round(atual.height / 2)));
        const x = menor.getContext('2d')!;
        x.imageSmoothingEnabled = true;
        x.imageSmoothingQuality = 'high';
        x.drawImage(atual, 0, 0, menor.width, menor.height);
        metades.push(menor);
        atual = menor;
      }
      // As cores do desenho (a paleta para onde cada pixel reduzido volta).
      const px = d.getContext('2d')!.getImageData(0, 0, d.width, d.height).data;
      const vistas = new Set<number>();
      const cores: number[][] = [];
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3]! < 128) continue;
        const k = (px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!;
        if (vistas.has(k)) continue;
        vistas.add(k);
        cores.push([px[i]!, px[i + 1]!, px[i + 2]!]);
      }
      r = { metades, cores, prontas: new Map() };
      this.reduzidas.set(d, r);
    }
    const pronta = r.prontas.get(w);
    if (pronta !== undefined) return pronta;
    // Parte da menor metade que ainda é maior (a média fica boa, sem pular pixel).
    let fonte: HTMLCanvasElement = d;
    for (const m of r.metades) if (m.width >= w) fonte = m;
    const h = Math.max(1, Math.round((w * d.height) / d.width));
    const v = tela(w, h);
    const x = v.getContext('2d', { willReadFrequently: true })!;
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.drawImage(fonte, 0, 0, w, h);
    const img = x.getImageData(0, 0, w, h);
    const q = img.data;
    for (let i = 0; i < q.length; i += 4) {
      if (q[i + 3]! < 110) {
        q[i + 3] = 0;
        continue;
      }
      // A cor tinha sido misturada com o transparente: desfaz antes de comparar.
      const a = q[i + 3]! / 255;
      const [cr, cg, cb] = [q[i]! / a, q[i + 1]! / a, q[i + 2]! / a];
      let melhor = r.cores[0] ?? [cr, cg, cb];
      let dist = Infinity;
      for (const c of r.cores) {
        const dd = (c[0]! - cr) ** 2 * 0.3 + (c[1]! - cg) ** 2 * 0.59 + (c[2]! - cb) ** 2 * 0.11;
        if (dd < dist) {
          dist = dd;
          melhor = c;
        }
      }
      q[i] = melhor[0]!;
      q[i + 1] = melhor[1]!;
      q[i + 2] = melhor[2]!;
      q[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    r.prontas.set(w, v);
    return v;
  }

  private projetar(xMundo: number, yMundo: number, zMundo: number, camX: number, camY: number, camZ: number): Projetado {
    const dz = zMundo - camZ;
    const escala = PROFUNDIDADE / dz;
    return {
      x: Math.round(this.W / 2 + escala * (xMundo - camX) * (this.W / 2)),
      y: Math.round(this.centroY - escala * (yMundo - camY) * this.escalaY),
      w: Math.round(escala * LARGURA_DA_PISTA * (this.W / 2)),
      escala,
    };
  }

  desenhar(): void {
    const c = this.ctx;
    const W = this.W;
    const H = this.H;
    c.save();
    if (this.tremor > 0) {
      const forca = this.tremor / 0.35;
      c.translate(Math.round((this.sortear() - 0.5) * 8 * forca), Math.round((this.sortear() - 0.5) * 5 * forca));
    }
    const n = this.fatias.length;
    const base = this.fatiaEm(this.z);
    const k = (this.z % SEGMENTO) / SEGMENTO;
    const doTreno = this.fatiaEm(this.z + FRENTE);
    const kt = ((this.z + FRENTE) % SEGMENTO) / SEGMENTO;
    const yJogador = doTreno.y1 + (doTreno.y2 - doTreno.y1) * kt;
    const camY = yJogador + ALTURA_DA_CAMERA;
    const camZ = this.z % SEGMENTO;
    // (As alturas da pista contam a partir da fatia da câmera: a volta da pista não dá degrau.)
    const horizonte = this.centroY - Math.round(H * 0.07);

    // Céu e as camadas do fundo (andam de lado nas curvas).
    c.drawImage(this.ceu, 0, 0);
    const camada = (img: HTMLCanvasElement, velocidade: number, y: number): void => {
      const off = (((this.deslocCeu * velocidade * img.width) % img.width) + img.width) % img.width;
      c.drawImage(img, -Math.round(off), y);
      c.drawImage(img, img.width - Math.round(off), y);
    };
    camada(this.montanhas, 0.5, horizonte - this.montanhas.height + 6);
    camada(this.morros, 1, horizonte - this.morros.height + 10);
    c.fillStyle = COR.neveSombra;
    c.fillRect(0, horizonte + 8, W, H);

    // A estrada, da frente para trás (o que já foi pintado mais perto esconde o de trás).
    let maxY = H;
    let x = 0;
    let dx = -(base.curva * k);
    const pintadas: Array<{ f: Fatia; p1: Projetado; clip: number; nivel: number }> = [];
    for (let i = 0; i < VISTA; i++) {
      const f = this.fatias[(base.i + i) % n]!;
      const z1 = i * SEGMENTO;
      const z2 = z1 + SEGMENTO;
      const p1 = this.projetar(x, f.y1, z1, this.xJogador * LARGURA_DA_PISTA, camY, camZ);
      const p2 = this.projetar(x + dx, f.y2, z2, this.xJogador * LARGURA_DA_PISTA, camY, camZ);
      x += dx;
      dx += f.curva;
      const nevoa = Math.min(3, Math.floor((i / VISTA) * 4.2));
      pintadas.push({ f, p1, clip: maxY, nivel: nevoa });
      if (p1.escala <= 0 || p2.y >= maxY || p2.y >= p1.y) continue;
      this.pintarFatia(c, f, p1, p2, maxY, nevoa);
      maxY = p2.y;
    }

    // As coisas, de trás para a frente.
    for (let i = pintadas.length - 1; i >= 1; i--) {
      const { f, p1, clip } = pintadas[i]!;
      if (p1.escala <= 0) continue;
      for (const coisa of f.coisas) {
        const real = coisa.largura * p1.escala * (W / 2);
        if (real < 1) continue;
        // O que está NA PISTA (presente, carvão, boneco, trenó) fica um pouco maior
        // de longe, para dar para saber o que é antes de chegar (a batida não muda:
        // ela usa a faixa e a distância, não o desenho).
        const l = coisa.tipo === 'enfeite' ? real : Math.max(real, Math.min(LONGE_MINIMO * Math.sqrt(coisa.largura / 230), real * 2));
        const a = (l * coisa.desenho.height) / coisa.desenho.width;
        const sx = p1.x + (coisa.x * p1.w);
        const topo = p1.y - a;
        if (topo >= clip) continue;
        // Sempre um tamanho pronto, 1 pixel = 1 pixel (nada esticado nem encolhido na hora),
        // apoiado no chão pela base.
        const d = this.versao(coisa.desenho, l);
        const y0 = Math.round(p1.y - d.height);
        const vis = Math.min(d.height, Math.round(clip - y0));
        if (vis > 0) c.drawImage(d, 0, 0, d.width, vis, Math.round(sx - d.width / 2), y0, d.width, vis);
      }
    }

    // O trenó do jogador (pisca depois de bater).
    // (Durante a derrapada ele aparece sempre: dá para ver a batida acontecendo.)
    if (this.mostrarTreno && this.acabou === null && (this.piscando === 0 || this.derrapa > 0 || Math.floor(this.t * 12) % 2 === 0)) {
      // No tamanho do desenho (1 pixel = 1 pixel): nítido, sem esticar.
      const l = this.jogador.width;
      const a = this.jogador.height;
      const balanco = Math.round(Math.sin(this.t * 14) * 0.8);
      // Derrapada da batida: o trenó escorrega de um lado para o outro e para.
      const derrapada = this.derrapa > 0 ? Math.round(Math.sin(this.derrapa * 34) * 7 * (this.derrapa / 0.6)) : 0;
      const inclina = Math.round((FAIXAS[this.faixa]! - this.xJogador) * 10) + derrapada;
      c.fillStyle = 'rgba(40,40,90,0.35)';
      c.fillRect(Math.round(W / 2 - l * 0.42) + inclina, H - 6, Math.round(l * 0.84), 3);
      c.drawImage(this.jogador, Math.round(W / 2 - l / 2) + inclina, H - a - 4 + balanco, l, a);
    }

    for (const p of this.particulas) {
      if (p.d !== null) c.drawImage(p.d, Math.round(p.x - 5), Math.round(p.y - 5), 10, 10);
      else {
        c.fillStyle = p.cor;
        c.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
      }
    }
    // Os presentes da batida: "giram" estreitando e alargando (o jeito pixel art de
    // girar sem borrar) e piscam no fim antes de sumir.
    for (const v of this.voando) {
      if (v.vida < 0.4 && Math.floor(v.vida * 16) % 2 === 0) continue;
      const rodando = v.quiques < 3;
      const larg = rodando ? Math.max(6, Math.round(Math.abs(Math.cos(this.t * 6 + v.giro)) * 16)) : 16;
      c.fillStyle = 'rgba(40,40,90,0.3)';
      c.fillRect(Math.round(v.x - 6), v.chao + 7, 12, 2);
      c.drawImage(v.d, Math.round(v.x - larg / 2), Math.round(v.y - 8), larg, 16);
    }
    if (this.clarao > 0) {
      c.fillStyle = `rgba(255,60,60,${(0.38 * this.clarao) / 0.22})`;
      c.fillRect(-8, -8, W + 16, H + 16);
    }
    c.restore();
    if (this.mostrarPlacar) this.hud();
  }

  private pintarFatia(c: CanvasRenderingContext2D, f: Fatia, p1: Projetado, p2: Projetado, maxY: number, nevoa: number): void {
    const W = this.W;
    const listra = Math.floor(f.i / LISTRA) % 2 === 0;
    const misturar = (cores: string[]): string => cores[Math.min(cores.length - 1, nevoa)]!;
    const neve = misturar(listra ? ['#eef2ff', '#dfe5fb', '#cdd4f2', '#b9c0e6'] : ['#dce4fb', '#d0d8f5', '#c1c9ee', '#b2b9e2']);
    const beira = misturar(listra ? ['#e43b44', '#cf3d52', '#b3405c', '#9a4466'] : ['#ffffff', '#e6e6f7', '#cfd0ec', '#b9bbe2']);
    const pista = misturar(listra ? ['#55639c', '#5a6497', '#5e6592', '#62668f'] : ['#4f5c94', '#545e90', '#59608c', '#5d628a']);
    const faixa = listra ? null : misturar(['#f4f6ff', '#dde1f6', '#c6cbec', '#b0b5e0']);
    const de = Math.max(0, p2.y);
    const ate = Math.min(maxY, p1.y);
    for (let y = de; y < ate; y++) {
      const t = (y - p2.y) / (p1.y - p2.y);
      const cx = p2.x + (p1.x - p2.x) * t;
      const w = p2.w + (p1.w - p2.w) * t;
      const zebra = Math.max(1, Math.round(w / 9));
      c.fillStyle = neve;
      c.fillRect(0, y, W, 1);
      c.fillStyle = beira;
      c.fillRect(Math.round(cx - w - zebra), y, Math.round(w * 2 + zebra * 2), 1);
      c.fillStyle = pista;
      c.fillRect(Math.round(cx - w), y, Math.round(w * 2), 1);
      if (faixa !== null) {
        const lw = Math.max(1, Math.round(w / 40));
        c.fillStyle = faixa;
        for (const div of [-1 / 3, 1 / 3]) c.fillRect(Math.round(cx + div * w * 2 - lw / 2), y, lw, 1);
      }
    }
  }

  private hud(): void {
    const c = this.ctx;
    const W = this.W;
    c.drawImage(this.desenhos.bons[0]!, 6, 6);
    escrever(c, String(this.sacola), 24, 5, { tamanho: 16, cor: COR.branco, sombra: COR.roxo });
    escrever(c, `RECORDE ${this.recorde}`, 7, 25, { cor: COR.neveSombra });
    const nivel = nivelPor(this.sacola);
    const anterior = nivel === 0 ? 0 : marco(nivel - 1);
    const proximo = marco(nivel);
    const k = (this.sacola - anterior) / (proximo - anterior);
    escrever(c, `FASE ${nivel + 1}`, W - 6, 6, { cor: COR.amareloClaro }, 'fim');
    c.fillStyle = COR.contorno;
    c.fillRect(W - 58, 17, 52, 6);
    c.fillStyle = '#2a2060';
    c.fillRect(W - 57, 18, 50, 4);
    c.fillStyle = COR.amarelo;
    c.fillRect(W - 57, 18, Math.round(50 * k), 4);
    // Meta da corrida: 500 na sacola (no sem fim, não tem meta).
    if (this.semFim) escrever(c, 'SEM FIM', W - 6, 26, { cor: COR.amareloClaro }, 'fim');
    else {
      const meta = Math.min(1, this.sacola / 500);
      escrever(c, 'META 500', W - 6, 26, { cor: COR.neveSombra }, 'fim');
      c.fillStyle = COR.contorno;
      c.fillRect(W - 58, 37, 52, 4);
      c.fillStyle = COR.verdeClaro;
      c.fillRect(W - 57, 38, Math.round(50 * meta), 2);
    }
    let y = Math.round(this.H * 0.3);
    for (const a of this.avisos) {
      // O "-N" da batida sai grande e com um pulinho no começo.
      const t = a.grande === true ? 24 : 16;
      const pulo = a.grande === true && a.vida > 1.1 ? -3 : 0;
      escrever(c, a.texto, W / 2, y + pulo, { tamanho: t, cor: a.cor, sombra: COR.vermelhoEscuro }, 'meio');
      y += t + 4;
    }
  }

  /* ------------------------------ fundo -------------------------------- */

  private desenharCeu(): HTMLCanvasElement {
    const W = this.W;
    const H = this.H;
    const c = tela(W, H);
    const x = ctx2d(c);
    const r = sorteador(77);
    const cores = ['#0b0a26', '#130f37', '#1c1446', '#271a56', '#352163', '#46296f', '#5a3379'];
    const horizonte = this.centroY - Math.round(H * 0.07);
    const faixa = horizonte / cores.length;
    for (let y = 0; y < horizonte + 10; y++) {
      const i = Math.min(cores.length - 1, Math.floor(y / faixa));
      const resto = (y % faixa) / faixa;
      for (let i2 = 0; i2 < W; i2++) {
        x.fillStyle = resto > 0.7 && (i2 + y) % 2 === 0 ? cores[Math.min(cores.length - 1, i + 1)]! : cores[i]!;
        x.fillRect(i2, y, 1, 1);
      }
    }
    for (let i = 0; i < W / 3; i++) {
      x.fillStyle = r() < 0.7 ? 'rgba(255,255,255,0.5)' : '#ffffff';
      x.fillRect(Math.floor(r() * W), Math.floor(r() * horizonte * 0.8), 1, 1);
    }
    // Lua.
    const lx = Math.round(W > H ? W * 0.78 : W * 0.2);
    const ly = Math.round(W > H ? H * 0.13 : H * 0.17);
    for (let y = -12; y <= 12; y++) {
      for (let i = -12; i <= 12; i++) {
        const d = Math.hypot(i, y);
        if (d <= 8) x.fillStyle = (i - 3) ** 2 + (y + 2) ** 2 <= 4 || (i + 3) ** 2 + (y - 3) ** 2 <= 3 ? '#e3d8b2' : '#f8f1d6';
        else if (d <= 11 && (i + y) % 2 === 0) x.fillStyle = 'rgba(248,241,214,0.12)';
        else continue;
        x.fillRect(lx + i, ly + y, 1, 1);
      }
    }
    return c;
  }

  private desenharMontanhas(): HTMLCanvasElement {
    const L = Math.max(this.W * 2, 400);
    const A = 54;
    const c = tela(L, A);
    const x = ctx2d(c);
    const pico = (i: number, largura: number, fase: number): number => 1 - Math.abs((((i + fase) % largura) / largura) - 0.5) * 2;
    for (let i = 0; i < L; i++) {
      const h = Math.max(pico(i, 110, 20), 0.7 * pico(i, 70, 5));
      const topo = Math.round(A - 6 - h * 44);
      const subindo = Math.max(pico(i + 1, 110, 20), 0.7 * pico(i + 1, 70, 5)) > h;
      const neve = A - 6 - 44 * 0.62 + ((i * 13) % 5) - 2;
      for (let y = topo; y < A; y++) {
        x.fillStyle = y < neve ? (subindo ? '#d6ddff' : '#9fa9e0') : subindo ? '#2e2766' : '#241e55';
        x.fillRect(i, y, 1, 1);
      }
    }
    return c;
  }

  private desenharMorros(): HTMLCanvasElement {
    const L = Math.max(this.W * 2, 400);
    const A = 30;
    const c = tela(L, A);
    const x = ctx2d(c);
    const r = sorteador(31);
    for (let i = 0; i < L; i++) {
      const topo = Math.round(14 - 5 * Math.sin((i / L) * Math.PI * 6) - 2 * Math.sin((i / L) * Math.PI * 22));
      for (let y = topo; y < A; y++) {
        x.fillStyle = y < topo + 2 ? '#c9d0f5' : '#1d1948';
        x.fillRect(i, y, 1, 1);
      }
    }
    for (let i = 0; i < L / 9; i++) {
      const px = Math.floor(r() * L);
      const alt = 6 + Math.floor(r() * 9);
      const baseY = 16 - 5 * Math.sin((px / L) * Math.PI * 6);
      for (let y = 0; y < alt; y++) {
        const m = Math.floor((y / alt) * 3);
        x.fillStyle = '#141137';
        x.fillRect(px - m, Math.round(baseY - alt + y), m * 2 + 1, 1);
      }
    }
    return c;
  }

  /** Para as fotos da maquete: anda até `z` com a pista arrumada. */
  montarCena(cena: { z: number; faixa: number; sacola: number; pegos: number; recorde: number; batida?: boolean; vazia?: boolean }): void {
    this.z = cena.z * SEGMENTO;
    this.faixa = cena.faixa;
    this.xJogador = FAIXAS[cena.faixa]!;
    this.sacola = cena.sacola;
    this.pegos = cena.pegos;
    this.recorde = cena.recorde;
    this.t = 2;
    this.proximaColocacao = cena.z + 6;
    if (cena.vazia === true) {
      this.proximaColocacao = Number.POSITIVE_INFINITY;
      // Banner: sem enfeite colado na câmera (sairia gigante e cortado).
      for (let i = 0; i < 34; i++) { const f = this.fatiaEm(this.z + i * SEGMENTO); f.coisas = i < 20 ? [] : f.coisas.filter((c) => c.largura < 1500); }
    }
    else this.colocar();
    if (cena.batida === true) {
      this.sacola += 20;
      this.batidas = 2;
      this.bater('boneco');
      for (let i = 0; i < 24; i++) this.passo(1 / 60);
      this.piscando = 1.5;
      this.t = 2.04;
    }
  }
}
