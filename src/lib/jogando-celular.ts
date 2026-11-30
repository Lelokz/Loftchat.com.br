import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';

import { CATALOGO_DE_JOGOS } from './catalogo-de-jogos';
import { contarConquista } from './conquistas';

/**
 * JOGANDO NO CELULAR (29/11/2026): as missões de jogo contam no celular também.
 *
 * O Android guarda o histórico de qual app ficou na frente e por quanto tempo.
 * Com o "Acesso ao uso" liberado pela pessoa (uma vez), o plugin nativo
 * (PluginDosJogos.java) devolve só as sessões de JOGOS, e o chat manda para o
 * carteiro (que conta os minutos e o "com um amigo" — carteiro/src/jogos-celular.ts).
 *
 * Manda ao abrir o app, ao voltar para ele e a cada 5 minutos com ele aberto.
 */

interface PluginDosJogos {
  permissao(): Promise<{ liberado: boolean }>;
  pedirPermissao(): Promise<void>;
  sessoes(opcoes: { desde: number; nomes: string[] }): Promise<{ sessoes: Array<{ pacote: string; nome: string; inicio: number; fim: number; aberta: boolean }> }>;
}

const nativo = registerPlugin<PluginDosJogos>('Jogos');
const NOMES = CATALOGO_DE_JOGOS.flatMap((j) => [j.nome, ...j.nomes]);

export function contaJogosDoCelular(): boolean {
  return Capacitor.getPlatform() === 'android';
}

export async function acessoAoUsoLiberado(): Promise<boolean> {
  if (!contaJogosDoCelular()) return false;
  try {
    return (await nativo.permissao()).liberado;
  } catch {
    return false;
  }
}

export function pedirAcessoAoUso(): void {
  if (contaJogosDoCelular()) void nativo.pedirPermissao().catch(() => undefined);
}

/** O começo do dia de hoje (Brasília), em ms. */
function inicioDeHoje(): number {
  const dia = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  return Date.parse(`${dia}T03:00:00Z`);
}

async function mandar(): Promise<void> {
  if (!(await acessoAoUsoLiberado())) return;
  try {
    const { sessoes } = await nativo.sessoes({ desde: inicioDeHoje(), nomes: NOMES });
    if (sessoes.length === 0) return;
    contarConquista({ evento: 'sessoes', sessoes: sessoes.slice(-40).map((s) => ({ nome: s.nome, inicio: s.inicio, fim: s.fim })) });
  } catch {
    // Sem acesso ou o Android recusou: tenta na próxima.
  }
}

/** Liga (uma vez, ao entrar). Devolve como desligar. */
export function ligarJogosDoCelular(): () => void {
  if (!contaJogosDoCelular()) return () => undefined;
  void mandar();
  const relogio = window.setInterval(() => void mandar(), 5 * 60_000);
  const voltou = App.addListener('resume', () => void mandar());
  return () => {
    window.clearInterval(relogio);
    void voltou.then((o) => o.remove());
  };
}
