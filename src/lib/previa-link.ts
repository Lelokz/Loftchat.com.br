import { CARTEIRO, pedirAoCarteiro } from './avisos';
import { auth } from './firebase';

/*
 * PRÉVIA DE LINK (1.0): título, descrição, imagem e site, pelo carteiro
 * (carteiro/src/previa.ts). Guardada enquanto o Loft está aberto.
 */

export interface PreviaDeLink {
  titulo: string;
  descricao: string;
  imagem: string;
  site: string;
}

const guardadas = new Map<string, Promise<PreviaDeLink | null>>();

export function previaDoLink(url: string): Promise<PreviaDeLink | null> {
  let pedido = guardadas.get(url);
  if (pedido === undefined) {
    pedido = (async () => {
      const usuario = auth.currentUser;
      if (usuario === null) return null;
      const r = await pedirAoCarteiro(`${CARTEIRO}/previa?url=${encodeURIComponent(url)}`, {
        headers: { authorization: `Bearer ${await usuario.getIdToken()}` },
      });
      if (!r.ok) return null;
      const p = ((await r.json()) as { previa?: Partial<PreviaDeLink> | null }).previa;
      if (p === null || p === undefined || typeof p.titulo !== 'string') return null;
      return { titulo: p.titulo, descricao: String(p.descricao ?? ''), imagem: String(p.imagem ?? ''), site: String(p.site ?? '') };
    })().catch(() => {
      guardadas.delete(url);
      return null;
    });
    if (guardadas.size > 300) guardadas.clear();
    guardadas.set(url, pedido);
  }
  return pedido;
}
