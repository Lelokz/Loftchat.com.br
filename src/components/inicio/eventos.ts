import { el } from '../../lib/dom';
import { caixasDo, chaveDaCaixa, comecoDe, contadorDoEvento, diaDoEvento } from '../../lib/eventos';
import type { Evento, Premio } from '../../lib/eventos';
import { abrirCaixa, agoraDoEvento, conferirTrilha, esperandoLancar, eventoChegando, eventoNoAr, hojeNoEvento } from '../../lib/eventos-app';
import type { MeuEvento } from '../../lib/eventos-app';
import { COSMETICO_POR_ID } from '../../lib/cosmeticos';
import { showToast } from '../toast/toast';
import { abrirJanela, amostra, barra, botao, card, cenaDaCorrida, cenaDoPega, imagemDaCena, linkDoCard, moeda, numero, raridade } from './comum';
import type { ContextoDoPrivado, TelaMontada } from './contexto';
import { aoMudarPrivado, dadosDoPrivado, recordesDosAmigos, recordesJaLidos } from './dados';
import { jogar, placar } from './jogar';
import { alternarUso } from './usar';

/**
 * 0.19.5 A TELA DO NATAL NO LOFT (Eventos): o cabeçalho ilustrado, a trilha
 * de prêmios pelos flocos, os dois mini-jogos com o placar dos amigos, o
 * calendário de caixinhas e as missões do evento.
 *
 * Antes de começar: tudo trancado, com a contagem. Sem evento: o aviso.
 */

function diaMes(dia: string): string {
  return `${dia.slice(8)}/${dia.slice(5, 7)}`;
}

/* ------------------------------- a caixinha ------------------------------- */

/** Abre a caixinha de um dia: pede ao carteiro e mostra o prêmio na tela cheia. */
export function abrirCaixinhaDoDia(ctx: ContextoDoPrivado, e: Evento, dia: string): void {
  void abrirCaixa(dia)
    .then((premio) => mostrarCaixinha(ctx, e, dia, premio))
    .catch((erro: unknown) => showToast(erro instanceof Error ? erro.message : 'Não deu para abrir agora.'));
}

export function mostrarCaixinha(ctx: ContextoDoPrivado, e: Evento, dia: string, premio: Premio): void {
  const c = premio.cosmetico === undefined ? undefined : COSMETICO_POR_ID.get(premio.cosmetico);
  const visual = c !== undefined ? amostra(c, ctx.eu(), 'xl') : el('span', { style: 'font-size:150px;line-height:1', 'aria-hidden': 'true' }, ['🪙']);
  const titulo = c !== undefined ? c.nome.replace(/ 2026$/, '') : `${premio.moedas ?? 0} Loft Coins`;
  const extras = [c !== undefined && (premio.moedas ?? 0) > 0 ? `+ ${premio.moedas} Loft Coins` : '', (premio.flocos ?? 0) > 0 ? `+ ❄ ${premio.flocos} flocos` : ''].filter(Boolean).join(' · ');
  let fechar = (): void => undefined;
  const acoes =
    c !== undefined && c.tipo !== 'adesivo'
      ? [
          botao(['Usar agora'], '', () => {
            void alternarUso(ctx.uid, c).then((ok) => {
              if (ok) showToast(`${c.nome} está no seu perfil!`);
            });
            fechar();
          }),
          botao(['Depois'], 'in-btn--sec', () => fechar()),
        ]
      : c !== undefined
        ? [
            botao(['Colar no cartão'], '', () => {
              void alternarUso(ctx.uid, c);
              fechar();
            }),
            botao(['Depois'], 'in-btn--sec', () => fechar()),
          ]
        : [botao(['Legal!'], '', () => fechar())];
  const conteudo = el('div', { style: 'position:relative;display:grid;place-items:center;width:100%;height:100%' }, [
    el('div', { class: 'in-raios', 'aria-hidden': 'true' }),
    el('div', { class: 'in-abrindo' }, [
      el('span', { class: 'in-selo', style: 'padding:6px 14px;font-size:13px' }, [`🎁 Caixinha de ${diaMes(dia)}`]),
      el('div', { class: 'in-abrindo__premio' }, [visual]),
      el('h2', { class: 'in__px' }, [titulo.toUpperCase()]),
      c !== undefined ? raridade(c) : false,
      el('p', { style: 'margin:0;font:600 15px var(--font-sans);color:var(--text-secondary)' }, [c !== undefined ? `Já está nos seus itens.${extras === '' ? '' : ` ${extras}`}` : extras === '' ? 'Já estão na sua conta.' : `Já estão na sua conta. ${extras.replace(/^\+ \d+ Loft Coins · /, '')}`]),
      el('div', { class: 'in-caixa__acoes' }, acoes),
    ]),
  ]);
  fechar = abrirJanela(conteudo, { rotulo: `Caixinha de ${diaMes(dia)} do ${e.nome}`, classe: 'in-modal--caixinha' });
}

