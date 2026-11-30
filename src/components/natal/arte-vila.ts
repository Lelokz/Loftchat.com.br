import { COR, contornar, ctx2d, deTexto, pintar, sorteador, tela } from './arte';
import type { Desenho } from './arte';

/**
 * Os desenhos novos do Rumo à Vila (30/11): obstáculos de cada mapa
 * (bengala doce, boneco e casinha de gengibre, cerca, coruja) e as peças do
 * cenário em camadas (rocha com neve, poste de luz, placa do lugar).
 */

const GENGIBRE = '#c27a3e';
const GENGIBRE_ESCURO = '#8a4f24';

/** Bengala doce fincada na neve (o obstáculo baixinho da Vila). */
export function bengalaDoce(): Desenho {
  const L = 13;
  const A = 22;
  const d = pintar(L, A, (x, y) => {
    // Neve no pé.
    if (y >= A - 2) return x >= 4 && x <= 12 ? (y === A - 2 ? COR.branco : COR.neve) : null;
    const listra = Math.floor((x + y) / 2) % 2 === 0 ? COR.vermelho : COR.branco;
    // O cabo (3 px) e o gancho (meio anel) em cima, virado para a esquerda.
    if (x >= 7 && x <= 9 && y >= 5) return listra;
    const dx = x - 4.5;
    const dy = y - 5;
    const r = Math.hypot(dx, dy);
    if (r >= 2 && r <= 5 && (dy <= 0 || dx < -1.5)) return y <= 9 ? listra : null;
    return null;
  });
  return contornar(d);
}

/** Boneco de gengibre com glacê (o obstáculo do meio da Vila). */
export function bonecoDeGengibre(): Desenho {
  const g = [
    '.....HHHHH.....',
    '....HJJJJJH....',
    '...HJJJJJJJH...',
    '...HJoJJJoJH...',
    '...HJJJJJJJH...',
    '...HJWJJJWJH...',
    '....HJWWWJH....',
    '.....HJJJH.....',
    '.HHHHJJJJJHHHH.',
    'HJWJJJJRJJJJWJH',
    'HJWJJJJJJJJJWJH',
    '.HHHHJJJJJHHHH.',
    '....HJJPJJH....',
    '....HJJJJJH....',
    '....HJJRJJH....',
    '....HJJJJJH....',
    '...HJJJJJJJH...',
    '...HJJJHJJJH...',
    '..HJJJH.HJJJH..',
    '..HJJJH.HJJJH..',
    '..HJWJH.HJWJH..',
    '..HJJJH.HJJJH..',
    '..HJJH...HJJH..',
    '...HH.....HH...',
  ];
  return contornar(
    deTexto(g, { H: GENGIBRE_ESCURO, J: GENGIBRE, W: COR.branco, o: COR.pretoEscuro, R: COR.vermelho, P: COR.verde }),
  );
}

