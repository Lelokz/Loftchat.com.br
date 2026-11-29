/**
 * 28/11 RODINHA DO MOUSE NAS FAIXAS DE LADO. As barras de rolagem ficam
 * escondidas (Aparência), e a rodinha só rola para baixo: numa faixa que só
 * rola de lado (as abas dos grupos lá em cima, a fila de jogos do perfil),
 * com a janela do PC estreita, o que passava da borda ficava inalcançável.
 * Aqui a rodinha passa a rolar a faixa de lado quando ela só rola de lado.
 */
function faixaDeLado(alvo: EventTarget | null): HTMLElement | null {
  let e = alvo instanceof Element ? alvo : null;
  while (e !== null && e !== document.body) {
    if (e instanceof HTMLElement && e.scrollWidth > e.clientWidth + 1) {
      const s = getComputedStyle(e);
      if (/(auto|scroll)/.test(s.overflowX)) {
        // Se ela também rola para baixo, a rodinha é dela do jeito normal.
        if (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1) return null;
        return e;
      }
    }
    e = e.parentElement;
  }
  return null;
}

export function ligarRolagemLateral(): void {
  window.addEventListener(
    'wheel',
    (ev) => {
      if (ev.ctrlKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return; // zoom / trackpad de lado
      const faixa = faixaDeLado(ev.target);
      if (faixa === null) return;
      const antes = faixa.scrollLeft;
      faixa.scrollLeft += ev.deltaY;
      if (faixa.scrollLeft !== antes) ev.preventDefault();
    },
    { passive: false },
  );
}
