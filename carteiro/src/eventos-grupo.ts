/**
 * 0.17.5 EVENTOS DE GRUPO — o lado do carteiro:
 *   POST /eventos-grupo { acao: 'marcou', id }  avisa o grupo do evento novo
 *   cron (de hora em hora)                       lembra quem vai/talvez, 1 h antes
 * Respeita o grupo silenciado e o "Não perturbe". Cada aviso uma vez só.
 */

import { avisarPessoa, firestore, json, ler, lerCampos, quemChamou, raiz } from './index';
import type { Env } from './index';
import { consultar, gravarTudo } from './insignias';

type Dados = Record<string, unknown>;

function textoDoQuando(iso: string): string {
  const d = new Date(Date.parse(iso) - 3 * 3600_000);
  const dias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const hora = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  return `${dias[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}, ${hora}`;
}

async function silenciou(env: Env, uid: string, grupo: string): Promise<boolean> {
  const s = await ler(env, `silencios/${uid}`).catch(() => null);
  const v = ((s?.['mapa'] ?? {}) as Dados)[`g_${grupo}`];
  return v === 'sempre' || (typeof v === 'string' && Date.parse(v) > Date.now());
}

export async function rotaEventosDoGrupo(req: Request, env: Env): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const corpo = (await req.json().catch(() => null)) as Dados | null;
  const id = typeof corpo?.['id'] === 'string' && /^[A-Za-z0-9]{1,40}$/.test(corpo['id']) ? corpo['id'] : null;
  if (corpo?.['acao'] !== 'marcou' || id === null) return json({ erro: 'pedido errado' }, 400);
  const ev = await ler(env, `eventosDoGrupo/${id}`);
  if (ev === null || ev['criador'] !== uid) return json({ erro: 'evento de outra pessoa' }, 403);
  const marca = await gravarTudo(env, [{ caminho: `marcasDeConquista/evg_marcou_${id}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true }]);
  if (!marca) return json({ ok: true, repetido: true });
  const grupo = String(ev['groupId'] ?? '');
  const [g, quem] = await Promise.all([ler(env, `groups/${grupo}`), ler(env, `users/${uid}`)]);
  const nome = typeof quem?.['displayName'] === 'string' ? quem['displayName'] : 'Alguém';
  const membros = await consultar(env, 'memberships', [['groupId', 'EQUAL', grupo]], ['memberId'], 500);
  let n = 0;
  for (const m of membros) {
    const para = String(m.dados['memberId'] ?? '');
    if (para === '' || para === uid || (await silenciou(env, para, grupo))) continue;
    await avisarPessoa(env, para, {
      mensagem: `evg-${id}-${para}`,
      de: nome,
      deUid: uid,
      onde: `${String(g?.['name'] ?? 'Servidor')} · Eventos`,
      texto: `📅 marcou: ${String(ev['titulo'] ?? 'um evento')} · ${textoDoQuando(String(ev['quando']))}`,
      conversa: '',
      abrir: `grupo/${grupo}`,
    }).catch(() => undefined);
    n++;
  }
  return json({ ok: true, avisados: n });
}

/** O cron: eventos que começam na próxima hora → lembra quem vai/talvez. */
export async function lembrarEventosDoGrupo(env: Env): Promise<number> {
  const agora = new Date();
  const daquiUmaHora = new Date(agora.getTime() + 75 * 60_000);
  const r = await firestore(env, `${raiz(env)}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'eventosDoGrupo' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'quando' }, op: 'GREATER_THAN', value: { stringValue: agora.toISOString() } } },
              { fieldFilter: { field: { fieldPath: 'quando' }, op: 'LESS_THAN_OR_EQUAL', value: { stringValue: daquiUmaHora.toISOString() } } },
            ],
          },
        },
        limit: 200,
      },
    }),
  });
  if (!r.ok) return 0;
  const linhas = (await r.json()) as { document?: { name: string; fields?: Dados } }[];
  let n = 0;
  for (const l of linhas) {
    if (l.document === undefined) continue;
    const id = l.document.name.split('/').at(-1)!;
    const ev = lerCampos(l.document.fields ?? {});
    const nova = await gravarTudo(env, [{ caminho: `marcasDeConquista/evg_lembrou_${id}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true }]);
    if (!nova) continue;
    const grupo = String(ev['groupId'] ?? '');
    const g = await ler(env, `groups/${grupo}`).catch(() => null);
    for (const [para, resp] of Object.entries((ev['respostas'] ?? {}) as Dados)) {
      if ((resp !== 'vou' && resp !== 'talvez') || (await silenciou(env, para, grupo))) continue;
      await avisarPessoa(env, para, {
        mensagem: `evg-lembrete-${id}-${para}`,
        de: 'Loftchat',
        onde: `${String(g?.['name'] ?? 'Servidor')} · Eventos`,
        texto: `⏰ ${String(ev['titulo'] ?? 'O evento')} começa ${textoDoQuando(String(ev['quando'])).split(', ')[1] === undefined ? 'em breve' : `às ${textoDoQuando(String(ev['quando'])).split(', ')[1]}`}!`,
        conversa: '',
        abrir: `grupo/${grupo}`,
      }).catch(() => undefined);
      n++;
    }
  }
  return n;
}
