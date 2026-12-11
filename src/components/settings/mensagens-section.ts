import { el } from '../../lib/dom';
import { mudarPrefMensagens, prefMensagens } from '../../lib/pref-mensagens';
import type { PrefMensagens } from '../../lib/pref-mensagens';
import { abrirSeletorDeReacao } from '../reacoes/reacoes';
import { cabecalho, grupo, linha, linhaCheia, opcoesEmCartao, segmentos } from './linhas';
import type { Opcao } from './linhas';
import { noCelular } from './sistema-section';

/*
 * CONFIGURAÇÕES → MENSAGENS (1.0, foto aprovada): o jeito de escrever vai
 * com a conta (vale no PC e no celular).
 */

function escolha<K extends keyof PrefMensagens>(chave: K, rotulo: string, ajuda: string | undefined, opcoes: Opcao<PrefMensagens[K] & string>[]): HTMLElement {
  // Escolhido num aparelho com mais opções (ex.: "Com o mouse em cima" no PC): aqui vale a última.
  const salvo = prefMensagens()[chave] as PrefMensagens[K] & string;
  const atual = opcoes.some((o) => o.id === salvo) ? salvo : opcoes[opcoes.length - 1]!.id;
  return linha(rotulo, ajuda, segmentos(rotulo, opcoes, atual, (id) => mudarPrefMensagens(chave, id)));
}

const sinal = (texto: string): HTMLElement => el('code', { class: 'cfg-sinal' }, [texto]);

function cartaoDeFormato(id: PrefMensagens['formato'], nome: string, sub: string, exemplos: [string, HTMLElement][]): HTMLElement {
  const corpo: HTMLElement[] =
    exemplos.length > 0
      ? exemplos.map(([s, r]) => el('span', { class: 'cfg-fmt-l' }, [sinal(s), el('span', {}, [r])]))
      : [
          el('span', { class: 'cfg-mini' }, ['Selecione o texto e escolha:']),
          el('span', { class: 'cfg-barra', 'aria-hidden': 'true' }, [
            el('b', {}, ['B']),
            el('i', {}, ['I']),
            el('u', {}, ['U']),
            el('s', {}, ['S']),
            el('span', { class: 'cfg-mono' }, ['</>']),
          ]),
          el('span', { class: 'cfg-mini' }, ['O que você digita sai do jeito que está.']),
        ];
  const on = prefMensagens().formato === id;
  return el('button', { type: 'button', role: 'radio', 'aria-checked': String(on), class: `cfg-fmt${on ? ' on' : ''}`, 'data-id': id }, [
    el('span', { class: 'cfg-fmt-t' }, [el('i', { 'aria-hidden': 'true' }), el('b', {}, [nome]), el('small', {}, [sub])]),
    ...corpo,
  ]);
}

function formatos(): HTMLElement {
  const caixa = el('div', { class: 'cfg-fmts', role: 'radiogroup', 'aria-label': 'Como você marca o texto' }, [
    cartaoDeFormato('discord', 'Jeito do Discord', 'Dois sinais', [
      ['**bora**', el('b', {}, ['bora'])],
      ['*talvez*', el('i', {}, ['talvez'])],
      ['__hoje__', el('u', {}, ['hoje'])],
      ['~~não~~', el('s', {}, ['não'])],
      ['||spoiler||', el('span', { class: 'cfg-spo' }, ['spoiler'])],
    ]),
    cartaoDeFormato('whatsapp', 'Jeito do WhatsApp', 'Um sinal', [
      ['*bora*', el('b', {}, ['bora'])],
      ['_talvez_', el('i', {}, ['talvez'])],
      ['~não~', el('s', {}, ['não'])],
      ['```código```', el('span', { class: 'cfg-mono' }, ['código'])],
    ]),
    cartaoDeFormato('botoes', 'Sem sinais', 'Só pelos botões', []),
  ]);
  caixa.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.cfg-fmt');
    if (b === null) return;
    for (const x of caixa.querySelectorAll('.cfg-fmt')) {
      x.classList.toggle('on', x === b);
      x.setAttribute('aria-checked', String(x === b));
    }
    mudarPrefMensagens('formato', b.dataset['id'] as PrefMensagens['formato']);
  });
  return caixa;
}

