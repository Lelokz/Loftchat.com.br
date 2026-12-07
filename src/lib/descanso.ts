import './descanso.css';

/**
 * 0.20: com o Loft atrás de outra janela (ou na bandeja), os enfeites que se
 * mexem sem parar — molduras, auras, nome que brilha — ficam parados. O
 * programa não "dorme" atrás do jogo (por causa da chamada), e desenhar esses
 * enfeites sem ninguém ver gastava um núcleo inteiro do processador.
 */
export function ligarDescansoDosEnfeites(): void {
  const conferir = (): void => {
    document.documentElement.classList.toggle('loft-atras', document.hidden || !document.hasFocus());
  };
  window.addEventListener('focus', conferir);
  // No `blur` o foco ainda pode estar indo para um quadro de dentro do Loft.
  window.addEventListener('blur', () => setTimeout(conferir, 0));
  document.addEventListener('visibilitychange', conferir);
  conferir();
}
