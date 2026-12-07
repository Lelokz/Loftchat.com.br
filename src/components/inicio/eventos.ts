import { el } from '../../lib/dom';
import { caixasDo, chaveDaCaixa, comecoDe, contadorDoEvento, diaDoEvento, EVENTOS } from '../../lib/eventos';
import type { Evento, Premio, Recordes } from '../../lib/eventos';
import { abrirCaixa, agoraDoEvento, esperandoLancar, eventoChegando, eventoNoAr, hojeNoEvento, missaoLiberadaNoApp, resgatarDegrau, verEvento } from '../../lib/eventos-app';
import type { MeuEvento } from '../../lib/eventos-app';
import { COSMETICO_POR_ID } from '../../lib/cosmeticos';
import { showToast } from '../toast/toast';
import { imagemDaPeca } from '../natal/arte';
import cenaCorrida from '../natal/cenas/corrida.png';
import cenaPega from '../natal/cenas/pega.png';
import cenaSalto from '../natal/cenas/salto.png';
import { efeito } from '../natal/som';
import type { PecaDoEvento } from '../natal/arte';
import { abrirJanela, amostra, barra, botao, card, cenaDoNatal, imagemDaCena, linkDoCard, moeda, moedaGrande, numero, raridade } from './comum';
import type { Eu } from './comum';
import type { ContextoDoPrivado, TelaMontada } from './contexto';
import { aoMudarPrivado, dadosDoPrivado, recordesDosAmigos, recordesJaLidos } from './dados';
import { jogar, pontosDoJogo, placar } from './jogar';
import { alternarUso } from './usar';

/**
 * 0.19.5 A TELA DO NATAL NO LOFT (Eventos): o cabeçalho ilustrado, a trilha
 * de prêmios pelos flocos, os três mini-jogos com o placar dos amigos, o
 * calendário de caixinhas e as missões do evento.
 *
 * Antes de começar: tudo trancado, com a contagem. Sem evento: o aviso.
 */

function diaMes(dia: string): string {
  return `${dia.slice(8)}/${dia.slice(5, 7)}`;
}

/* --------------------------- as peças desenhadas --------------------------- */

/** Uma peça em pixel art (caixinha, floco, medalha, moeda) no tamanho `px`. */
export function peca(qual: PecaDoEvento, px: number, rotulo?: string): HTMLElement {
  return el('img', { class: 'in-peca', src: imagemDaPeca(qual), alt: rotulo ?? '', 'aria-hidden': rotulo === undefined ? 'true' : undefined, style: `width:${px}px` });
}

/** O desenho do prêmio: o próprio cosmético (como fica em você), a medalha, a moeda ou o floco. */
export function artePremio(p: Premio, eu: Eu, grande = false): HTMLElement {
  const c = p.cosmetico === undefined ? undefined : COSMETICO_POR_ID.get(p.cosmetico);
  if (c !== undefined) return amostra(c, eu, grande ? 'xl' : 'md');
  if (p.insignia !== undefined) return peca('medalha', grande ? 120 : 34);
  if ((p.moedas ?? 0) > 0) return moedaGrande(grande ? 120 : 32);
  return peca('floco', grande ? 120 : 30);
}

/** "Adesivo Boneco", "20 Loft Coins", "Insígnia Natal II". */
export function nomeDoPremio(p: Premio): string {
  const c = p.cosmetico === undefined ? undefined : COSMETICO_POR_ID.get(p.cosmetico);
  if (c !== undefined) return c.nome.replace(/ 2026$/, '');
  if (p.insignia !== undefined) return `Insígnia nível ${p.insignia.nivel}`;
  if ((p.moedas ?? 0) > 0) return `${p.moedas} Loft Coins`;
  return `${p.flocos ?? 0} flocos`;
}

/* ------------------------------- a caixinha ------------------------------- */

/** Abre a caixinha de um dia: pede ao carteiro e mostra o prêmio na tela cheia. */
export function abrirCaixinhaDoDia(ctx: ContextoDoPrivado, e: Evento, dia: string): void {
  void abrirCaixa(dia)
    .then((premio) => {
      efeito('caixinha');
      mostrarCaixinha(ctx, e, dia, premio);
    })
    .catch((erro: unknown) => showToast(erro instanceof Error ? erro.message : 'Não deu para abrir agora.'));
}

