import { CARTEIRO, pedirAoCarteiro } from './avisos';
import { auth } from './firebase';
import listaDePatches from '../../patches.json';

/**
 * Patch 10: os números do Loft para o Painel do Criador. Quem soma é o
 * carteiro (só para a conta do criador); o app só recebe os totais —
 * nunca o aparelho de cada pessoa.
 */

export type Sistema = 'windows' | 'linux' | 'macos' | 'android' | 'ios' | 'chromeos' | 'outro';
export type Jeito = 'app' | 'programa' | 'site';

export interface PainelDoCriador {
  /** 1.0: de onde vieram as contas, e os convites comprados / prêmios pagos. (Carteiro antigo: não vem.) */
  origem?: { convite: number; direto: number; antes: number; pagos: number; comprados: number };
  pessoas: {
    total: number;
    hoje: number;
    semana: number;
    mes: number;
    /** Contas novas nas últimas 8 semanas (a mais antiga primeiro). */
    novas: number[];
  };
  aparelhos: {
    /** Quantas pessoas já têm aparelho anotado. */
    pessoas: number;
    sistemas: Partial<Record<Sistema, number>>;
    jeitos: Partial<Record<Jeito, number>>;
  };
  /** Versão que cada pessoa usou por último (número de máquina). */
  versoes: Array<{ versao: string; pessoas: number }>;
  economia: {
    circulando: number;
    gastos: number;
    vendidos: number;
    maisVendidos: Array<{ id: string; vendas: number }>;
  };
}

export async function buscarPainel(): Promise<PainelDoCriador> {
  const usuario = auth.currentUser;
  if (usuario === null) throw new Error('Sem login.');
  const token = await usuario.getIdToken();
  const r = await pedirAoCarteiro(`${CARTEIRO}/criador`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ acao: 'painel' }),
  });
  const dados = (await r.json().catch(() => null)) as (PainelDoCriador & { erro?: string }) | null;
  if (!r.ok || dados === null) throw new Error(dados?.erro ?? 'Não deu para buscar os números agora.');
  return dados;
}

const PATCHES = listaDePatches as Array<{ patch: number; versao: string; maquina: string }>;

/** "Patch 9" para o número de máquina de um patch; senão a versão como está. */
export function nomeDaVersao(maquina: string): string {
  const p = PATCHES.find((x) => x.maquina === maquina);
  return p === undefined ? maquina : `${p.versao} · Patch ${p.patch}`;
}
