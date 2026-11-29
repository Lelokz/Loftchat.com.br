/**
 * 0.19.5 OS ADESIVOS DESENHADOS (o plano pediu "adesivos desenhados de
 * verdade, fora os emojis"): pixel art do mesmo jeito dos mini-jogos. Cada
 * um vira uma imagem pequena que a tela amplia sem suavizar; o contorno
 * branco de adesivo vem do CSS (.cos-adesivo).
 */

import { bonecoDeNeve, contornar, COR, deTexto, pinheiro, presente, trenoDeLado } from './arte';
import type { Desenho } from './arte';

const FLOCO = [
  '......w......',
  '.w....w....w.',
  '..w..bwb..w..',
  '...w..w..w...',
  '....w.w.w....',
  '..b..www..b..',
  'wwwwwwwwwwwww',
  '..b..www..b..',
  '....w.w.w....',
  '...w..w..w...',
  '..w..bwb..w..',
  '.w....w....w.',
  '......w......',
];

const GORRO = [
  '...........ww.',
  '..........wwww',
  '.........rrww.',
  '.......rrrr...',
  '......rrrrR...',
  '.....rrrrRR...',
  '....rrrrrRR...',
  '...rrrrrrrR...',
  '..rrrrrrrrRR..',
  '.wwwwwwwwwwww.',
  'wwwwwwwwwwwwww',
  'swwwwwwwwwwwws',
  '.ssssssssssss.',
];

const BISCOITO = [
  '....mmmm....',
  '...mmmmmm...',
  '...mkmmkm...',
  '...mmmmmm...',
  '...mwmmwm...',
  '....mwwm....',
  '.mmmmmmmmmm.',
  'mmwmmrrmmwmm',
  'mm.mmmmmm.mm',
  '...mmrrmm...',
  '...mmmmmm...',
  '..mmm..mmm..',
  '.mmm....mmm.',
  '.wmm....mmw.',
];

const RENA = [
  'B..B......B..B',
  '.B.B......B.B.',
  '..BB......BB..',
  '...BB....BB...',
  '.bb.bbbbbb.bb.',
  'bbb.bbbbbb.bbb',
  '..bkbbbbbbkb..',
  '..bbbbbbbbbb..',
  '...bccccccb...',
  '...cccrrccc...',
  '...ccrrrrcc...',
  '....cccccc....',
];

const PALETA: Record<string, string> = {
  w: COR.branco,
  b: COR.marrom,
  B: COR.marromEscuro,
  c: COR.marromClaro,
  r: COR.vermelho,
  R: COR.vermelhoEscuro,
  s: COR.neveSombra,
  m: COR.marromClaro,
  k: COR.contorno,
};

function desenho(arte: string): Desenho | null {
  switch (arte) {
    case 'floco':
      return contornar(deTexto(FLOCO, { ...PALETA, b: '#8fdcff' }));
    case 'gorro':
      return contornar(deTexto(GORRO, PALETA));
    case 'biscoito':
      return contornar(deTexto(BISCOITO, { ...PALETA, r: COR.vermelho }));
    case 'rena':
      return contornar(deTexto(RENA, PALETA));
    case 'arvore':
      return pinheiro(26, 2);
    case 'boneco':
      return bonecoDeNeve();
    case 'presente':
      return presente('vermelho');
    case 'treno':
      return trenoDeLado();
    default:
      return null;
  }
}

const cache = new Map<string, string>();

/** A imagem do adesivo (data: URL), ou null se a arte não existe. */
export function imagemDoAdesivo(arte: string): string | null {
  const pronta = cache.get(arte);
  if (pronta !== undefined) return pronta;
  const d = desenho(arte);
  if (d === null) return null;
  const url = d.toDataURL();
  cache.set(arte, url);
  return url;
}