export function mostrarCaixinha(ctx: ContextoDoPrivado, e: Evento, dia: string, premio: Premio): void {
  mostrarPremio(ctx, `Caixinha de ${diaMes(dia)}`, `Caixinha de ${diaMes(dia)} do ${e.nome}`, premio);
}

/** A janela do prêmio ganho (caixinha ou degrau da trilha): o desenho grande e o que fazer com ele. */
export function mostrarPremio(ctx: ContextoDoPrivado, selo: string, rotulo: string, premio: Premio): void {
  const c = premio.cosmetico === undefined ? undefined : COSMETICO_POR_ID.get(premio.cosmetico);
  const visual = artePremio(premio, ctx.eu(), true);
  const titulo = nomeDoPremio(premio);
  const extras = [c !== undefined && (premio.moedas ?? 0) > 0 ? `+ ${premio.moedas} Loft Coins` : '', (premio.flocos ?? 0) > 0 ? `+ ${premio.flocos} flocos` : ''].filter(Boolean).join(' · ');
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
  const texto = c !== undefined ? `Já está nos seus itens.${extras === '' ? '' : ` ${extras}`}` : premio.insignia !== undefined ? 'Já está nas suas insígnias.' : extras === '' ? 'Já está na sua conta.' : `Já está na sua conta. ${extras}`;
  const conteudo = el('div', { style: 'position:relative;display:grid;place-items:center;width:100%;height:100%' }, [
    el('div', { class: 'in-raios', 'aria-hidden': 'true' }),
    el('div', { class: 'in-abrindo' }, [
      el('span', { class: 'in-selo', style: 'padding:6px 14px;font-size:13px' }, [peca('caixaAberta', 18), ` ${selo}`]),
      el('div', { class: 'in-abrindo__premio' }, [visual]),
      el('h2', { class: 'in__px' }, [titulo.toUpperCase()]),
      c !== undefined ? raridade(c) : false,
      el('p', { style: 'margin:0;font:600 15px var(--font-sans);color:var(--text-secondary)' }, [texto]),
      el('div', { class: 'in-caixa__acoes' }, acoes),
    ]),
  ]);
  fechar = abrirJanela(conteudo, { rotulo, classe: 'in-modal--caixinha' });
}

/* ------------------------------- a trilha ------------------------------- */

/* -------------------------- as missões do evento -------------------------- */

/**
 * As missões do evento (são mais de 100, liberando umas 7 por dia): as
 * liberadas que faltam (as mais perto de completar primeiro), um "ver mais",
 * quantas já foram e quantas liberam amanhã. Antes do evento: as do 1º dia,
 * trancadas.
 */
