import { publicProfile } from '../../lib/friends';
import { EVENTO_VAZIO, eventoChegando, eventoNoAr, ouvirMeuEvento, pediLembrete, recordesDe } from '../../lib/eventos-app';
import type { MeuEvento } from '../../lib/eventos-app';
import type { Evento, JogoDoEvento } from '../../lib/eventos';
import { mudarMeuSom, ouvirCosmeticos, ouvirMoedas, ouvirVendas } from '../../lib/loja';
import type { MinhasMoedas } from '../../lib/loja';
import type { Visual } from '../../lib/cosmeticos';
import { ligarMissoes } from '../../lib/missoes-app';
import type { UserProfile } from '../../types/models';

/**
 * 0.19.5 O QUE AS TELAS DO PRIVADO OUVEM, num lugar só (ligado uma vez ao
 * entrar): as Loft Coins, o que eu tenho e uso, o meu progresso no evento, as
 * vendas da Loja e as missões. Mudou algo: `loft:privado-mudou`.
 */

const EVENTO = 'loft:privado-mudou';

let moedas: MinhasMoedas | null = null;
let tem = new Set<string>();
let visual: Visual = {};
let perfil: UserProfile | null = null;
let meuEvento: MeuEvento = EVENTO_VAZIO;
let vendas = new Map<string, number>();
let lembrete: boolean | null = null;
let recordes: { quando: number; mapa: Map<string, Record<JogoDoEvento, number>> } | null = null;

function avisar(): void {
  window.dispatchEvent(new Event(EVENTO));
}

export function aoMudarPrivado(f: () => void): () => void {
  window.addEventListener(EVENTO, f);
  return () => window.removeEventListener(EVENTO, f);
}

export const dadosDoPrivado = {
  moedas: (): number | null => moedas?.saldo ?? null,
  ultimoGanho: (): MinhasMoedas['ultimo'] => moedas?.ultimo ?? null,
  tem: (id: string): boolean => tem.has(id),
  todosQueTenho: (): ReadonlySet<string> => tem,
  visual: (): Visual => visual,
  perfil: (): UserProfile | null => perfil,
  meuEvento: (): MeuEvento => meuEvento,
  vendas: (): ReadonlyMap<string, number> => vendas,
  lembrete: (): boolean | null => lembrete,
};

/** Troca o que eu uso (depois de salvar) — a tela e o som de mensagem já mudam. */
export function mudarMeuVisual(novo: Visual): void {
  visual = novo;
  mudarMeuSom(novo.som);
  avisar();
}

export function mudarLembrete(quer: boolean): void {
  lembrete = quer;
  avisar();
}

/** Os recordes dos amigos no evento (lê de novo no máximo a cada 60 s). */
export async function recordesDosAmigos(uids: string[], e: Evento, forcar = false): Promise<Map<string, Record<JogoDoEvento, number>>> {
  if (!forcar && recordes !== null && Date.now() - recordes.quando < 60_000) return recordes.mapa;
  const mapa = await recordesDe(uids, e).catch(() => new Map<string, Record<JogoDoEvento, number>>());
  recordes = { quando: Date.now(), mapa };
  avisar();
  return mapa;
}

export function recordesJaLidos(): Map<string, Record<JogoDoEvento, number>> | null {
  return recordes?.mapa ?? null;
}

export function ligarDadosDoPrivado(uid: string): () => void {
  const paradas: Array<() => void> = [];
  paradas.push(
    ouvirMoedas(uid, (m) => {
      moedas = m;
      avisar();
    }),
  );
  paradas.push(
    ouvirCosmeticos(uid, (t) => {
      tem = t;
      avisar();
    }),
  );
  paradas.push(
    ouvirVendas((v) => {
      vendas = v;
      avisar();
    }),
  );
  paradas.push(ligarMissoes(uid));
  const ev = eventoNoAr();
  if (ev !== null) {
    paradas.push(
      ouvirMeuEvento(uid, ev, (m) => {
        meuEvento = m;
        avisar();
      }),
    );
  }
  const chegando = eventoChegando();
  if (chegando !== null) {
    void pediLembrete(uid, chegando).then((q) => {
      lembrete = q;
      avisar();
    });
  }
  void publicProfile(uid)
    .then((p) => {
      perfil = p;
      visual = p?.visual ?? {};
      mudarMeuSom(visual.som);
      avisar();
    })
    .catch(() => undefined);
  return () => {
    for (const p of paradas) p();
    moedas = null;
    tem = new Set();
    visual = {};
    perfil = null;
    meuEvento = EVENTO_VAZIO;
    recordes = null;
  };
}
