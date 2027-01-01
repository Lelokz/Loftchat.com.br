import { publicProfile } from '../../lib/friends';
import { EVENTO_VAZIO, eventoChegando, eventoNoAr, ouvirMeuEvento, pediLembrete, recordesDe } from '../../lib/eventos-app';
import type { MeuEvento } from '../../lib/eventos-app';
import type { Evento, Recordes } from '../../lib/eventos';
import { mudarMeuSom, ouvirCosmeticos, ouvirMoedas, ouvirVendas } from '../../lib/loja';
import type { MinhasMoedas } from '../../lib/loja';
import type { Visual } from '../../lib/cosmeticos';
import { ligarMissoes } from '../../lib/missoes-app';
import type { UserProfile } from '../../types/models';
import { aoMudarTeste, emTeste } from '../../lib/modo-teste';
import { comecarTeste, itensDoTeste, lembreteNoTeste, meuEventoNoTeste, saldoDoTeste, temNoTeste, visualDoTeste } from '../../lib/modo-teste-dados';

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
let recordes: { quando: number; mapa: Map<string, Recordes> } | null = null;

function avisar(): void {
  window.dispatchEvent(new Event(EVENTO));
}

export function aoMudarPrivado(f: () => void): () => void {
  // 0.20: vários avisos seguidos (ao abrir vêm uns dez) viram um redesenho só.
  let espera: number | undefined;
  const juntar = (): void => {
    espera ??= window.setTimeout(() => {
      espera = undefined;
      f();
    }, 30);
  };
  window.addEventListener(EVENTO, juntar);
  return () => {
    window.clearTimeout(espera);
    window.removeEventListener(EVENTO, juntar);
  };
}

/** No modo de teste as telas leem o Loft de mentira (moedas ∞, itens e evento na memória). */
export const dadosDoPrivado = {
  moedas: (): number | null => (emTeste() ? saldoDoTeste() : (moedas?.saldo ?? null)),
  ultimoGanho: (): MinhasMoedas['ultimo'] => (emTeste() ? null : (moedas?.ultimo ?? null)),
  tem: (id: string): boolean => (emTeste() ? temNoTeste(id) : tem.has(id)),
  todosQueTenho: (): ReadonlySet<string> => (emTeste() ? itensDoTeste() : tem),
  visual: (): Visual => (emTeste() ? visualDoTeste() : visual),
  perfil: (): UserProfile | null => perfil,
  meuEvento: (): MeuEvento => (emTeste() ? meuEventoNoTeste() : meuEvento),
  vendas: (): ReadonlyMap<string, number> => vendas,
  lembrete: (): boolean | null => (emTeste() ? lembreteNoTeste() : lembrete),
};

/** Entrar no modo de teste: o teste começa com o que eu tenho e uso de verdade. */
export function comecarTesteComOQueTenho(): void {
  comecarTeste(tem, visual);
}

/** Troca o que eu uso (depois de salvar) — a tela e o som de mensagem já mudam. */
export function mudarMeuVisual(novo: Visual): void {
  if (!emTeste()) visual = novo;
  mudarMeuSom(novo.som);
  avisar();
}

export function mudarLembrete(quer: boolean): void {
  if (!emTeste()) lembrete = quer;
  avisar();
}

/** Os recordes dos amigos no evento (lê de novo no máximo a cada 60 s). */
export async function recordesDosAmigos(uids: string[], e: Evento, forcar = false): Promise<Map<string, Recordes>> {
  if (!forcar && recordes !== null && Date.now() - recordes.quando < 60_000) return recordes.mapa;
  const mapa = await recordesDe(uids, e).catch(() => new Map<string, Recordes>());
  recordes = { quando: Date.now(), mapa };
  avisar();
  return mapa;
}

export function recordesJaLidos(): Map<string, Recordes> | null {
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
  // O evento no ar muda quando o criador lança (ou no teste, ao trocar o dia): ouve de novo.
  let doEvento: { id: string; parar: () => void } | null = null;
  const religarEvento = (): void => {
    const ev = emTeste() ? null : eventoNoAr();
    if ((doEvento?.id ?? null) === (ev?.id ?? null)) return;
    doEvento?.parar();
    doEvento = null;
    meuEvento = EVENTO_VAZIO;
    if (ev !== null) {
      doEvento = {
        id: ev.id,
        parar: ouvirMeuEvento(uid, ev, (m) => {
          meuEvento = m;
          avisar();
        }),
      };
    }
  };
  religarEvento();
  window.addEventListener(EVENTO, religarEvento);
  paradas.push(() => {
    window.removeEventListener(EVENTO, religarEvento);
    doEvento?.parar();
  });
  // No teste: cada mudança (comprar, usar, jogar, trocar o dia) redesenha as telas.
  paradas.push(aoMudarTeste(avisar));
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
