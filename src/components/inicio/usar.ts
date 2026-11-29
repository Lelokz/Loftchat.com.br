import { accountAppearance, setAccountAppearance } from '../../lib/appearance';
import { MAX_ADESIVOS } from '../../lib/cosmeticos';
import type { Cosmetico, Visual } from '../../lib/cosmeticos';
import { usarVisual } from '../../lib/loja';
import { saveAppearance } from '../../lib/private-prefs';
import { ajustesDosSons, mudarAjustesDosSons, tocarSomDaLoja } from '../../lib/sons-do-loft';
import { emTeste } from '../../lib/modo-teste';
import { showToast } from '../toast/toast';
import { dadosDoPrivado, mudarMeuVisual } from './dados';

/**
 * 0.19.5 USAR E TIRAR um item (Loja → Meus itens, a caixinha, a compra).
 * Moldura, aura, fundo, efeito e som: um de cada; adesivos: até 3; tema:
 * vai para a aparência (Configurações → Aparência continua igual).
 */

export function estaUsando(c: Cosmetico): boolean {
  const v = dadosDoPrivado.visual();
  if (c.tipo === 'adesivo') return (v.adesivos ?? []).includes(c.id);
  if (c.tipo === 'tema') return c.id === 'tema-natal-2026' && accountAppearance().theme === 'natal2026';
  return v[c.tipo] === c.id;
}

export async function alternarUso(uid: string, c: Cosmetico): Promise<boolean> {
  if (c.tipo === 'tema') {
    const antes = accountAppearance();
    const usando = estaUsando(c);
    const nova = { ...antes, theme: usando ? 'noite' : 'natal2026', fundoLivre: '' } as typeof antes;
    setAccountAppearance(nova);
    // No teste o tema só muda na tela (sair do teste volta o de verdade).
    if (emTeste()) return true;
    try {
      await saveAppearance(uid, nova);
      return true;
    } catch {
      setAccountAppearance(antes);
      showToast('Não deu para salvar. Confira a internet.');
      return false;
    }
  }
  const antes = dadosDoPrivado.visual();
  const novo: Visual = { ...antes };
  if (c.tipo === 'adesivo') {
    const lista = (antes.adesivos ?? []).filter((x) => x !== c.id);
    if (!estaUsando(c)) {
      if (lista.length >= MAX_ADESIVOS) {
        showToast(`Dá para usar até ${MAX_ADESIVOS} adesivos. Tire um antes.`);
        return false;
      }
      lista.push(c.id);
    }
    novo.adesivos = lista;
  } else if (estaUsando(c)) {
    delete novo[c.tipo];
  } else {
    novo[c.tipo] = c.id;
  }
  mudarMeuVisual(novo);
  try {
    await usarVisual(uid, novo);
    if (c.tipo === 'som' && novo.som === c.id) {
      // Pôs um som de mensagem: liga o som (senão nem tocaria) e toca uma vez para ouvir.
      if (!ajustesDosSons().mensagem) mudarAjustesDosSons({ mensagem: true });
      tocarSomDaLoja(c.id);
    }
    return true;
  } catch {
    mudarMeuVisual(antes);
    showToast('Não deu para salvar. Confira a internet.');
    return false;
  }
}
