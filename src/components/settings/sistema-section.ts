import { el } from '../../lib/dom';
import { loftDesktop } from '../../lib/desktop';
import type { EscolhasDaJanela, InfoDaJanela } from '../../lib/janela';
import { mudarPrefAparelho, prefAparelho } from '../../lib/pref-aparelho';
import type { PrefAparelho } from '../../lib/pref-aparelho';
import { cabecalho, grupo, linha, segmentos } from './linhas';
import type { Opcao } from './linhas';

/*
 * CONFIGURAÇÕES → SISTEMA (1.0, foto aprovada): como o Loft abre, a janela
 * (o que era "Janela e bandeja") e o que ele mostra. No celular só ficam
 * "Começar em" e "Mostrar".
 */

/** Uma escolha deste aparelho, já salva ao tocar. */
export function escolhaDoAparelho<K extends keyof PrefAparelho>(chave: K, rotulo: string, ajuda: string | undefined, opcoes: Opcao<PrefAparelho[K]>[]): HTMLElement {
  return linha(rotulo, ajuda, segmentos(rotulo, opcoes, prefAparelho()[chave], (id) => mudarPrefAparelho(chave, id)));
}

/**
 * As escolhas que moram no programa do PC (janela.json). O aviso de reiniciar
 * aparece quando barra, cantos ou aceleração ficam diferentes de como a
 * janela nasceu.
 */
export interface EscolhasDoPc {
  info: InfoDaJanela;
  linha<K extends keyof EscolhasDaJanela>(chave: K, rotulo: string, ajuda: string | undefined, opcoes: Opcao<EscolhasDaJanela[K]>[]): HTMLElement;
  aviso: HTMLElement;
}

export async function escolhasDoPc(): Promise<EscolhasDoPc | null> {
  const desktop = loftDesktop();
  if (desktop?.janelaEscolhas === undefined) return null;
  const info = await desktop.janelaEscolhas();
  const atual = { ...info.escolhas };
  const linux = info.plataforma === 'linux';
  const aviso = el('div', { class: 'settings__reiniciar', role: 'status' });

  const desenharAviso = (): void => {
    const barraOuCantos =
      atual.barra !== info.nasceu.barra || (linux && atual.barra === 'loftchat' && (atual.cantos === 'redondos') !== info.nasceu.transparente);
    const aceleracao = atual.aceleracao !== (info.nasceu.aceleracao ?? 'auto');
    aviso.hidden = !barraOuCantos && !aceleracao;
    if (aviso.hidden) return;
    const reiniciar = el('button', { class: 'settings__button', type: 'button' }, ['Reiniciar agora']);
    reiniciar.addEventListener('click', () => void desktop.janelaReiniciar?.());
    const oQue = barraOuCantos && aceleracao ? 'Para mudar a janela e a aceleração' : aceleracao ? 'Para mudar a aceleração de vídeo' : 'Para mudar a barra e os cantos';
    aviso.replaceChildren(el('span', {}, [`${oQue}, o Loftchat precisa reiniciar.`]), reiniciar);
  };
  desenharAviso();

  return {
    info,
    aviso,
    linha(chave, rotulo, ajuda, opcoes) {
      const controle = segmentos(rotulo, opcoes, atual[chave], (id) => {
        void desktop.janelaEscolher?.(chave, id).then((salvo) => {
          if (salvo === null || salvo === undefined) return;
          atual[chave] = id;
          desenharAviso();
        });
      });
      return linha(rotulo, ajuda, controle);
    },
  };
}

export const noCelular = (): boolean => window.matchMedia('(max-width: 768px)').matches;

function exemploDeData(jeito: PrefAparelho['data']): string {
  const hoje = new Date();
  const dd = String(hoje.getDate()).padStart(2, '0');
  const mm = String(hoje.getMonth() + 1).padStart(2, '0');
  if (jeito === 'numerica') return `${dd}/${mm}/${hoje.getFullYear()}`;
  if (jeito === 'curta') return `${hoje.getDate()} de ${hoje.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}.`;
  return `${hoje.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}, ${dd}/${mm}`;
}

