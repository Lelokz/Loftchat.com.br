/**
 * 0.19.5 O MODO DE TESTE DO CRIADOR — o liga/desliga e as TRAVAS.
 *
 * Ligado (só a conta do criador, em Configurações → Criador), o Loft vira um
 * Loft só dele: nada é gravado no banco e nada vai ao carteiro (as duas
 * travas abaixo; toda gravação passa por `lib/escrita.ts` e toda chamada ao
 * carteiro por `pedirAoCarteiro`). O que ele faz no teste (moedas ∞, itens,
 * visual, evento, jogos, missões) mora só na memória: `modo-teste-dados.ts`.
 *
 * Sair = recarregar a página: tudo volta a ler o de verdade, como estava.
 * Fechar o Loft ou apertar F5 também sai (nada fica guardado).
 */

export const FRASE_DO_TESTE = 'No modo de teste nada é salvo.';

export class ErroDoTeste extends Error {
  constructor() {
    super(FRASE_DO_TESTE);
    this.name = 'ErroDoTeste';
  }
}

let ligado = false;
const EVENTO = 'loft:modo-teste';

export function emTeste(): boolean {
  return ligado;
}

export function aoMudarTeste(f: () => void): () => void {
  window.addEventListener(EVENTO, f);
  return () => window.removeEventListener(EVENTO, f);
}

export function avisarTeste(): void {
  window.dispatchEvent(new Event(EVENTO));
}

export function entrarNoTeste(): void {
  if (ligado) return;
  ligado = true;
  document.body.classList.add('modo-teste');
  avisarTeste();
}

/** Sai do teste recarregando: o Loft volta a ler tudo do banco, como estava. */
export function sairDoTeste(): void {
  window.location.reload();
}

/* --------------------------------- as travas --------------------------------- */

/**
 * O que continua gravando no teste: só o que é do próprio aparelho e não muda
 * nada que os outros usem (estar online, o "Jogando agora", até onde li).
 */
const GRAVA_NO_TESTE = ['presenca/', 'jogando/', 'lidas/'];

/** Trava de gravação: no teste, qualquer gravação fora das liberadas falha com a frase do teste. */
export function conferirEscrita(caminhos: readonly string[]): void {
  if (!ligado) return;
  if (caminhos.length > 0 && caminhos.every((c) => GRAVA_NO_TESTE.some((l) => c.startsWith(l)))) return;
  throw new ErroDoTeste();
}

/** O que o carteiro pode responder no teste: só consultas, que não mudam nada. */
function consultaDoCarteiro(url: string, corpo: unknown): boolean {
  if (/\/amigos-em-comum(\?|$)/.test(url) || /\/jogos\/busca(\?|$)/.test(url)) return true;
  // 0.20: a hora do servidor (lib/relogio.ts) só lê; o relógio continua certo no teste.
  if (/\/hora$/.test(url)) return true;
  return /\/especiais$/.test(url) && typeof corpo === 'string' && /"acao":"(listar|buscar)"/.test(corpo);
}

/** Trava do carteiro. */
export function conferirCarteiro(url: string, corpo?: unknown): void {
  if (!ligado || consultaDoCarteiro(url, corpo)) return;
  throw new ErroDoTeste();
}