/** Casinha de gengibre com telhado de glacê e balas (o obstáculo grande da Vila). */
export function casaDeGengibre(): Desenho {
  const L = 35;
  const A = 40;
  const r = sorteador(31);
  const balas = new Map<string, string>();
  const cores = [COR.vermelho, COR.verdeClaro, COR.amarelo, '#5fd0ff', COR.roxoClaro];
  for (let i = 0; i < 9; i++) {
    const y = 6 + Math.floor(r() * 10);
    const meia = (y - 1) * 1.05;
    const x = Math.round(17 + (r() * 2 - 1) * meia * 0.8);
    balas.set(`${x},${y}`, cores[i % cores.length]!);
  }
  const d = pintar(L, A, (x, y) => {
    const cx = x - 17;
    const telhado = 1 + Math.abs(cx) * 0.95;
    if (y < telhado) return null;
    // Telhado: glacê branco escorrendo em gotas, com balas coloridas.
    if (y < 18) {
      const bala = balas.get(`${x},${y}`);
      if (bala !== undefined) return bala;
      if (y < telhado + 2) return COR.branco;
      if (y >= 16) return (x % 4 === 0 || x % 4 === 1) && y === 17 ? COR.branco : y === 16 ? COR.branco : null;
      return (Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 ? GENGIBRE_ESCURO : '#7a4320';
    }
    if (x < 2 || x > L - 3) return null;
    // Porta de bengala (listras) e janela redonda acesa.
    if (Math.abs(cx) <= 4 && y >= 27) {
      if (Math.abs(cx) === 4 || y === 27) return Math.floor((x + y) / 2) % 2 === 0 ? COR.vermelho : COR.branco;
      return y >= A - 1 ? GENGIBRE_ESCURO : COR.marromEscuro;
    }
    for (const jx of [-10, 10]) {
      const rr = Math.hypot(cx - jx, y - 25);
      if (rr <= 3.6) return rr > 2.6 ? COR.branco : y < 25 ? COR.janelaBrilho : COR.janela;
    }
    // Glacê em zigue-zague na parede e gotinhas.
    if (y === 20 + (x % 4 < 2 ? 0 : 1)) return COR.branco;
    if (y >= A - 2) return COR.neve;
    return x < 5 ? GENGIBRE_ESCURO : x > L - 6 ? '#a8622e' : GENGIBRE;
  });
  return contornar(d);
}

/** Cerca de madeira com neve em cima (o obstáculo do meio do Vilarejo). */
export function cercaDeMadeira(): Desenho {
  const L = 30;
  const A = 24;
  const d = pintar(L, A, (x, y) => {
    const poste = x % 10 <= 2;
    const topoDoPoste = poste ? 2 - (x % 10 === 1 ? 1 : 0) : 99;
    // Neve em cima dos postes e das travessas.
    if (poste && y >= topoDoPoste && y <= topoDoPoste + 1) return COR.branco;
    if (!poste && (y === 5 || y === 14)) return COR.neve;
    if (y >= A - 2) return COR.neve;
    if (poste && y > topoDoPoste + 1) return x % 10 === 0 ? COR.marromEscuro : x % 10 === 2 ? COR.marrom : COR.marromClaro;
    if (!poste && ((y >= 6 && y <= 9) || (y >= 15 && y <= 18))) return y === 9 || y === 18 ? COR.marromEscuro : (x + y) % 7 === 0 ? COR.marrom : COR.marromClaro;
    return null;
  });
  return contornar(d);
}

/** Coruja-das-neves voando (2 quadros: asa em cima, asa embaixo). */
export function coruja(quadro: number): Desenho {
  const cima = [
    'WW............WW',
    '.WWw........wWW.',
    '..WWWw.WW.wWWW..',
    '...wWWWWWWWWw...',
    '.....WkWWkW.....',
    '.....WWYYWW.....',
    '.....wWWWWw.....',
    '......WkWW......',
    '.......YY.......',
  ];
  const baixo = [
    '................',
    '................',
    '.......WW.......',
    '....wWWWWWWw....',
    '..wWWWkWWkWWWw..',
    '.WWw.WWYYWW.wWW.',
    'WW...wWWWWw...WW',
    '......WkWW......',
    '.......YY.......',
  ];
  return contornar(deTexto(quadro === 0 ? cima : baixo, { W: COR.branco, w: COR.neveSombra, k: COR.pretoEscuro, Y: COR.amarelo }));
}

/** Rocha coberta de neve (cenário), em 3 tamanhos. */
export function rocha(tam: number, semente = 1): Desenho {
  const r = sorteador(semente * 13 + tam);
  const L = 10 + tam * 6;
  const A = 6 + tam * 4;
  const d = pintar(L, A, (x, y) => {
    const cx = (x - (L - 1) / 2) / (L / 2);
    const topo = A * (0.15 + Math.abs(cx) ** 1.6 * 0.85) + (x % 3 === 0 ? r() : 0);
    if (y < topo) return null;
    if (y < topo + 2 + (x % 4 === 0 ? 1 : 0)) return COR.neve;
    return cx < -0.2 ? COR.cinzaClaro : cx > 0.4 ? COR.pretoClaro : COR.cinza;
  });
  return contornar(d);
}

/** Poste de luz antigo com neve (cenário do Vilarejo). */
export function posteDeLuz(): Desenho {
  const g = [
    '..WWWWW..',
    '.kkkkkkk.',
    '.kYYYYYk.',
    '.kYyyyYk.',
    '.kYYYYYk.',
    '..kkkkk..',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '....k....',
    '...kkk...',
    '..kkkkk..',
  ];
  return contornar(deTexto(g, { W: COR.branco, k: COR.pretoClaro, Y: COR.janelaBrilho, y: COR.janela }));
}

/** A placa de madeira com o nome do lugar (aparece na troca de mapa). */
export function placa(largura: number): Desenho {
  const A = 30;
  const c = tela(largura + 2, A + 2);
  const x = ctx2d(c);
  const d = pintar(largura, A, (px, py) => {
    // Dois postes e a tábua com neve em cima.
    const poste = Math.abs(px - 6) <= 1 || Math.abs(px - (largura - 7)) <= 1;
    if (py <= 1) return py === 0 ? COR.branco : COR.neve;
    if (py <= 15) return py === 15 ? COR.marromEscuro : (px + py * 3) % 11 === 0 ? COR.marrom : COR.marromClaro;
    if (poste) return px % 2 === 0 ? COR.marrom : COR.marromEscuro;
    if (py >= A - 2) return null;
    return null;
  });
  x.drawImage(contornar(d), 0, 0);
  return c;
}
