import { avatarEl, el } from '../../lib/dom';
import { USING_EMULATOR } from '../../lib/firebase';
import { baseDoJogo, ehSemFim, JOGOS_EM_METROS, METROS_DA_VILA, PARA_ZERAR, SEM_FIM_DO_JOGO } from '../../lib/eventos';
import type { Evento, JogoDoEvento, Recordes } from '../../lib/eventos';
import { comecarPartida, mandarPartida } from '../../lib/eventos-app';
import type { ResultadoDaPartida } from '../../lib/eventos-app';
import { comecarMusica, efeito, mudarPreferencia, pararMusica, preferenciasDoSom, prepararSons } from '../natal/som';
import { botao, moeda, numero } from './comum';
import { peca } from './eventos';
import type { ContextoDoPrivado } from './contexto';
import { dadosDoPrivado, recordesDosAmigos, recordesJaLidos } from './dados';

/**
 * 0.19.5 JOGAR (os três mini-jogos do Natal no Loft).
 *
 *   - PC: o Pega-presente e o Rumo à Vila no meio, com as regras à esquerda e
 *     o placar à direita; a Corrida grandona, com a linha das teclas embaixo.
 *     Esc sai.
 *   - Celular: o jogo em tela cheia, ✕ no alto (no meio) e as duas setas
 *     grandes embaixo, uma para cada polegar (segurar = andar). No Rumo à
 *     Vila, o jogo deitado em cima, o placar no meio e o botão PULAR embaixo
 *     (com o celular deitado, o jogo ocupa a tela toda e tocar nele pula).
 *
 * A partida começa no carteiro (a hora fica marcada) e o resultado vai para
 * ele no fim: é ele que confere, guarda o recorde e dá os flocos e as moedas.
 */

const MARCOS = [10, 25, 50, 100, 200, 500];

function celular(): boolean {
  return matchMedia('(max-width: 720px)').matches;
}

/** Celular deitado (tela baixa, dedo): no Rumo à Vila o jogo ocupa a tela toda. */
function deitado(): boolean {
  return matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 520px)').matches;
}

/** Os pontos de um jogo como texto ("3.214 m" no Rumo à Vila; com os presentes, "5.000 m · 288 🎁"). */
export function pontosDoJogo(jogo: JogoDoEvento, pts: number, presentes?: number): string {
  if (!JOGOS_EM_METROS.includes(jogo)) return String(pts);
  return presentes === undefined ? `${numero(pts)} m` : `${numero(pts)} m · ${presentes} 🎁`;
}

/** O placar dos amigos (eu no meio, destacado). `presentesMeus`: os presentes do meu recorde (Rumo à Vila). */
export function placar(ctx: ContextoDoPrivado, jogo: JogoDoEvento, meu: number, quantos = 3, presentesMeus = 0, comPresentes = true): HTMLElement {
  const recordes: Map<string, Recordes> = recordesJaLidos() ?? new Map();
  const emMetros = JOGOS_EM_METROS.includes(jogo);
  const linhas = [...recordes.entries()]
    .filter(([u, r]) => u !== ctx.uid && r[jogo] > 0)
    .map(([u, r]) => ({ uid: u, pts: r[jogo], p: r.presentes[jogo] ?? 0, eu: false }));
  if (meu > 0) linhas.push({ uid: ctx.uid, pts: meu, p: presentesMeus, eu: true });
  // Nos metros, empate (todo mundo que chega na Vila faz 5.000) desempata pelos presentes.
  linhas.sort((a, b) => b.pts - a.pts || (emMetros ? b.p - a.p : 0));
  if (linhas.length === 0) return el('p', { class: 'in-vazio' }, ['Ninguém jogou ainda. Seja o primeiro!']);
  // Os primeiros; se eu estou mais para baixo, apareço no último lugar da lista.
  const minha = linhas.findIndex((l) => l.eu);
  const lista = minha >= quantos ? [...linhas.slice(0, quantos - 1), linhas[minha]!] : linhas.slice(0, quantos);
  return el(
    'div',
    { class: 'in-rank' },
    lista.map((l) => {
      const p = l.eu ? ctx.eu() : ctx.perfil(l.uid);
      const nome = l.eu ? 'Você' : (p?.displayName ?? 'Amigo');
      return el('div', { class: `in-rank__lin${l.eu ? ' is-eu' : ''}` }, [
        el('span', { class: 'in-rank__pos' }, [String(linhas.indexOf(l) + 1)]),
        avatarEl(p?.initials ?? '?', 'xs', '', p?.photo, l.uid),
        el('span', { class: 'in-rank__nome' }, [nome]),
        el('span', { class: 'in-rank__pts' }, [pontosDoJogo(jogo, l.pts, emMetros && comPresentes ? l.p : undefined)]),
      ]);
    }),
  );
}

