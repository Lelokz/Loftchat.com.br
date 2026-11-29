import { el } from '../../lib/dom';
import { comecoDe, contadorDoEvento } from '../../lib/eventos';
import type { Evento } from '../../lib/eventos';
import { agoraDoEvento, eventoChegando, eventoNoAr } from '../../lib/eventos-app';
import { deJogoDe, diaDeHoje, diariasDe, domingoDe, jogosDasMissoes, semanaisDe } from '../../lib/missoes';
import { aoMudarMissoes, ateAmanha, progressoDasMissoes } from '../../lib/missoes-app';
import { abas, barra, card, linhaDeMissao, moeda, numero } from './comum';
import type { ContextoDoPrivado, TelaMontada } from './contexto';
import { aoMudarPrivado, dadosDoPrivado } from './dados';

/**
 * 0.19.5 MISSÕES: diárias (trocam à meia-noite), semanais (trocam domingo),
 * de jogo (pelo "Jogando agora" do PC) e as do evento, com a marca dele.
 * Completou: as Loft Coins caem sozinhas (o carteiro paga).
 */

type Aba = 'todas' | 'loft' | 'jogo' | 'natal';

function diasPara(dia: string): number {
  return Math.max(0, Math.round((Date.parse(`${dia}T12:00:00Z`) - Date.parse(`${diaDeHoje(agoraDoEvento())}T12:00:00Z`)) / 86_400_000));
}

export function renderMissoes(ctx: ContextoDoPrivado): TelaMontada {
  const rolar = el('div', { class: 'in__rolar' });
  const element = el('section', { class: 'in in--missoes', 'aria-label': 'Missões' }, [rolar]);
  let aba: Aba = 'todas';

  function doEvento(e: Evento, noAr: boolean): HTMLElement {
    const meu = dadosDoPrivado.meuEvento();
    const dias = diasPara(e.inicio);
    const libera = `${e.inicio.slice(8)}/${e.inicio.slice(5, 7)}`;
    return card(
      [`${e.emoji} ${e.nome}`, el('span', { class: 'in-card__nota', style: 'color:#ff9a90' }, [noAr ? `acaba ${e.fim.slice(8)}/${e.fim.slice(5, 7)}` : dias === 0 ? 'começa em breve' : `começa em ${dias} ${dias === 1 ? 'dia' : 'dias'}`])],
      [
        el(
          'div',
          { class: 'in-mis' },
          e.missoes.map((m) => {
            const feito = Math.min(m.alvo, contadorDoEvento(meu, m.conta));
            const pego = meu.pegas.has(m.id);
            return el('div', { class: `in-m${noAr ? '' : ' in-m--trancada'}`, 'data-missao': m.id }, [
              el('span', { class: 'in-m__ic', 'aria-hidden': 'true' }, [m.icone]),
              el('div', {}, [
                el('b', {}, [m.nome, el('span', { class: 'in-tag in-tag--natal' }, ['natal'])]),
                barra(noAr ? (feito / m.alvo) * 100 : 0, pego ? 'ok' : 'natal'),
                el('small', {}, [!noAr ? `libera em ${libera}` : pego ? 'feito' : m.unidade === 'min' ? `${feito} de ${m.alvo} min` : `${feito} de ${m.alvo}`]),
              ]),
              pego ? el('span', { class: 'in-m__pr in-m__pr--feito' }, ['✓ Pego']) : el('span', { class: 'in-m__pr' }, [`❄ ${m.premio.flocos ?? 0}`]),
            ]);
          }),
        ),
      ],
      'in-card--natal',
    );
  }

  function desenhar(): void {
    const topo = rolar.scrollTop;
    const p = progressoDasMissoes();
    const hoje = diaDeHoje();
    const jogos = deJogoDe(jogosDasMissoes(dadosDoPrivado.perfil()?.jogos));
    const noAr = eventoNoAr();
    const e = noAr ?? eventoChegando();
    const mostrarNatal = e !== null && (noAr !== null || comecoDe(e) - agoraDoEvento() < 30 * 86_400_000);
    const cartoes: HTMLElement[] = [];
    const curta = ctx.chips() !== null;
    const diarias = (): HTMLElement =>
      card(['☀️ Diárias', el('span', { class: 'in-card__nota' }, [curta ? ateAmanha() : `trocam em ${ateAmanha()}`])], [el('div', { class: 'in-mis' }, diariasDe(ctx.uid, hoje).map((m) => linhaDeMissao(m, p, { curta })))]);
    const semanais = (): HTMLElement =>
      card(['📅 Semanais', curta ? false : el('span', { class: 'in-card__nota' }, ['trocam domingo'])], [el('div', { class: 'in-mis' }, semanaisDe(ctx.uid, domingoDe(hoje)).map((m) => linhaDeMissao(m, p, { curta })))]);
    const deJogo = (): HTMLElement =>
      card(['🎮 De jogo', curta ? false : el('span', { class: 'in-card__nota' }, ['o PC vê o jogo aberto pelo "Jogando agora"'])], [
        el('div', { class: 'in-mis' }, jogos.map((m) => linhaDeMissao(m, p, curta ? { curta } : m.id === 'j-amigo' ? { nota: 'com um amigo no mesmo jogo' } : m.semanal === true ? { nota: 'na semana' } : {}))),
      ]);
    if (aba === 'todas') cartoes.push(...(curta ? [diarias(), deJogo(), semanais()] : [diarias(), semanais(), deJogo()]));
    else if (aba === 'loft') cartoes.push(diarias(), semanais());
    else if (aba === 'jogo') cartoes.push(deJogo());
    if ((aba === 'todas' || aba === 'natal') && mostrarNatal && e !== null) cartoes.push(doEvento(e, noAr !== null));
    if (aba === 'natal' && !mostrarNatal) cartoes.push(card(['🎄 Evento'], [el('p', { class: 'in-vazio' }, ['Nenhum evento agora.'])]));

    const saldo = dadosDoPrivado.moedas();
    const chips = ctx.chips();
    const lista: Array<{ id: Aba; nome: string; natal?: boolean }> = [
      { id: 'todas', nome: 'Todas' },
      { id: 'loft', nome: 'Do Loft' },
      { id: 'jogo', nome: 'De jogo' },
      ...(mostrarNatal && e !== null ? [{ id: 'natal' as const, nome: `${e.emoji} Natal`, natal: true }] : []),
    ];
    rolar.replaceChildren(
      ...(chips === null ? [] : [chips]),
      el('div', { class: 'in-topo' }, [
        el('h1', {}, ['Missões']),
        abas(lista, aba, (a) => {
          aba = a;
          desenhar();
        }, 'Tipos de missão'),
        el('div', { class: 'in-topo__dir' }, [el('span', { class: 'in-saldo', role: 'status', 'aria-label': `${saldo ?? 0} Loft Coins` }, [moeda(false), saldo === null ? '…' : chips === null ? `${numero(saldo)} Loft Coins` : numero(saldo)])]),
      ]),
      el('div', { class: 'in-grade in-grade--missoes' }, cartoes),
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
