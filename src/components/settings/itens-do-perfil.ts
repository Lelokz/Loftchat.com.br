import { el } from '../../lib/dom';
import { COSMETICOS } from '../../lib/cosmeticos';
import type { Cosmetico, TipoDeCosmetico } from '../../lib/cosmeticos';
import { MAX_ADESIVOS } from '../../lib/cosmeticos';
import { amostra } from '../inicio/comum';
import type { Eu } from '../inicio/comum';
import { aoMudarPrivado, dadosDoPrivado } from '../inicio/dados';
import { alternarUso, estaUsando } from '../inicio/usar';

/**
 * 0.20 ITENS DO PERFIL (bug achado pelo Léo: só dava para usar e tirar em
 * Loja → Meus itens). Configurações → Perfil, logo abaixo das imagens: os
 * itens que a pessoa TEM, por tipo; tocar usa, tocar de novo tira. Salva na
 * hora (como na Loja), sem passar pela barra de Salvar do perfil. O tema
 * continua em Aparência.
 */

type Aba = Exclude<TipoDeCosmetico, 'tema'>;

const ABAS: Array<{ id: Aba; nome: string }> = [
  { id: 'moldura', nome: 'Moldura' },
  { id: 'aura', nome: 'Aura' },
  { id: 'fundo', nome: 'Fundo' },
  { id: 'adesivo', nome: 'Adesivos' },
  { id: 'efeito', nome: 'Efeito no nome' },
  { id: 'som', nome: 'Som' },
];

const NENHUM: Record<Aba, string> = {
  moldura: 'Nenhuma',
  aura: 'Nenhuma',
  fundo: 'Nenhum',
  adesivo: 'Nenhum',
  efeito: 'Nenhum',
  som: 'Padrão',
};

export interface ItensDoPerfil {
  element: HTMLElement;
  parar: () => void;
}

export function blocoDosItens(opcoes: { uid: string; eu: () => Eu; aoMudar: () => void; abrirLoja?: () => void }): ItensDoPerfil {
  let aba: Aba = 'moldura';
  let ocupado = false;
  const abas = el('div', { class: 'itens-perfil__abas', role: 'tablist', 'aria-label': 'Tipo de item' });
  const grade = el('div', { class: 'itens-perfil__grade', role: 'tabpanel' });
  const nota = el('span', { class: 'settings__help itens-perfil__nota' });

  const meus = (tipo: Aba): Cosmetico[] => COSMETICOS.filter((c) => c.tipo === tipo && dadosDoPrivado.tem(c.id));

  function desenhar(): void {
    const usados = (dadosDoPrivado.visual().adesivos ?? []).length;
    abas.replaceChildren(
      ...ABAS.map((a) => {
        const b = el('button', { class: 'itens-perfil__aba', type: 'button', role: 'tab', 'aria-selected': String(a.id === aba) }, [
          a.nome,
          a.id === 'adesivo' && usados > 0 && el('small', {}, [`${usados} de ${MAX_ADESIVOS}`]),
        ]);
        b.addEventListener('click', () => {
          aba = a.id;
          desenhar();
        });
        return b;
      }),
    );

    const lista = meus(aba);
    const itens: HTMLElement[] = [];
    // "Nenhuma": tira o que estiver em uso (adesivos se tiram um a um).
    if (aba !== 'adesivo' && lista.length > 0) {
      const usando = lista.find((c) => estaUsando(c));
      const b = el('button', { class: 'itens-perfil__item', type: 'button', 'aria-pressed': String(usando === undefined) }, [
        el('span', { class: 'itens-perfil__nada', 'aria-hidden': 'true' }, ['∅']),
        el('span', {}, [NENHUM[aba]]),
      ]);
      b.addEventListener('click', () => {
        if (usando !== undefined) void usar(usando);
      });
      itens.push(b);
    }
    for (const c of lista) {
      const on = estaUsando(c);
      const b = el(
        'button',
        { class: 'itens-perfil__item', type: 'button', 'aria-pressed': String(on), title: on ? `Tirar ${c.nome}` : `Usar ${c.nome}` },
        [amostra(c, opcoes.eu(), 'lg'), el('span', {}, [c.nome]), on && el('span', { class: 'itens-perfil__usando', 'aria-hidden': 'true' }, ['✓'])],
      );
      b.addEventListener('click', () => void usar(c));
      itens.push(b);
    }
    if (lista.length === 0) {
      itens.push(el('p', { class: 'settings__help itens-perfil__vazio' }, ['Você ainda não tem nenhum. Dá para ganhar nas missões, nas insígnias e nos eventos, ou comprar na Loja.']));
    }
    grade.replaceChildren(...itens);
    nota.textContent = aba === 'adesivo' ? `Dá para usar até ${MAX_ADESIVOS} adesivos ao mesmo tempo.` : aba === 'som' ? 'O som de mensagem nova, só para você.' : 'Um de cada vez.';
  }

  async function usar(c: Cosmetico): Promise<void> {
    if (ocupado) return;
    ocupado = true;
    grade.setAttribute('aria-busy', 'true');
    try {
      await alternarUso(opcoes.uid, c);
    } finally {
      ocupado = false;
      grade.removeAttribute('aria-busy');
      desenhar();
      opcoes.aoMudar();
    }
  }

  const loja =
    opcoes.abrirLoja === undefined
      ? false
      : (() => {
          const b = el('button', { class: 'itens-perfil__loja', type: 'button' }, ['Ver mais na Loja →']);
          b.addEventListener('click', opcoes.abrirLoja);
          return b;
        })();

  const element = el('div', { class: 'settings__field itens-perfil' }, [
    el('span', { class: 'settings__label' }, ['Itens do perfil']),
    el('p', { class: 'settings__help itens-perfil__ajuda' }, ['Os que você ganhou ou comprou. Toque para usar; toque de novo para tirar. Aparece no seu cartão e no perfil.']),
    abas,
    grade,
    el('div', { class: 'itens-perfil__rodape' }, [nota, loja]),
  ]);
  desenhar();
  // Mudou em outro lugar (a Loja, outro aparelho, chegou item novo): desenha de novo.
  const parar = aoMudarPrivado(() => {
    if (!ocupado) {
      desenhar();
      opcoes.aoMudar();
    }
  });
  return { element, parar };
}
