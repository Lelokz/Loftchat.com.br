import { doc, onSnapshot } from 'firebase/firestore';

import { db } from './firebase';
import { diaDeHoje, docDaSemana, docDoDia, domingoDe } from './missoes';
import type { ProgressoDasMissoes } from './missoes';
import { aoMudarTeste, emTeste } from './modo-teste';
import { missoesNoTeste } from './modo-teste-dados';

/**
 * 0.19.5 MISSÕES — o lado do app: ouve o progresso de hoje e da semana (dois
 * documentos pequenos). Quando vira o dia, troca de documento sozinho.
 */

let progresso: ProgressoDasMissoes = { dia: {}, semana: {}, pegoDia: new Set(), pegoSemana: new Set() };
const EVENTO = 'loft:missoes-mudaram';

/** No modo de teste, o progresso de mentira (o painel de teste completa). */
export function progressoDasMissoes(): ProgressoDasMissoes {
  return emTeste() ? missoesNoTeste() : progresso;
}

export function aoMudarMissoes(f: () => void): () => void {
  window.addEventListener(EVENTO, f);
  const pararTeste = aoMudarTeste(f);
  return () => {
    window.removeEventListener(EVENTO, f);
    pararTeste();
  };
}

function ler(d: Record<string, unknown> | undefined): { n: Record<string, number>; pego: Set<string> } {
  const n: Record<string, number> = {};
  for (const [k, v] of Object.entries((d?.['n'] ?? {}) as Record<string, unknown>)) if (typeof v === 'number') n[k] = v;
  return { n, pego: new Set(Object.keys((d?.['pego'] ?? {}) as Record<string, unknown>)) };
}

export function ligarMissoes(uid: string): () => void {
  let pararDia = (): void => undefined;
  let pararSemana = (): void => undefined;
  let dia = '';
  const assinar = (): void => {
    const hoje = diaDeHoje();
    if (hoje === dia) return;
    dia = hoje;
    pararDia();
    pararSemana();
    progresso = { dia: {}, semana: {}, pegoDia: new Set(), pegoSemana: new Set() };
    window.dispatchEvent(new Event(EVENTO));
    pararDia = onSnapshot(
      doc(db, 'missoes', docDoDia(uid, hoje)),
      (s) => {
        const l = ler(s.data());
        progresso = { ...progresso, dia: l.n, pegoDia: l.pego };
        window.dispatchEvent(new Event(EVENTO));
      },
      () => undefined,
    );
    pararSemana = onSnapshot(
      doc(db, 'missoes', docDaSemana(uid, domingoDe(hoje))),
      (s) => {
        const l = ler(s.data());
        progresso = { ...progresso, semana: l.n, pegoSemana: l.pego };
        window.dispatchEvent(new Event(EVENTO));
      },
      () => undefined,
    );
  };
  assinar();
  const relogio = window.setInterval(assinar, 60_000);
  return () => {
    window.clearInterval(relogio);
    pararDia();
    pararSemana();
  };
}

/** "6 h 12 min" até a meia-noite de Brasília (as diárias trocam). */
export function ateAmanha(ms = Date.now()): string {
  const brasilia = ms - 3 * 3600_000;
  const falta = 86_400_000 - (brasilia % 86_400_000);
  const h = Math.floor(falta / 3_600_000);
  const m = Math.floor((falta % 3_600_000) / 60_000);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