export function renderSistemaSection(): HTMLElement[] {
  const noPc = loftDesktop()?.janelaEscolhas !== undefined;
  let abrir: HTMLElement = el('div', { hidden: '' });
  const janela = el('div', { hidden: '' });
  const aviso = el('div', { hidden: '' });

  const comecarEm = escolhaDoAparelho('comecarEm', 'Começar em', undefined, [
    { id: 'ultima', nome: 'Última conversa' },
    { id: 'inicio', nome: 'Início' },
  ]);
  const mostrar = grupo(
    'Mostrar',
    escolhaDoAparelho('avisoIcone', 'Aviso no ícone', 'O que aparece no ícone do Loft quando tem mensagem.', [
      { id: 'numero', nome: 'Número' },
      { id: 'bolinha', nome: 'Só uma bolinha' },
      { id: 'nada', nome: 'Nada' },
    ]),
    escolhaDoAparelho('hora', 'Hora', undefined, [
      { id: '24', nome: '20:30' },
      { id: '12', nome: '8:30 PM' },
    ]),
    escolhaDoAparelho('data', 'Data', undefined, [
      { id: 'numerica', nome: exemploDeData('numerica') },
      { id: 'curta', nome: exemploDeData('curta') },
      { id: 'semana', nome: exemploDeData('semana') },
    ]),
  );

  if (!noPc) {
    abrir = grupo('Abrir', comecarEm);
  } else {
    void escolhasDoPc().then((pc) => {
      if (pc === null) return;
      const linux = pc.info.plataforma === 'linux';
      aviso.replaceWith(pc.aviso);
      abrir.replaceWith(
        grupo(
          'Abrir',
          pc.linha('abrirComPc', 'Quando o computador liga', undefined, [
            { id: 'abre', nome: 'Abre o Loft' },
            { id: 'minimizado', nome: 'Abre minimizado' },
            { id: 'nao', nome: 'Não abre' },
          ]),
          comecarEm,
          pc.linha('janelaAbre', 'A janela abre', undefined, [
            { id: 'como-estava', nome: 'Como estava' },
            { id: 'maximizada', nome: 'Maximizada' },
            { id: 'padrao', nome: 'Tamanho padrão' },
          ]),
          escolhaDoAparelho('depoisDeAtualizar', 'Depois de atualizar', 'O Loft atualiza sozinho ao abrir. Depois, como ele conta o que mudou.', [
            { id: 'tela', nome: 'Mostra o que mudou' },
            { id: 'aviso', nome: 'Só um aviso no canto' },
          ]),
        ),
      );
      janela.replaceWith(
        grupo(
          'Janela',
          pc.linha('barra', 'Barra de cima', undefined, [
            { id: 'loftchat', nome: 'Do Loftchat' },
            { id: 'sistema', nome: 'Do sistema' },
          ]),
          // No Windows 11 o próprio sistema arredonda: a escolha só existe no Linux.
          linux &&
            pc.linha('cantos', 'Cantos da janela', undefined, [
              { id: 'redondos', nome: 'Arredondados' },
              { id: 'retos', nome: 'Retos' },
            ]),
          pc.linha('bandeja', 'Ícone na bandeja', undefined, [
            { id: 'pb', nome: 'Preto e branco' },
            { id: 'cor', nome: 'Colorido' },
            { id: 'esconder', nome: 'Esconder' },
          ]),
          pc.linha('aoFechar', 'Ao fechar a janela', undefined, [
            { id: 'bandeja', nome: 'Continua na bandeja' },
            { id: 'sair', nome: 'Fecha de vez' },
          ]),
        ),
      );
    });
  }

  return [
    cabecalho('Sistema', noPc || !noCelular() ? 'Como o Loft abre e aparece neste computador.' : 'Como o Loft abre e avisa neste celular.'),
    aviso,
    abrir,
    janela,
    mostrar,
  ];
}