/* ------------------------------- a trilha ------------------------------- */

function abrirTrilhaInteira(e: Evento, meu: MeuEvento): void {
  let fechar = (): void => undefined;
  const conteudo = el('div', { class: 'in-caixa in-caixa--larga' }, [
    el('div', { style: 'display:flex;align-items:center;flex-wrap:wrap;gap:10px' }, [
      el('h2', {}, [`🛷 Prêmios do ${e.nome} ${e.ano}`]),
      el('span', { class: 'in-saldo', style: 'margin-left:auto' }, [`❄ ${meu.flocos} flocos`]),
    ]),
    el('p', {}, [`Os prêmios do evento ficam com o ano marcado e não voltam depois de ${diaMes(e.fim)}.`]),
    el(
      'div',
      { class: 'in-tabtrilha' },
      e.trilha.map((d, i) => {
        const ok = meu.trilha.has(`t${i}`);
        return el('div', { class: `in-premio${ok ? ' is-ok' : meu.flocos < d.flocos ? ' is-trancado' : ''}` }, [
          el('span', { class: 'in-premio__ic', 'aria-hidden': 'true' }, [d.icone]),
          el('b', {}, [d.nome]),
          el('span', { style: 'font:600 12px var(--font-sans);color:var(--text-muted)' }, [d.tipo]),
          el('small', {}, [ok ? '✓ PEGO' : `❄ ${d.flocos}`]),
        ]);
      }),
    ),
    card(['❄ Como ganhar flocos'], [
      el('p', { style: 'text-align:left' }, [
        `Caixinha do dia: 30 (a do Natal, 60) · missão do evento: 40 a 150 · cada partida: até 20 (pelos pontos) · recorde novo: +10 · máximo de ${e.tetoFlocosDosJogos} por dia nos jogos`,
      ]),
    ]),
    el('div', { class: 'in-caixa__acoes' }, [botao(['Fechar'], 'in-btn--sec', () => fechar())]),
  ]);
  fechar = abrirJanela(conteudo, { rotulo: 'Prêmios do evento' });
}

/* -------------------------------- a tela -------------------------------- */

