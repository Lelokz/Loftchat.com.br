import cenaNeve from '../natal/cenas/neve.png';
import cenaTreno from '../natal/cenas/treno.png';
import cenaVila from '../natal/cenas/vila.png';
import moedaNovelo from './moeda-novelo.svg';
import './inicio.css';
import './natal-tela.css';

import { avatarEl, el } from '../../lib/dom';
import { aVenda, COSMETICO_POR_ID, COSMETICOS } from '../../lib/cosmeticos';
import type { Cosmetico } from '../../lib/cosmeticos';
import { adesivoSolto, aplicarFundoEEfeito, comVisual } from '../../lib/cosmeticos-ui';
import { ORDEM_DAS_RARIDADES, RARIDADES } from '../../lib/insignias';
import type { Missao, ProgressoDasMissoes } from '../../lib/missoes';
import { feitoDe, pega, textoDoProgresso } from '../../lib/missoes';

/**
 * 0.19.5 As peças das telas do Privado (Início, Loja, Missões, Eventos).
 */

export function moeda(pequena = true): HTMLElement {
  return el('img', { class: `in-moeda${pequena ? ' in-moeda--p' : ''}`, src: moedaNovelo, alt: '', 'aria-hidden': 'true', draggable: 'false' });
}

/** A mesma moeda, grande (prêmios): uma moeda só no Loft inteiro. */
export function moedaGrande(px: number): HTMLElement {
  return el('img', { class: 'in-moeda', src: moedaNovelo, alt: '', 'aria-hidden': 'true', draggable: 'false', style: `width:${px}px;height:${px}px` });
}

/** "1.240" */
export function numero(n: number): string {
  return n.toLocaleString('pt-BR');
}

export function botao(texto: (string | HTMLElement)[], classe: string, aoClicar: () => void, rotulo?: string): HTMLButtonElement {
  const b = el('button', { class: `in-btn ${classe}`, type: 'button', 'aria-label': rotulo }, texto) as HTMLButtonElement;
  b.addEventListener('click', aoClicar);
  return b;
}

export function card(titulo: (string | HTMLElement | false)[], conteudo: (HTMLElement | false | null)[], classe = ''): HTMLElement {
  return el('section', { class: `in-card ${classe}` }, [el('h3', {}, titulo), ...conteudo]);
}

export function linkDoCard(texto: string, aoClicar: () => void): HTMLButtonElement {
  const b = el('button', { class: 'in-card__link', type: 'button' }, [texto]) as HTMLButtonElement;
  b.addEventListener('click', aoClicar);
  return b;
}

export function barra(porcento: number, tipo: '' | 'ok' | 'natal' = ''): HTMLElement {
  return el('div', { class: `in-barra${tipo === '' ? '' : ` in-barra--${tipo}`}`, role: 'presentation' }, [
    el('i', { style: `width:${Math.max(0, Math.min(100, Math.round(porcento)))}%` }),
  ]);
}

