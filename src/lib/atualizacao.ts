import { Capacitor, registerPlugin } from '@capacitor/core';

import { loftDesktop } from './desktop';
import listaDeNovidades from '../../novidades.json';
import type { Lancamento } from './versao';

/**
 * ATUALIZAÇÃO DO LOFTCHAT (17/11/2026) — o mesmo jeito nos três:
 *
 *  - PROGRAMA (Windows e Linux): o atualizador do próprio programa
 *    (electron-updater, desktop/main.mjs) acha a versão nova nas Releases do
 *    GitHub; o chat oferece "Atualizar" e SÓ ENTÃO ela baixa e o programa
 *    reinicia nela (10/12/2026: antes baixava sozinho, sem o clique).
 *  - APP ANDROID: o chat pergunta às Releases qual é a última versão; se for
 *    mais nova, oferece "Atualizar" — o app baixa o APK e abre a tela de
 *    instalar do Android (`PluginDoAtualizador.java`). O toque em "Instalar"
 *    é sempre da pessoa: o Android não deixa app nenhum pular isso.
 *  - SITE: é sempre a versão mais nova; não há o que atualizar.
 *
 * Dizer "Depois" não muda nada no que funciona: o Loftchat segue igual, só
 * sem as novidades. A faixa some até sair outra versão, e a atualização fica
 * em Configurações → Sobre o Loftchat.
 */

/** 1.0: um destaque com foto na janela "O Loft atualizou" (src/assets/novidades/<imagem>.webp). */
export interface Destaque {
  imagem: string;
  titulo: string;
  texto: string;
}

export interface Versao {
  versao: string;
  data: string;
  itens: string[];
  destaques?: Destaque[];
}

/** As novidades de cada versão, até esta (novidades.json, vem junto no app). */
export const NOVIDADES: Versao[] = listaDeNovidades;

export type Onde = 'pc' | 'android' | 'site';

export interface EstadoDaAtualizacao {
  onde: Onde;
  /** A versão que está rodando. */
  atual: string;
  /** O número de máquina da mais nova que existe (null = esta é a última, ou ainda não sei). */
  nova: string | null;
  /** O que ela é ("Patch 8" ou a versão 1.0.0): a faixa só aparece quando já se sabe. */
  novaE: Lancamento | null;
  /** O que mudou na nova (das Releases do GitHub). */
  notas: string[] | null;
  /** Baixando a nova: 0–100. */
  progresso: number | null;
  /** Dá para atualizar AGORA (PC: já baixou; Android: é só tocar). */
  pronta: boolean;
  procurando: boolean;
  /** 1.0: achada AO ABRIR o programa — baixa e instala sozinha (tela "Atualizando o Loft"). */
  aoAbrir: boolean;
  /** Última procura sem achar nada (para o "Você está na versão mais nova"). */
  conferido: boolean;
  erro: string | null;
}

const REPOSITORIO = 'Lelokz/Loftchat.com.br';
const NOME_DO_APK = 'Loftchat-Android.apk';
/** De quanto em quanto tempo procura versão nova com o app aberto (o Leo: "no máximo 5 minutos"). */
const CINCO_MINUTOS = 5 * 60 * 1000;

interface Atualizador {
  instalar(opcoes: { url: string }): Promise<void>;
  /** 0.5.5: a versão nova pelo link de download (sem o limite da API do GitHub). */
  procurar(opcoes: { repositorio: string; apk: string }): Promise<{ versao: string; apk: string }>;
  addListener(evento: 'progresso', ouvinte: (p: { pct: number }) => void): Promise<{ remove: () => Promise<void> }>;
}
const atualizador = registerPlugin<Atualizador>('Atualizador');

let estado: EstadoDaAtualizacao = {
  onde: Capacitor.isNativePlatform() ? 'android' : loftDesktop() !== null ? 'pc' : 'site',
  atual: __MAQUINA__,
  nova: null,
  novaE: null,
  notas: null,
  progresso: null,
  pronta: false,
  procurando: false,
  aoAbrir: false,
  conferido: false,
  erro: null,
};
let apkDaNova: string | null = null;
const ouvintes = new Set<(e: EstadoDaAtualizacao) => void>();

