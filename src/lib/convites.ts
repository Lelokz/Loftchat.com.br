import { CARTEIRO, pedirAoCarteiro } from './avisos';
import { auth } from './firebase';
import { SITE_PUBLICO } from './router';

/**
 * 1.0 CONVITES PESSOAIS — o lado do app (quem conta e confere é o carteiro,
 * carteiro/src/convites.ts). O link é loftchat.com.br/convite/amigo/CÓDIGO:
 * quem cria a conta com o código entra como convidado de quem mandou.
 */

export const PACOTES_DE_CONVITE: Array<{ n: number; preco: number }> = [
  { n: 1, preco: 1000 },
  { n: 3, preco: 2500 },
  { n: 5, preco: 3500 },
];

export interface MeusConvites {
  codigo: string;
  usados: number;
  extras: number;
  /** null = sem limite (o criador). */
  limite: number | null;
  premio: number;
  diasParaOPremio: number;
  convidados: Array<{ nome: string; iniciais: string; dias: number; pago: boolean }>;
}

const CODIGO = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
const GUARDADO = 'loft:convite-amigo';

export const linkDoConvite = (codigo: string): string => `${SITE_PUBLICO}/convite/amigo/${codigo}`;

export function codigoDeConviteValido(bruto: string): string | null {
  const c = bruto.trim().toUpperCase().replace(/^.*\/convite\/amigo\//, '').split('/')[0] ?? '';
  return CODIGO.test(c) ? c : null;
}

async function pedir<T>(corpo: Record<string, unknown>): Promise<T> {
  const usuario = auth.currentUser;
  if (usuario === null) throw new Error('Sem login.');
  const token = await usuario.getIdToken();
  const r = await pedirAoCarteiro(`${CARTEIRO}/convites`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(corpo),
  });
  const dados = (await r.json().catch(() => null)) as (T & { erro?: string }) | null;
  if (!r.ok || dados === null) throw new Error(dados?.erro ?? 'Não deu agora. Tente de novo daqui a pouco.');
  return dados;
}

export const meusConvites = (): Promise<MeusConvites> => pedir<MeusConvites>({ acao: 'meu' });

export const comprarConvites = (pacote: number): Promise<{ saldo: number; extras: number }> =>
  pedir<{ saldo: number; extras: number }>({ acao: 'comprar', pacote });

/* --- O código de quem me chamou, guardado até a conta existir ------------- */

/** Abriu o link (ou digitou no cadastro): guarda até a conta estar pronta. */
export function guardarConviteDeAmigo(codigo: string): void {
  try {
    localStorage.setItem(GUARDADO, codigo);
  } catch {
    // Sem armazenamento: o convite só não sobrevive a fechar o app.
  }
}

export function conviteDeAmigoGuardado(): string | null {
  try {
    return localStorage.getItem(GUARDADO);
  } catch {
    return null;
  }
}

/**
 * Com a conta pronta (e-mail confirmado e @ escolhido): avisa o carteiro de
 * quem me chamou. Só uma vez — dando certo ou com uma recusa de verdade
 * (código errado, convites acabaram), o guardado some.
 */
export async function usarConviteGuardado(): Promise<{ quem: string } | { erro: string } | null> {
  const codigo = conviteDeAmigoGuardado();
  if (codigo === null) return null;
  try {
    const r = await pedir<{ quem: string }>({ acao: 'usar', codigo });
    localStorage.removeItem(GUARDADO);
    return { quem: r.quem };
  } catch (e) {
    const erro = e instanceof Error ? e.message : '';
    // Sem internet (ou corrida no carteiro): tenta de novo na próxima vez que o app abrir.
    if (e instanceof TypeError || erro.startsWith('Não deu agora') || erro === 'Tente de novo.') return null;
    localStorage.removeItem(GUARDADO);
    return { erro };
  }
}
