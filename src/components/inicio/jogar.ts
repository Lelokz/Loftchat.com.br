import { avatarEl, el } from '../../lib/dom';
import { USING_EMULATOR } from '../../lib/firebase';
import type { Evento, JogoDoEvento } from '../../lib/eventos';
import { comecarPartida, mandarPartida } from '../../lib/eventos-app';
import type { ResultadoDaPartida } from '../../lib/eventos-app';
import { comecarMusica, efeito, mudarPreferencia, pararMusica, preferenciasDoSom, prepararSons } from '../natal/som';
import { botao, moeda } from './comum';
import { peca } from './eventos';
import type { ContextoDoPrivado } from './contexto';
import { dadosDoPrivado, recordesDosAmigos, recordesJaLidos } from './dados';

/**
 * 0.19.5 JOGAR (os dois mini-jogos do Natal no Loft).
 *
 *   - PC: o Pega-presente no meio, com as regras à esquerda e o placar à
 *     direita; a Corrida grandona, com a linha das teclas embaixo. Esc sai.
 *   - Celular: o jogo em tela cheia, ✕ no alto (no meio) e as duas setas
 *     grandes embaixo, uma para cada polegar (segurar = andar).
 *
 * A partida começa no carteiro (a hora fica marcada) e o resultado vai para
 * ele no fim: é ele que confere, guarda o recorde e dá os flocos e as moedas.
 */

const MARCOS = [10, 25, 50, 100, 200, 500];

function celular(): boolean {
  return matchMedia('(max-width: 720px)').matches;
}

/** O placar dos amigos (eu no meio, destacado). */
export function placar(ctx: ContextoDoPrivado, jogo: JogoDoEvento, meu: number, quantos = 3): HTMLElement {
  const recordes = recordesJaLidos() ?? new Map();
  const linhas = [...recordes.entries()]
    .filter(([u, r]) => u !== ctx.uid && r[jogo] > 0)
    .map(([u, r]) => ({ uid: u, pts: r[jogo] as number, eu: false }));
  if (meu > 0) linhas.push({ uid: ctx.uid, pts: meu, eu: true });
  linhas.sort((a, b) => b.pts - a.pts);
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
        el('span', { class: 'in-rank__pts' }, [String(l.pts)]),
      ]);
    }),
  );
}

function teclas(...t: string[]): HTMLElement[] {
  return t.map((x) => el('span', { class: 'in-tecla' }, [x]));
}

