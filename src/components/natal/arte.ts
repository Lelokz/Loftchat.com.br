import * as S from './sprites';
/**
 * NATAL NO LOFT (0.19.5) — a arte em PIXEL ART dos mini-jogos.
 *
 * Tudo é desenhado no código, pixel por pixel, no tamanho de verdade (sem
 * imagem baixada): cada desenho vira um <canvas> pequeno que o jogo amplia sem
 * suavizar. As formas são pintadas só com as cores; o contorno escuro é posto
 * depois, sozinho (`contornar`), como nos jogos de pixel art.
 */

export type Desenho = HTMLCanvasElement;

/** As cores do Natal no Loft (a mesma paleta nos dois jogos). */
export const COR = {
  contorno: '#140d24',
  branco: '#ffffff',
  neve: '#e9efff',
  neveSombra: '#b9c5ee',
  neveFunda: '#8d9bd3',
  vermelho: '#e43b44',
  vermelhoEscuro: '#9e2438',
  vermelhoClaro: '#ff7a6e',
  verde: '#3cb44b',
  verdeEscuro: '#1e6f3c',
  verdeClaro: '#86e391',
  amarelo: '#ffcd3c',
  amareloEscuro: '#d48a1c',
  amareloClaro: '#fff1a2',
  preto: '#2a2736',
  pretoEscuro: '#17141f',
  pretoClaro: '#47445a',
  cinza: '#6a6782',
  cinzaClaro: '#9c98b8',
  marrom: '#9a5b2d',
  marromEscuro: '#5e351a',
  marromClaro: '#c98b4e',
  pinheiro: '#1f5c46',
  pinheiroEscuro: '#123a31',
  pinheiroClaro: '#2f8060',
  janela: '#ffd25e',
  janelaBrilho: '#fff3b8',
  parede: '#4a3268',
  paredeEscura: '#2f2047',
  roxo: '#7b3fe4',
  roxoClaro: '#a77bff',
} as const;

/** Um canvas novo do tamanho pedido. */
export function tela(l: number, a: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = a;
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return x;
}

/** Desenho a partir de linhas de letras: cada letra é uma cor da `paleta` ('.' = vazio). */
export function deTexto(linhas: string[], paleta: Record<string, string>): Desenho {
  const largura = Math.max(...linhas.map((l) => l.length));
  const c = tela(largura, linhas.length);
  const x = ctx2d(c);
  linhas.forEach((linha, y) => {
    for (let i = 0; i < linha.length; i++) {
      const cor = paleta[linha[i]!];
      if (cor === undefined) continue;
      x.fillStyle = cor;
      x.fillRect(i, y, 1, 1);
    }
  });
  return c;
}

/** Pinta pixel a pixel: `cor(x, y)` devolve a cor do ponto (ou null = vazio). */
export function pintar(l: number, a: number, cor: (x: number, y: number) => string | null): Desenho {
  const c = tela(l, a);
  const x = ctx2d(c);
  for (let y = 0; y < a; y++) {
    for (let i = 0; i < l; i++) {
      const v = cor(i, y);
      if (v === null) continue;
      x.fillStyle = v;
      x.fillRect(i, y, 1, 1);
    }
  }
  return c;
}

/** O contorno de 1 pixel em volta do desenho (só nos lados, sem as quinas: fica arredondado). */
export function contornar(d: Desenho, cor: string = COR.contorno): Desenho {
  const l = d.width + 2;
  const a = d.height + 2;
  const fonte = ctx2d(d).getImageData(0, 0, d.width, d.height).data;
  const cheio = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < d.width && y < d.height && fonte[(y * d.width + x) * 4 + 3]! > 0;
  const c = tela(l, a);
  const x = ctx2d(c);
  x.fillStyle = cor;
  for (let y = 0; y < a; y++) {
    for (let i = 0; i < l; i++) {
      const ox = i - 1;
      const oy = y - 1;
      if (cheio(ox, oy)) continue;
      if (cheio(ox - 1, oy) || cheio(ox + 1, oy) || cheio(ox, oy - 1) || cheio(ox, oy + 1)) x.fillRect(i, y, 1, 1);
    }
  }
  x.drawImage(d, 1, 1);
  return c;
}

/** Espelha na horizontal. */
export function espelhar(d: Desenho): Desenho {
  const c = tela(d.width, d.height);
  const x = ctx2d(c);
  x.translate(d.width, 0);
  x.scale(-1, 1);
  x.drawImage(d, 0, 0);
  return c;
}

