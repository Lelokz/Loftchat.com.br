import { doc, onSnapshot } from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';
import { auth, db } from './firebase';
import { CARTEIRO, pedirAoCarteiro } from './avisos';

/**
 * 1.0 OS PODERES DO CRIADOR — a conversa com o carteiro (carteiro/src/poderes.ts).
 * Quem confere tudo é ele: só o criador usa os poderes; denunciar e abrir o
 * presente do criador são de todo mundo.
 */

export interface PessoaDoPoder {
  uid: string;
  displayName: string;
  initials: string;
  username?: string;
  photo?: string;
}

export interface Denuncia {
  id: string;
  tipo: 'grupo' | 'pv';
  texto: string;
  kind: string;
  onde: string;
  motivo: string;
  detalhe: string;
  em: string;
  autor: PessoaDoPoder;
  quem: PessoaDoPoder;
}

export interface EstadoDosPoderes {
  saldo: number;
  meusItens: number;
  totalItens: number;
  minhasInsignias: number;
  totalInsignias: number;
  insigniasQueTenho: string[];
  missoesHoje: { faltam: number; premio: number };
  missoesSemana: { faltam: number; premio: number };
  pessoas: number;
  denuncias: Denuncia[];
  banidos: Array<PessoaDoPoder & { em: string }>;
}

export type TipoDePresente = 'moedas' | 'cosmetico' | 'insignia';

