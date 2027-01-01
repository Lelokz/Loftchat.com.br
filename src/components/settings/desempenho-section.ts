import { el } from '../../lib/dom';
import { limparEspaco, tamanhoBonito, usoDoEspaco } from '../../lib/espaco';
import type { UsoDoEspaco } from '../../lib/espaco';
import { loftDesktop } from '../../lib/desktop';
import { mudarPrefAparelho, prefAparelho } from '../../lib/pref-aparelho';
import { cabecalho, grupo, linha, linhaCheia, opcoesEmCartao } from './linhas';
import { escolhaDoAparelho, escolhasDoPc, noCelular } from './sistema-section';

/*
 * CONFIGURAÇÕES → DESEMPENHO (1.0, foto aprovada): quanto o Loft se mexe,
 * quando baixa fotos e vídeos, e o espaço que ele ocupa neste aparelho.
 */

const CORES = { videos: '#7b3fe4', fotos: '#2f9ed6', outros: '#d6457f' };

function desenharUso(caixa: HTMLElement, uso: UsoDoEspaco, onde: string): void {
  const partes: [keyof typeof CORES, string, number][] = [
    ['videos', 'Vídeos', uso.videos],
    ['fotos', 'Fotos', uso.fotos],
    ['outros', 'Outros', uso.outros],
  ];
  const total = Math.max(uso.total, 1);
  caixa.replaceChildren(
    el('b', {}, [`${tamanhoBonito(uso.total)} neste ${onde}`]),
    el(
      'div',
      { class: 'cfg-bar', role: 'img', 'aria-label': partes.map(([, n, b]) => `${n} ${tamanhoBonito(b)}`).join(', ') },
      partes.filter(([, , b]) => b > 0).map(([k, , b]) => el('span', { style: `width:${(b / total) * 100}%;background:${CORES[k]}` })),
    ),
    el(
      'div',
      { class: 'cfg-leg' },
      partes.map(([k, n, b]) => el('span', {}, [el('i', { style: `background:${CORES[k]}` }), `${n} ${tamanhoBonito(b)}`])),
    ),
  );
}

export function renderDesempenhoSection(): HTMLElement[] {
  const cel = noCelular();
  const onde = cel ? 'celular' : 'computador';
  const desktop = loftDesktop();

  const comJogo = !cel && desktop !== null
    ? escolhaDoAparelho('comJogo', 'Com um jogo aberto', 'O Loft percebe sozinho quando um jogo está na frente.', [
        { id: 'igual', nome: 'Continua igual' },
        { id: 'devagar', nome: 'Mais devagar' },
        { id: 'parar', nome: 'Para tudo' },
      ])
    : false;
  const aceleracao = el('div');
  const aviso = el('div', { hidden: '' });
  const animacoes = grupo(
    'Animações',
    linhaCheia(
      'Quanto se mexe',
      undefined,
      opcoesEmCartao(
        'Quanto se mexe',
        [
          { id: 'tudo', nome: 'Tudo', ajuda: 'Molduras, fundos, efeitos e transições.' },
          { id: 'importante', nome: 'Só o importante', ajuda: 'Tira enfeites. Ficam avisos e o que mostra que algo mudou.' },
          { id: 'nada', nome: 'Nada', ajuda: 'Tudo parado. Bom para celular fraco ou bateria fraca.' },
        ],
        prefAparelho().movimento,
        (id) => mudarPrefAparelho('movimento', id),
      ),
    ),
    comJogo,
    aceleracao,
  );
  if (!cel) {
    void escolhasDoPc().then((pc) => {
      if (pc === null) {
        aceleracao.remove();
        return;
      }
      aviso.replaceWith(pc.aviso);
      aceleracao.replaceWith(
        pc.linha('aceleracao', 'Aceleração de vídeo', 'Desligue só se a tela piscar ou travar.', [
          { id: 'auto', nome: 'Automática' },
          { id: 'desligada', nome: 'Desligada' },
        ]),
      );
    });
  } else aceleracao.remove();

  // No PC a rede não cobra: só "Sempre" e "Ao clicar".
  const jeitos = cel
    ? ([
        { id: 'sempre', nome: 'Sempre' },
        { id: 'wifi', nome: 'Só no Wi-Fi' },
        { id: 'tocar', nome: 'Ao tocar' },
      ] as const)
    : ([
        { id: 'sempre', nome: 'Sempre' },
        { id: 'tocar', nome: 'Ao clicar' },
      ] as const);
  const midias = grupo(
    'Fotos e vídeos',
    escolhaDoAparelho('baixarFotos', 'Baixar fotos', undefined, [...jeitos]),
    escolhaDoAparelho('baixarVideos', 'Baixar vídeos', undefined, [...jeitos]),
    escolhaDoAparelho('qualidadeEnvio', 'Qualidade do que você manda', undefined, [
      { id: 'original', nome: 'Original' },
      { id: 'leve', nome: 'Mais leve' },
    ]),
  );

  const uso = el('div', {}, [el('b', {}, ['Medindo…'])]);
  const medir = (): void => void usoDoEspaco().then((u) => desenharUso(uso, u, onde));
  medir();
  const limpar = el('button', { class: 'cfg-b', type: 'button' }, ['Limpar']);
  limpar.addEventListener('click', () => {
    limpar.disabled = true;
    limpar.textContent = 'Limpando…';
    void limparEspaco().finally(() => {
      limpar.disabled = false;
      limpar.textContent = 'Limpar';
      medir();
    });
  });
  const espaco = grupo(
    'Espaço',
    el('div', { class: 'cfg-l' }, [uso]),
    escolhaDoAparelho('guardar', 'Guardar o que foi baixado', 'Depois disso some daqui. Abrir de novo baixa de novo.', [
      { id: 'semana', nome: '1 semana' },
      { id: 'mes', nome: '1 mês' },
      { id: 'sempre', nome: 'Sempre' },
    ]),
    linha('Limpar agora', 'Suas conversas não são apagadas.', limpar),
  );

  return [cabecalho('Desempenho', `O Loft do jeito que este ${onde} aguenta.`), aviso, animacoes, midias, espaco];
}
