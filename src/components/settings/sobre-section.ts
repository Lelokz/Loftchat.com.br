import { ESTE, nomeDoLancamento, versaoNoLoft } from '../../lib/versao';
import { el, iconEl } from '../../lib/dom';
import { logoIcon } from '../../lib/icons';
import {
  aoMudarAtualizacao,
  estadoDaAtualizacao,
  instalarAtualizacao,
  procurarAtualizacao,
} from '../../lib/atualizacao';
import type { EstadoDaAtualizacao } from '../../lib/atualizacao';
import { mandarInfoDaTela } from '../../lib/info-da-tela';
import { textoDoErro } from '../../lib/firestore-errors';
import { atualizacoes, patches } from '../../lib/historico';
import type { Entrada } from '../../lib/historico';
import { segmentos } from './linhas';

/**
 * CONFIGURAÇÕES → SOBRE O LOFTCHAT (17/11/2026).
 *
 * A versão que está rodando, se tem atualização (e o botão de instalar — é
 * aqui que ela fica depois de um "Depois" na faixa), e as novidades de cada
 * versão. Acompanha ao vivo: achar, baixar e instalar mudam a tela na hora.
 *
 * 1.0 (29/12/2026): "O que mudou" em duas abas, Atualizações e Patches. O que
 * veio da 1.0 em diante fica em cima; a beta inteira fica embaixo, mais
 * apagada, depois de uma linha que separa as duas fases.
 */
export interface SobreSection {
  elementos: HTMLElement[];
  parar: () => void;
}