function teclas(...t: string[]): HTMLElement[] {
  return t.map((x) => el('span', { class: 'in-tecla' }, [x]));
}

const NOMES: Record<JogoDoEvento, string> = { pega: 'Pega-presente', corrida: 'Corrida do Trenó', salto: 'Rumo à Vila', semfim: 'Rumo à Vila: sem fim', pegasemfim: 'Pega-presente: sem fim', corridasemfim: 'Corrida do Trenó: sem fim' };

/** Chegou na Vila (o recorde do Rumo à Vila é 5.000): trenó dourado nos 3 jogos e o modo sem fim. */
function chegouNaVila(): boolean {
  return dadosDoPrivado.meuEvento().recordes.salto >= METROS_DA_VILA;
}

export async function jogar(ctx: ContextoDoPrivado, e: Evento, jogo: JogoDoEvento): Promise<void> {
  document.querySelector('.in-jogar')?.remove();
  await document.fonts.load('8px Silkscreen').catch(() => undefined);
  void recordesDosAmigos(ctx.amigos(), e);
  const noCelular = celular();
  // O Rumo à Vila (normal ou sem fim) tem a tela própria: pular em vez das setas.
  const salto = jogo === 'salto' || jogo === 'semfim';
  const base = baseDoJogo(jogo);
  /** Já zerou este jogo (o sem fim dele está liberado)? */
  const zerou = (): boolean => dadosDoPrivado.meuEvento().recordes[base] >= PARA_ZERAR[base];
  /** O botão que troca entre o modo normal e o sem fim deste jogo. */
  const nomeDaTroca = (): string => (ehSemFim(jogo) ? (salto ? '🏔️ Caminho da Vila' : '◀ Modo normal') : '∞ Modo sem fim');
  const irPraOutroModo = (): void => {
    fecharTudo();
    void jogar(ctx, e, ehSemFim(jogo) ? base : SEM_FIM_DO_JOGO[base]);
  };

  const raiz = el('div', { class: `in-jogar in-jogar--${salto ? 'salto' : baseDoJogo(jogo)}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': NOMES[jogo], tabindex: -1 });
  const palco = el('div', { class: 'in-jogar__palco' });
  const fechar = el('button', { class: 'in-jogar__fechar', type: 'button', 'aria-label': 'Sair do jogo' }, ['✕']);
  const setaEsq = el('button', { class: 'in-seta', type: 'button', 'aria-label': 'Esquerda' }, ['◀']);
  const setaDir = el('button', { class: 'in-seta', type: 'button', 'aria-label': 'Direita' }, ['▶']);
  const setas = el('div', { class: 'in-jogar__setas' }, [setaEsq, setaDir]);
  // Música e efeitos: liga/desliga (fica guardado neste aparelho).
  const chaveDeSom = (qual: 'musica' | 'efeitos', nome: string): HTMLButtonElement => {
    const b = el('button', { class: 'in-som', type: 'button' }, [nome]) as HTMLButtonElement;
    const mostrar = (): void => {
      const ligado = preferenciasDoSom()[qual];
      b.classList.toggle('is-off', !ligado);
      b.setAttribute('aria-pressed', String(ligado));
      b.title = `${nome}: ${ligado ? 'ligada' : 'desligada'}`;
    };
    b.addEventListener('click', () => {
      mudarPreferencia(qual, !preferenciasDoSom()[qual]);
      mostrar();
    });
    mostrar();
    return b;
  };
  const sons = el('div', { class: 'in-jogar__sons' }, [chaveDeSom('musica', 'Música'), chaveDeSom('efeitos', 'Efeitos')]);

  let rodando = true;
  let quadro = 0;
  let ultimo = performance.now();
  let partida: Promise<string | null> = comecarPartida(jogo);

  /* ---------------------------- montar o jogo ---------------------------- */
  type Motor = { canvas: HTMLCanvasElement; passo(dt: number): void; desenhar(): void };
  let motor: Motor;
  let esquerda: (apertou: boolean) => void = () => undefined;
  let direita: (apertou: boolean) => void = () => undefined;
  let pular: (apertou: boolean) => void = () => undefined;
  let tamanho: (() => void) | undefined;

  const recorde = (): number => dadosDoPrivado.meuEvento().recordes[jogo];
  // O fim da partida: por cima do jogo; no Rumo à Vila do celular (o jogo é só uma faixa), por cima da tela toda.
  const lugarDoFim = (): HTMLElement => (salto && noCelular ? raiz : palco);

  async function novoJogo(): Promise<void> {
    raiz.querySelector('.in-fim-veu')?.remove();
    if (salto) {
      const { RumoAVila, LARGURA, ALTURA } = await import('../natal/jogo-salto');
      const j = new RumoAVila((f) => void acabou(f.metros, f.segundos, f.chegou ? 'você chegou na Vila do Papai Noel!' : 'acabaram os gorros', 0, f.chegou ? 'CHEGOU NA VILA!' : 'FIM DE JOGO', f.presentes, f.chegou, f.bonus), { semFim: jogo === 'semfim' });
      j.som = efeito;
      j.dourado = chegouNaVila();
      motor = j;
      pular = (a) => {
        if (a) j.apertar();
        else j.soltar();
      };
      tamanho = () => {
        // Celular deitado: o jogo ocupa a tela toda (tocar nele pula).
        raiz.classList.toggle('is-deitado', deitado());
        if (noCelular || deitado()) {
          palco.style.width = '';
          palco.style.height = '';
          return;
        }
        const k = Math.max(1, Math.min((innerHeight - 60) / ALTURA, (innerWidth - 700) / LARGURA));
        const inteiro = k >= 2 ? Math.floor(k) : k;
        palco.style.width = `${Math.round(LARGURA * inteiro)}px`;
        palco.style.height = `${Math.round(ALTURA * inteiro)}px`;
      };
    } else if (base === 'pega') {
      const { PegaPresente, LARGURA, ALTURA } = await import('../natal/jogo-pega-presente');
      const j = new PegaPresente(
        (f) =>
          void (f.motivo === 'zerou'
            ? acabou(f.pegos, f.segundos, 'você pegou 200 presentes numa partida!', f.nivel + 1, 'ZEROU!')
            : acabou(f.pegos, f.segundos, f.motivo === 'carvao' ? 'uma pedra de carvão bateu no trenó' : 'um presente caiu no chão', f.nivel + 1)),
        Date.now(),
        { semFim: jogo === 'pegasemfim' },
      );
      j.som = efeito;
      j.dourado = chegouNaVila();
      motor = j;
      esquerda = (a) => {
        j.esquerda = a;
      };
      direita = (a) => {
        j.direita = a;
      };
      tamanho = () => {
        if (noCelular) {
          palco.style.width = '';
          palco.style.height = '';
          return;
        }
        const k = Math.max(1, Math.min((innerHeight - 60) / ALTURA, (innerWidth - 700) / LARGURA));
        const inteiro = k >= 2 ? Math.floor(k) : k;
        palco.style.width = `${Math.round(LARGURA * inteiro)}px`;
        palco.style.height = `${Math.round(ALTURA * inteiro)}px`;
      };
    } else {
      const { CorridaDoTreno } = await import('../natal/jogo-corrida');
      const fim = (f: { recorde: number; segundos: number; completou: boolean }): void =>
        void acabou(f.recorde, f.segundos, f.completou ? 'você chegou a 500 na sacola!' : 'bateu com a sacola vazia', 0, f.completou ? 'CORRIDA COMPLETA!' : 'FIM DE JOGO');
      const modo = { semFim: jogo === 'corridasemfim' };
      const j = noCelular ? new CorridaDoTreno(180, 300, fim, Date.now(), modo) : new CorridaDoTreno(320, 180, fim, Date.now(), modo);
      j.som = efeito;
      j.dourado = chegouNaVila();
      motor = j;
      esquerda = (a) => {
        if (a) j.virar(-1);
      };
      direita = (a) => {
        if (a) j.virar(1);
      };
      tamanho = () => {
        if (noCelular) {
          palco.style.width = '';
          palco.style.height = '';
          return;
        }
        // Ampliação inteira (3×, 4×...): todo pixel do jogo vira um quadrado do mesmo tamanho.
        const k = Math.max(1, Math.min((innerHeight - 140) / 180, (innerWidth - 80) / 320));
        const inteiro = k >= 2 ? Math.floor(k) : k;
        palco.style.width = `${Math.round(320 * inteiro)}px`;
        palco.style.height = `${Math.round(180 * inteiro)}px`;
      };
    }
    motor.canvas.className = 'in-jogar__tela';
    // Só nos testes (emulador): o jogo à mão, para chegar ao fim ou aos 500 sem jogar.
    if (USING_EMULATOR) (window as unknown as { __loftJogo?: unknown }).__loftJogo = motor;
    palco.replaceChildren(motor.canvas);
    tamanho();
    ultimo = performance.now();
  }

  /* ------------------------------- o fim ------------------------------- */
  async function acabou(pontos: number, segundos: number, motivo: string, fase: number, titulo = 'FIM DE JOGO', presentes = 0, chegou = false, bonus = 0): Promise<void> {
    const antes = recorde();
    const jaZerado = zerou();
    const ganhos = el('div', { class: 'in-fim__ganhos' }, [el('span', {}, ['…'])]);
    const selo = el('div');
    const liberou = el('div');
    const rank = el('div', { style: 'width:100%;text-align:left' });
    const teto = el('small');
    // Nomes que dizem o que acontece ("de novo" e "sem fim" pareciam a mesma coisa).
    const novo = botao([jogo === 'salto' ? '▶ De novo até a Vila' : jogo === 'semfim' ? '▶ Sem fim de novo' : '▶ Jogar de novo'], 'in-btn--natal', () => {
      partida = comecarPartida(jogo);
      void novoJogo();
    });
    const sair = botao(['Sair'], 'in-btn--sec', fecharTudo);
    // Trocar entre o modo normal e o sem fim (só para quem já zerou o jogo).
    const trocaDeModo = el('div', { style: 'display:contents' });
    let liberado = jaZerado;
    const mostrarTroca = (): void => {
      if (!liberado) return;
      trocaDeModo.replaceChildren(botao([nomeDaTroca()], 'in-btn--sec', irPraOutroModo));
    };
    mostrarTroca();
    const caixa = el('div', { class: 'in-fim', role: 'alertdialog', 'aria-label': titulo }, [
      el('h2', { class: 'in__px' }, [titulo]),
      el('small', {}, [motivo]),
      el('div', { class: 'in-fim__num' }, [salto ? pontosDoJogo(jogo, pontos) : String(pontos)]),
      salto ? el('small', { class: 'in-fim__sub' }, [peca('presente', 16), ` ${presentes} ${presentes === 1 ? 'presente' : 'presentes'}${chegou ? ' entregues na fábrica' : ''}`]) : false,
      selo,
      liberou,
      ganhos,
      rank,
      teto,
      el('div', { class: 'in-fim__botoes' }, [novo, trocaDeModo, sair]),
    ]);
    lugarDoFim().append(el('div', { class: 'in-fim-veu' }, [caixa]));
    novo.focus({ preventScroll: true });
    efeito('fim');
    const id = await partida;
    let r: ResultadoDaPartida | null = null;
    let erro = '';
    if (id === null) erro = 'Sem internet: essa partida não contou.';
    else {
      try {
        r = await mandarPartida(jogo, id, pontos, segundos, false, presentes, bonus);
      } catch (x) {
        erro = x instanceof Error ? x.message : 'Não deu para guardar agora.';
      }
    }
    if (r === null) {
      ganhos.replaceChildren(el('span', {}, [erro]));
      return;
    }
    if (r.novo && (pontos > antes || salto)) {
      selo.replaceChildren(el('span', { class: 'in-fim__rec in__px' }, ['★ NOVO RECORDE ★']));
      efeito('recorde');
    }
    // Zerou o jogo pela primeira vez: o prêmio (500 Loft Coins da missão de zerar e o modo sem fim).
    if (!ehSemFim(jogo) && !jaZerado && r.recorde >= PARA_ZERAR[base]) {
      liberou.replaceChildren(
        el('div', { class: 'in-fim__liberou' }, [
          el('b', { class: 'in__px' }, ['PRÊMIO LIBERADO']),
          el('span', {}, [moeda(), ' 500 Loft Coins por zerar']),
          ...(salto ? [el('span', {}, ['🛷 Trenó dourado nos 3 jogos'])] : []),
          el('span', {}, [`∞ Modo sem fim do ${NOMES[base]}`]),
        ]),
      );
      liberado = true;
      mostrarTroca();
    }
    ganhos.replaceChildren(
      el('span', {}, [moeda(), `+${r.moedas}`]),
      el('span', {}, [peca('floco', 14), ` +${r.flocos}`]),
      ...(fase > 0 ? [el('span', {}, [`FASE ${fase}`])] : []),
    );
    await recordesDosAmigos(ctx.amigos(), e, true);
    rank.replaceChildren(placar(ctx, jogo, Math.max(r.recorde, pontos), 3, dadosDoPrivado.meuEvento().recordes.presentes[jogo] ?? presentes));
    // Só a melhor partida do dia de cada jogo paga: melhorou, ganha a diferença.
    teto.textContent = r.bonus > 0 && r.moedas === 0 ? `Sua melhor partida de hoje já pagou ${r.melhorHoje} Loft Coins — faça melhor pra ganhar a diferença` : `Só a melhor partida do dia paga · melhor de hoje: ${r.melhorHoje} Loft Coins`;
  }

  /* ------------------------------ controles ------------------------------ */
  const teclaDesce = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      fecharTudo();
      return;
    }
    const k = ev.key.toLowerCase();
    if (salto) {
      // Espaço, ▲ ou W pula (segurar = mais alto). Com o fim na tela, o espaço volta a ser dos botões.
      if ((k === ' ' || k === 'arrowup' || k === 'w') && raiz.querySelector('.in-fim-veu') === null) {
        ev.preventDefault();
        if (!ev.repeat) pular(true);
      }
      return;
    }
    if (k === 'a' || k === 'arrowleft') {
      ev.preventDefault();
      if (!ev.repeat) esquerda(true);
    } else if (k === 'd' || k === 'arrowright') {
      ev.preventDefault();
      if (!ev.repeat) direita(true);
    }
  };
  const teclaSobe = (ev: KeyboardEvent): void => {
    const k = ev.key.toLowerCase();
    if (salto) {
      if (k === ' ' || k === 'arrowup' || k === 'w') pular(false);
      return;
    }
    if (k === 'a' || k === 'arrowleft') esquerda(false);
    else if (k === 'd' || k === 'arrowright') direita(false);
  };
  const segurar = (b: HTMLElement, f: (a: boolean) => void): void => {
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      b.setPointerCapture(ev.pointerId);
      b.classList.add('is-apertada');
      f(true);
    });
    const soltar = (): void => {
      b.classList.remove('is-apertada');
      f(false);
    };
    b.addEventListener('pointerup', soltar);
    b.addEventListener('pointercancel', soltar);
    b.addEventListener('lostpointercapture', soltar);
    b.addEventListener('contextmenu', (ev) => ev.preventDefault());
  };
  segurar(setaEsq, (a) => esquerda(a));
  segurar(setaDir, (a) => direita(a));
  // Rumo à Vila: o botão PULAR (celular) e o clique/toque no próprio jogo.
  const botaoPular = el('button', { class: 'in-pular', type: 'button', 'aria-label': 'Pular' }, ['PULAR']);
  segurar(botaoPular, (a) => pular(a));
  if (salto) {
    palco.addEventListener('pointerdown', (ev) => {
      if ((ev.target as HTMLElement).closest('.in-fim-veu') !== null) return;
      ev.preventDefault();
      palco.setPointerCapture(ev.pointerId);
      pular(true);
    });
    const soltarPalco = (): void => pular(false);
    palco.addEventListener('pointerup', soltarPalco);
    palco.addEventListener('pointercancel', soltarPalco);
    palco.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }

  function fecharTudo(): void {
    rodando = false;
    pararMusica();
    cancelAnimationFrame(quadro);
    document.removeEventListener('keydown', teclaDesce, true);
    document.removeEventListener('keyup', teclaSobe, true);
    removeEventListener('resize', aoRedimensionar);
    raiz.remove();
  }
  const aoRedimensionar = (): void => tamanho?.();
  fechar.addEventListener('click', fecharTudo);

  /* -------------------------------- a tela -------------------------------- */
  const meu = recorde();
  if (salto) {
    const vila = chegouNaVila();
    const presentesMeus = dadosDoPrivado.meuEvento().recordes.presentes[jogo] ?? 0;
    const trocar = (): HTMLButtonElement =>
      botao([jogo === 'semfim' ? '🏔️ Voltar pro caminho da Vila' : '∞ Modo sem fim'], 'in-btn--sec in-trocar-modo', () => {
        fecharTudo();
        void jogar(ctx, e, jogo === 'semfim' ? 'salto' : 'semfim');
      });
    raiz.append(
      el('div', { class: 'in-lado' }, [
        el('h2', { class: 'in__px' }, [jogo === 'semfim' ? 'SEM FIM' : 'RUMO À VILA']),
        el('p', {}, [...teclas('Espaço'), ' ou ', ...teclas('▲'), ' (ou o clique) pra pular — ', el('b', {}, ['segure']), ' pra pular mais alto']),
        el('p', { class: 'in-regra' }, [peca('presente', 22), el('span', {}, ['Pegue os ', el('b', {}, ['presentes']), ' do caminho; os do alto pedem o pulo certo.'])]),
        el('p', { class: 'in-regra' }, [peca('carvao', 22), el('span', {}, ['Bateu num obstáculo, ', el('b', { style: 'color:#ff7a6e' }, ['perde um gorro']), '. São 3.'])]),
        el('div', { class: 'in-obstaculos' }, [
          el('span', {}, ['Carvão e bengala: toque']),
          el('span', {}, ['Bola rolando: na hora certa']),
          el('span', {}, ['Bonecos e cerca: segure um pouco']),
          el('span', {}, ['Pinheiro e casinha: segure até o fim']),
          el('span', {}, ['Lago: segure e pule cedo']),
          el('span', {}, ['Coruja e bola voando: fique no chão']),
        ]),
        jogo === 'semfim'
          ? el('p', {}, ['O caminho muda a cada partida e vai acelerando. Vale o recorde de metros.'])
          : el('p', { class: `in-premio-vila${vila ? ' is-ok' : ''}` }, [
              el('b', {}, [vila ? '✓ Você chegou na Vila' : 'Chegue na Vila (5.000 m)']),
              el('br'),
              vila ? 'Trenó dourado e modo sem fim liberados.' : 'Prêmio: trenó dourado nos 3 jogos e o modo sem fim.',
            ]),
        vila ? trocar() : false,
      ]),
      palco,
      el('div', { class: 'in-lado in-lado--extra' }, [
        el('section', { class: 'in-card' }, [el('h3', {}, ['🏆 Seu recorde']), el('b', { class: 'in__px', style: 'font-size:30px' }, [meu > 0 ? pontosDoJogo(jogo, meu) : '—']), meu > 0 ? el('small', { style: 'display:block;margin-top:4px' }, [`${presentesMeus} presentes`]) : false]),
        el('section', { class: 'in-card' }, [el('h3', {}, ['Placar dos amigos']), placar(ctx, jogo, meu, 4, presentesMeus)]),
        el('p', { style: 'font-size:13px' }, ['Esc pra sair · o recorde é conferido pelo Loft (distância impossível não vale)']),
      ]),
      // Celular: o título, o placar no meio e o botão grande de pular embaixo.
      el('div', { class: 'in-jogar__titulo' }, [jogo === 'semfim' ? '∞ Sem fim' : '🏔️ Rumo à Vila']),
      el('section', { class: 'in-jogar__placar' }, [el('h3', {}, [`Placar dos amigos · ${jogo === 'semfim' ? 'sem fim' : 'Rumo à Vila'}`]), placar(ctx, jogo, meu, 3, presentesMeus)]),
      el('div', { class: 'in-jogar__pular' }, [botaoPular, el('small', {}, ['segure = pula mais alto', el('br'), '(tocar no jogo também pula)']), vila ? trocar() : false]),
      fechar,
      sons,
    );
  } else if (base === 'pega') {
    const nivelAgora = MARCOS.findIndex((m) => meu < m);
    const ok = zerou();
    raiz.append(
      el('div', { class: 'in-lado' }, [
        el('h2', { class: 'in__px' }, [jogo === 'pegasemfim' ? 'SEM FIM' : 'PEGA-PRESENTE']),
        el('p', {}, [...teclas('A', 'D'), ' ou ', ...teclas('◀', '▶'), ' pra mexer o trenó']),
        el('p', { class: 'in-regra' }, [peca('presente', 22), el('span', {}, ['Pegue ', el('b', {}, ['todos os presentes']), ' que caem. Deixou um cair no chão: acabou.'])]),
        el('p', { class: 'in-regra' }, [peca('carvao', 22), el('span', {}, ['Desvie das ', el('b', { style: 'color:#ff7a6e' }, ['pedras de carvão']), ': bateu no trenó, explode.'])]),
        el('div', {}, [
          el('p', { style: 'margin-bottom:8px' }, [el('b', {}, ['Marcos']), ' — a cada um, tudo fica mais rápido']),
          el(
            'div',
            { class: 'in-marcos' },
            MARCOS.map((m, i) => el('span', { class: meu >= m ? 'is-ok' : i === nivelAgora ? 'is-agora' : '' }, [String(m)])),
          ),
        ]),
        jogo === 'pegasemfim'
          ? el('p', {}, ['Não para nos 200: cada fase mais rápida e com mais carvão. Vale o recorde do sem fim.'])
          : el('p', { class: `in-premio-vila${ok ? ' is-ok' : ''}` }, [
              el('b', {}, [ok ? '✓ Você zerou o Pega-presente' : 'Zere: 200 presentes numa partida']),
              el('br'),
              ok ? 'Modo sem fim liberado.' : 'Prêmio: 500 Loft Coins e o modo sem fim.',
            ]),
        ok ? botao([nomeDaTroca()], 'in-btn--sec in-trocar-modo', irPraOutroModo) : false,
      ]),
      palco,
      el('div', { class: 'in-lado in-lado--extra' }, [
        el('section', { class: 'in-card' }, [el('h3', {}, ['🏆 Seu recorde']), el('b', { class: 'in__px', style: 'font-size:34px' }, [String(meu)])]),
        el('section', { class: 'in-card' }, [el('h3', {}, ['Placar dos amigos']), placar(ctx, jogo, meu, 4)]),
        el('p', { style: 'font-size:13px' }, ['Esc pra sair · o recorde é conferido pelo Loft (pontuação impossível não vale)']),
      ]),
      fechar,
      sons,
      setas,
    );
  } else {
    raiz.append(
      palco,
      el('div', { class: 'in-jogar__barra' }, [
        el('b', { class: 'in__px', style: 'color:#fff1a2;font-size:20px' }, ['CORRIDA DO TRENÓ']),
        el('span', {}, [...teclas('A', 'D'), ' trocar de faixa']),
        el('span', { class: 'in-regra' }, [peca('presente', 16), 'sacola = vida · bateu, perde presentes (carvão < boneco < trenó; mais a cada fase)']),
        el('span', {}, [jogo === 'corridasemfim' ? 'sem fim: mais obstáculos e menos presentes a cada fase' : zerou() ? '✓ zerada (500 na sacola)' : 'zere: 500 na sacola (500 Loft Coins e o sem fim)']),
        zerou() ? botao([nomeDaTroca()], 'in-btn--sec in-trocar-modo', irPraOutroModo) : false,
        el('span', {}, ['Esc pra sair']),
      ]),
      fechar,
      sons,
      setas,
    );
  }

  document.body.append(raiz);
  // O teclado já vale enquanto o jogo carrega (um Esc logo de cara fecha).
  document.addEventListener('keydown', teclaDesce, true);
  document.addEventListener('keyup', teclaSobe, true);
  addEventListener('resize', aoRedimensionar);
  prepararSons();
  comecarMusica();
  await novoJogo();
  if (!rodando) return;
  raiz.focus({ preventScroll: true });

  const laco = (t: number): void => {
    if (!rodando) return;
    const dt = Math.min(0.05, (t - ultimo) / 1000);
    ultimo = t;
    motor.passo(dt);
    motor.desenhar();
    quadro = requestAnimationFrame(laco);
  };
  quadro = requestAnimationFrame(laco);
}