async function chamar(corpo: Record<string, unknown>): Promise<Record<string, unknown>> {
  const usuario = auth.currentUser;
  if (usuario === null) throw new Error('Sem login.');
  const token = await usuario.getIdToken();
  const r = await pedirAoCarteiro(`${CARTEIRO}/poderes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(corpo),
  });
  const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  // Carteiro antigo (sem a rota /poderes) responde 404 "não existe".
  if (r.status === 404 && d['erro'] === 'não existe') throw new Error('Os Poderes ainda não chegaram no servidor do Loft.');
  if (!r.ok) throw new Error(typeof d['erro'] === 'string' ? d['erro'] : 'Não deu certo. Tente de novo.');
  return d;
}

function pessoa(x: unknown): PessoaDoPoder {
  const a = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return {
    uid: typeof a['uid'] === 'string' ? a['uid'] : '',
    displayName: typeof a['displayName'] === 'string' ? a['displayName'] : 'Usuário',
    initials: typeof a['initials'] === 'string' ? a['initials'] : '?',
    ...(typeof a['username'] === 'string' ? { username: a['username'] } : {}),
    ...(typeof a['photo'] === 'string' && a['photo'].startsWith('data:image/') ? { photo: a['photo'] } : {}),
  };
}

const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const txt = (v: unknown): string => (typeof v === 'string' ? v : '');
const missao = (v: unknown): { faltam: number; premio: number } => {
  const m = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  return { faltam: numero(m['faltam']), premio: numero(m['premio']) };
};

export async function estadoDosPoderes(): Promise<EstadoDosPoderes> {
  const d = await chamar({ acao: 'estado' });
  return {
    saldo: numero(d['saldo']),
    meusItens: numero(d['meusItens']),
    totalItens: numero(d['totalItens']),
    minhasInsignias: numero(d['minhasInsignias']),
    totalInsignias: numero(d['totalInsignias']),
    insigniasQueTenho: Array.isArray(d['insigniasQueTenho']) ? d['insigniasQueTenho'].filter((x): x is string => typeof x === 'string') : [],
    missoesHoje: missao(d['missoesHoje']),
    missoesSemana: missao(d['missoesSemana']),
    pessoas: numero(d['pessoas']),
    denuncias: (Array.isArray(d['denuncias']) ? d['denuncias'] : []).map((x: unknown) => {
      const a = (x ?? {}) as Record<string, unknown>;
      return {
        id: txt(a['id']),
        tipo: a['tipo'] === 'pv' ? 'pv' : 'grupo',
        texto: txt(a['texto']),
        kind: txt(a['kind']),
        onde: txt(a['onde']),
        motivo: txt(a['motivo']),
        detalhe: txt(a['detalhe']),
        em: txt(a['em']),
        autor: pessoa(a['autor']),
        quem: pessoa(a['quem']),
      };
    }),
    banidos: (Array.isArray(d['banidos']) ? d['banidos'] : []).map((x: unknown) => ({ ...pessoa(x), em: txt((x as Record<string, unknown> | null)?.['em']) })),
  };
}

export const porMoedas = (q: number): Promise<unknown> => chamar({ acao: 'moedas', q });
export const liberarCosmeticos = (): Promise<unknown> => chamar({ acao: 'cosmeticos' });
export const ganharInsignias = (id?: string): Promise<unknown> => chamar(id === undefined ? { acao: 'insignias' } : { acao: 'insignias', id });
export async function completarMissoes(qual: 'hoje' | 'semana'): Promise<{ pagas: number; moedas: number }> {
  const d = await chamar({ acao: 'missoes', qual });
  return { pagas: numero(d['pagas']), moedas: numero(d['moedas']) };
}
export const darPresente = (uid: string, tipo: TipoDePresente, valor: string | number, bilhete: string): Promise<unknown> => chamar({ acao: 'presente', uid, tipo, valor, bilhete });
export async function mandarAviso(titulo: string, texto: string): Promise<number> {
  return numero((await chamar({ acao: 'aviso', titulo, texto }))['pessoas']);
}
export const resolverDenuncia = (denuncia: string, apagar: boolean): Promise<unknown> => chamar({ acao: apagar ? 'apagar' : 'ignorar', denuncia });
export const banirDoLoft = (uid: string, banir: boolean): Promise<unknown> => chamar({ acao: banir ? 'banir' : 'desbanir', uid });

/** Todo mundo: denunciar a mensagem de outra pessoa. */
export const denunciarMensagem = (tipo: 'grupo' | 'pv', mensagem: string, motivo: string, detalhe: string): Promise<unknown> => chamar({ acao: 'denunciar', tipo, mensagem, motivo, detalhe });

/** Quem ganhou: abrir o presente do criador. */
export const abrirPresenteDoCriador = (mensagem: string): Promise<unknown> => chamar({ acao: 'abrir', mensagem });

/* ------------------------------ o aviso para todo mundo ------------------------------ */

export interface AvisoDoLoft {
  id: string;
  titulo: string;
  texto: string;
  em: string;
}

const VISTOS = 'loft:avisos-vistos';
const VALE_POR = 7 * 86_400_000;

function vistos(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(VISTOS) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function marcarAvisoVisto(id: string): void {
  try {
    localStorage.setItem(VISTOS, JSON.stringify([...vistos().filter((x) => x !== id), id].slice(-20)));
  } catch {
    // Sem localStorage: só aparece de novo na próxima vez.
  }
}

/** Ouve `config/aviso`: um aviso novo (de até 7 dias), que este aparelho ainda não mostrou, aparece uma vez. */
export function ouvirAvisoDoLoft(mostrar: (a: AvisoDoLoft) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'config', 'aviso'),
    (snap) => {
      const d = snap.data();
      if (d === undefined) return;
      const a: AvisoDoLoft = { id: txt(d['id']), titulo: txt(d['titulo']), texto: txt(d['texto']), em: txt(d['em']) };
      if (a.id === '' || a.titulo === '' || vistos().includes(a.id)) return;
      if (!(Date.now() - Date.parse(a.em) < VALE_POR)) return;
      mostrar(a);
    },
    () => undefined,
  );
}

/** Ouve `banidosDoLoft/{eu}`: true = a conta foi banida do Loft. */
export function ouvirBanimento(uid: string, aoMudar: (banido: boolean) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'banidosDoLoft', uid),
    (snap) => aoMudar(snap.exists()),
    () => undefined,
  );
}
