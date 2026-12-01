/**
 * 0.20 ARRASTAR PARA RESPONDER (pedido do Léo; maquete aprovada em 01/12).
 *
 * Só com o DEDO (no mouse fica o menu de sempre). Arrastou a mensagem para o
 * lado certo e passou do ponto: ao soltar, abre o "Respondendo a…". O lado
 * vem da Aparência (`data-arrastar` no <html>):
 *   - padrão (WhatsApp): as dos outros para a direita, as minhas para a esquerda;
 *   - "direita": tudo para a direita (Instagram); "esquerda": tudo para a esquerda.
 *
 * Convive com o resto: rolar a conversa (movimento mais vertical) não arrasta,
 * e o toque longo continua abrindo o menu (ele se cancela sozinho quando o
 * dedo anda, em context-menus.ts).
 */

const COMECA_PX = 12;
/** Passou daqui: soltar responde. */
const PONTO_PX = 56;
/** O quanto a mensagem anda no máximo (com resistência depois do ponto). */
const MAX_PX = 84;

const ICONE =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';

/** +1 = para a direita, -1 = para a esquerda. */
function ladoPermitido(minha: boolean): 1 | -1 {
  const modo = document.documentElement.dataset['arrastar'];
  if (modo === 'direita') return 1;
  if (modo === 'esquerda') return -1;
  return minha ? -1 : 1;
}

function ehCampoDeTexto(alvo: EventTarget | null): boolean {
  return alvo instanceof HTMLElement && alvo.closest('input, textarea, [contenteditable="true"], button, a, audio, video') !== null;
}

export function instalarArrastarParaResponder(
  eu: string,
  responder: (messageId: string, sala: boolean) => void,
): () => void {
  let msg: HTMLElement | null = null;
  let inicio = { x: 0, y: 0 };
  let decidido: 'nao' | 'arrastando' | 'desistiu' = 'nao';
  let lado: 1 | -1 = 1;
  let dx = 0;
  let passou = false;
  let icone: HTMLElement | null = null;
  let ponteiro = -1;

  function limpar(animar: boolean): void {
    const m = msg;
    const i = icone;
    msg = null;
    icone = null;
    decidido = 'nao';
    dx = 0;
    passou = false;
    ponteiro = -1;
    if (m === null) return;
    m.classList.remove('message--arrastando');
    if (animar) {
      m.classList.add('message--voltando');
      m.style.removeProperty('--arrasto');
      window.setTimeout(() => m.classList.remove('message--voltando'), 200);
    } else {
      m.style.removeProperty('--arrasto');
    }
    i?.remove();
  }

  function onDown(e: PointerEvent): void {
    if (e.pointerType !== 'touch' || msg !== null) return;
    if (ehCampoDeTexto(e.target)) return;
    const alvo = (e.target as HTMLElement | null)?.closest<HTMLElement>('.message[data-message-id]');
    if (alvo === null || alvo === undefined || alvo.closest('.messages') === null) return;
    // Editando esta mensagem: o balão virou campo, nada de arrastar.
    if (alvo.querySelector('textarea') !== null) return;
    msg = alvo;
    // Cada toque começa do zero (um "lado errado" antes não pode travar este).
    decidido = 'nao';
    dx = 0;
    passou = false;
    ponteiro = e.pointerId;
    inicio = { x: e.clientX, y: e.clientY };
    lado = ladoPermitido(alvo.dataset['authorId'] === eu);
  }

  function onMove(e: PointerEvent): void {
    if (msg === null || e.pointerId !== ponteiro || decidido === 'desistiu') return;
    const mx = e.clientX - inicio.x;
    const my = e.clientY - inicio.y;
    if (decidido === 'nao') {
      if (Math.abs(my) > COMECA_PX && Math.abs(my) >= Math.abs(mx)) {
        // É rolagem.
        decidido = 'desistiu';
        msg = null;
        ponteiro = -1;
        return;
      }
      if (Math.abs(mx) < COMECA_PX || Math.abs(mx) < Math.abs(my) * 1.4) return;
      if (Math.sign(mx) !== lado) {
        decidido = 'desistiu';
        msg = null;
        ponteiro = -1;
        return;
      }
      decidido = 'arrastando';
      msg.classList.add('message--arrastando');
      icone = document.createElement('span');
      icone.className = `message__arrasto${lado === 1 ? '' : ' message__arrasto--esq'}`;
      icone.innerHTML = ICONE;
      msg.append(icone);
    }
    // Andou: dentro do lado certo, com resistência depois do ponto.
    const bruto = Math.max(0, mx * lado);
    const andou = bruto <= PONTO_PX ? bruto : Math.min(MAX_PX, PONTO_PX + (bruto - PONTO_PX) * 0.35);
    dx = andou * lado;
    msg.style.setProperty('--arrasto', `${dx}px`);
    const agoraPassou = bruto >= PONTO_PX;
    if (agoraPassou && !passou) navigator.vibrate?.(12);
    passou = agoraPassou;
    if (icone !== null) {
      icone.style.opacity = String(Math.min(1, andou / PONTO_PX));
      icone.classList.toggle('is-pronto', passou);
    }
    // A conversa não pode rolar de lado nem selecionar texto enquanto arrasta.
    e.preventDefault();
  }

  function onUp(e: PointerEvent): void {
    if (msg === null || e.pointerId !== ponteiro) return;
    const m = msg;
    const responde = decidido === 'arrastando' && passou;
    limpar(decidido === 'arrastando');
    if (responde) {
      const id = m.dataset['messageId'];
      if (id !== undefined) responder(id, m.dataset['context'] === 'room-message');
    }
  }

  function onCancel(e: PointerEvent): void {
    if (msg === null || e.pointerId !== ponteiro) return;
    limpar(true);
  }

  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('pointermove', onMove, { passive: false });
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onCancel);
  return () => {
    limpar(false);
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
  };
}