function dataBonita(iso: string): string {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

function blocoDeVersao(titulo: string, itens: string[], extra?: string, classe = ''): HTMLElement {
  return el('section', { class: `sobre__versao${classe}` }, [
    el('h3', { class: 'sobre__versao-titulo' }, [titulo, extra !== undefined && el('span', { class: 'sobre__versao-data' }, [extra])]),
    el('ul', { class: 'sobre__itens' }, itens.map((item) => el('li', {}, [item]))),
  ]);
}

function blocoDaEntrada(e: Entrada): HTMLElement {
  const sua = e.versao !== undefined ? e.versao === ESTE.versao : e.patch === ESTE.patch;
  const data = sua && e.oficial ? `${dataBonita(e.data)} · a sua` : dataBonita(e.data);
  if (!e.marco) return blocoDeVersao(e.titulo, e.itens, data, e.oficial ? '' : ' sobre__versao--beta');
  return el('section', { class: 'sobre__versao sobre__versao--marco' }, [
    el('span', { class: 'sobre__selo' }, ['Lançamento oficial']),
    el('h3', { class: 'sobre__versao-titulo' }, [e.titulo, el('span', { class: 'sobre__versao-data' }, [data])]),
    el('ul', { class: 'sobre__itens' }, e.itens.map((item) => el('li', {}, [item]))),
    el('p', { class: 'sobre__ritmo' }, ['Daqui pra frente: 1 atualização por mês, com patches no meio.']),
  ]);
}

function divisaoDaBeta(): HTMLElement {
  return el('div', { class: 'sobre__beta', role: 'separator' }, [el('span', {}, ['Beta · setembro a dezembro de 2026'])]);
}

/**
 * "A tela está estranha no seu celular?" — um toque manda o retrato do
 * aparelho (ver `lib/info-da-tela.ts`). Sem print, sem foto.
 */
function blocoDaTela(nome: () => string): HTMLElement {
  const aviso = el('p', { class: 'settings__help', role: 'status' }, [
    'Manda para quem faz o Loftchat o modelo do aparelho, o tamanho da tela e o tamanho da letra. Sem foto e sem nada das suas conversas.',
  ]);
  const botao = el('button', { class: 'settings__font sobre__tela', type: 'button' }, ['Mandar informações da tela']);
  botao.addEventListener('click', () => {
    botao.setAttribute('disabled', '');
    botao.textContent = 'Mandando…';
    void mandarInfoDaTela(nome())
      .then(() => {
        botao.textContent = 'Informações mandadas';
        aviso.textContent = 'Pronto! Obrigado — com isso dá para arrumar a tela do seu aparelho.';
      })
      .catch((error: unknown) => {
        botao.removeAttribute('disabled');
        botao.textContent = 'Mandar informações da tela';
        aviso.textContent = textoDoErro(error, 'Não deu para mandar.');
      });
  });
  return el('div', { class: 'settings__field' }, [
    el('span', { class: 'settings__label' }, ['A tela está estranha no seu aparelho?']),
    botao,
    aviso,
  ]);
}

export function renderSobreSection(nome: () => string = () => ''): SobreSection {
  const caixa = el('div', { class: 'sobre__estado', role: 'status' });

  const desenhar = (e: EstadoDaAtualizacao): void => {
    const linhas: (HTMLElement | false)[] = [];
    if (e.onde === 'site') {
      linhas.push(el('p', { class: 'sobre__estado-texto' }, ['No site você sempre usa a versão mais nova.']));
    } else if (e.nova !== null && e.novaE !== null) {
      const baixando = e.progresso !== null && !(e.onde === 'pc' && e.progresso === 100);
      linhas.push(
        el('p', { class: 'sobre__estado-texto' }, [
          el('b', {}, [`${nomeDoLancamento(e.novaE)} disponível`]),
          baixando ? ` · baixando ${e.progresso}%` : e.pronta ? '' : ' · baixando…',
        ]),
      );
      const instalar = el('button', { class: 'settings__font sobre__instalar', type: 'button' }, [
        e.onde === 'pc' && e.progresso === 100 ? 'Reiniciando…' : 'Instalar atualização',
      ]);
      if (!e.pronta || e.progresso !== null) instalar.setAttribute('disabled', '');
      instalar.addEventListener('click', () => void instalarAtualizacao());
      linhas.push(instalar);
      if (e.onde === 'pc') {
        linhas.push(el('p', { class: 'settings__help' }, ['O Loftchat fecha e abre de novo já na versão nova.']));
      } else {
        linhas.push(
          el('p', { class: 'settings__help' }, [
            'O Loftchat baixa a versão nova e o Android pede para você tocar em Instalar.',
          ]),
        );
      }
    } else {
      linhas.push(
        el('p', { class: 'sobre__estado-texto' }, [
          e.procurando
            ? 'Procurando atualizações…'
            : e.conferido
              ? 'Você está na versão mais nova.'
              : 'O Loftchat procura atualizações sozinho de tempos em tempos.',
        ]),
      );
      const procurar = el('button', { class: 'settings__font sobre__procurar', type: 'button' }, [
        'Procurar atualizações',
      ]);
      if (e.procurando) procurar.setAttribute('disabled', '');
      procurar.addEventListener('click', () => void procurarAtualizacao());
      linhas.push(procurar);
    }
    if (e.erro !== null) linhas.push(el('p', { class: 'settings__error', role: 'alert' }, [e.erro]));
    caixa.replaceChildren(...linhas.filter((l): l is HTMLElement => l !== false));
    desenharNovidades(e);
  };

  const listaA = atualizacoes();
  const listaP = patches();
  let aba: 'atualizacoes' | 'patches' = 'atualizacoes';
  let ultimo: EstadoDaAtualizacao | null = null;
  const novidades = el('div', { class: 'sobre__novidades' });
  const desenharNovidades = (e: EstadoDaAtualizacao): void => {
    ultimo = e;
    const blocos: HTMLElement[] = [];
    const lista = aba === 'atualizacoes' ? listaA : listaP;
    const novaDaAba = e.novaE !== null && (aba === 'atualizacoes' ? e.novaE.patch === null : e.novaE.patch !== null);
    if (novaDaAba && e.novaE !== null && e.notas !== null && e.notas.length > 0) {
      blocos.push(blocoDeVersao(nomeDoLancamento(e.novaE), e.notas, 'nova · ainda não instalada'));
    }
    const oficiais = lista.filter((x) => x.oficial);
    if (oficiais.length === 0 && aba === 'patches') {
      blocos.push(el('p', { class: 'sobre__vazio' }, ['Nenhum patch desde a 1.0.']));
    }
    blocos.push(...oficiais.map(blocoDaEntrada));
    const beta = lista.filter((x) => !x.oficial);
    if (beta.length > 0) blocos.push(divisaoDaBeta(), ...beta.map(blocoDaEntrada));
    novidades.replaceChildren(...blocos);
  };
  const abas = segmentos(
    'O que mudou',
    [
      { id: 'atualizacoes' as const, nome: `Atualizações · ${listaA.length}`, ajuda: 'Coisas novas no Loft' },
      { id: 'patches' as const, nome: `Patches · ${listaP.length}`, ajuda: 'Consertos entre uma atualização e outra' },
    ],
    aba,
    (id) => {
      aba = id;
      if (ultimo !== null) desenharNovidades(ultimo);
    },
  );
  abas.classList.add('sobre__abas');

  const estado = estadoDaAtualizacao();
  const parar = aoMudarAtualizacao(desenhar);
  desenhar(estado);

  const elementos = [
    el('h2', { class: 'settings__title' }, ['Sobre o Loftchat']),
    el('div', { class: 'sobre__cartao' }, [
      el('span', { class: 'sobre__marca', 'aria-hidden': 'true' }, [iconEl(logoIcon(40))]),
      el('div', {}, [
        el('p', { class: 'sobre__nome' }, ['Loft', el('b', {}, ['chat'])]),
        el('p', { class: 'sobre__numero' }, [
          `Versão ${versaoNoLoft(ESTE)} · `,
          estado.onde === 'pc' ? 'programa do computador' : estado.onde === 'android' ? 'app Android' : 'site',
        ]),
      ]),
    ]),
    el('div', { class: 'settings__field' }, [el('span', { class: 'settings__label' }, ['Atualizações']), caixa]),
    blocoDaTela(nome),
    el('div', { class: 'settings__field' }, [el('span', { class: 'settings__label' }, ['O que mudou']), abas, novidades]),
  ];

  return { elementos, parar: () => void parar() };
}
