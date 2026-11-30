/**
 * Texto em pixel nos jogos do Natal: a fonte Silkscreen (já do Loft, OFL)
 * escrita num canvas à parte e "endurecida" (cada pixel ou é a cor ou é
 * vazio), para não sair borrado quando o jogo é ampliado.
 */

const cache = new Map<string, HTMLCanvasElement>();

export interface OpcoesDoTexto {
  cor?: string;
  /** Tamanho em pixels do jogo (8 = o natural da Silkscreen). */
  tamanho?: 8 | 16 | 24;
  /** Cor do contorno de 1 pixel (null = sem). */
  contorno?: string | null;
  /** Sombra 1 pixel para baixo (null = sem). */
  sombra?: string | null;
}

/**
 * O desenho de um texto. `parte`: 'fundo' = só contorno e sombra, 'frente' = só a
 * letra. As frases são montadas letra a letra (cada letra feita uma vez só): o
 * placar muda a cada quadro e refazer a frase inteira travava celular fraco (01/12).
 */
function render(texto: string, o: Required<OpcoesDoTexto>, parte: 'tudo' | 'fundo' | 'frente' = 'tudo'): HTMLCanvasElement {
  const chave = `${texto}|${o.cor}|${o.tamanho}|${o.contorno}|${o.sombra}|${parte}`;
  const pronto = cache.get(chave);
  if (pronto !== undefined) return pronto;

  const l = Math.ceil(medir(texto, o.tamanho)) + 4;
  const a = o.tamanho + 4;
  const base = document.createElement('canvas');
  base.width = l;
  base.height = a;
  const b = base.getContext('2d')!;
  b.font = `${o.tamanho}px Silkscreen`;
  b.textBaseline = 'top';
  b.fillStyle = '#fff';
  b.fillText(texto, 2, 1);
  const px = b.getImageData(0, 0, l, a).data;
  const cheio = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < l && y < a && px[(y * l + x) * 4 + 3]! >= 110;

  const c = document.createElement('canvas');
  c.width = l;
  c.height = a + 1;
  const x = c.getContext('2d')!;
  if (parte !== 'frente') for (let y = 0; y < a; y++) {
    for (let i = 0; i < l; i++) {
      if (cheio(i, y)) continue;
      if (o.contorno !== null && (cheio(i - 1, y) || cheio(i + 1, y) || cheio(i, y - 1) || cheio(i, y + 1))) {
        x.fillStyle = o.contorno;
        x.fillRect(i, y, 1, 1);
      }
    }
  }
  if (parte !== 'frente') for (let y = 0; y < a; y++) {
    for (let i = 0; i < l; i++) {
      if (!cheio(i, y)) continue;
      if (o.sombra !== null) {
        x.fillStyle = o.sombra;
        x.fillRect(i, y + 1, 1, 1);
      }
    }
  }
  x.fillStyle = o.cor;
  if (parte !== 'fundo') for (let y = 0; y < a; y++) for (let i = 0; i < l; i++) if (cheio(i, y)) x.fillRect(i, y, 1, 1);
  cache.set(chave, c);
  return c;
}

let medidor: CanvasRenderingContext2D | null = null;
const larguras = new Map<string, number>();

/** A largura de um pedaço de texto na Silkscreen (guardada: as letras se repetem). */
function medir(texto: string, tamanho: number): number {
  const chave = `${tamanho}|${texto}`;
  let w = larguras.get(chave);
  if (w === undefined) {
    medidor ??= document.createElement('canvas').getContext('2d')!;
    medidor.font = `${tamanho}px Silkscreen`;
    w = medidor.measureText(texto).width;
    if (texto.length === 1) larguras.set(chave, w);
  }
  return w;
}

/** Onde cada letra começa (soma das larguras das anteriores) e a largura total. */
function letras(texto: string, tamanho: number): { pos: number[]; total: number } {
  const pos: number[] = [];
  let soma = 0;
  for (const ch of texto) {
    pos.push(soma);
    soma += medir(ch, tamanho);
  }
  return { pos, total: soma };
}

/** Largura do texto em pixels do jogo. */
export function larguraDoTexto(texto: string, o: OpcoesDoTexto = {}): number {
  return Math.ceil(letras(texto, completar(o).tamanho).total);
}

function completar(o: OpcoesDoTexto): Required<OpcoesDoTexto> {
  return { cor: o.cor ?? '#fff', tamanho: o.tamanho ?? 8, contorno: o.contorno === undefined ? '#140d24' : o.contorno, sombra: o.sombra === undefined ? null : o.sombra };
}

/** Escreve o texto. `alinhar`: onde fica o `x` (começo, meio ou fim do texto). */
export function escrever(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, o: OpcoesDoTexto = {}, alinhar: 'inicio' | 'meio' | 'fim' = 'inicio'): void {
  const oc = completar(o);
  const { pos, total } = letras(texto, oc.tamanho);
  const l = Math.ceil(total);
  const dx = alinhar === 'meio' ? Math.round(l / 2) : alinhar === 'fim' ? l : 0;
  const x0 = Math.round(x - dx - 2);
  const y0 = Math.round(y - 1);
  const cs = [...texto];
  // Primeiro o contorno e a sombra de todas as letras, depois as letras (uma não cobre a outra).
  if (oc.contorno !== null || oc.sombra !== null) cs.forEach((ch, i) => { if (ch !== ' ') ctx.drawImage(render(ch, oc, 'fundo'), x0 + Math.round(pos[i]!), y0); });
  cs.forEach((ch, i) => { if (ch !== ' ') ctx.drawImage(render(ch, oc, 'frente'), x0 + Math.round(pos[i]!), y0); });
}
