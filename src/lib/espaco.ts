import { Capacitor, registerPlugin } from '@capacitor/core';

import { loftDesktop } from './desktop';
import { prefAparelho } from './pref-aparelho';

/*
 * ESPAÇO (1.0, Configurações → Desempenho). As fotos e vídeos baixados ficam
 * no cache do próprio navegador do Loft (Chromium no PC, WebView no celular).
 * O Loft anota o que baixou (tipo, tamanho, quando) para mostrar a conta por
 * tipo; o total vem do cache de verdade quando dá para medir. As conversas
 * NÃO moram ali: limpar só faz as mídias baixarem de novo ao abrir.
 */

type Tipo = 'video' | 'foto';
interface Anotado {
  t: Tipo;
  b: number;
  /** Quando foi baixado (ms). */
  q: number;
}

const CHAVE = 'loft:baixados';
const DIA = 24 * 60 * 60 * 1000;

interface PluginEspaco {
  tamanho(): Promise<{ bytes: number }>;
  limpar(): Promise<void>;
}
const nativo = registerPlugin<PluginEspaco>('Espaco');

function lerAnotados(): Record<string, Anotado> {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as unknown;
    return typeof v === 'object' && v !== null ? (v as Record<string, Anotado>) : {};
  } catch {
    return {};
  }
}

function gravar(lista: Record<string, Anotado>): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    // Sem espaço: a conta fica sem este.
  }
}

/** A mídia chegou na tela: anota (uma vez por endereço). */
export function anotarBaixado(url: string, tipo: Tipo, bytes: number | undefined): void {
  if (!url.startsWith('http') || bytes === undefined || !(bytes > 0)) return;
  const lista = lerAnotados();
  if (lista[url] !== undefined) return;
  lista[url] = { t: tipo, b: bytes, q: Date.now() };
  gravar(lista);
}

export interface UsoDoEspaco {
  total: number;
  videos: number;
  fotos: number;
  outros: number;
}

async function tamanhoDoCache(): Promise<number | null> {
  try {
    const desktop = loftDesktop();
    if (desktop?.espacoTamanho !== undefined) return await desktop.espacoTamanho();
    if (Capacitor.isNativePlatform()) return (await nativo.tamanho()).bytes;
  } catch {
    // Sem como medir: fica só a conta anotada.
  }
  return null;
}

export async function usoDoEspaco(): Promise<UsoDoEspaco> {
  let videos = 0;
  let fotos = 0;
  for (const a of Object.values(lerAnotados())) {
    if (a.t === 'video') videos += a.b;
    else fotos += a.b;
  }
  const cache = await tamanhoDoCache();
  if (cache === null) return { total: videos + fotos, videos, fotos, outros: 0 };
  // O navegador pode ter jogado fora sozinho parte do que foi anotado.
  if (videos + fotos > cache) {
    const parte = cache / (videos + fotos);
    videos = Math.round(videos * parte);
    fotos = Math.round(fotos * parte);
  }
  return { total: cache, videos, fotos, outros: Math.max(0, cache - videos - fotos) };
}

export async function limparEspaco(): Promise<void> {
  try {
    const desktop = loftDesktop();
    if (desktop?.espacoLimpar !== undefined) await desktop.espacoLimpar();
    else if (Capacitor.isNativePlatform()) await nativo.limpar();
  } finally {
    gravar({});
  }
}

/**
 * "Guardar o que foi baixado" (ao abrir o Loft): se tem coisa mais velha que
 * o escolhido, limpa. O cache não sabe apagar só um arquivo; limpar tudo só
 * faz o resto baixar de novo quando abrir.
 */
export function aplicarGuardar(): void {
  const jeito = prefAparelho().guardar;
  if (jeito === 'sempre') return;
  const limite = Date.now() - (jeito === 'semana' ? 7 : 30) * DIA;
  if (Object.values(lerAnotados()).some((a) => a.q < limite)) void limparEspaco();
}

/** "236 MB", "1,2 GB". */
export function tamanhoBonito(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`;
}
