/**
 * 1.0 EVENTOS DO SERVIDOR — o lado do carteiro:
 *   POST /eventos-grupo { acao: 'mudou', id }     a hora mudou: avisa quem vai
 *   POST /eventos-grupo { acao: 'cancelar', id }  apaga e avisa quem ia
 *   cron de 5 em 5 minutos                        15 minutos antes e na hora
 *   cron de hora em hora                          o de toda semana vai para a próxima
 * Só avisa quem marcou "Eu vou". O "Não perturbe" segura (avisarPessoa).
 */

import { SEMANA_MS, diaPorExtenso, proximaVez } from '../../src/lib/eventos-datas';
import { gravarTudo as gravarEApagar } from './cargos';
import { avisarPessoa, firestore, json, ler, lerCampos, quemChamou, raiz } from './index';
import type { Env } from './index';
import { consultar, gravarTudo } from './insignias';

type Dados = Record<string, unknown>;

/** Avisa quem vai (e ainda é do servidor), menos quem fez a mudança. */
async function avisarQuemVai(env: Env, id: string, ev: Dados, aviso: string, texto: string, menos = ''): Promise<number> {
  const grupo = String(ev['groupId'] ?? '');
  const g = await ler(env, `groups/${grupo}`);
  if (g === null) return 0;
  const vao = Object.entries((ev['respostas'] ?? {}) as Dados).flatMap(([u, r]) => (r === 'vou' && u !== menos ? [u] : []));
  const avisados = await Promise.all(
    vao.map(async (para) => {
      if ((await ler(env, `memberships/${grupo}_${para}`)) === null) return 0;
      await avisarPessoa(env, para, {
        tipo: 'evento',
        mensagem: `evento-${id}-${aviso}`,
        de: String(ev['titulo'] ?? 'Evento'),
        onde: String(g['name'] ?? 'Servidor'),
        texto,
        conversa: `evento:${id}`,
        abrir: `grupo/${grupo}`,
      });
      return 1;
    }).map((p) => p.catch(() => 0)),
  );
  return avisados.reduce<number>((a, b) => a + b, 0);
}

/** Quem criou, o dono ou quem tem "Criar eventos" (a mesma conta das regras do banco). */
async function podeMexer(env: Env, uid: string, ev: Dados): Promise<boolean> {
  const grupo = String(ev['groupId'] ?? '');
  const [g, m] = await Promise.all([ler(env, `groups/${grupo}`), ler(env, `memberships/${grupo}_${uid}`)]);
  if (g === null || m === null) return false;
  if (g['ownerId'] === uid) return true;
  if (typeof m['castigoAte'] === 'string' && Date.parse(m['castigoAte']) > Date.now()) return false;
  const perms = Array.isArray(m['perms']) ? m['perms'] : [];
  return ev['criador'] === uid || perms.includes('administrador') || perms.includes('criar-eventos');
}

export async function rotaEventosDoGrupo(req: Request, env: Env): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const corpo = (await req.json().catch(() => null)) as Dados | null;
  const acao = corpo?.['acao'];
  const id = typeof corpo?.['id'] === 'string' && /^[A-Za-z0-9]{1,40}$/.test(corpo['id']) ? corpo['id'] : null;
  if (id === null || (acao !== 'mudou' && acao !== 'cancelar')) return json({ erro: 'pedido errado' }, 400);
  const ev = await ler(env, `eventosDoGrupo/${id}`);
  if (ev === null) return acao === 'cancelar' ? json({ ok: true, avisados: 0 }) : json({ erro: 'Esse evento não existe mais.' }, 404);
  if (!(await podeMexer(env, uid, ev))) return json({ erro: 'Você não tem permissão para isso.' }, 403);

  if (acao === 'cancelar') {
    await gravarEApagar(env, [{ apagar: `eventosDoGrupo/${id}` }, { apagar: `capasDeEvento/${id}` }]);
    return json({ ok: true, avisados: await avisarQuemVai(env, id, ev, 'cancelado', 'Foi cancelado', uid) });
  }
  const quando = String(ev['quando']);
  const diferenca = Date.parse(quando) - Date.parse(String(ev['avisado'] ?? quando));
  // O de toda semana que só andou para a próxima não mudou de hora.
  if (diferenca === 0 || (ev['semanal'] === true && diferenca % SEMANA_MS === 0)) return json({ ok: true, avisados: 0 });
  await gravarTudo(env, [{ caminho: `eventosDoGrupo/${id}`, definir: { avisado: quando } }]);
  return json({ ok: true, avisados: await avisarQuemVai(env, id, ev, `mudou-${Date.now()}`, `Mudou para ${diaPorExtenso(quando)}`, uid) });
}

/** De 5 em 5 minutos: quem começa em até 15 minutos e quem acabou de começar. Cada aviso uma vez só. */
export async function lembrarEventosDoGrupo(env: Env, agora = Date.now()): Promise<number> {
  const limite = (op: string, ms: number): Dados => ({ fieldFilter: { field: { fieldPath: 'quando' }, op, value: { stringValue: new Date(ms).toISOString() } } });
  const r = await firestore(env, `${raiz(env)}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'eventosDoGrupo' }],
        where: { compositeFilter: { op: 'AND', filters: [limite('GREATER_THAN', agora - 10 * 60_000), limite('LESS_THAN_OR_EQUAL', agora + 15.5 * 60_000)] } },
        limit: 200,
      },
    }),
  });
  if (!r.ok) throw new Error(`Firestore ${r.status} nos lembretes dos eventos`);
  const linhas = (await r.json()) as { document?: { name: string; fields?: Dados } }[];
  let n = 0;
  for (const l of linhas) {
    if (l.document === undefined) continue;
    const id = l.document.name.split('/').at(-1)!;
    const ev = lerCampos(l.document.fields ?? {});
    const comeca = Date.parse(String(ev['quando']));
    const falta = Math.round((comeca - agora) / 60_000);
    const aviso = `${falta > 0 ? 'antes' : 'hora'}_${comeca}`;
    if (!(await gravarTudo(env, [{ caminho: `marcasDeConquista/evg_${aviso}_${id}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true }]))) continue;
    n += await avisarQuemVai(env, id, ev, aviso, falta > 0 ? `Começa em ${falta} ${falta === 1 ? 'minuto' : 'minutos'}` : 'Começou agora');
  }
  return n;
}

/** De hora em hora: o evento de toda semana que já acabou vai para a próxima. */
export async function avancarEventosDaSemana(env: Env, agora = Date.now()): Promise<number> {
  let n = 0;
  for (const { id, dados } of await consultar(env, 'eventosDoGrupo', [['semanal', 'EQUAL', true]], ['quando'])) {
    const quando = proximaVez(String(dados['quando']), true, agora);
    if (quando === dados['quando']) continue;
    await gravarEApagar(env, [{ atualizar: `eventosDoGrupo/${id}`, dados: { quando, avisado: quando } }]);
    n++;
  }
  return n;
}
