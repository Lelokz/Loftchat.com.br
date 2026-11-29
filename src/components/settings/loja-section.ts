import './loja-section.css';

import { avatarEl, el } from '../../lib/dom';
import { COSMETICOS, MAX_ADESIVOS, NOME_DA_MOEDA, textoDeMoedas } from '../../lib/cosmeticos';
import type { Cosmetico, TipoDeCosmetico, Visual } from '../../lib/cosmeticos';
import { adesivoSolto, comVisual } from '../../lib/cosmeticos-ui';
import { POR_ID, RARIDADES } from '../../lib/insignias';
import { publicProfile } from '../../lib/friends';
import { loadProfileArt } from '../../lib/profile';
import { comprar, ouvirCosmeticos, ouvirMoedas, usarVisual } from '../../lib/loja';
import type { MinhasMoedas } from '../../lib/loja';
import type { UserProfile } from '../../types/models';
import { renderPersonCard } from '../person-card/person-card';
import { showToast } from '../toast/toast';

/**
 * 0.15.0 LOJINHA (Configurações → Loja): o saldo de moedas, a prévia do seu
 * cartão com o que você está usando, e as três prateleiras (molduras, auras,
 * adesivos). Comprar é com o carteiro; usar grava em `users/{uid}.visual`.
 */
export interface SecaoDaLoja {
  elementos: HTMLElement[];
  parar: () => void;
}

const ABAS: { tipo: TipoDeCosmetico; nome: string }[] = [
  { tipo: 'moldura', nome: 'Molduras' },
  { tipo: 'aura', nome: 'Auras' },
  { tipo: 'adesivo', nome: 'Adesivos' },
];

