import './o-que-mudou.css';

import { el, iconEl } from '../../lib/dom';
import { loftDesktop } from '../../lib/desktop';
import { NOVIDADES } from '../../lib/atualizacao';
import type { Versao } from '../../lib/atualizacao';
import { ESTE, LISTA_DE_PATCHES } from '../../lib/versao';
import type { Lancamento } from '../../lib/versao';
import { prefAparelho } from '../../lib/pref-aparelho';
import { prepararSaidaDeModal } from '../../lib/transition';

/**
 * 1.0 (29/12/2026): DEPOIS DE ATUALIZAR — só no programa do PC.
 *
 * Abriu numa versão diferente da última vista neste PC:
 *  - versão grande → "O Loft atualizou", com os destaques em foto e a lista;
 *  - patch → "O Loft foi consertado · Patch N", com a lista de consertos.
 * Em Configurações → Sistema → "Depois de atualizar" a pessoa troca a janela
 * por um aviso no canto (que abre a mesma janela, se ela quiser).
 *
 * Na primeira vez (o PC ainda não guardou versão nenhuma) só aparece para quem
 * já estava com a conta aberta: é quem veio de uma versão antiga. Quem acabou
 * de instalar e entrar não tem "o que mudou".
 */

const CHAVE = 'loft:versao-vista';
const FOTOS = import.meta.glob<string>('../../assets/novidades/*.webp', { eager: true, query: '?url', import: 'default' });

const chaveDe = (l: Lancamento): string => `${l.versao}|${l.patch ?? ''}`;

function foto(nome: string): string | null {
  return FOTOS[`../../assets/novidades/${nome}.webp`] ?? null;
}

const X =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

type Conteudo = { tipo: 'versao'; v: Versao } | { tipo: 'patch'; patch: number; itens: string[] };

function abrirJanela(c: Conteudo): void {
  const titulo = c.tipo === 'versao' ? 'O Loft atualizou' : 'O Loft foi consertado';
  const fechar = el('button', { class: 'oqm__x', type: 'button', 'aria-label': 'Fechar' }, [iconEl(X)]);
  const botao = el('button', { class: 'oqm__fechar', type: 'button' }, ['Fechar']);
  const corpo: (HTMLElement | false)[] = [];
  if (c.tipo === 'versao') {
    const destaques = (c.v.destaques ?? []).filter((d) => foto(d.imagem) !== null);
    if (destaques.length > 0) {
      corpo.push(
        el(
          'div',
          { class: 'oqm__destaques' },
          destaques.map((d) =>
            el('figure', { class: 'oqm__destaque' }, [
              el('img', { src: foto(d.imagem) ?? '', alt: '', loading: 'eager' }),
              el('figcaption', {}, [el('b', {}, [d.titulo]), el('span', {}, [d.texto])]),
            ]),
          ),
        ),
      );
    }
    corpo.push(
      el('h3', { class: 'oqm__subtitulo' }, [destaques.length > 0 ? 'Tudo o que mudou' : 'O que mudou']),
      el('ul', { class: 'oqm__itens' }, c.v.itens.map((i) => el('li', {}, [i]))),
    );
  } else {
    corpo.push(el('ul', { class: 'oqm__itens' }, c.itens.map((i) => el('li', {}, [i]))));
  }

  const dialog = el('dialog', { class: `oqm${c.tipo === 'patch' ? ' oqm--patch' : ''}`, 'aria-labelledby': 'oqm-titulo' }, [
    el('header', { class: 'oqm__topo' }, [
      el('span', { class: 'oqm__selo' }, [c.tipo === 'versao' ? `Atualização ${c.v.versao}` : `Patch ${c.patch}`]),
      el('h2', { class: 'oqm__titulo', id: 'oqm-titulo' }, [titulo]),
      fechar,
    ]),
    el('div', { class: 'oqm__corpo' }, corpo),
    el('footer', { class: 'oqm__rodape' }, [
      el('span', { class: 'oqm__dica' }, ['Fica tudo em Configurações → Sobre o Loftchat.']),
      botao,
    ]),
  ]);
  let saida: (() => void) | null = null;
  const sair = (): void => {
    saida = prepararSaidaDeModal(dialog);
    dialog.close();
  };
  fechar.addEventListener('click', sair);
  botao.addEventListener('click', sair);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) sair();
  });
  dialog.addEventListener('cancel', () => {
    saida = prepararSaidaDeModal(dialog);
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    saida?.();
  });
  document.body.append(dialog);
  dialog.showModal();
  botao.focus();
}

