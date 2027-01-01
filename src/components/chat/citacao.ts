import { semSinais } from '../../lib/formatacao';
import { el } from '../../lib/dom';
import { formatTime } from '../../lib/format';
import type { ReplyTo } from '../../types/models';

/** O texto da citação. O áudio leva a hora: dois áudios podem ter a mesma duração. */
export function textoDaCitacao(reply: ReplyTo): string {
  return reply.tipo === 'audio' && reply.sentAt !== '' ? `${semSinais(reply.excerpt)} · ${formatTime(reply.sentAt)}` : semSinais(reply.excerpt);
}

/** A miniatura da foto, GIF, vídeo ou figurinha citada (some se o arquivo não existe mais). */
export function previaDaCitacao(reply: ReplyTo): HTMLElement | null {
  if (reply.previa === undefined) return null;
  const img = el('img', { class: 'citacao-previa', src: reply.previa, alt: '', draggable: 'false' });
  img.addEventListener('error', () => img.remove());
  return img;
}