function reacoesRapidas(): HTMLElement {
  const caixa = el('div', { class: 'cfg-emo', role: 'group', 'aria-label': 'Reações rápidas' });
  const desenhar = (): void => {
    const lista = prefMensagens().reacoes;
    caixa.replaceChildren(
      ...lista.map((emoji, i) => {
        const b = el('button', { type: 'button', title: 'Trocar', 'aria-label': `Reação ${i + 1}: ${emoji}. Trocar` }, [emoji]);
        b.addEventListener('click', () => {
          abrirSeletorDeReacao(
            b.getBoundingClientRect(),
            (novo) => {
              const nova = [...prefMensagens().reacoes];
              // Já estava em outro lugar: troca os dois de lugar (nada repetido).
              const j = nova.indexOf(novo);
              if (j >= 0) nova[j] = nova[i]!;
              nova[i] = novo;
              mudarPrefMensagens('reacoes', nova);
              desenhar();
            },
            b.closest('dialog') ?? document.body,
          );
        });
        return b;
      }),
    );
  };
  desenhar();
  return caixa;
}

export function renderMensagensSection(): HTMLElement[] {
  const cel = noCelular();
  return [
    cabecalho('Mensagens', 'Do jeito que você escreve.'),
    grupo(
      'Formatar o texto',
      linhaCheia('Como você marca o texto', 'Quem lê vê formatado, seja qual for o jeito dele.', formatos()),
      linhaCheia(
        'Barra de formatação',
        undefined,
        opcoesEmCartao(
          'Barra de formatação',
          cel
            ? [
                { id: 'selecao', nome: 'Aparece ao selecionar o texto' },
                { id: 'botao', nome: 'Só pelo botão Aa' },
              ]
            : [
                { id: 'selecao', nome: 'Aparece ao selecionar o texto' },
                { id: 'botao', nome: 'Só pelo botão Aa' },
                { id: 'teclado', nome: 'Só pelo teclado', ajuda: 'Ctrl+B negrito · Ctrl+I itálico · Ctrl+U sublinhado' },
              ],
          // "Só pelo teclado" não existe no celular: lá vale o botão Aa.
          cel && prefMensagens().barra === 'teclado' ? 'botao' : prefMensagens().barra,
          (id) => mudarPrefMensagens('barra', id),
        ),
      ),
    ),
    grupo(
      'Enviar',
      !cel &&
        escolha('enter', 'Tecla Enter', 'A outra combinação faz o contrário.', [
          { id: 'envia', nome: 'Envia · Shift+Enter pula linha' },
          { id: 'pula', nome: 'Pula linha · Ctrl+Enter envia' },
        ]),
      escolha('emojiSozinho', 'Emoji sozinho na mensagem', undefined, [
        { id: 'grande', nome: 'Grande' },
        { id: 'normal', nome: 'Tamanho normal' },
      ]),
      linha('Reações rápidas', 'Toque numa para trocar.', reacoesRapidas()),
    ),
    grupo(
      'Ver',
      escolha('links', 'Links', undefined, [
        { id: 'grande', nome: 'Prévia grande' },
        { id: 'pequena', nome: 'Prévia pequena' },
        { id: 'link', nome: 'Só o link' },
      ]),
      escolha(
        'videos',
        'Vídeos e GIFs',
        undefined,
        cel
          ? [
              { id: 'sozinhos', nome: 'Tocam sozinhos' },
              { id: 'clique', nome: 'Ao tocar' },
            ]
          : [
              { id: 'sozinhos', nome: 'Tocam sozinhos' },
              { id: 'mouse', nome: 'Com o mouse em cima' },
              { id: 'clique', nome: 'Ao clicar' },
            ],
      ),
    ),
  ];
}
