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

function render(texto: string, o: Required<OpcoesDoTexto>): HTMLCanvasElement {
  const chave = `${texto}|${o.cor}|${o.tamanho}|${o.contorno}|${o.sombra}`;
  const pronto = cache.get(chave);
  if (pronto !== undefined) return pronto;

  const medida = document.createElement('canvas').getContext('2d')!;
  medida.font = `${o.tamanho}px Silkscreen`;
  const l = Math.ceil(medida.measureText(texto).width) + 4;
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
  for (let y = 0; y < a; y++) {
    for (let i = 0; i < l; i++) {
      if (cheio(i, y)) continue;
      if (o.contorno !== null && (cheio(i - 1, y) || cheio(i + 1, y) || cheio(i, y - 1) || cheio(i, y + 1))) {
        x.fillStyle = o.contorno;
        x.fillRect(i, y, 1, 1);
      }
    }
  }
  for (let y = 0; y < a; y++) {
    for (let i = 0; i < l; i++) {
      if (!cheio(i, y)) continue;
      if (o.sombra !== null) {
        x.fillStyle = o.sombra;
        x.fillRect(i, y + 1, 1, 1);
      }
    }
  }
  x.fillStyle = o.cor;
  for (let y = 0; y < a; y++) for (let i = 0; i < l; i++) if (cheio(i, y)) x.fillRect(i, y, 1, 1);
  cache.set(chave, c);
  return c;
}

/** Largura do texto em pixels do jogo. */
export function larguraDoTexto(texto: string, o: OpcoesDoTexto = {}): number {
  return render(texto, completar(o)).width - 4;
}

function completar(o: OpcoesDoTexto): Required<OpcoesDoTexto> {
  return { cor: o.cor ?? '#fff', tamanho: o.tamanho ?? 8, contorno: o.contorno === undefined ? '#140d24' : o.contorno, sombra: o.sombra === undefined ? null : o.sombra };
}

/** Escreve o texto. `alinhar`: onde fica o `x` (começo, meio ou fim do texto). */
export function escrever(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, o: OpcoesDoTexto = {}, alinhar: 'inicio' | 'meio' | 'fim' = 'inicio'): void {
  const c = render(texto, completar(o));
  const l = c.width - 4;
  const dx = alinhar === 'meio' ? Math.round(l / 2) : alinhar === 'fim' ? l : 0;
  ctx.drawImage(c, Math.round(x - dx - 2), Math.round(y - 1));
}
