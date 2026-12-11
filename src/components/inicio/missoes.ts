import { el } from '../../lib/dom';
import { comecoDe } from '../../lib/eventos';
import type { Evento } from '../../lib/eventos';
import { agoraDoEvento, eventoChegando, eventoNoAr } from '../../lib/eventos-app';
import { deJogoDe, diaDeHoje, diariasDe, domingoDe, ondeJoga, pega, semanaisDe } from '../../lib/missoes';
import type { Missao } from '../../lib/missoes';
import { aoMudarMissoes, ateAmanha, progressoDasMissoes } from '../../lib/missoes-app';
import './loja.css';
import { card, linhaDeMissao, moeda, numero } from './comum';
import type { ContextoDoPrivado, TelaMontada } from './contexto';
import { listaDeMissoesDoEvento } from './eventos';
import { aoMudarPrivado, dadosDoPrivado } from './dados';

/**
 * 0.19.5 MISSÕES: diárias (trocam à meia-noite), semanais (trocam domingo),
 * de jogo (contam pelo PC — o programa vê o jogo aberto — e pelo celular,
 * com o "Acesso ao uso" liberado) e as do evento, com a marca dele.
 * Completou: as Loft Coins caem sozinhas (o carteiro paga).
 */

function diasPara(dia: string): number {
  return Math.max(0, Math.round((Date.parse(`${dia}T12:00:00Z`) - Date.parse(`${diaDeHoje(agoraDoEvento())}T12:00:00Z`)) / 86_400_000));
}

export function renderMissoes(ctx: ContextoDoPrivado): TelaMontada {
  const rolar = el('div', { class: 'in__rolar' });
  const element = el('section', { class: 'in in--missoes', 'aria-label': 'Missões' }, [rolar]);

  /** Patch 9: o Natal na largura toda, em cima (a lista inteira abre no "Ver mais"). */
  function doEvento(e: Evento, noAr: boolean): HTMLElement {
    const meu = dadosDoPrivado.meuEvento();
    const dias = diasPara(e.inicio);
    return card(
      [`${e.emoji} Missões do ${e.nome.replace('no Loft', '').trim()}`, el('span', { class: 'in-card__nota', style: 'color:#ff9a90' }, [noAr ? `acaba ${e.fim.slice(8)}/${e.fim.slice(5, 7)}` : dias === 0 ? 'começa em breve' : `começa em ${dias} ${dias === 1 ? 'dia' : 'dias'}`])],
      [listaDeMissoesDoEvento(e, meu, noAr, ctx.chips() === null ? 6 : 4)],
      'in-card--natal mi-natal',
    );
  }

  /** O cartão de um grupo de missões, com "2 de 3" no título. */
  function grupo(titulo: string, nota: string | false, lista: Missao[], linhas: HTMLElement[], classe = ''): HTMLElement {
    const p = progressoDasMissoes();
    const feitas = lista.filter((m) => pega(m, p)).length;
    return card(
      [titulo, el('span', { class: `mi-conta${feitas === lista.length ? ' is-tudo' : ''}` }, [`${feitas} de ${lista.length}`]), nota === false ? false : el('span', { class: 'in-card__nota' }, [nota])],
      [el('div', { class: 'in-mis' }, linhas)],
      classe,
    );
  }

  function desenhar(): void {
    const topo = rolar.scrollTop;
    const p = progressoDasMissoes();
    const hoje = diaDeHoje();
    const jogos = deJogoDe(ctx.uid, diaDeHoje());
    const diarias = diariasDe(ctx.uid, hoje);
    const semanais = semanaisDe(ctx.uid, domingoDe(hoje));
    const noAr = eventoNoAr();
    const e = noAr ?? eventoChegando();
    const mostrarNatal = e !== null && (noAr !== null || comecoDe(e) - agoraDoEvento() < 30 * 86_400_000);
    const curta = ctx.chips() !== null;
    const cDiarias = grupo('☀️ Diárias', curta ? ateAmanha() : `trocam em ${ateAmanha()}`, diarias, diarias.map((m) => linhaDeMissao(m, p, { curta })));
    const cSemanais = grupo('📅 Semanais', curta ? false : 'trocam domingo', semanais, semanais.map((m) => linhaDeMissao(m, p, { curta })));
    const cJogo = grupo(
      '🎮 De jogo',
      curta ? false : 'contam no PC e no celular · "com um amigo" = vocês dois no mesmo jogo, ao mesmo tempo',
      jogos,
      jogos.map((m) => linhaDeMissao(m, p, curta ? { curta } : { ...(ondeJoga(m) !== null ? { nota: ondeJoga(m)! } : m.semanal === true ? { nota: 'na semana' } : {}) })),
      'mi-jogo',
    );
    // O resumo de hoje: as diárias e as de jogo (as semanais contam a semana).
    const deHoje = [...diarias, ...jogos];
    const feitasHoje = deHoje.filter((m) => pega(m, p)).length;
    const aPegar = deHoje.filter((m) => !pega(m, p)).reduce((t, m) => t + m.moedas, 0);
    const saldo = dadosDoPrivado.moedas();
    const chips = ctx.chips();
    rolar.replaceChildren(
      ...(chips === null ? [] : [chips]),
      el('div', { class: 'in-topo' }, [
        el('h1', {}, ['Missões']),
        el('span', { class: 'mi-resumo' }, [el('b', {}, [`Hoje: ${feitasHoje} de ${deHoje.length}`]), aPegar > 0 ? el('span', {}, [' · ainda dá ', moeda(), ` ${numero(aPegar)}`]) : el('span', {}, [' · tudo feito!'])]),
        el('div', { class: 'in-topo__dir' }, [el('span', { class: 'in-saldo', role: 'status', 'aria-label': `${saldo ?? 0} Loft Coins` }, [moeda(false), saldo === null ? '…' : chips === null ? `${numero(saldo)} Loft Coins` : numero(saldo)])]),
      ]),
      el('div', { class: 'in-grade in-grade--missoes mi-grade' }, [
        mostrarNatal && e !== null ? doEvento(e, noAr !== null) : false,
        // No celular a ordem é a de quem usa: diárias, de jogo, semanais.
        ...(curta ? [cDiarias, cJogo, cSemanais] : [cDiarias, cSemanais, cJogo]),
      ]),
    );
    rolar.scrollTop = topo;
  }

  desenhar();
  // Viu as missões de hoje: a bolinha do menu some até amanhã.
  try {
    localStorage.setItem('loft:viu-missoes', diaDeHoje());
  } catch {
    // sem localStorage: a bolinha continua
  }
  // Depois (a tela está sendo montada dentro do desenho do app): o menu redesenha.
  window.setTimeout(() => window.dispatchEvent(new Event('loft:privado-mudou')), 0);
  const paradas = [aoMudarMissoes(desenhar), aoMudarPrivado(desenhar)];
  const relogio = window.setInterval(desenhar, 60_000);
  return {
    element,
    atualizar: desenhar,
    parar: () => {
      window.clearInterval(relogio);
      for (const p of paradas) p();
    },
  };
}