function mudar(parte: Partial<EstadoDaAtualizacao>): void {
  estado = { ...estado, ...parte };
  for (const ouvinte of ouvintes) ouvinte(estado);
}

export function estadoDaAtualizacao(): EstadoDaAtualizacao {
  return estado;
}

/** Ouve as mudanças (a faixa e a tela Sobre). Devolve como parar de ouvir. */
export function aoMudarAtualizacao(ouvinte: (e: EstadoDaAtualizacao) => void): () => void {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

/** "0.10.0" > "0.9.5": compara número por número. */
export function maisNova(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/**
 * O que é a versão nova e o que mudou nela, direto do GitHub, na etiqueta
 * dela (o raw não tem o limite de 60 por hora da API, e libera o CORS):
 * lancamento.json diz se é patch; as notas vêm do patches.json ou do
 * novidades.json. Etiqueta velha (sem lancamento.json): a versão é o número.
 */
async function lerDaEtiqueta<T>(maquina: string, arquivo: string): Promise<T | null> {
  const resposta = await fetch(`https://raw.githubusercontent.com/${REPOSITORIO}/v${maquina}/${arquivo}`, { cache: 'no-store' });
  return resposta.ok ? ((await resposta.json()) as T) : null;
}

async function oQueE(maquina: string): Promise<{ e: Lancamento; notas: string[] | null }> {
  const e = (await lerDaEtiqueta<Lancamento>(maquina, 'lancamento.json')) ?? { versao: maquina, patch: null };
  const itens = (x: { itens?: unknown } | undefined): string[] | null =>
    Array.isArray(x?.itens) ? x.itens.filter((i): i is string => typeof i === 'string') : null;
  if (e.patch !== null) {
    const lista = (await lerDaEtiqueta<Array<{ patch?: unknown; itens?: unknown }>>(maquina, 'patches.json')) ?? [];
    return { e, notas: itens(lista.find((p) => p.patch === e.patch)) };
  }
  const lista = (await lerDaEtiqueta<Array<{ versao?: unknown; itens?: unknown }>>(maquina, 'novidades.json')) ?? [];
  return { e, notas: itens(lista.find((n) => n.versao === e.versao)) };
}

/** Descobre o que é a nova (para a faixa e a tela Sobre); tenta de novo na próxima procura se falhar. */
async function buscarNotas(maquina: string): Promise<void> {
  if (estado.novaE !== null && estado.nova === maquina) return;
  const achado = await oQueE(maquina).catch(() => null);
  if (achado !== null && estado.nova === maquina) mudar({ novaE: achado.e, notas: achado.notas });
}

/** Achou uma mais nova: guarda o número e descobre o que ela é. */
function novaAchada(maquina: string, resto: Partial<EstadoDaAtualizacao>): void {
  mudar(estado.nova === maquina ? resto : { nova: maquina, novaE: null, notas: null, ...resto });
  void buscarNotas(maquina);
}

/** Procura agora (abrir o app, a cada 5 minutos, ao voltar para o app e o botão "Procurar atualizações"). */
export async function procurarAtualizacao(): Promise<void> {
  if (estado.onde === 'site' || estado.procurando) return;
  mudar({ procurando: true, erro: null });
  try {
    if (estado.onde === 'pc') {
      const versao = (await loftDesktop()?.procurarAtualizacao?.()) ?? null;
      if (versao !== null && maisNova(versao, estado.atual)) novaAchada(versao, { pronta: true });
      mudar({ conferido: versao === null && estado.nova === null });
      return;
    }
    // Android: pelo link de download, no lado nativo (sem CORS e sem o
    // limite da API — no 4G ele estourava e a faixa nunca aparecia).
    const ultima = await atualizador.procurar({ repositorio: REPOSITORIO, apk: NOME_DO_APK });
    if (maisNova(ultima.versao, estado.atual)) {
      apkDaNova = ultima.apk;
      novaAchada(ultima.versao, { pronta: true, conferido: false });
    } else {
      mudar({ conferido: true });
    }
  } catch {
    mudar({ erro: 'Não deu para procurar agora (sem internet?). Tente de novo daqui a pouco.' });
  } finally {
    mudar({ procurando: false });
  }
}

/** Instala a versão nova: PC reinicia nela; Android baixa e abre o instalador. */
export async function instalarAtualizacao(): Promise<void> {
  if (!estado.pronta || estado.progresso !== null) return;
  mudar({ erro: null });
  if (estado.onde === 'pc') {
    // Só agora baixa (com a barra) e, baixada, o programa reinicia nela.
    mudar({ progresso: 0 });
    const deu = await loftDesktop()?.atualizarAgora?.();
    if (deu === false) mudar({ progresso: null, erro: 'Não deu para baixar a atualização. Confira a internet e tente de novo.' });
    return;
  }
  if (estado.onde !== 'android' || apkDaNova === null) return;
  const ouvinte = await atualizador.addListener('progresso', ({ pct }) => mudar({ progresso: pct }));
  mudar({ progresso: 0 });
  try {
    await atualizador.instalar({ url: apkDaNova });
  } catch (erro) {
    const codigo = (erro as { code?: string }).code;
    mudar({
      erro:
        codigo === 'PERMISSAO'
          ? 'O Android pediu para liberar a instalação: ligue "Permitir desta fonte" para o Loftchat na tela que abriu e toque em Atualizar de novo.'
          : 'Não deu para baixar a atualização. Confira a internet e tente de novo.',
    });
  } finally {
    void ouvinte.remove();
    mudar({ progresso: null });
  }
}

let ligado = false;

/** Liga a procura (uma vez, ao abrir o chat). */
export function ligarAtualizacao(): void {
  if (ligado || estado.onde === 'site') return;
  ligado = true;

  const desktop = loftDesktop();
  if (estado.onde === 'pc' && desktop !== null) {
    void desktop.versao?.().then((v) => mudar({ atual: v }));
    // Achou: oferece "Atualizar" (não baixa nada antes do clique).
    desktop.aoAtualizacaoDisponivel?.((versao) => novaAchada(versao, { pronta: true, conferido: false }));
    desktop.aoProgressoDaAtualizacao?.((pct) => {
      if (estado.progresso !== null) mudar({ progresso: Math.min(pct, 99) });
    });
    // Baixou depois do clique: o programa já está reiniciando nela.
    desktop.aoAtualizacaoPronta?.((versao) => novaAchada(versao, { pronta: true, progresso: 100 }));
    // Já baixada antes de a página carregar (ex.: recarregou): oferece de novo.
    void desktop.atualizacaoPronta?.().then((versao) => {
      if (versao) novaAchada(versao, { pronta: true, conferido: false });
    });
    // 1.0: achada ao abrir → baixa e instala sozinha; null = falhou no meio.
    const aoAbrir = (versao: string | null): void => {
      if (versao !== null) {
        novaAchada(versao, { pronta: true, conferido: false, aoAbrir: true, progresso: estado.progresso ?? 0 });
      } else if (estado.aoAbrir) {
        mudar({ aoAbrir: false, progresso: null, erro: 'Não deu para baixar a atualização agora. Dá para tentar de novo no Atualizar.' });
      }
    };
    desktop.aoAtualizandoAoAbrir?.(aoAbrir);
    void desktop.atualizandoAoAbrir?.().then((versao) => {
      if (versao) aoAbrir(versao);
    });
    // O programa procura sozinho ao abrir e a cada 5 minutos (main.mjs).
    return;
  }

  void procurarAtualizacao();
  window.setInterval(() => void procurarAtualizacao(), CINCO_MINUTOS);
  // Em segundo plano o Android congela o relógio do app: ao voltar para a
  // tela, procura de novo (no máximo uma vez por minuto).
  let ultimaVez = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - ultimaVez < 60_000) return;
    ultimaVez = Date.now();
    void procurarAtualizacao();
  });
}
