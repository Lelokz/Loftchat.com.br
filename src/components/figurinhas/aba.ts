import './figurinhas.css';

import { el } from '../../lib/dom';
import { desfavoritar, favoritas, ouvirFigurinhas, procurarFigurinhas, recentes } from '../../lib/figurinhas';
import type { Figurinha } from '../../lib/figurinhas';
import { escolherECriarFigurinha } from './criador';
import { renderFigurinha } from './figurinha';

/**
 * A ABA FIGURINHAS do painel (0.5.0): RECENTES em cima (as 10 últimas) e
 * FAVORITAS embaixo — e o primeiro quadrado das Favoritas é SEMPRE
 * "+ Criar figurinha". A coluna do lado leva a cada uma.
 */
export function montarAbaFigurinhas(onde: HTMLElement, aoEnviar: (f: Figurinha) => void): void {
  let editando = false;
  const trilho = el('nav', { class: 'painel__trilho', 'aria-label': 'Seções' });
  const lista = el('div', { class: 'painel__lista painel__lista--figurinhas scroll-area' });
  const busca = el('input', {
    class: 'figurinhas__procurar',
    type: 'search',
    placeholder: '🔍 Procurar figurinha pelo nome',
    'aria-label': 'Procurar figurinha pelo nome',
  }) as HTMLInputElement;
  busca.addEventListener('input', () => desenhar());

  const irPara = (id: string): void => {
    lista.querySelector(`[data-secao="${id}"]`)?.scrollIntoView({ block: 'start' });
    for (const b of trilho.querySelectorAll<HTMLElement>('button')) b.classList.toggle('is-active', b.dataset['ir'] === id);
  };
  trilho.append(
    ...[
      { id: 'recentes', icone: '🕘', nome: 'Recentes' },
      { id: 'favoritas', icone: '⭐', nome: 'Favoritas' },
    ].map(({ id, icone, nome }) => {
      const b = el('button', { type: 'button', title: nome, 'data-ir': id }, [el('span', { class: 'emoji' }, [icone])]);
      b.addEventListener('click', () => irPara(id));
      return b;
    }),
  );

  function quadrinho(f: Figurinha, podeTirar: boolean): HTMLElement {
    // 0.19.0: a de vídeo mostra a capa (e toca sem som com o mouse em cima) e a marquinha ▶/🔊.
    const botao = el(
      'button',
      { class: 'figurinhas__item', type: 'button', title: f.nome ?? 'Mandar figurinha', 'data-figurinha': f.url },
      [f.tipo === undefined ? el('img', { src: f.url, alt: f.nome ?? 'Figurinha', loading: 'lazy' }) : renderFigurinha(f, { noPainel: true })],
    );
    botao.addEventListener('click', () => aoEnviar(f));
    if (!podeTirar || !editando) return botao;
    const tirar = el('button', { class: 'figurinhas__tirar', type: 'button', title: 'Tirar das favoritas', 'aria-label': 'Tirar das favoritas' }, ['✕']);
    tirar.addEventListener('click', () => void desfavoritar(f.url));
    return el('div', { class: 'figurinhas__editavel' }, [botao, tirar]);
  }

  function desenhar(): void {
    if (!onde.isConnected && onde.childElementCount > 0) return;
    const criar = el('button', { class: 'figurinhas__item figurinhas__criar', type: 'button' }, [
      el('b', { 'aria-hidden': 'true' }, ['+']),
      el('span', {}, ['Criar figurinha']),
    ]);
    criar.addEventListener('click', () => escolherECriarFigurinha());
    const editar = el('button', { class: 'figurinhas__editar', type: 'button' }, [editando ? 'Pronto' : 'Editar']);
    editar.addEventListener('click', () => {
      editando = !editando;
      desenhar();
    });
    const rec = recentes();
    const fav = favoritas();
    // 0.19.0: procurando pelo nome, as duas listas viram uma só.
    if (busca.value.trim() !== '') {
      const achadas = procurarFigurinhas([...rec, ...fav.filter((f) => !rec.some((r) => r.url === f.url))], busca.value);
      lista.replaceChildren(
        el('section', { class: 'painel__secao', 'data-secao': 'busca' }, [
          el('h3', { class: 'painel__titulo' }, ['Achadas']),
          achadas.length === 0
            ? el('p', { class: 'figurinhas__vazio' }, ['Nenhuma figurinha com esse nome. O nome se dá no criador.'])
            : el('div', { class: 'figurinhas__grade' }, achadas.map((f) => quadrinho(f, false))),
        ]),
      );
      return;
    }
    lista.replaceChildren(
      el('section', { class: 'painel__secao', 'data-secao': 'recentes' }, [
        el('h3', { class: 'painel__titulo' }, ['Recentes']),
        rec.length === 0
          ? el('p', { class: 'figurinhas__vazio' }, ['As figurinhas que você mandar aparecem aqui.'])
          : el('div', { class: 'figurinhas__grade' }, rec.map((f) => quadrinho(f, false))),
      ]),
      el('section', { class: 'painel__secao', 'data-secao': 'favoritas' }, [
        el('div', { class: 'figurinhas__cabeca' }, [el('h3', { class: 'painel__titulo' }, ['Favoritas']), fav.length > 0 && editar]),
        el('div', { class: 'figurinhas__grade' }, [criar, ...fav.map((f) => quadrinho(f, true))]),
      ]),
    );
  }

  onde.replaceChildren(trilho, el('div', { class: 'figurinhas__coluna' }, [el('div', { class: 'figurinhas__busca' }, [busca]), lista]));
  desenhar();
  irPara('recentes');
  const parar = ouvirFigurinhas(() => {
    if (!onde.isConnected) {
      parar();
      return;
    }
    desenhar();
  });
}