export function listaDeMissoesDoEvento(ev: Evento, meu: MeuEvento, noAr: boolean, mostrar = 6): HTMLElement {
  const liberadas = noAr ? ev.missoes.filter((m) => missaoLiberadaNoApp(m, ev)) : ev.missoes.filter((m) => m.libera === ev.inicio);
  const faltam = liberadas
    .filter((m) => !meu.pegas.has(m.id))
    .sort((a, b) => contadorDoEvento(meu, b.conta) / b.alvo - contadorDoEvento(meu, a.conta) / a.alvo);
  const feitas = ev.missoes.filter((m) => meu.pegas.has(m.id)).length;
  const hoje = hojeNoEvento(ev);
  const amanha = new Date(Date.parse(`${hoje}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const deAmanha = noAr ? ev.missoes.filter((m) => m.libera === amanha).length : 0;
  const linha = (m: (typeof ev.missoes)[number]): HTMLElement => {
    const feito = Math.min(m.alvo, contadorDoEvento(meu, m.conta));
    const texto = !noAr ? `libera em ${diaMes(ev.inicio)}` : m.unidade === 'min' ? `${feito} de ${m.alvo} min` : `${numero(feito)} de ${numero(m.alvo)}${m.conta === 'recordes.salto' ? ' m' : ''}`;
    const premio = (m.premio.flocos ?? 0) > 0 ? [peca('floco', 13), ` ${m.premio.flocos}`] : [];
    const moedas = (m.premio.moedas ?? 0) > 0 ? [` +${m.premio.moedas}`, moeda()] : [];
    return el('div', { class: `in-m${noAr ? '' : ' in-m--trancada'}${m.libera === hoje && noAr ? ' in-m--nova' : ''}`, 'data-missao': m.id }, [
      el('span', { class: 'in-m__ic', 'aria-hidden': 'true' }, [m.icone]),
      el('div', {}, [el('b', {}, [m.nome, m.libera === hoje && noAr ? el('span', { class: 'in-tag in-tag--natal' }, ['nova']) : false]), barra((feito / m.alvo) * 100, 'natal'), el('small', {}, [texto])]),
      el('span', { class: 'in-m__pr' }, [...premio, ...moedas]),
    ]);
  };
  const lista = el('div', { class: 'in-mis' }, faltam.slice(0, mostrar).map(linha));
  const rodape: HTMLElement[] = [];
  if (faltam.length > mostrar) {
    const mais = el('button', { class: 'in-card__link', type: 'button' }, [`Ver mais ${faltam.length - mostrar}`]);
    mais.addEventListener('click', () => {
      lista.replaceChildren(...faltam.map(linha));
      mais.remove();
    });
    rodape.push(mais);
  }
  const info = [
    noAr ? `${feitas} de ${ev.missoes.length} feitas` : `${ev.missoes.length} missões no evento`,
    deAmanha > 0 ? `amanhã liberam mais ${deAmanha}` : '',
  ].filter(Boolean).join(' · ');
  return el('div', { class: 'in-mis-evento' }, [
    faltam.length === 0 && noAr ? el('p', { class: 'in-vazio' }, ['Todas as de hoje foram feitas! Volte amanhã para as novas.']) : lista,
    el('div', { class: 'in-mis-evento__rodape' }, [el('small', {}, [info]), ...rodape]),
  ]);
}

/* -------------------------------- a tela -------------------------------- */

export function renderEventos(ctx: ContextoDoPrivado): TelaMontada {
  const rolar = el('div', { class: 'in__rolar' });
  const element = el('section', { class: 'in in--eventos', 'aria-label': 'Eventos' }, [rolar]);
  const capa = cenaDoNatal();
  const fotoPega = imagemDaCena('', cenaPega, 'object-position:50% 96%');
  const fotoCorrida = imagemDaCena('', cenaCorrida, 'object-position:50% 100%');
  const fotoSalto = imagemDaCena('', cenaSalto, 'object-position:30% 82%');
  let relogio: number | undefined;

  // O evento pode mudar com a tela aberta (o criador lançou; no teste, trocou o dia): `desenhar` lê de novo.
  let noAr = eventoNoAr();
  let e = noAr ?? eventoChegando();
  let jaConferido: string | null = null;
  function chegouNoEvento(): void {
    const ev = noAr;
    if (ev === null || jaConferido === ev.id) return;
    jaConferido = ev.id;
    verEvento();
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
          el('p', {}, esperandoLancar(ev) ? ['Está quase! Dá uma olhada no que vem por aí: três mini-jogos, caixinhas todo dia e prêmios com o ano marcado.'] : ['Falta ', quando, '. Dá uma olhada no que vem por aí: três mini-jogos, caixinhas todo dia e prêmios com o ano marcado.']),
        ]),
      );
    }
    return el('div', { class: 'in-cabeca' }, [capa, el('div', { class: 'in-cabeca__veu' }), txt]);
  }

  /** Resgata o degrau `i`: o carteiro dá o prêmio e a janela mostra. */
  function resgatar(ev: Evento, i: number, botaoDoDegrau: HTMLButtonElement): void {
    botaoDoDegrau.disabled = true;
    const d = ev.trilha[i]!;
    void resgatarDegrau(i)
      .then((premio) => {
        efeito('moeda');
        mostrarPremio(ctx, `Trilha · ${d.flocos} flocos`, `Prêmio da trilha: ${d.nome}`, premio);
        window.dispatchEvent(new Event('loft:privado-mudou'));
      })
      .catch((erro: unknown) => {
        botaoDoDegrau.disabled = false;
        showToast(erro instanceof Error ? erro.message : 'Não deu para pegar agora.');
      });
  }

  /** Resgata tudo o que já liberou, um por vez (se um falhar, os outros ficam para depois). */
  async function resgatarTudo(ev: Evento, meu: MeuEvento, b: HTMLButtonElement): Promise<void> {
    b.disabled = true;
    let pegos = 0;
    try {
      for (const [i, d] of ev.trilha.entries()) {
        if (meu.trilha.has(`t${i}`) || meu.flocos < d.flocos) continue;
        await resgatarDegrau(i);
        pegos++;
      }
      efeito('moeda');
      showToast(`Pronto: ${pegos} prêmios da trilha são seus!`);
    } catch (erro) {
      b.disabled = false;
      showToast(erro instanceof Error ? erro.message : 'Não deu para pegar agora.');
    }
    window.dispatchEvent(new Event('loft:privado-mudou'));
  }

  /** Um degrau: o desenho do prêmio; trancado (faltam flocos), liberado (botão Resgatar) ou pego. */
  function degrau(ev: Evento, meu: MeuEvento, i: number, largo: boolean): HTMLElement {
    const d = ev.trilha[i]!;
    const pego = meu.trilha.has(`t${i}`);
    const liberado = !pego && noAr !== null && meu.flocos >= d.flocos;
    const estado = pego ? 'is-pego' : liberado ? 'is-liberado' : 'is-trancado';
    let rodape: HTMLElement;
    if (liberado) {
      const b = botao([largo ? 'Resgatar' : 'Pegar'], largo ? 'in-btn--natal in-btn--peq' : 'in-btn--peq in-no__pegar', () => resgatar(ev, i, b), `Resgatar ${d.nome}`);
      rodape = b;
    } else if (pego) rodape = el('small', { class: 'in-no__pego' }, ['PEGO']);
    else rodape = el('small', {}, [peca('floco', 11), ` ${d.flocos}`]);
    return el('div', { class: `${largo ? 'in-premio' : 'in-no'} ${estado}`, 'data-degrau': String(i), title: `${d.nome} · ${d.tipo}` }, [
      el('span', { class: largo ? 'in-premio__ic' : 'in-no__bola' }, [artePremio(d.premio, ctx.eu())]),
      el('b', {}, [d.nome]),
      largo ? el('span', { class: 'in-premio__tipo' }, [d.tipo]) : false,
      rodape,
    ]);
  }

  function trilha(ev: Evento, meu: MeuEvento): HTMLElement {
    // A parte cheia segue os flocos (até o degrau que eles alcançam).
    const total = ev.trilha.length;
    const alcancados = ev.trilha.filter((d) => meu.flocos >= d.flocos).length;
    let cheio: number;
    if (alcancados === total) cheio = 1;
    else {
      const antes = alcancados === 0 ? 0 : ev.trilha[alcancados - 1]!.flocos;
      const depois = ev.trilha[alcancados]!.flocos;
      cheio = (alcancados - 1 + Math.max(0, Math.min(1, (meu.flocos - antes) / (depois - antes)))) / (total - 1);
    }
    const nos = ev.trilha.map((_, i) => degrau(ev, meu, i, false));
    const paraPegar = ev.trilha.filter((d, i) => !meu.trilha.has(`t${i}`) && meu.flocos >= d.flocos).length;
    const tudo: HTMLButtonElement = botao([`Resgatar tudo (${paraPegar})`], 'in-btn--natal in-btn--peq in-tudo', () => void resgatarTudo(ev, meu, tudo));
    return card(
      [peca('floco', 16), ' Trilha de prêmios', paraPegar > 1 && noAr !== null ? tudo : false, linkDoCard('Ver todos os prêmios', () => abrirTrilhaInteira(ev, meu))],
      [el('div', { class: 'in-trilha' }, [el('span', { class: 'in-trilha__cheia', style: `width:${Math.max(0, Math.min(90, cheio * 90))}%` }), ...nos])],
    );
  }

  /** A janela com todos os prêmios da trilha (com Resgatar também). */
  function abrirTrilhaInteira(ev: Evento, meu: MeuEvento): void {
    let fechar = (): void => undefined;
    const conteudo = el('div', { class: 'in-caixa in-caixa--larga' }, [
      el('div', { style: 'display:flex;align-items:center;flex-wrap:wrap;gap:10px' }, [
        el('h2', {}, [`Prêmios do ${ev.nome} ${ev.ano}`]),
        el('span', { class: 'in-saldo', style: 'margin-left:auto' }, [peca('floco', 14), ` ${meu.flocos} flocos`]),
      ]),
      el('p', {}, [`Junte flocos para liberar cada prêmio e clique em Resgatar para pegar. Os prêmios do evento ficam com o ano marcado e não voltam depois de ${diaMes(ev.fim)}.`]),
      el('div', { class: 'in-tabtrilha' }, ev.trilha.map((_, i) => degrau(ev, meu, i, true))),
      card([peca('floco', 14), ' Como ganhar flocos'], [
        el('p', { style: 'text-align:left' }, [
          `Caixinha do dia: 30 (a do Natal, 60) · missão do evento: 40 a 150 · cada partida: até 20 (pelos pontos) · recorde novo: +10 · máximo de ${ev.tetoFlocosDosJogos} por dia nos jogos`,
        ]),
      ]),
      el('div', { class: 'in-caixa__acoes' }, [botao(['Fechar'], 'in-btn--sec', () => fechar())]),
    ]);
    fechar = abrirJanela(conteudo, { rotulo: 'Prêmios do evento' });
    // Resgatou de dentro da janela: fecha (a tela por trás se redesenha com o prêmio pego).
    conteudo.addEventListener('click', (ev2) => {
      if ((ev2.target as HTMLElement).closest('.in-premio .in-btn--natal') !== null) window.setTimeout(() => fechar(), 0);
    });
  }

  function jogos(ev: Evento, meu: MeuEvento): HTMLElement {
    const cartao = (id: 'pega' | 'corrida' | 'salto', foto: HTMLElement, titulo: string): HTMLElement => {
      const j = ev.jogos.find((x) => x.id === id)!;
      const acao =
        noAr !== null
          ? botao(['Jogar'], 'in-btn--natal', () => void jogar(ctx, ev, id), `Jogar ${j.nome}`)
          : (() => {
              const b = botao([`Libera em ${diaMes(ev.inicio)}`], 'in-btn--sec', () => undefined);
              b.disabled = true;
              return b;
            })();
      return el('div', { class: 'in-jogo', 'data-jogo': id }, [
        el('div', { class: 'in-jogo__img' }, [foto, ...(id !== 'pega' ? [el('span', { class: 'in-selo', style: 'position:absolute;left:12px;top:12px' }, ['Novo'])] : [])]),
        el('div', { class: 'in-jogo__info' }, [el('div', { class: 'in-jogo__topo' }, [el('h4', { class: 'in__px' }, [titulo]), acao]), el('p', {}, [j.desc]), noAr !== null ? placar(ctx, id, meu.recordes[id], 3, meu.recordes.presentes[id] ?? 0, false) : false]),
      ]);
    };
    return el('div', { class: 'in-jogos' }, [cartao('pega', fotoPega, 'PEGA-PRESENTE'), cartao('corrida', fotoCorrida, 'CORRIDA DO TRENÓ'), cartao('salto', fotoSalto, 'RUMO À VILA')]);
  }

  function caixinhas(ev: Evento, meu: MeuEvento): HTMLElement {
    const hoje = hojeNoEvento(ev);
    const todas = caixasDo(ev);
    const itens = todas.map(({ dia, premio }, i) => {
      const grande = i === todas.length - 1;
      const aberta = meu.caixas.has(chaveDaCaixa(dia));
      const chegou = noAr !== null && dia <= hoje;
      const estado = aberta ? 'in-cx--aberta' : chegou ? (dia === hoje ? 'in-cx--hoje' : 'in-cx--atrasada') : 'in-cx--fechada';
      const nome = nomeDoPremio(premio);
      const filhos: Array<HTMLElement | false> = [
        // O que tem dentro, sempre à mostra (a dica é o próprio prêmio).
        el('span', { class: 'in-cx__dentro', 'aria-hidden': 'true' }, [artePremio(premio, ctx.eu())]),
        peca(aberta ? 'caixaAberta' : 'caixaFechada', grande ? 56 : 44),
        el('b', { class: 'in-cx__dia' }, [grande ? `${diaMes(dia)} · A GRANDE` : diaMes(dia)]),
        el('small', { class: 'in-cx__nome' }, [nome]),
        !aberta && chegou ? el('span', { class: 'in-cx__abrir' }, [dia === hoje ? 'ABRIR' : 'ABRIR AGORA']) : aberta ? el('span', { class: 'in-cx__pego' }, ['ABERTA']) : false,
      ];
      const classe = `in-cx ${estado}${grande ? ' in-cx--grande' : ''}`;
      if (!aberta && chegou) {
        const b = el('button', { class: classe, type: 'button', 'aria-label': `Abrir a caixinha de ${diaMes(dia)}: ${nome}` }, filhos);
        b.addEventListener('click', () => abrirCaixinhaDoDia(ctx, ev, dia));
        return b;
      }
      return el('div', { class: classe, 'aria-label': `Caixinha de ${diaMes(dia)}: ${nome}${aberta ? ' (aberta)' : ''}` }, filhos);
    });
    return card([peca('caixaFechada', 16), ' Caixinhas', el('span', { class: 'in-card__nota' }, [noAr === null ? `a primeira em ${diaMes(ev.inicio)}` : 'uma por dia até o Natal · perdeu um dia? dá pra abrir depois'])], [el('div', { class: 'in-cal' }, itens)]);
  }

  function missoes(ev: Evento, meu: MeuEvento): HTMLElement {
    return card(['🎯 Missões do evento'], [listaDeMissoesDoEvento(ev, meu, noAr !== null)]);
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
      texto = `Hoje: ${nomeDoPremio(ev.caixas[hoje]!)}`;
      sub = faltam === 0 ? 'é a grande, a do Natal!' : `faltam ${faltam} até o Natal`;
      acao = botao(['Abrir'], 'in-btn--natal in-btn--peq', () => abrirCaixinhaDoDia(ctx, ev, hoje));
    } else if (atrasadas.length > 0) {
      texto = `${atrasadas.length} ${atrasadas.length === 1 ? 'caixinha ficou' : 'caixinhas ficaram'} pra trás`;
      sub = 'dá pra abrir agora';
      acao = botao(['Abrir'], 'in-btn--natal in-btn--peq', () => abrirCaixinhaDoDia(ctx, ev, atrasadas[0]!.dia));
    } else {
      texto = deHoje ? 'A de hoje já foi aberta' : 'As caixinhas acabaram';
      sub = deHoje ? 'volte amanhã pra próxima' : 'todas abertas';
    }
    return card([peca('caixaFechada', 16), ' Caixinha de hoje'], [
      el('div', { style: 'display:flex;gap:10px;align-items:center' }, [
        el('div', { class: 'in-cx-hoje', 'aria-hidden': 'true' }, [
          deHoje ? el('span', { class: 'in-cx__dentro' }, [artePremio(ev.caixas[hoje]!, ctx.eu())]) : false,
          peca(aberta ? 'caixaAberta' : 'caixaFechada', 44),
        ]),
        el('div', { style: 'flex:1;min-width:0;font:700 14px var(--font-sans)' }, [texto, el('br'), el('small', { style: 'color:var(--text-muted);font-weight:600' }, [sub])]),
        acao,
      ]),
    ]);
  }

  function jogosCelular(ev: Evento, meu: MeuEvento): HTMLElement {
    const recordes = recordesJaLidos() ?? new Map();
    type Jogo = 'pega' | 'corrida' | 'salto';
    const posicao = (jogo: Jogo): string => {
      const mine = meu.recordes[jogo];
      if (mine === 0) return '—';
      const meusPresentes = meu.recordes.presentes[jogo] ?? 0;
      // Na Vila (metros), empate desempata pelos presentes.
      const naFrente = (r: Recordes): boolean => r[jogo] > mine || (jogo === 'salto' && r[jogo] === mine && (r.presentes[jogo] ?? 0) > meusPresentes);
      return `${[...recordes.entries()].filter(([u, r]) => u !== ctx.uid && naFrente(r)).length + 1}º`;
    };
    const nomes: Record<Jogo, string> = { pega: 'Pega-presente', corrida: 'Corrida do Trenó', salto: 'Rumo à Vila' };
    // O ícone em cima e o nome embaixo (os três cabem lado a lado).
    const b = (id: Jogo, cena: string, nome: string): HTMLButtonElement => {
      const x = botao([imagemDaCena('in-minijogo__img', cena), el('span', {}, [nome])], 'in-minijogo', () => void jogar(ctx, ev, id), `Jogar ${nomes[id]}`);
      x.disabled = noAr === null;
      x.dataset['jogo'] = id;
      return x;
    };
    return card(['🎮 Mini-jogos'], [
      el('div', { class: 'in-minijogos' }, [b('pega', cenaPega, 'Pega-presente'), b('corrida', cenaCorrida, 'Corrida'), b('salto', cenaSalto, 'Rumo à Vila')]),
      el('p', { style: 'margin:8px 0 0;font:600 12px var(--font-sans);color:var(--text-muted)' }, [
        noAr === null
          ? `Liberam em ${diaMes(ev.inicio)}`
          : meu.recordes.pega + meu.recordes.corrida + meu.recordes.salto === 0
            ? 'Jogue pra entrar no placar dos amigos.'
            : (['pega', 'corrida', 'salto'] as const)
                .filter((j) => meu.recordes[j] > 0)
                .map((j) => `${{ pega: 'Pega', corrida: 'Corrida', salto: 'Vila' }[j]}: ${pontosDoJogo(j, meu.recordes[j])} (${posicao(j)} dos amigos)`)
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
        card(['🎉 Nenhum evento agora'], [el('p', { class: 'in-vazio' }, ['Os eventos do Loft aparecem aqui quando chegam (o Natal no Loft foi de 15 a 30/12). Fica de olho no Início!'])]),
      );
      return;
    }
    const meu = dadosDoPrivado.meuEvento();
    if (chips !== null) {
      // Celular (a maquete): cabeçalho curto, trilha, a caixinha de hoje e os dois jogos em botões.
      rolar.replaceChildren(chips, cabecaCelular(e, meu), caixinhaDeHoje(e, meu), jogosCelular(e, meu), trilha(e, meu), missoes(e, meu), caixinhas(e, meu));
      rolar.scrollTop = topo;
      return;
    }
    rolar.replaceChildren(
      cabeca(e, meu),
      // 0.20: uma coisa por faixa, na largura toda (era tudo espremido em duas colunas).
      el('div', { class: 'in-faixas' }, [jogos(e, meu), caixinhas(e, meu), trilha(e, meu), missoes(e, meu)]),
    );
    rolar.scrollTop = topo;
  }

  desenhar();
  // 0.20: só refaz a tela quando algo que ela mostra mudou (qualquer aviso do Privado refazia tudo).
  const retrato = (): string =>
    JSON.stringify([eventoNoAr()?.id, eventoChegando()?.id, hojeNoEvento(e ?? EVENTOS[0]!), dadosDoPrivado.meuEvento(), recordesJaLidos(), ctx.eu(), ctx.chips()?.innerHTML], (_, v: unknown) => (v instanceof Set ? [...v] : v instanceof Map ? [...v] : v));
  let ultimo = retrato();
  const parar = aoMudarPrivado(() => {
    const agora = retrato();
    if (agora === ultimo) return;
    ultimo = agora;
    desenhar();
  });
  return {
    element,
    atualizar: desenhar,
    parar: () => {
      parar();
      window.clearInterval(relogio);
    },
  };
}

