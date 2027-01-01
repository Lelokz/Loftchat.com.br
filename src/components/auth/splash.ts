import { ESTE, versaoComPatch } from '../../lib/versao';
import carregando from './carregando.html?raw';

/**
 * Tela mostrada enquanto o Firebase ainda não disse quem é o usuário.
 *
 * Existe para não piscar a tela de login na cara de quem já está autenticado:
 * `onAuthStateChanged` leva um instante para responder no carregamento.
 *
 * 0.20: é a MESMA tela que o index.html mostra antes do JavaScript
 * (carregando.html). Se ela ainda estiver na página, é reaproveitada — assim
 * a dica e as animações não recomeçam.
 */
export function renderSplash(): HTMLElement {
  // A tela "Atualizando o Loft" usa o mesmo desenho, mas não é esta.
  const ja = document.querySelector<HTMLElement>('.carregando:not(.carregando--atualizando)');
  if (ja !== null) return ja;
  const caixa = document.createElement('div');
  caixa.innerHTML = carregando.replace('__VERSAO__', versaoComPatch(ESTE));
  const tela = caixa.firstElementChild as HTMLElement;
  tela.dataset['dica'] = String(Math.floor(Math.random() * 6));
  if (eventoGuardado() === 'natal2026') tela.classList.add('carregando--natal');
  return tela;
}

/** O evento no ar da última vez que o Loft abriu (para a tela já nascer com a cara dele). */
export function eventoGuardado(): string | null {
  try {
    return localStorage.getItem('loft:evento-no-ar');
  } catch {
    return null;
  }
}
