import { el } from './dom';

export { doWhatsApp, paraCanonico, semSinais, semSinaisDigitados, sinaisDe, temSinal } from './sinais';
export type { Estilo, Formato } from './sinais';

/*
 * FORMATAR O TEXTO (1.0, Configurações → Mensagens). A mensagem é guardada
 * SEMPRE no jeito do Discord (o "canônico"):
 *   **negrito**  *itálico*  __sublinhado__  ~~riscado~~  ||spoiler||
 *   `código`  ```bloco de código```   e \* para um sinal de verdade.
 * Quem escreve no jeito do WhatsApp tem o texto convertido ao enviar; quem
 * escolheu "Sem sinais" tem os sinais digitados à mão protegidos (só os que
 * os botões puseram valem). Quem lê vê formatado, seja qual for o jeito dele.
 */

type Pedaco = string | HTMLElement;

const ENDERECO = /\bhttps?:\/\/[^\s<>"']+/y;

interface Regra {
  re: RegExp;
  monta: (m: RegExpExecArray, dentro: (t: string) => Pedaco[]) => Pedaco[];
}

const REGRAS: Regra[] = [
  // Bloco de código: nada dentro é formatado. A primeira linha pode dizer a linguagem.
  { re: /```(?:[a-z0-9+#-]*\n)?([\s\S]+?)\n?```/y, monta: (m) => [el('pre', { class: 'fmt-bloco' }, [el('code', {}, [m[1]!])])] },
  { re: /`([^`\n]+)`/y, monta: (m) => [el('code', { class: 'fmt-codigo' }, [m[1]!])] },
  { re: /\\([*_~|`\\])/y, monta: (m) => [m[1]!] },
  { re: /\*\*(?!\s)([\s\S]+?)(?<!\s)\*\*/y, monta: (m, d) => [el('strong', {}, d(m[1]!))] },
  { re: /__(?!\s)([\s\S]+?)(?<!\s)__/y, monta: (m, d) => [el('u', {}, d(m[1]!))] },
  { re: /~~(?!\s)([\s\S]+?)(?<!\s)~~/y, monta: (m, d) => [el('s', {}, d(m[1]!))] },
  {
    re: /\|\|([\s\S]+?)\|\|/y,
    monta: (m, d) => {
      const s = el('span', { class: 'fmt-spoiler', role: 'button', tabindex: '0', title: 'Spoiler: toque para ver' }, d(m[1]!));
      const ver = (e: Event): void => {
        if (s.classList.contains('is-visto')) return;
        e.stopPropagation();
        s.classList.add('is-visto');
        s.removeAttribute('role');
        s.removeAttribute('title');
      };
      s.addEventListener('click', ver);
      s.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') ver(e);
      });
      return [s];
    },
  },
  { re: /\*(?![\s*])([^*]+?)(?<![\s\\])\*(?!\*)/y, monta: (m, d) => [el('em', {}, d(m[1]!))] },
];

/**
 * O texto com a formatação. `folha` desenha os pedaços sem sinal (menções e
 * links); os endereços são achados ANTES, para um link com __ não quebrar.
 */
export function formatar(texto: string, folha: (t: string) => Pedaco[], link: (url: string) => Pedaco): Pedaco[] {
  const saida: Pedaco[] = [];
  let solto = '';
  const soltar = (): void => {
    if (solto !== '') saida.push(...folha(solto));
    solto = '';
  };
  const dentro = (t: string): Pedaco[] => formatar(t, folha, link);
  let i = 0;
  while (i < texto.length) {
    // Link só começa no começo ou depois de algo que não é letra/número.
    ENDERECO.lastIndex = i;
    const url = (i === 0 || /[^\p{L}\p{N}]/u.test(texto[i - 1]!)) && texto[i] === 'h' ? ENDERECO.exec(texto) : null;
    if (url !== null) {
      let u = url[0];
      while (/[.,;:!?)\]*_~|]$/.test(u)) u = u.slice(0, -1);
      soltar();
      saida.push(link(u));
      i += u.length;
      continue;
    }
    let achou = false;
    if ('`\\*_~|'.includes(texto[i]!)) {
      for (const r of REGRAS) {
        r.re.lastIndex = i;
        const m = r.re.exec(texto);
        if (m === null) continue;
        soltar();
        saida.push(...r.monta(m, dentro));
        i += m[0].length;
        achou = true;
        break;
      }
    }
    if (!achou) {
      solto += texto[i];
      i++;
    }
  }
  soltar();
  return saida;
}