export function abas<T extends string>(lista: Array<{ id: T; nome: string; natal?: boolean }>, atual: T, aoTrocar: (id: T) => void, rotulo: string): HTMLElement {
  return el(
    'div',
    { class: 'in-abas', role: 'tablist', 'aria-label': rotulo },
    lista.map((a) => {
      const b = el('button', { class: `in-aba${a.id === atual ? ' is-on' : ''}${a.natal === true ? ' in-aba--natal' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(a.id === atual) }, [a.nome]);
      b.addEventListener('click', () => aoTrocar(a.id));
      return b;
    }),
  );
}

/** Uma linha de missão (o ícone, o nome, a barra, o progresso e o prêmio). */
export function linhaDeMissao(m: Missao, p: ProgressoDasMissoes, opcoes: { nota?: string; curta?: boolean } = {}): HTMLElement {
  const feito = feitoDe(m, p);
  const completa = pega(m, p) || feito >= m.alvo;
  const tag = m.tipo === 'jogo' && opcoes.curta !== true ? el('span', { class: 'in-tag in-tag--jogo' }, ['jogo']) : false;
  return el('div', { class: 'in-m', 'data-missao': m.id }, [
    el('span', { class: 'in-m__ic', 'aria-hidden': 'true' }, [m.icone]),
    el('div', {}, [
      el('b', {}, [m.nome, tag]),
      barra((feito / m.alvo) * 100, completa ? 'ok' : ''),
      opcoes.curta === true ? false : el('small', {}, [completa ? 'feito' : `${textoDoProgresso(m, feito)}${opcoes.nota === undefined ? '' : ` · ${opcoes.nota}`}`]),
    ]),
    completa
      ? el('span', { class: 'in-m__pr in-m__pr--feito' }, ['✓ Pego'])
      : el('span', { class: 'in-m__pr', 'aria-label': `${m.moedas} Loft Coins` }, [moeda(), `+${m.moedas}`]),
  ]);
}

/* ------------------------------ janelas (modais) ------------------------------ */

let fecharAberta: (() => void) | null = null;

/** Abre uma janela por cima de tudo (fecha no Esc e clicando fora). */
export function abrirJanela(conteudo: HTMLElement, opcoes: { rotulo: string; classe?: string; aoFechar?: () => void; fecharClicandoFora?: boolean } ): () => void {
  fecharAberta?.();
  const veu = el('div', { class: `in-modal ${opcoes.classe ?? ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': opcoes.rotulo, tabindex: -1 }, [conteudo]);
  const tecla = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      fechar();
    }
  };
  function fechar(): void {
    document.removeEventListener('keydown', tecla, true);
    veu.remove();
    if (fecharAberta === fechar) fecharAberta = null;
    opcoes.aoFechar?.();
  }
  if (opcoes.fecharClicandoFora !== false) {
    veu.addEventListener('click', (e) => {
      if (e.target === veu) fechar();
    });
  }
  document.addEventListener('keydown', tecla, true);
  document.body.append(veu);
  veu.focus({ preventScroll: true });
  fecharAberta = fechar;
  return fechar;
}

/* --------------------------------- cosméticos --------------------------------- */

export const NOME_DO_TIPO: Record<Cosmetico['tipo'], string> = {
  moldura: 'Moldura',
  aura: 'Aura',
  adesivo: 'Adesivo',
  tema: 'Tema do app',
  fundo: 'Fundo do cartão',
  efeito: 'Efeito no nome',
  som: 'Som de mensagem',
};

export function raridade(c: Cosmetico): HTMLElement {
  const r = RARIDADES[c.raridade];
  return el('span', { class: 'in-rar', style: `--rar:${r.b}` }, [c.ano === undefined ? r.nome : `${r.nome} · ${c.ano}`]);
}

export interface Eu {
  uid: string;
  initials: string;
  photo?: string | undefined;
  displayName: string;
}

/** Como o item fica (a foto com a moldura/aura, o adesivo, o fundo…). */
export function amostra(c: Cosmetico, eu: Eu, tamanho: 'md' | 'lg' | 'xl' = 'lg'): HTMLElement {
  switch (c.tipo) {
    case 'moldura':
    case 'aura':
      return comVisual(avatarEl(eu.initials, tamanho, '', eu.photo, eu.uid), c.tipo === 'moldura' ? { moldura: c.id } : { aura: c.id });
    case 'adesivo':
      return adesivoSolto(c.id);
    case 'fundo':
      return el('span', { class: `in-amostra-fundo cos-fundo--${c.id}` });
    case 'tema':
      return el('span', { class: 'in-amostra-tema' });
    case 'som':
      return el('span', { class: 'in-amostra-som', 'aria-hidden': 'true' }, [c.id === 'som-sinos-2026' ? '🔔' : c.id === 'som-moeda' ? moedaGrande(44) : '🫧']);
    case 'efeito': {
      const nome = el('span', { class: 'in-amostra-efeito' }, [eu.displayName.slice(0, 10)]);
      aplicarFundoEEfeito(null, nome, { efeito: c.id });
      return nome;
    }
  }
}

/**
 * 1.0 A VITRINE DE HOJE (Início e Loja): itens da Loja sorteados pelo dia —
 * troca à meia-noite (Brasília), um de cada tipo primeiro. O que a pessoa já
 * tem não entra (o que ela tem sai da Loja).
 */
export function vitrineDeHoje(hoje: string, tem: (id: string) => boolean, n = 4): Cosmetico[] {
  // O sorteio usa a lista INTEIRA e só depois tira o que a pessoa tem e o destaque da semana:
  // assim o Início e a Loja mostram os mesmos itens (tirar um antes mudava o sorteio todo).
  const doDestaque = destaqueDaSemana(hoje, tem)?.id;
  const lista = COSMETICOS.filter((c) => c.colecao === undefined && c.como.tipo === 'loja' && aVenda(c, hoje));
  let semente = 0;
  for (const ch of hoje) semente = (semente * 31 + ch.charCodeAt(0)) >>> 0;
  const sorteio = (): number => {
    semente = (semente * 1_664_525 + 1_013_904_223) >>> 0;
    return semente / 2 ** 32;
  };
  const embaralhada = [...lista].sort((a, b) => a.id.localeCompare(b.id));
  for (let i = embaralhada.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1));
    [embaralhada[i], embaralhada[j]] = [embaralhada[j]!, embaralhada[i]!];
  }
  const ordem = embaralhada.filter((c) => c.id !== doDestaque && !tem(c.id));
  const escolhidos: Cosmetico[] = [];
  const tipos = new Set<string>();
  for (const c of ordem) {
    if (escolhidos.length < n && !tipos.has(c.tipo)) {
      escolhidos.push(c);
      tipos.add(c.tipo);
    }
  }
  for (const c of ordem) if (escolhidos.length < n && !escolhidos.includes(c)) escolhidos.push(c);
  return escolhidos;
}

/** O número da semana (troca toda segunda): o destaque gira. */
export function semanaAtual(): number {
  const ms = Date.now() - 3 * 3600_000;
  return Math.floor((ms / 86_400_000 + 3) / 7);
}

/** 1.0 O DESTAQUE DA SEMANA da Loja (fundo, moldura, aura ou efeito, de rara para cima) que a pessoa ainda não tem. */
export function destaqueDaSemana(hoje: string, tem: (id: string) => boolean, teste = false): Cosmetico | undefined {
  const lista = COSMETICOS.filter((c) => c.colecao === undefined && c.como.tipo === 'loja' && aVenda(c, hoje, teste) && !tem(c.id));
  const bons = lista.filter(
    (c) => (c.tipo === 'fundo' || c.tipo === 'moldura' || c.tipo === 'aura' || c.tipo === 'efeito') && ORDEM_DAS_RARIDADES.indexOf(c.raridade) >= ORDEM_DAS_RARIDADES.indexOf('rara'),
  );
  return bons[semanaAtual() % Math.max(1, bons.length)] ?? lista[0];
}

/** Quanto falta para a vitrine trocar (meia-noite de Brasília): "05:12:09". */
export function faltaPraVirar(agora = Date.now()): string {
  const brasilia = agora - 3 * 3_600_000;
  const falta = 86_400_000 - (((brasilia % 86_400_000) + 86_400_000) % 86_400_000);
  const s = Math.floor(falta / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

export function cosmetico(id: string): Cosmetico | undefined {
  return COSMETICO_POR_ID.get(id);
}

/**
 * 0.20: a Vila do Natal (o desenho do evento: Início, Eventos e a aba do Natal
 * na Loja). Pixel inteiro em qualquer tamanho; a neve e o trenó são camadas
 * que só se movem (não redesenham a tela).
 */
export function cenaDoNatal(): HTMLElement {
  const fundo = (src: string): string => `background-image:url("${src}")`;
  return el('div', { class: 'in-vila', 'aria-hidden': 'true' }, [
    el('i', { class: 'in-vila__fundo', style: fundo(cenaVila) }),
    el('i', { class: 'in-vila__treno', style: fundo(cenaTreno) }),
    el('i', { class: 'in-vila__neve', style: fundo(cenaNeve) }),
  ]);
}

/* ------------------------------ as cenas dos jogos ------------------------------ */

/**
 * As capas do Natal (0.20: imagens prontas em natal/cenas, tiradas dos próprios
 * jogos; desenhar na hora travava a tela do evento ao abrir).
 */
export function imagemDaCena(classe: string, src: string, estilo = ''): HTMLImageElement {
  return el('img', { class: classe, alt: '', draggable: 'false', decoding: 'async', style: estilo, src }) as HTMLImageElement;
}