export function renderLojaSection(uid: string): SecaoDaLoja {
  let moedas: MinhasMoedas = { saldo: 0, ultimo: null };
  let tem = new Set<string>();
  let perfil: UserProfile | null = null;
  let arte: { banner?: string; cardBg?: string } = {};
  let visual: Visual = {};
  let aba: TipoDeCosmetico = 'moldura';
  const comprando = new Set<string>();

  const saldo = el('div', { class: 'loja-saldo', role: 'status' });
  const previa = el('div', { class: 'loja-previa' });
  const abas = el('div', { class: 'loja-abas', role: 'tablist', 'aria-label': 'Prateleiras' });
  const grade = el('ul', { class: 'loja-grade', 'aria-label': 'Itens' });

  function desenharSaldo(): void {
    saldo.replaceChildren(
      el('span', { class: 'loja-saldo__moeda', 'aria-hidden': 'true' }, [NOME_DA_MOEDA.simbolo]),
      el('div', {}, [
        el('b', { class: 'loja-saldo__n' }, [textoDeMoedas(moedas.saldo)]),
        el('small', {}, [
          moedas.ultimo === null
            ? 'Ganhe Loft Coins com insígnias novas, bugs confirmados e eventos.'
            : `Último: ${moedas.ultimo.q > 0 ? '+' : ''}${moedas.ultimo.q} · ${moedas.ultimo.motivo}`,
        ]),
      ]),
    );
  }

  function desenharPrevia(): void {
    if (perfil === null) {
      previa.replaceChildren(el('p', { class: 'settings__help' }, ['Carregando seu cartão…']));
      return;
    }
    previa.replaceChildren(
      el('span', { class: 'settings__label' }, ['Prévia do seu cartão']),
      renderPersonCard({
        displayName: perfil.displayName,
        initials: perfil.initials,
        username: perfil.username,
        accentId: perfil.accentId,
        fontId: perfil.fontId,
        brilho: perfil.brilho,
        photo: perfil.photo,
        banner: arte.banner,
        cardBg: arte.cardBg,
        visual,
      }),
    );
  }

  function desenharAbas(): void {
    abas.replaceChildren(
      ...ABAS.map((a) => {
        const b = el('button', { class: `loja-aba${a.tipo === aba ? ' is-on' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(a.tipo === aba) }, [a.nome]);
        b.addEventListener('click', () => {
          aba = a.tipo;
          desenharAbas();
          desenharGrade();
        });
        return b;
      }),
    );
  }

  const usando = (c: Cosmetico): boolean =>
    c.tipo === 'moldura' ? visual.moldura === c.id : c.tipo === 'aura' ? visual.aura === c.id : (visual.adesivos ?? []).includes(c.id);

  async function alternarUso(c: Cosmetico): Promise<void> {
    const antes = visual;
    const novo: Visual = { ...visual };
    if (c.tipo === 'moldura') {
      if (usando(c)) delete novo.moldura;
      else novo.moldura = c.id;
    } else if (c.tipo === 'aura') {
      if (usando(c)) delete novo.aura;
      else novo.aura = c.id;
    } else {
      const lista = (visual.adesivos ?? []).filter((x) => x !== c.id);
      if (!usando(c)) {
        if (lista.length >= MAX_ADESIVOS) {
          showToast(`Dá para usar até ${MAX_ADESIVOS} adesivos. Tire um antes.`);
          return;
        }
        lista.push(c.id);
      }
      novo.adesivos = lista;
    }
    visual = novo;
    desenharPrevia();
    desenharGrade();
    try {
      await usarVisual(uid, novo);
    } catch {
      visual = antes;
      desenharPrevia();
      desenharGrade();
      showToast('Não deu para salvar. Confira a internet.');
    }
  }

  function amostra(c: Cosmetico): HTMLElement {
    if (c.tipo === 'adesivo') return adesivoSolto(c.emoji ?? '⭐');
    const foto = avatarEl(perfil?.initials ?? '?', 'lg', '', perfil?.photo, uid);
    return comVisual(foto, c.tipo === 'moldura' ? { moldura: c.id } : { aura: c.id });
  }

  function desenharGrade(): void {
    grade.replaceChildren(
      ...COSMETICOS.filter((c) => c.tipo === aba).map((c) => {
        const r = RARIDADES[c.raridade];
        const tenho = tem.has(c.id);
        let botao: HTMLElement;
        if (tenho) {
          const b = el('button', { class: `loja-item__botao${usando(c) ? ' is-usando' : ''}`, type: 'button', 'aria-pressed': String(usando(c)) }, [usando(c) ? 'Usando' : 'Usar']);
          b.addEventListener('click', () => void alternarUso(c));
          botao = b;
        } else if (c.como.tipo === 'loja') {
          const falta = c.como.preco - moedas.saldo;
          const b = el('button', { class: 'loja-item__botao loja-item__botao--comprar', type: 'button' }, [
            comprando.has(c.id) ? 'Comprando…' : `${NOME_DA_MOEDA.simbolo} ${c.como.preco}`,
          ]) as HTMLButtonElement;
          b.disabled = comprando.has(c.id) || falta > 0;
          if (falta > 0) b.title = `Faltam ${falta} ${NOME_DA_MOEDA.varios}`;
          b.setAttribute('aria-label', `Comprar ${c.nome} por ${textoDeMoedas(c.como.preco)}`);
          b.addEventListener('click', () => {
            comprando.add(c.id);
            desenharGrade();
            void comprar(c.id)
              .then(() => showToast(`${c.nome} é seu! Toque em Usar para pôr no perfil.`))
              .catch((e: unknown) => showToast(e instanceof Error ? e.message : 'Não deu para comprar agora.'))
              .finally(() => {
                comprando.delete(c.id);
                desenharGrade();
              });
          });
          botao = b;
        } else if (c.como.tipo === 'insignia') {
          const nome = POR_ID.get(c.como.insignia)?.nome ?? 'uma insígnia';
          const b = el('button', { class: 'loja-item__botao', type: 'button', title: `Vem com a insígnia ${nome}` }, ['Pegar']) as HTMLButtonElement;
          b.addEventListener('click', () => {
            void comprar(c.id)
              .then(() => showToast(`${c.nome} é seu!`))
              .catch((e: unknown) => showToast(e instanceof Error ? e.message : 'Não deu agora.'));
          });
          botao = el('div', { class: 'loja-item__fim' }, [el('small', {}, [`Insígnia ${nome}`]), b]);
        } else {
          botao = el('small', { class: 'loja-item__evento' }, ['Só no evento']);
        }
        return el('li', { class: `loja-item${tenho ? ' is-tenho' : ''}`, 'data-item': c.id, style: `--rar:${r.b}` }, [
          el('div', { class: 'loja-item__amostra' }, [amostra(c)]),
          el('b', { class: 'loja-item__nome' }, [c.nome]),
          el('span', { class: 'loja-item__rar' }, [r.nome]),
          botao,
        ]);
      }),
    );
  }

  const pararMoedas = ouvirMoedas(uid, (m) => {
    moedas = m;
    desenharSaldo();
    desenharGrade();
  });
  const pararCosmeticos = ouvirCosmeticos(uid, (t) => {
    tem = t;
    desenharGrade();
  });
  void Promise.all([publicProfile(uid).catch(() => null), loadProfileArt(uid).catch(() => ({}))]).then(([p, a]) => {
    perfil = p;
    arte = a as { banner?: string; cardBg?: string };
    visual = p?.visual ?? {};
    desenharPrevia();
    desenharGrade();
  });

  desenharSaldo();
  desenharPrevia();
  desenharAbas();
  desenharGrade();

  return {
    elementos: [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Loja']),
        el('p', { class: 'settings__subtitle' }, [
          `Cosméticos para o seu perfil. Tudo com ${NOME_DA_MOEDA.varios} do Loft — nunca com dinheiro. Alguns vêm de graça com insígnias; os de evento, só nos eventos.`,
        ]),
      ]),
      saldo,
      previa,
      abas,
      grade,
    ],
    parar: () => {
      pararMoedas();
      pararCosmeticos();
    },
  };
}
