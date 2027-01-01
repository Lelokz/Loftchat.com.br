import { el } from '../../lib/dom';
import { loftDesktop } from '../../lib/desktop';
import type { AcaoDeAtalho, Atalhos } from '../../lib/desktop';
import { cabecalho, grupo, linha, linhaCheia, opcoesEmCartao, segmentos } from './linhas';

/*
 * CONFIGURAÇÕES → ATALHOS (1.0, foto aprovada), só no programa do PC. Tocar
 * na tecla espera a próxima: Esc cancela, Backspace tira a tecla.
 */

export function temAtalhos(): boolean {
  return loftDesktop()?.atalhosVer !== undefined;
}

export function renderAtalhosSection(): HTMLElement[] {
  const desktop = loftDesktop();
  const corpo = el('div', { class: 'cfg-corpo' }, [el('p', { class: 'settings__help' }, ['Carregando…'])]);

  const botaoDaTecla = (acao: AcaoDeAtalho, atual: Atalhos, rotulo: string, redesenhar: (a: Atalhos) => void): HTMLElement => {
    const tecla = atual.teclas[acao];
    const botao = el('button', { type: 'button', class: 'cfg-k', 'aria-label': `${rotulo}: ${tecla?.nome ?? 'sem tecla'}. Trocar` });
    const mostrar = (): void => {
      if (tecla === null) botao.replaceChildren(el('em', {}, ['Escolher tecla']));
      else botao.replaceChildren(...tecla.nome.split('+').map((p) => el('kbd', {}, [p])));
    };
    mostrar();
    botao.addEventListener('click', () => {
      botao.replaceChildren(el('em', { class: 'esc' }, ['Aperte a tecla… Esc cancela']));
      void desktop?.atalhosCapturar?.(acao).then((novo) => {
        if (novo === null || novo === undefined) mostrar();
        else redesenhar(novo);
      });
    });
    return botao;
  };

  const desenhar = (a: Atalhos): void => {
    const tecla = (acao: AcaoDeAtalho, rotulo: string, ajuda?: string): HTMLElement => linha(rotulo, ajuda, botaoDaTecla(acao, a, rotulo, desenhar));
    const mudar = (chave: 'quando' | 'soltar', valor: string): void => void desktop?.atalhosMudar?.(chave, valor);
    corpo.replaceChildren(
      grupo(
        'Quando funcionam',
        linhaCheia(
          '',
          undefined,
          opcoesEmCartao(
            'Quando funcionam',
            [
              { id: 'sempre', nome: 'Sempre, até com um jogo na frente' },
              { id: 'loft', nome: 'Só com o Loft na frente' },
            ],
            a.quando,
            (id) => mudar('quando', id),
          ),
        ),
      ),
      grupo(
        'Na chamada',
        tecla('mic', 'Ligar e desligar o microfone'),
        tecla('falar', 'Apertar para falar', 'O microfone só abre enquanto você segura a tecla.'),
        linha(
          'Ao soltar a tecla, o microfone fecha',
          'Um tempinho evita cortar o fim da palavra.',
          segmentos(
            'Ao soltar a tecla, o microfone fecha',
            [
              { id: '0', nome: 'Na hora' },
              { id: '200', nome: 'Em 0,2 s' },
              { id: '500', nome: 'Em 0,5 s' },
            ],
            a.soltar,
            (id) => mudar('soltar', id),
          ),
        ),
        tecla('surdo', 'Parar de ouvir todo mundo'),
        tecla('sons', 'Abrir a mesa de sons'),
      ),
      grupo('Ligações', tecla('atender', 'Atender'), tecla('desligar', 'Desligar')),
    );
  };

  void desktop?.atalhosVer?.().then((a) => {
    if (a === null || a === undefined) {
      corpo.replaceChildren(el('p', { class: 'settings__help' }, ['Este computador não deixou o Loft escutar o teclado, então os atalhos não funcionam aqui.']));
      return;
    }
    desenhar(a);
  });

  return [cabecalho('Atalhos', 'Escolha a tecla de cada um.'), corpo];
}