export async function jogar(ctx: ContextoDoPrivado, e: Evento, jogo: JogoDoEvento): Promise<void> {
  document.querySelector('.in-jogar')?.remove();
  await document.fonts.load('8px Silkscreen').catch(() => undefined);
  void recordesDosAmigos(ctx.amigos(), e);
  const noCelular = celular();

  const raiz = el('div', { class: `in-jogar in-jogar--${jogo}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': jogo === 'pega' ? 'Pega-presente' : 'Corrida do Trenó', tabindex: -1 });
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
  let esquerda: (apertou: boolean) => void;
  let direita: (apertou: boolean) => void;
  let tamanho: () => void;

  const recorde = (): number => dadosDoPrivado.meuEvento().recordes[jogo];

  async function novoJogo(): Promise<void> {
    palco.querySelector('.in-fim-veu')?.remove();
    if (jogo === 'pega') {
      const { PegaPresente, LARGURA, ALTURA } = await import('../natal/jogo-pega-presente');
      const j = new PegaPresente((f) => void acabou(f.pegos, f.segundos, f.motivo === 'carvao' ? 'uma pedra de carvão bateu no trenó' : 'um presente caiu no chão', f.nivel + 1));
      j.som = efeito;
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
        void acabou(f.recorde, f.segundos, f.completou ? 'você parou com a corrida completa' : 'bateu com a sacola vazia', 0, f.completou ? 'FIM DA CORRIDA' : 'FIM DE JOGO');
      const j = noCelular ? new CorridaDoTreno(180, 300, fim) : new CorridaDoTreno(320, 180, fim);
      j.aoCompletar = () => void completou(j);
      j.som = efeito;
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
        const k = Math.max(1, Math.min((innerHeight - 140) / 180, (innerWidth - 80) / 320));
        palco.style.width = `${Math.round(320 * k)}px`;
        palco.style.height = `${Math.round(180 * k)}px`;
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
  async function acabou(pontos: number, segundos: number, motivo: string, fase: number, titulo = 'FIM DE JOGO'): Promise<void> {
    const antes = recorde();
    const ganhos = el('div', { class: 'in-fim__ganhos' }, [el('span', {}, ['…'])]);
    const selo = el('div');
    const rank = el('div', { style: 'width:100%;text-align:left' });
    const teto = el('small');
    const novo = botao(['▶ Jogar de novo'], 'in-btn--natal', () => {
      partida = comecarPartida(jogo);
      void novoJogo();
    });
    const sair = botao(['Sair'], 'in-btn--sec', fecharTudo);
    const caixa = el('div', { class: 'in-fim', role: 'alertdialog', 'aria-label': titulo }, [
      el('h2', { class: 'in__px' }, [titulo]),
      el('small', {}, [motivo]),
      el('div', { class: 'in-fim__num' }, [String(pontos)]),
      selo,
      ganhos,
      rank,
      teto,
      el('div', { class: 'in-fim__botoes' }, [novo, sair]),
    ]);
    palco.append(el('div', { class: 'in-fim-veu' }, [caixa]));
    novo.focus({ preventScroll: true });
    efeito('fim');
    const id = await partida;
    let r: ResultadoDaPartida | null = null;
    let erro = '';
    if (id === null) erro = 'Sem internet: essa partida não contou.';
    else {
      try {
        r = await mandarPartida(jogo, id, pontos, segundos);
      } catch (x) {
        erro = x instanceof Error ? x.message : 'Não deu para guardar agora.';
      }
    }
    if (r === null) {
      ganhos.replaceChildren(el('span', {}, [erro]));
      return;
    }
    if (r.novo && pontos > antes) {
      selo.replaceChildren(el('span', { class: 'in-fim__rec in__px' }, ['★ NOVO RECORDE ★']));
      efeito('recorde');
    }
    ganhos.replaceChildren(
      el('span', {}, [moeda(), `+${r.moedas}`]),
      el('span', {}, [peca('floco', 14), ` +${r.flocos}`]),
      ...(fase > 0 ? [el('span', {}, [`FASE ${fase}`])] : []),
    );
    await recordesDosAmigos(ctx.amigos(), e, true);
    rank.replaceChildren(placar(ctx, jogo, Math.max(r.recorde, pontos)));
    teto.textContent = `Loft Coins dos jogos: ${r.moedasHoje} de ${r.tetoMoedas} hoje`;
  }

  /* ---------------------- a corrida completa (500) ---------------------- */
  async function completou(j: { agora(): { recorde: number; segundos: number; batidas: number }; pausado: boolean; encerrar(): void }): Promise<void> {
    const agora = j.agora();
    const continuar = botao(['Continuar correndo'], 'in-btn--natal', () => {
      veu.remove();
      j.pausado = false;
      ultimo = performance.now();
    });
    const parar = botao(['Parar aqui'], 'in-btn--sec', () => {
      veu.remove();
      j.encerrar();
    });
    const m = Math.floor(agora.segundos / 60);
    const s = agora.segundos % 60;
    const veu = el('div', { class: 'in-fim-veu' }, [
      el('div', { class: 'in-fim', role: 'alertdialog', 'aria-label': 'Corrida completa' }, [
        el('span', { style: 'font-size:64px;line-height:1', 'aria-hidden': 'true' }, ['🏆']),
        el('h2', { class: 'in__px' }, ['CORRIDA COMPLETA!']),
        el('div', { class: 'in-fim__num' }, ['500']),
        el('small', {}, [`presentes na sacola · ${agora.batidas} ${agora.batidas === 1 ? 'batida' : 'batidas'} · ${m} min ${String(s).padStart(2, '0')} s`]),
        el('div', { class: 'in-fim__ganhos' }, [el('span', {}, [moeda(), '+60']), el('span', {}, ['❄ +150']), el('span', {}, ['🏅 Insígnia'])]),
        el('div', { class: 'in-fim__botoes' }, [continuar, parar]),
        el('small', {}, ['continuando, vale só o recorde (o máximo da sacola)']),
      ]),
    ]);
    palco.append(veu);
    continuar.focus({ preventScroll: true });
    // O recorde de 500 já vai agora (o prêmio da missão sai na hora).
    const id = await partida;
    if (id !== null) void mandarPartida('corrida', id, agora.recorde, agora.segundos, true).catch(() => undefined);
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

  function fecharTudo(): void {
    rodando = false;
    pararMusica();
    cancelAnimationFrame(quadro);
    document.removeEventListener('keydown', teclaDesce, true);
    document.removeEventListener('keyup', teclaSobe, true);
    removeEventListener('resize', aoRedimensionar);
    raiz.remove();
  }
  const aoRedimensionar = (): void => tamanho();
  fechar.addEventListener('click', fecharTudo);

  /* -------------------------------- a tela -------------------------------- */
  const meu = recorde();
  if (jogo === 'pega') {
    const nivelAgora = MARCOS.findIndex((m) => meu < m);
    raiz.append(
      el('div', { class: 'in-lado' }, [
        el('h2', { class: 'in__px' }, ['PEGA-PRESENTE']),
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
      ]),
      palco,
      el('div', { class: 'in-lado in-lado--extra' }, [
        el('section', { class: 'in-card' }, [el('h3', {}, ['🏆 Seu recorde']), el('b', { class: 'in__px', style: 'font-size:34px' }, [String(meu)])]),
        el('section', { class: 'in-card' }, [el('h3', {}, ['Placar dos amigos']), placar(ctx, 'pega', meu, 4)]),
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
        el('span', { class: 'in-regra' }, [peca('presente', 16), 'sacola = vida · bateu, perde 5 → 10 → 20 → 40…']),
        el('span', {}, ['meta: 500 na sacola']),
        el('span', {}, ['Esc pra sair']),
      ]),
      fechar,
      sons,
      setas,
    );
  }

  document.body.append(raiz);
  prepararSons();
  comecarMusica();
  await novoJogo();
  raiz.focus({ preventScroll: true });
  document.addEventListener('keydown', teclaDesce, true);
  document.addEventListener('keyup', teclaSobe, true);
  addEventListener('resize', aoRedimensionar);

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
