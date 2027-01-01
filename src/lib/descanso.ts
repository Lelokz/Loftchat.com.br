import './descanso.css';

/**
 * 0.20: as animações sem fim (molduras, auras, nome que brilha, "gravando"…)
 * andam a no máximo 30 quadros por segundo. Soltas, elas fazem o programa
 * redesenhar a janela na velocidade do monitor: num de 180 Hz, mais de um
 * núcleo do processador só para isso. Um relógio só move todas juntas, para
 * a janela ser redesenhada 30 vezes e não 30 por enfeite.
 *
 * Com o Loft atrás de outra janela (ou na bandeja), os ENFEITES param de vez;
 * o resto (chamada tocando, gravação) continua.
 */
const QUADRO_MS = 1000 / 30;
const ENFEITE = "[class*='cos-'], .nome-brilho, .foguinho, .ins-aviso__raios, .pr__raios, .pr__caixa, .ab__raios, .in-no__bola, .in-peca, .in-raios, .in-fim__rec";
/** Na tela do evento as miniaturas ficam paradas e só animam com o mouse em cima (inicio.css cuida). */
const SO_COM_MOUSE = '.in--eventos :is(.in-no, .in-cx, .in-cx-hoje)';

interface Movida {
  alvo: Element;
  enfeite: boolean;
  tempo: number;
}

const movidas = new Map<Animation, Movida>();
let relogio: ReturnType<typeof setInterval> | undefined;
let antes = 0;
let pulos = 0;

function andar(): void {
  // Com um jogo aberto e "Mais devagar": os enfeites andam a 10 quadros por segundo.
  if (document.documentElement.classList.contains('mov-devagar') && ++pulos % 3 !== 0) return;
  const agora = performance.now();
  // Depois de uma travada, continua de onde parou (sem pulo).
  const passou = Math.min(agora - antes, 100);
  antes = agora;
  const atras = document.documentElement.classList.contains('loft-atras');
  for (const [animacao, m] of movidas) {
    // Saiu da tela ou a classe mudou: a animação acabou (mexer nela a traria de volta).
    if (!m.alvo.isConnected || animacao.playState === 'idle') {
      movidas.delete(animacao);
      continue;
    }
    if (atras && m.enfeite) continue;
    m.tempo += passou;
    animacao.currentTime = m.tempo;
  }
  if (movidas.size === 0) {
    clearInterval(relogio);
    relogio = undefined;
  }
}

function pegar(evento: AnimationEvent): void {
  const alvo = evento.target;
  if (!(alvo instanceof Element) || alvo.closest(SO_COM_MOUSE) !== null) return;
  for (const animacao of alvo.getAnimations({ subtree: true })) {
    const efeito = animacao.effect;
    if (!(animacao instanceof CSSAnimation) || !(efeito instanceof KeyframeEffect)) continue;
    if (efeito.target !== alvo || efeito.getTiming().iterations !== Infinity || movidas.has(animacao)) continue;
    animacao.pause();
    movidas.set(animacao, { alvo, enfeite: alvo.matches(ENFEITE), tempo: Number(animacao.currentTime ?? 0) });
  }
  if (movidas.size > 0 && relogio === undefined) {
    antes = performance.now();
    relogio = setInterval(andar, QUADRO_MS);
  }
}

export function ligarDescansoDosEnfeites(): void {
  const conferir = (): void => {
    document.documentElement.classList.toggle('loft-atras', document.hidden || !document.hasFocus());
  };
  window.addEventListener('focus', conferir);
  // No `blur` o foco ainda pode estar indo para um quadro de dentro do Loft.
  window.addEventListener('blur', () => setTimeout(conferir, 0));
  document.addEventListener('visibilitychange', conferir);
  conferir();
  document.addEventListener('animationstart', pegar, true);
}