export function renderEventos(ctx: ContextoDoPrivado): TelaMontada {
  const rolar = el('div', { class: 'in__rolar' });
  const element = el('section', { class: 'in in--eventos', 'aria-label': 'Eventos' }, [rolar]);
  const capa = imagemDaCena('in-cabeca__cena', () => cenaDaCorrida(560, 150, { z: 300, faixa: 1, sacola: 0, pegos: 0, recorde: 0, vazia: true }));
  const fotoPega = imagemDaCena('', () => cenaDoPega({ pegos: 37, x: 96, coisas: [{ x: 40, y: 150, bom: true, cor: 1 }, { x: 128, y: 190, bom: false, cor: 0 }, { x: 70, y: 220, bom: true, cor: 2 }, { x: 100, y: 245, bom: true, cor: 0 }] }), 'object-position:50% 85%');
  const fotoCorrida = imagemDaCena('', () => cenaDaCorrida(320, 180, { z: 96, faixa: 1, sacola: 143, pegos: 171, recorde: 160 }, { treno: true }));
  let relogio: number | undefined;

  // O evento pode mudar com a tela aberta (o criador lançou; no teste, trocou o dia): `desenhar` lê de novo.
  let noAr = eventoNoAr();
  let e = noAr ?? eventoChegando();
  let jaConferido: string | null = null;
  function chegouNoEvento(): void {
    const ev = noAr;
    if (ev === null || jaConferido === ev.id) return;
    jaConferido = ev.id;
    conferirTrilha();
    void recordesDosAmigos(ctx.amigos(), ev, true);
    // Viu o evento: some o "NOVO" do menu.
    try {
      localStorage.setItem(`loft:viu-evento:${ev.id}`, '1');
    } catch {
      // sem localStorage: o NOVO continua
    }
    window.setTimeout(() => window.dispatchEvent(new Event('loft:privado-mudou')), 0);
  }
  chegouNoEvento();

  function cabeca(ev: Evento, meu: MeuEvento): HTMLElement {
    const txt = el('div', { class: 'in-cabeca__txt' });
    if (noAr !== null) {
      const { n, total } = diaDoEvento(ev, Date.parse(`${hojeNoEvento(ev)}T15:00:00Z`));
      const falta = total - n;
      const proximo = ev.trilha.find((d, i) => !meu.trilha.has(`t${i}`) && d.flocos > meu.flocos);
      txt.append(
        el('div', {}, [
          el('span', { class: 'in-selo' }, [`${ev.emoji} Dia ${n} de ${total} · ${falta === 0 ? 'último dia!' : `acaba em ${falta} ${falta === 1 ? 'dia' : 'dias'}`}`]),
          el('h1', { class: 'in__px' }, [`${ev.nome.toUpperCase()} ${ev.ano}`]),
          el('p', {}, ['Faça missões, jogue e abra as caixinhas pra juntar flocos ❄ e liberar os prêmios da trilha.']),
        ]),
        el('div', { class: 'in-cabeca__flocos' }, [
          el('b', {}, [`❄ ${meu.flocos}`]),
          el('p', {}, [proximo === undefined ? 'flocos · trilha completa!' : `flocos · próximo prêmio em ${proximo.flocos - meu.flocos}`]),
        ]),
      );
    } else {
      const quando = el('b');
      const tic = (): void => {
        const falta = Math.max(0, comecoDe(ev) - agoraDoEvento());
        const d = Math.floor(falta / 86_400_000);
        const h = Math.floor(falta / 3_600_000) % 24;
        const m = Math.floor(falta / 60_000) % 60;
        quando.textContent = d > 0 ? `${d} ${d === 1 ? 'dia' : 'dias'} e ${h} h` : `${h} h ${String(m).padStart(2, '0')} min`;
      };
      tic();
      window.clearInterval(relogio);
      relogio = window.setInterval(tic, 30_000);
      txt.append(
        el('div', {}, [
          el('span', { class: 'in-selo' }, [esperandoLancar(ev) ? `${ev.emoji} Começa em breve` : `${ev.emoji} Começa em ${diaMes(ev.inicio)}`]),
          el('h1', { class: 'in__px' }, [`${ev.nome.toUpperCase()} ${ev.ano}`]),
          el('p', {}, esperandoLancar(ev) ? ['Está quase! Dá uma olhada no que vem por aí: dois mini-jogos, caixinhas todo dia e prêmios com o ano marcado.'] : ['Falta ', quando, '. Dá uma olhada no que vem por aí: dois mini-jogos, caixinhas todo dia e prêmios com o ano marcado.']),
        ]),
      );
    }
    return el('div', { class: 'in-cabeca' }, [capa, el('div', { class: 'in-cabeca__veu' }), txt]);
  }

  function trilha(ev: Evento, meu: MeuEvento): HTMLElement {
    const proximo = ev.trilha.findIndex((_, i) => !meu.trilha.has(`t${i}`));
    // A parte cheia: até o último degrau pego, mais o pedaço até o próximo.
    const total = ev.trilha.length;
    let cheio = 0;
    if (proximo === -1) cheio = 1;
    else {
      const antes = proximo === 0 ? 0 : ev.trilha[proximo - 1]!.flocos;
      const depois = ev.trilha[proximo]!.flocos;
      cheio = (proximo + Math.max(0, Math.min(1, (meu.flocos - antes) / (depois - antes)))) / (total - 1) - 0.5 / (total - 1);
    }
    const nos = ev.trilha.map((d, i) => {
      const ok = meu.trilha.has(`t${i}`);
      const estado = ok ? 'is-ok' : i === proximo && noAr !== null ? 'is-agora' : 'is-trancado';
      return el('div', { class: `in-no ${estado}`, title: `${d.nome} · ${d.tipo}` }, [
        el('span', { class: 'in-no__bola', 'aria-hidden': 'true' }, [d.icone]),
        el('b', {}, [d.nome]),
        el('small', {}, [ok ? '✓' : `❄${d.flocos}`]),
      ]);
    });
    return card(['🛷 Trilha de prêmios', linkDoCard('Ver todos os prêmios', () => abrirTrilhaInteira(ev, meu))], [
      el('div', { class: 'in-trilha' }, [el('span', { class: 'in-trilha__cheia', style: `width:${Math.max(0, Math.min(90, cheio * 90))}%` }), ...nos]),
    ]);
  }

  function jogos(ev: Evento, meu: MeuEvento): HTMLElement {
    const cartao = (id: 'pega' | 'corrida', foto: HTMLElement, titulo: string): HTMLElement => {
      const j = ev.jogos.find((x) => x.id === id)!;
      const acao =
        noAr !== null
          ? botao(['▶ Jogar'], 'in-btn--natal', () => void jogar(ctx, ev, id), `Jogar ${j.nome}`)
          : (() => {
              const b = botao([`Libera em ${diaMes(ev.inicio)}`], 'in-btn--sec', () => undefined);
              b.disabled = true;
              return b;
            })();
      return el('div', { class: 'in-jogo', 'data-jogo': id }, [
        el('div', { class: 'in-jogo__img' }, [foto, ...(id === 'corrida' ? [el('span', { class: 'in-selo', style: 'position:absolute;left:12px;top:12px' }, ['Novo'])] : [])]),
        el('div', { class: 'in-jogo__info' }, [el('h4', { class: 'in__px' }, [titulo]), el('p', {}, [j.desc]), noAr !== null ? placar(ctx, id, meu.recordes[id]) : false, acao]),
      ]);
    };
    return el('div', { class: 'in-jogos' }, [cartao('pega', fotoPega, 'PEGA-PRESENTE'), cartao('corrida', fotoCorrida, 'CORRIDA DO TRENÓ')]);
  }

  function caixinhas(ev: Evento, meu: MeuEvento): HTMLElement {
    const hoje = hojeNoEvento(ev);
    const todas = caixasDo(ev);
    const itens = todas.map(({ dia }, i) => {
      const grande = i === todas.length - 1;
      const aberta = meu.caixas.has(chaveDaCaixa(dia));
      const chegou = noAr !== null && dia <= hoje;
      if (aberta) return el('div', { class: `in-cx in-cx--aberta${grande ? ' in-cx--grande' : ''}` }, [el('span', { 'aria-hidden': 'true' }, ['✅']), diaMes(dia)]);
      if (chegou) {
        const b = el('button', { class: `in-cx ${dia === hoje ? 'in-cx--hoje' : 'in-cx--atrasada'}${grande ? ' in-cx--grande' : ''}`, type: 'button', 'aria-label': `Abrir a caixinha de ${diaMes(dia)}` }, [
          el('span', { 'aria-hidden': 'true' }, ['🎁']),
          dia === hoje ? 'ABRIR' : diaMes(dia),
        ]);
        b.addEventListener('click', () => abrirCaixinhaDoDia(ctx, ev, dia));
        return b;
      }
      return el('div', { class: `in-cx${grande ? ' in-cx--grande' : ''}` }, [el('span', { 'aria-hidden': 'true' }, [grande ? '🎄' : '🔒']), grande ? `${diaMes(dia)} · A GRANDE` : diaMes(dia)]);
    });
    return card(['🎁 Caixinhas', el('span', { class: 'in-card__nota' }, [noAr === null ? `a primeira em ${diaMes(ev.inicio)}` : 'uma por dia até o Natal · perdeu um dia? dá pra abrir depois'])], [el('div', { class: 'in-cal' }, itens)]);
  }

  function missoes(ev: Evento, meu: MeuEvento): HTMLElement {
    return card(['🎯 Missões do evento'], [
      el(
        'div',
        { class: 'in-mis' },
        ev.missoes.map((m) => {
          const feito = Math.min(m.alvo, contadorDoEvento(meu, m.conta));
          const pego = meu.pegas.has(m.id);
          const texto = noAr === null ? `libera em ${diaMes(ev.inicio)}` : pego ? 'feito' : m.unidade === 'min' ? `${feito} de ${m.alvo} min` : `${feito} de ${m.alvo}`;
          const premio = [`❄ ${m.premio.flocos ?? 0}`, (m.premio.moedas ?? 0) > 0 ? ` +${m.premio.moedas}` : ''].join('');
          return el('div', { class: `in-m${noAr === null ? ' in-m--trancada' : ''}`, 'data-missao': m.id }, [
            el('span', { class: 'in-m__ic', 'aria-hidden': 'true' }, [m.icone]),
            el('div', {}, [el('b', {}, [m.nome]), barra((feito / m.alvo) * 100, pego ? 'ok' : 'natal'), el('small', {}, [texto])]),
            pego ? el('span', { class: 'in-m__pr in-m__pr--feito' }, ['✓ Pego']) : el('span', { class: 'in-m__pr' }, [premio, (m.premio.moedas ?? 0) > 0 ? moeda() : false]),
          ]);
        }),
      ),
    ]);
  }

  /* ------------------------------- o celular ------------------------------- */
  function cabecaCelular(ev: Evento, meu: MeuEvento): HTMLElement {
    const linha =
      noAr !== null
        ? (() => {
            const { n, total } = diaDoEvento(ev, Date.parse(`${hojeNoEvento(ev)}T15:00:00Z`));
            return `Dia ${n} de ${total} · ❄ ${meu.flocos} flocos`;
          })()
        : `Começa em ${diaMes(ev.inicio)}`;
    return el('div', { class: 'in-cabeca' }, [
      capa,
      el('div', { class: 'in-cabeca__veu' }),
      el('div', { class: 'in-cabeca__txt' }, [el('div', {}, [el('h1', { class: 'in__px' }, [ev.nome.toUpperCase()]), el('p', {}, [linha])])]),
    ]);
  }

  function caixinhaDeHoje(ev: Evento, meu: MeuEvento): HTMLElement {
    const hoje = hojeNoEvento(ev);
    const todas = caixasDo(ev);
    const ultima = todas[todas.length - 1]!.dia;
    const faltam = Math.max(0, todas.filter((c) => c.dia > hoje).length);
    const deHoje = noAr !== null && ev.caixas[hoje] !== undefined;
    const aberta = meu.caixas.has(chaveDaCaixa(hoje));
    const atrasadas = noAr === null ? [] : todas.filter((c) => c.dia < hoje && !meu.caixas.has(chaveDaCaixa(c.dia)));
    let texto: string;
    let sub: string;
    let acao: HTMLElement | false = false;
    if (noAr === null) {
      texto = `A primeira abre em ${diaMes(ev.inicio)}`;
      sub = `uma por dia até ${diaMes(ultima)}`;
    } else if (deHoje && !aberta) {
      texto = `${diaMes(hoje)} está esperando`;
      sub = faltam === 0 ? 'é a grande, a do Natal!' : `faltam ${faltam} até o Natal`;
      acao = botao(['Abrir'], 'in-btn--natal in-btn--peq', () => abrirCaixinhaDoDia(ctx, ev, hoje));
    } else if (atrasadas.length > 0) {
      texto = `${atrasadas.length} ${atrasadas.length === 1 ? 'caixinha ficou' : 'caixinhas ficaram'} pra trás`;
      sub = 'dá pra abrir agora';
      acao = botao(['Abrir'], 'in-btn--natal in-btn--peq', () => abrirCaixinhaDoDia(ctx, ev, atrasadas[0]!.dia));
    } else {
      texto = deHoje ? 'A de hoje já foi aberta ✓' : 'As caixinhas acabaram';
      sub = deHoje ? 'volte amanhã pra próxima' : 'todas abertas';
    }
    return card(['🎁 Caixinha de hoje'], [
      el('div', { style: 'display:flex;gap:10px;align-items:center' }, [
        el('div', { class: `in-cx${deHoje && !aberta ? ' in-cx--hoje-fixa' : ''}`, style: 'width:64px;flex:none', 'aria-hidden': 'true' }, [el('span', {}, [aberta ? '✅' : '🎁'])]),
        el('div', { style: 'flex:1;min-width:0;font:700 14px var(--font-sans)' }, [texto, el('br'), el('small', { style: 'color:var(--text-muted);font-weight:600' }, [sub])]),
        acao,
      ]),
    ]);
  }

  function jogosCelular(ev: Evento, meu: MeuEvento): HTMLElement {
    const recordes = recordesJaLidos() ?? new Map();
    const posicao = (jogo: 'pega' | 'corrida'): string => {
      const mine = meu.recordes[jogo];
      if (mine === 0) return '—';
      return `${[...recordes.entries()].filter(([u, r]) => u !== ctx.uid && r[jogo] > mine).length + 1}º`;
    };
    const b = (id: 'pega' | 'corrida', nome: string): HTMLButtonElement => {
      const x = botao([nome], 'in-btn--natal', () => void jogar(ctx, ev, id), `Jogar ${id === 'pega' ? 'Pega-presente' : 'Corrida do Trenó'}`);
      x.disabled = noAr === null;
      x.dataset['jogo'] = id;
      return x;
    };
    return card(['🎮 Mini-jogos'], [
      el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px' }, [b('pega', '🛷 Pega-presente'), b('corrida', '🏁 Corrida')]),
      el('p', { style: 'margin:8px 0 0;font:600 12px var(--font-sans);color:var(--text-muted)' }, [
        noAr === null
          ? `Liberam em ${diaMes(ev.inicio)}`
          : meu.recordes.pega + meu.recordes.corrida === 0
            ? 'Jogue pra entrar no placar dos amigos.'
            : (['pega', 'corrida'] as const)
                .filter((j) => meu.recordes[j] > 0)
                .map((j) => `${j === 'pega' ? 'Pega' : 'Corrida'}: ${numero(meu.recordes[j])} (${posicao(j)} dos amigos)`)
                .join(' · '),
      ]),
    ]);
  }

  function desenhar(): void {
    noAr = eventoNoAr();
    e = noAr ?? eventoChegando();
    chegouNoEvento();
    const topo = rolar.scrollTop;
    const chips = ctx.chips();
    if (e === null) {
      rolar.replaceChildren(
        ...(chips === null ? [] : [chips]),
        el('div', { class: 'in-topo' }, [el('h1', {}, ['Eventos'])]),
        card(['🎉 Nenhum evento agora'], [el('p', { class: 'in-vazio' }, ['Os eventos do Loft aparecem aqui quando chegam (o Natal no Loft foi de 15 a 31/12). Fica de olho no Início!'])]),
      );
      return;
    }
    const meu = dadosDoPrivado.meuEvento();
    if (chips !== null) {
      // Celular (a maquete): cabeçalho curto, trilha, a caixinha de hoje e os dois jogos em botões.
      rolar.replaceChildren(chips, cabecaCelular(e, meu), trilha(e, meu), caixinhaDeHoje(e, meu), jogosCelular(e, meu), missoes(e, meu), caixinhas(e, meu));
      rolar.scrollTop = topo;
      return;
    }
    rolar.replaceChildren(
      cabeca(e, meu),
      el('div', { style: 'margin-top:18px' }, [trilha(e, meu)]),
      el('div', { class: 'in-dois' }, [jogos(e, meu), el('div', { class: 'in-coluna' }, [caixinhas(e, meu), missoes(e, meu)])]),
    );
    rolar.scrollTop = topo;
  }

  desenhar();
  const parar = aoMudarPrivado(desenhar);
  return {
    element,
    atualizar: desenhar,
    parar: () => {
      parar();
      window.clearInterval(relogio);
    },
  };
}