/** "Só um aviso no canto": some sozinho; "Ver o que mudou" abre a janela. */
function avisoNoCanto(c: Conteudo): void {
  const nome = c.tipo === 'versao' ? `Versão ${c.v.versao}` : `Patch ${c.patch}`;
  const ver = el('button', { class: 'oqm-aviso__ver', type: 'button' }, ['Ver o que mudou']);
  const x = el('button', { class: 'oqm-aviso__x', type: 'button', 'aria-label': 'Fechar aviso' }, [iconEl(X)]);
  const aviso = el('div', { class: 'oqm-aviso', role: 'status' }, [
    el('span', { class: 'oqm-aviso__texto' }, [
      el('b', {}, [c.tipo === 'versao' ? 'O Loft atualizou' : 'O Loft foi consertado']),
      el('span', {}, [nome]),
    ]),
    ver,
    x,
  ]);
  const tirar = (): void => {
    window.clearTimeout(tempo);
    aviso.remove();
  };
  const tempo = window.setTimeout(tirar, 15_000);
  x.addEventListener('click', tirar);
  ver.addEventListener('click', () => {
    tirar();
    abrirJanela(c);
  });
  document.body.append(aviso);
}

function conteudoAgora(visto: string | null): Conteudo | null {
  const versaoVista = visto?.split('|')[0] ?? null;
  // Versão grande nova (ou a primeira vez desta tela, numa versão sem patch).
  const grande = versaoVista === null ? ESTE.patch === null : versaoVista !== ESTE.versao;
  if (grande) {
    const v = NOVIDADES.find((x) => x.versao === ESTE.versao);
    return v === undefined ? null : { tipo: 'versao', v };
  }
  if (ESTE.patch === null) return null;
  const p = LISTA_DE_PATCHES.find((x) => x.patch === ESTE.patch);
  return p === undefined ? null : { tipo: 'patch', patch: p.patch, itens: p.itens };
}

/** 1.0: o painel de teste mostra as duas formas do aviso, sem precisar de atualização de verdade. */
export function verOQueMudouNoTeste(forma: 'janela' | 'aviso', qual: 'versao' | 'patch'): void {
  const c: Conteudo | null =
    qual === 'versao'
      ? (() => {
          const v = NOVIDADES.find((x) => x.versao === ESTE.versao) ?? NOVIDADES[0];
          return v === undefined ? null : { tipo: 'versao', v };
        })()
      : (() => {
          const p = LISTA_DE_PATCHES[0];
          return p === undefined ? null : { tipo: 'patch', patch: p.patch, itens: p.itens };
        })();
  if (c === null) return;
  if (forma === 'aviso') avisoNoCanto(c);
  else abrirJanela(c);
}

/**
 * Chamada uma vez, quando o login se resolve ao abrir. `jaEstavaLogado` = a
 * conta já estava aberta (não precisou entrar agora).
 */
export function oQueMudouAoAbrir(jaEstavaLogado: boolean): void {
  let visto: string | null = null;
  try {
    visto = localStorage.getItem(CHAVE);
    localStorage.setItem(CHAVE, chaveDe(ESTE));
  } catch {
    return;
  }
  if (loftDesktop() === null || !jaEstavaLogado || visto === chaveDe(ESTE)) return;
  const c = conteudoAgora(visto);
  if (c === null) return;
  // Espera o Loft montar a tela, para a janela não piscar por cima do carregando.
  window.setTimeout(() => {
    if (prefAparelho().depoisDeAtualizar === 'aviso') avisoNoCanto(c);
    else abrirJanela(c);
  }, 1500);
}