/** Número pseudo-aleatório repetível (a mesma semente = o mesmo cenário). */
export function sorteador(semente: number): () => number {
  let s = semente >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/* ------------------------------------------------------------------ */
/* PRESENTES                                                           */
/* ------------------------------------------------------------------ */

const ARTE_PRESENTE = [
  '..kkk....kkk..',
  '.kfffk..kfffk.',
  '.kfFFfkkfFFfk.',
  '..kkffffffkk..',
  'kkkkkkffkkkkkk',
  'kzzzzzffzzzzzk',
  'kaaaaaffaaaaak',
  'kkkkkkffkkkkkk',
  '.kzaaaffaaaak.',
  '.kaaaaffaaaak.',
  '.kaaaaffaaAak.',
  '.kaaaaFFaaAak.',
  '.kAAAAFFAAAAk.',
  '.kkkkkkkkkkkk.',
];

export type CorDoPresente = 'vermelho' | 'verde' | 'amarelo' | 'carvao';

/** Um presente 14×14 (o de carvão é preto com fita cinza). */
export function presente(cor: CorDoPresente): Desenho {
  const p: Record<CorDoPresente, Record<string, string>> = {
    vermelho: { a: COR.vermelho, A: COR.vermelhoEscuro, z: COR.vermelhoClaro, f: COR.amarelo, F: COR.amareloEscuro },
    verde: { a: COR.verde, A: COR.verdeEscuro, z: COR.verdeClaro, f: COR.vermelho, F: COR.vermelhoEscuro },
    amarelo: { a: COR.amarelo, A: COR.amareloEscuro, z: COR.amareloClaro, f: COR.vermelho, F: COR.vermelhoEscuro },
    carvao: { a: '#3b3650', A: '#25212f', z: '#5d5876', f: '#a9a4c4', F: '#6f6a8c' },
  };
  return deTexto(ARTE_PRESENTE, { k: COR.contorno, ...p[cor] });
}

/** A meia de carvão (12×16): preta, punho cinza e o carvão aparecendo. */
export function meiaDeCarvao(): Desenho {
  return deTexto(
    [
      '...kk.kk....',
      '..kCckCck...',
      '.kkkkkkkk...',
      '.kMMMMMMk...',
      '.kmmmmmmk...',
      '.kkkkkkkk...',
      '..knnzzk....',
      '..knnnzk....',
      '..knnnnk....',
      '..knnnnk....',
      '..knnnnnkk..',
      '..knnnnnnzk.',
      '..knnnnnnnnk',
      '...kNnnnnnnk',
      '....kkNNNNk.',
      '......kkkk..',
    ],
    { k: COR.contorno, c: '#2e2a3a', C: '#77738f', M: '#e0dcf5', m: '#a9a4c4', n: '#3b3650', N: '#25212f', z: '#5d5876' },
  );
}

/* ------------------------------------------------------------------ */
/* TRENÓ (de lado, para o Pega-presente)                               */
/* ------------------------------------------------------------------ */

/** O trenó de lado, virado para a direita (cerca de 38×22), com a sacola de presentes. */
export function trenoDeLado(): Desenho {
  const L = 36;
  const A = 21;
  const d = pintar(L, A, (x, y) => {
    // Esqui dourado (base + ponta enrolada na frente).
    if (y === 19 && x >= 1 && x <= 30) return COR.amareloEscuro;
    if (y === 18 && x >= 0 && x <= 31) return x < 3 ? COR.amareloEscuro : COR.amarelo;
    const curvaX = 31 + Math.round(Math.cos(((y - 13) / 5) * Math.PI * 0.5) * 2);
    if (y >= 13 && y <= 18 && (x === curvaX || x === curvaX + 1)) return COR.amarelo;
    if (y === 13 && x >= 30 && x <= 32) return COR.amarelo;
    // Pezinhos que ligam ao esqui.
    if (y >= 15 && y <= 17 && (x === 7 || x === 8 || x === 23 || x === 24)) return COR.amareloEscuro;
    // Corpo vermelho: encosto alto atrás, frente que sobe e enrola.
    const encosto = x >= 1 && x <= 7 && y >= 2 && y <= 14;
    const fundo = x >= 1 && x <= 29 && y >= 8 && y <= 14;
    const frente = x >= 26 && x <= 31 && y >= 5 && y <= 14 && y >= 5 + Math.max(0, 28 - x);
    if (encosto || fundo || frente) {
      if (y === 8 && x > 7 && x < 27) return COR.branco; // pelúcia branca na borda
      if (y === 9 && x > 7 && x < 27) return COR.neveSombra;
      if (y === 11 && x >= 3 && x <= 28) return COR.amarelo; // friso dourado
      if (y >= 13) return COR.vermelhoEscuro;
      if (x <= 2 || (encosto && y <= 3)) return COR.vermelhoClaro;
      if (x === 28 && y <= 9) return COR.vermelhoClaro;
      return COR.vermelho;
    }
    // Sacola marrom com presentes aparecendo.
    const sx = x - 17;
    const sy = y - 5;
    if ((sx * sx) / 90 + (sy * sy) / 14 <= 1 && y >= 2 && y <= 8) {
      if (y <= 3 && x >= 10 && x <= 13) return x === 10 ? COR.verdeClaro : COR.verde;
      if (y <= 3 && x >= 19 && x <= 22) return x === 19 ? COR.amareloClaro : COR.amarelo;
      if (y <= 4 && x >= 15 && x <= 17) return COR.vermelho;
      if (y === 4 && (x === 12 || x === 21)) return COR.vermelho;
      return x < 14 ? COR.marromClaro : y >= 7 ? COR.marromEscuro : COR.marrom;
    }
    if (y === 0 && x >= 15 && x <= 17) return COR.amarelo; // laço do presente do meio
    if (y === 1 && (x === 14 || x === 18)) return COR.amarelo;
    if (y === 1 && x >= 15 && x <= 17) return COR.vermelho;
    return null;
  });
  return contornar(d);
}

/* ------------------------------------------------------------------ */
/* TRENÓ (de costas, para a Corrida)                                   */
/* ------------------------------------------------------------------ */

/** O trenó visto de trás (cerca de 44×32). `cor` muda a cor dos rivais. */
export function trenoDeCostas(cor: 'vermelho' | 'verde' | 'azul' = 'vermelho'): Desenho {
  const tons = {
    vermelho: [COR.vermelho, COR.vermelhoEscuro, COR.vermelhoClaro],
    verde: [COR.verde, COR.verdeEscuro, COR.verdeClaro],
    azul: ['#3f7fe4', '#24438f', '#86b4ff'],
  }[cor];
  const [base, escuro, claro] = tons as [string, string, string];
  const L = 42;
  const A = 31;
  const d = pintar(L, A, (x, y) => {
    const cx = x - 20.5;
    const ax = Math.abs(cx);
    // Esquis: dois trilhos dourados por baixo, com a ponta de trás enrolada.
    if (y >= 26 && y <= 29 && Math.abs(ax - 14) <= 1.5) return y === 29 ? COR.amareloEscuro : ax > 14 ? COR.amareloEscuro : COR.amarelo;
    if (y >= 24 && y <= 25 && Math.abs(ax - 14) <= 0.5) return COR.amareloEscuro;
    // Encosto: as laterais sobem e enrolam (rolinho), o meio é mais baixo.
    const topo = 13 - Math.round(Math.max(0, ax - 9) * 0.9);
    const meia = ax <= 20;
    if (meia && y >= Math.max(5, topo) && y <= 24) {
      const rolinho = ax >= 16 && y <= topo + 3;
      if (rolinho) return y === Math.max(5, topo) ? claro : ax >= 19 ? escuro : COR.amarelo;
      if (y <= topo + 1) return COR.branco; // pelúcia
      if (y === topo + 2) return COR.neveSombra;
      if (y === 19 && ax < 19) return COR.amarelo; // friso
      if (y === 20 && ax < 19) return COR.amareloEscuro;
      if (ax >= 19 || y >= 22) return escuro;
      if (ax <= 2 && y >= 14 && y <= 17) return ax <= 1 && y >= 15 && y <= 16 ? COR.amareloClaro : COR.amarelo; // medalhão
      if (cx < -10) return claro;
      return base;
    }
    // Sacola por cima, com três presentes aparecendo.
    const sy = y - 9;
    if ((cx * cx) / 110 + (sy * sy) / 26 <= 1 && y <= 13) {
      if (y >= 3 && y <= 8 && cx >= -8 && cx <= -3) return y === 3 || cx === -8 ? COR.verdeClaro : cx === -6 || y === 5 ? COR.vermelho : COR.verde;
      if (y >= 2 && y <= 8 && cx >= 3 && cx <= 8) return y === 2 || cx === 3 ? COR.amareloClaro : cx === 5 || y === 4 ? COR.vermelho : COR.amarelo;
      return cx < -5 ? COR.marromClaro : y >= 11 ? COR.marromEscuro : COR.marrom;
    }
    if (y >= 1 && y <= 6 && cx >= -2 && cx <= 1) return y === 1 || y === 3 ? COR.amarelo : cx === -2 ? COR.vermelhoClaro : COR.vermelho;
    return null;
  });
  return contornar(d);
}

/* ------------------------------------------------------------------ */
/* COISAS DA PISTA E DO CENÁRIO                                        */
/* ------------------------------------------------------------------ */

/** Pinheiro com neve nas pontas e pisca-pisca (`luzes` = semente das luzinhas). */
export function pinheiro(altura = 40, luzes = 1): Desenho {
  const r = sorteador(luzes * 977 + altura);
  const L = Math.round(altura * 0.66) | 1;
  const tronco = Math.max(3, Math.round(altura * 0.1));
  const copa = altura - tronco;
  // Andares que se sobrepõem: cada um é um triângulo mais largo que o de cima.
  const andares = [
    { de: 0, ate: copa * 0.4, meia: L * 0.26 },
    { de: copa * 0.18, ate: copa * 0.68, meia: L * 0.38 },
    { de: copa * 0.42, ate: copa, meia: L * 0.5 },
  ];
  const corDasLuzes = [COR.vermelho, COR.amarelo, COR.roxoClaro, '#5fd0ff'];
  const luzesEm = new Map<string, string>();
  for (let i = 0; i < Math.round(altura / 3.5); i++) {
    const a = andares[i % 3]!;
    const t = 0.35 + r() * 0.6;
    const y = Math.round(a.de + (a.ate - a.de) * t);
    const x = Math.round((L - 1) / 2 + (r() * 2 - 1) * a.meia * t * 0.85);
    luzesEm.set(`${x},${y}`, corDasLuzes[i % corDasLuzes.length]!);
  }
  const d = pintar(L, altura, (x, y) => {
    const cx = x - (L - 1) / 2;
    if (y >= copa) return Math.abs(cx) <= Math.max(1, L * 0.07) ? (cx < 0 ? COR.marromClaro : COR.marrom) : null;
    // O andar mais de baixo que cobre este ponto é o que aparece.
    for (let i = andares.length - 1; i >= 0; i--) {
      const a = andares[i]!;
      if (y < a.de || y > a.ate) continue;
      const t = (y - a.de) / (a.ate - a.de);
      const largura = a.meia * t + 0.6;
      // Beira de baixo em zigue-zague.
      if (y > a.ate - 2 && (x + i) % 3 === 0) continue;
      if (Math.abs(cx) > largura) continue;
      const luz = luzesEm.get(`${x},${y}`);
      if (luz !== undefined) return luz;
      const naBeira = Math.abs(cx) > largura - 1.6;
      if (naBeira && t < 0.75) return t < 0.35 ? COR.branco : COR.neve; // neve escorrendo pela beira
      if (t < 0.18 && i > 0) return COR.neveSombra;
      if (y > a.ate - 3) return COR.pinheiroEscuro;
      return cx < -largura * 0.25 ? COR.pinheiroClaro : cx > largura * 0.35 ? COR.pinheiroEscuro : COR.pinheiro;
    }
    return null;
  });
  // Estrela na ponta.
  const c = tela(L + 4, altura + 4);
  const x = ctx2d(c);
  x.drawImage(contornar(d), 1, 3);
  const m = Math.floor((L + 4) / 2);
  // A estrela acompanha o tamanho da árvore (numa árvore pequena, uma estrelinha de 3 px).
  if (altura < 26) {
    x.fillStyle = COR.contorno;
    x.fillRect(m - 1, 1, 3, 3);
    x.fillStyle = COR.amarelo;
    x.fillRect(m, 1, 1, 3);
    x.fillRect(m - 1, 2, 3, 1);
    x.fillStyle = COR.amareloClaro;
    x.fillRect(m, 2, 1, 1);
    return c;
  }
  x.fillStyle = COR.contorno;
  x.fillRect(m - 2, 0, 5, 5);
  x.fillStyle = COR.amarelo;
  x.fillRect(m, 0, 1, 5);
  x.fillRect(m - 2, 2, 5, 1);
  x.fillRect(m - 1, 1, 3, 3);
  x.fillStyle = COR.amareloClaro;
  x.fillRect(m, 2, 1, 1);
  return c;
}

/** Casinha com telhado de neve e janelas acesas. */
export function casinha(semente = 1): Desenho {
  const r = sorteador(semente);
  const L = 30 + Math.floor(r() * 8);
  const A = 30;
  const paredes = [COR.parede, '#5a2f45', '#3a3f6e'];
  const parede = paredes[Math.floor(r() * paredes.length)]!;
  const d = pintar(L, A, (x, y) => {
    const cx = x - (L - 1) / 2;
    const telhado = 4 + Math.abs(cx) * 0.75;
    // Chaminé.
    if (x >= L - 9 && x <= L - 6 && y >= 1 && y <= 9) return y <= 2 ? COR.neve : '#6b3b3b';
    if (y < telhado) return null;
    if (y < telhado + 3 && y < 16) return y < telhado + 1.5 ? COR.branco : COR.neve;
    if (y < 15) return COR.neveSombra;
    if (y === 15) return COR.paredeEscura;
    // Porta e janelas.
    if (Math.abs(cx) <= 2.5 && y >= 21) return y === 21 ? COR.marromClaro : COR.marrom;
    const jan = (jx: number): boolean => Math.abs(cx - jx) <= 3 && y >= 18 && y <= 23;
    if (jan(-9) || jan(9)) return y === 18 || Math.abs(cx - Math.sign(cx) * 9) < 0.6 ? COR.paredeEscura : y <= 20 ? COR.janelaBrilho : COR.janela;
    if (y >= A - 2) return COR.neve; // neve no pé da parede
    return x < 3 ? COR.paredeEscura : parede;
  });
  return contornar(d);
}

/** Boneco de neve com cachecol (cerca de 20×26). */
export function bonecoDeNeve(): Desenho {
  const d = pintar(20, 27, (x, y) => {
    const bola = (cx: number, cy: number, r: number): boolean => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
    // Cartola.
    if (y <= 3 && x >= 7 && x <= 12) return y === 3 ? COR.vermelho : COR.preto;
    if (y === 4 && x >= 5 && x <= 14) return COR.preto;
    const cabeca = bola(9.5, 8.5, 4.2);
    const corpo = bola(9.5, 19.5, 7.2);
    if (cabeca || corpo) {
      if (cabeca && y === 7 && (x === 8 || x === 11)) return COR.preto; // olhos
      if (cabeca && y === 9 && (x === 10 || x === 11)) return '#ff8a2a'; // cenoura
      if (y >= 12 && y <= 13 && x >= 5 && x <= 14) return COR.vermelho; // cachecol
      if (y >= 14 && y <= 17 && x >= 11 && x <= 12) return COR.vermelhoEscuro;
      if (corpo && x === 9 && (y === 17 || y === 20 || y === 23)) return COR.preto; // botões
      return x > 12 ? COR.neveSombra : COR.branco;
    }
    return null;
  });
  return contornar(d);
}

/** Poste de luz antigo com a lâmpada acesa. */
export function poste(): Desenho {
  const d = pintar(9, 36, (x, y) => {
    if (y <= 5 && x >= 1 && x <= 7) return y === 0 ? COR.preto : y <= 4 ? (x === 1 || x === 7 ? COR.preto : COR.janelaBrilho) : COR.preto;
    if (y >= 6 && x === 4) return y > 32 ? COR.preto : COR.pretoClaro;
    if (y >= 33 && x >= 2 && x <= 6) return COR.preto;
    if (y >= 10 && y <= 12 && x >= 4 && x <= 7) return y === 11 ? COR.vermelho : COR.branco; // laço
    return null;
  });
  return contornar(d);
}

/** Placa de madeira com o "LOFT" (letras pequenas de 3×5). */
export function placaLoft(): Desenho {
  const letras: Record<string, string[]> = {
    L: ['1..', '1..', '1..', '1..', '111'],
    O: ['111', '1.1', '1.1', '1.1', '111'],
    F: ['111', '1..', '11.', '1..', '1..'],
    T: ['111', '.1.', '.1.', '.1.', '.1.'],
  };
  const d = pintar(24, 22, (x, y) => {
    if (y >= 12 && (x === 5 || x === 18)) return COR.marromEscuro;
    if (y <= 11) {
      if (y <= 1) return COR.neve;
      const i = Math.floor((x - 3) / 5);
      const lx = (x - 3) % 5;
      const ly = y - 4;
      const letra = letras['LOFT'[i] ?? ''];
      if (letra !== undefined && lx < 3 && ly >= 0 && ly < 5 && x >= 3 && letra[ly]![lx] === '1') return COR.amareloClaro;
      return y === 11 ? COR.marromEscuro : COR.marrom;
    }
    return null;
  });
  return contornar(d);
}

/* ------------------------------------------------------------------ */
/* DESENHOS NOVOS (29/11): grades desenhadas à mão (sprites.ts)        */
/* ------------------------------------------------------------------ */

/** As letras das grades → cores. Cada desenho usa um pedaço desta tabela. */
const LETRAS: Record<string, string> = {
  R: '#d8323c', r: '#8e1f33', Q: '#ff6b5e',
  G: '#f3b62c', g: '#b06a16', Y: '#fff0a0', y: '#d48a1c',
  W: '#ffffff', w: '#c4cdf0',
  B: '#a5482f', b: '#6b2a22', N: '#cf6b45', n: '#8f3e28',
  P: '#2fa84f', p: '#1d6b3c', V: '#6fdc84',
  C: '#3f86e8', c: '#25509c', D: '#86b4ff',
  H: '#8a5a34', h: '#5a3820', J: '#c08a56',
  O: '#3d3650', o: '#211c2e', i: '#6f6788', e: '#ff4d2e', E: '#ffb03a',
};

function daGrade(linhas: string[], troca: Record<string, string> = {}): Desenho {
  return contornar(deTexto(linhas, { ...LETRAS, ...troca }));
}

export type CorDoPresenteNovo = 'vermelho' | 'verde' | 'azul' | 'roxo' | 'dourado';

/** Presente 16×16 desenhado à mão; a cor troca a caixa e a fita. */
export function presenteNovo(cor: CorDoPresenteNovo): Desenho {
  const caixa: Record<CorDoPresenteNovo, [string, string, string]> = {
    vermelho: ['#d8323c', '#8e1f33', '#ff6b5e'],
    verde: ['#2fa84f', '#1d6b3c', '#6fdc84'],
    azul: ['#3f86e8', '#25509c', '#86b4ff'],
    roxo: ['#7b3fe4', '#4a2296', '#a77bff'],
    dourado: ['#f3b62c', '#b06a16', '#fff0a0'],
  };
  const fita: Record<CorDoPresenteNovo, [string, string, string]> = {
    vermelho: ['#f3b62c', '#b06a16', '#fff0a0'],
    verde: ['#d8323c', '#8e1f33', '#ff8a7e'],
    azul: ['#ffffff', '#a9b4dc', '#ffffff'],
    roxo: ['#f3b62c', '#b06a16', '#fff0a0'],
    dourado: ['#d8323c', '#8e1f33', '#ff8a7e'],
  };
  const [a, A, z] = caixa[cor];
  const [f, F, s] = fita[cor];
  return daGrade(S.PRESENTE, { R: a, r: A, Q: z, G: f, g: F, Y: s });
}

/** A pedra de carvão com brasas (o que NÃO pode pegar). */
export function carvaoNovo(): Desenho {
  // Contorno escuro e, por fora, um anel de brasa: a pedra salta do céu escuro.
  return contornar(daGrade(S.CARVAO), '#b2392a');
}

/* ------------------------------------------------------------------ */
/* VERSÕES DE LONGE (30/11): cada item desenhado à mão em tamanhos      */
/* pequenos, para a Corrida usar sempre 1 pixel = 1 pixel (o computador  */
/* encolhendo o desenho grande é o que deixava tudo embaçado).          */
/* ------------------------------------------------------------------ */

const PRESENTES_PEQUENOS: string[][] = [
  ['.Y.Y.', 'QQGRR', 'GGGgg', 'RRGrr', 'rrgrr'],
  ['..Y..Y..', '..GYYG..', 'QQQGGRRR', 'GYGGGGgg', 'QRRGGRRr', 'RRRGgRrr', 'rrrggrrr'],
  ['...YY.YY...', '...GYGYG...', '....GGG....', 'QQQQGGGRRRR', 'GYYYGGGGGgg', 'QRRRGGGRRRr', 'QRRRGGgRRRr', 'RRRRGGgRRrr', 'RRRRGGgRrrr', 'rrrrgggrrrr'],
];

/** O presente em tamanhos pequenos (do menor para o maior), nas cores do `presenteNovo`. */
export function presentesPequenos(cor: CorDoPresenteNovo): Desenho[] {
  const caixa: Record<CorDoPresenteNovo, [string, string, string]> = {
    vermelho: ['#d8323c', '#8e1f33', '#ff6b5e'],
    verde: ['#2fa84f', '#1d6b3c', '#6fdc84'],
    azul: ['#3f86e8', '#25509c', '#86b4ff'],
    roxo: ['#7b3fe4', '#4a2296', '#a77bff'],
    dourado: ['#f3b62c', '#b06a16', '#fff0a0'],
  };
  const fita: Record<CorDoPresenteNovo, [string, string, string]> = {
    vermelho: ['#f3b62c', '#b06a16', '#fff0a0'],
    verde: ['#d8323c', '#8e1f33', '#ff8a7e'],
    azul: ['#ffffff', '#a9b4dc', '#ffffff'],
    roxo: ['#f3b62c', '#b06a16', '#fff0a0'],
    dourado: ['#d8323c', '#8e1f33', '#ff8a7e'],
  };
  const [a, A, z] = caixa[cor];
  const [f, F, s] = fita[cor];
  return PRESENTES_PEQUENOS.map((g) => daGrade(g, { R: a, r: A, Q: z, G: f, g: F, Y: s }));
}

/** A pedra de carvão em tamanhos pequenos (com o anel de brasa). */
export function carvoesPequenos(): Desenho[] {
  const grades = [
    ['.iO.', 'iOeo', 'OOoo', '.oo.'],
    ['..iO..', '.iOOo.', 'iOeOoo', 'OOOOoo', '.oOoo.', '..oo..'],
    ['...iOO...', '..iOOOOo.', '.iOOeOOoo', 'iOOeEeOoo', 'OOOOeOOoo', 'oOOOOOOoo', '.ooOOiOo.', '..ooooo..'],
    ['....iOOO....', '..iiOOOOOo..', '.iOOOOeOOoo.', '.iOOOeEeOOo.', 'iOOeOOeOOOoo', 'OOeEeOOOOOoo', 'OOOeOOOiOOoo', 'oOOOOOOOOeoo', '.ooOOOOOeEo.', '..oooOOOOo..', '...ooooooo..'],
  ];
  return grades.map((g) => contornar(daGrade(g), '#b2392a'));
}

/** O boneco de neve em tamanhos pequenos. */
export function bonecosPequenos(): Desenho[] {
  const cores = { W: COR.branco, w: COR.neveSombra, k: COR.preto, R: COR.vermelho, N: '#ff8a2a' };
  const grades = [
    ['.kk.', '.WW.', 'RRRw', 'WWWw', '.ww.'],
    ['..kkk..', '.kkkkk.', '..WWW..', '..WNW..', '.RRRRw.', '.WWWWw.', 'WWWWWww', 'WWWWWww', '.wwwww.'],
    ['...kkkk...', '...kkkk...', '..RRRRRR..', '..kkkkkk..', '...WWWw...', '...kWkw...', '...WNNw...', '..RRRRRR..', '...WWWRw..', '..WWkWWww.', '..WWWWWww.', '.WWWkWWwww', '.WWWWWWwww', '..wwwwwww.'],
  ];
  return grades.map((g) => contornar(deTexto(g, cores)));
}

/** Uma casinha desenhada direto no tamanho pedido (largura `L`), nítida em qualquer tamanho. */
export function casinhaEm(L: number, semente = 1): Desenho {
  const r = sorteador(semente);
  const paredes = [COR.parede, '#5a2f45', '#3a3f6e'];
  const parede = paredes[Math.floor(r() * paredes.length)]!;
  const A = Math.max(5, Math.round(L * 0.85));
  const telhadoAte = Math.round(A * 0.45);
  const d = pintar(L, A, (x, y) => {
    const cx = x - (L - 1) / 2;
    const telhado = (telhadoAte * Math.abs(cx)) / (L / 2) * 0.9;
    if (y < telhado) return null;
    if (y < telhadoAte) return y < telhado + Math.max(1, L / 12) ? COR.branco : COR.neve;
    if (y === telhadoAte && L >= 12) return COR.paredeEscura;
    // Janelas acesas (1 em casa pequena, 2 nas maiores) e a porta.
    const meio = Math.round(A * 0.68);
    if (L >= 9) {
      const jx = L >= 16 ? Math.round(L * 0.28) : 0;
      const jan = (x0: number): boolean => Math.abs(cx - x0) <= Math.max(0.6, L / 14) && Math.abs(y - meio) <= Math.max(0.6, L / 16);
      if ((jx > 0 && (jan(-jx) || jan(jx))) || (jx === 0 && jan(-L * 0.22))) return COR.janela;
      if (L >= 16 && Math.abs(cx) <= L / 14 + 0.4 && y >= A - Math.round(A * 0.28)) return COR.marrom;
    }
    return x < Math.max(1, L / 10) ? COR.paredeEscura : parede;
  });
  return contornar(d);
}

/**
 * 0.19.5 O TRENÓ DOURADO (o prêmio de quem chega na Vila no Rumo à Vila): o
 * mesmo desenho, com o corpo dourado e os frisos, os esquis e os enfeites em
 * vermelho — o contrário do vermelho de sempre.
 */
const DOURADO: Record<string, string> = {
  R: '#f3b62c', r: '#b06a16', Q: '#fff0a0',
  G: '#d8323c', g: '#8e1f33', Y: '#ff6b5e',
};

/** O trenó de lado (Pega-presente e Rumo à Vila), desenhado à mão. */
export function trenoDeLadoNovo(dourado = false): Desenho {
  return daGrade(S.TRENODELADO, dourado ? DOURADO : {});
}

/** O trenó de costas com as renas (Corrida); `cor` muda o trenó dos rivais. */
export function trenoDeCostasNovo(cor: 'vermelho' | 'verde' | 'azul' | 'dourado' = 'vermelho'): Desenho {
  const t: Record<string, Record<string, string>> = {
    vermelho: {},
    dourado: DOURADO,
    verde: { R: '#2fa84f', r: '#1d6b3c', Q: '#6fdc84' },
    azul: { R: '#3f86e8', r: '#25509c', Q: '#86b4ff' },
  };
  return daGrade(S.TRENODECOSTAS, t[cor]);
}

/**
 * 0.19.5: o trenó de costas desenhado PARA LONGE (28 px, e 18 px bem longe). Reduzido, o desenho
 * grande virava "uma caixinha com uma mancha marrom em cima"; este tem as
 * renas com galhada e rabinho branco, os presentes e os esquis curvos.
 */
export function trenoDeCostasLonge(cor: 'vermelho' | 'verde' | 'azul' = 'vermelho', bemLonge = false): Desenho {
  const t: Record<string, Record<string, string>> = {
    vermelho: { R: '#d8323c', r: '#8e1f33', Q: '#ff6b5e' },
    verde: { R: '#2fa84f', r: '#1d6b3c', Q: '#6fdc84' },
    azul: { R: '#3f86e8', r: '#25509c', Q: '#86b4ff' },
  };
  // Os presentes do saco: verde (P/V) e vermelho (C) sem mudar com a cor do trenó.
  return daGrade(bemLonge ? S.TRENODECOSTASLONGE2 : S.TRENODECOSTASLONGE, { ...t[cor], C: '#d8323c' });
}

/** As peças desenhadas das telas do evento (caixinhas, floco, medalha, moeda). */
export type PecaDoEvento = 'caixaFechada' | 'caixaAberta' | 'floco' | 'medalha' | 'moeda' | 'presente' | 'carvao';

const urlsDasPecas = new Map<string, string>();

/** A peça como imagem (data URL) para usar na tela, com `image-rendering: pixelated`. */
export function imagemDaPeca(peca: PecaDoEvento, troca: Record<string, string> = {}): string {
  const chave = peca + JSON.stringify(troca);
  const pronta = urlsDasPecas.get(chave);
  if (pronta !== undefined) return pronta;
  const grades: Record<PecaDoEvento, string[]> = { caixaFechada: S.CAIXAFECHADA, caixaAberta: S.CAIXAABERTA, floco: S.FLOCO, medalha: S.MEDALHA, moeda: S.MOEDA, presente: S.PRESENTE, carvao: S.CARVAO };
  const url = (peca === 'carvao' ? carvaoNovo() : daGrade(grades[peca], troca)).toDataURL();
  urlsDasPecas.set(chave, url);
  return url;
}
