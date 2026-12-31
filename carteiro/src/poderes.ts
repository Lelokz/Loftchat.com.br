/**
 * 1.0 OS PODERES DO CRIADOR — valem de verdade, na conta dele.
 *
 * Só o criador (o @ de env.CRIADOR):
 *   POST /poderes { acao: 'estado' }                          os números da aba Poderes
 *   POST /poderes { acao: 'moedas', q }                       Loft Coins no próprio saldo
 *   POST /poderes { acao: 'cosmeticos' }                      todos os cosméticos
 *   POST /poderes { acao: 'insignias', id? }                  todas as insígnias (ou uma)
 *   POST /poderes { acao: 'missoes', qual }                   completa as de hoje / da semana (e paga)
 *   POST /poderes { acao: 'presente', uid, tipo, valor, bilhete }
 *                                                             presente no privado (moedas, cosmético, insígnia)
 *   POST /poderes { acao: 'aviso', titulo, texto }            aviso para todo mundo
 *   POST /poderes { acao: 'apagar' | 'ignorar', denuncia }    resolve uma denúncia
 *   POST /poderes { acao: 'banir' | 'desbanir', uid }         banir do Loft inteiro (ou tirar)
 *
 * Qualquer pessoa:
 *   POST /poderes { acao: 'denunciar', tipo, mensagem, motivo, detalhe }
 *   POST /poderes { acao: 'abrir', mensagem }                 abre o presente do criador
 *
 * As denúncias moram em `denuncias/{tipo}_{mensagem}_{quem}` (só o carteiro
 * lê e grava). O banimento em `banidosDoLoft/{uid}` (a pessoa lê o dela; o
 * app mostra a tela de conta banida, o carteiro recusa tudo dela e as regras
 * não deixam ela mandar mensagem nem entrar em servidor). O aviso em
 * `config/aviso` (todo mundo lê) + notificação para cada um.
 */

import { COSMETICOS, COSMETICO_POR_ID } from '../../src/lib/cosmeticos';
import { INSIGNIAS, POR_ID } from '../../src/lib/insignias';
import { listar } from './criador';
import { criadorDe } from './especiais';
import { avisarPessoa, esquecerBanimento, firestore, json, ler, lerVarios, nomeCompleto, quemChamou, raiz } from './index';
import type { Env } from './index';
import { gravarTudo } from './insignias';
import type { Escrita } from './insignias';
import { completarMissoes, situacaoDasMissoes } from './missoes';
import { escritaDeMoedas } from './moedas';

type Dados = Record<string, unknown>;

const ID = /^[A-Za-z0-9]{10,40}$/;
const MSG = /^[A-Za-z0-9_-]{1,64}$/;
const DEN = /^(grupo|pv)_[A-Za-z0-9_-]{1,64}_[A-Za-z0-9]{10,40}$/;
const MOTIVOS = ['Golpe ou link falso', 'Ofensa ou assédio', 'Ameaça', 'Conteúdo impróprio', 'Spam', 'Outro motivo'];
/** As especiais que dão brilho no nome têm o caminho delas (Insígnias especiais). */
const NAO_DA_DE_PRESENTE = new Set(['criador', 'confidente', 'testador']);
const MAX_MOEDAS = 1_000_000;

const texto = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const par = (a: string, b: string): string => (a < b ? `${a}_${b}` : `${b}_${a}`);

interface Pessoa {
  uid: string;
  displayName: string;
  initials: string;
  username?: string;
  photo?: string;
}

function pessoa(uid: string, u: Dados | null): Pessoa {
  return {
    uid,
    displayName: typeof u?.['displayName'] === 'string' ? u['displayName'] : 'Conta apagada',
    initials: typeof u?.['initials'] === 'string' ? u['initials'] : '?',
    ...(typeof u?.['username'] === 'string' ? { username: u['username'] } : {}),
    ...(typeof u?.['photo'] === 'string' && u['photo'].startsWith('data:image/') ? { photo: u['photo'] } : {}),
  };
}

/** Escritas com apagar (o gravarTudo não apaga). */
async function apagarDocs(env: Env, caminhos: string[]): Promise<void> {
  if (caminhos.length === 0) return;
  const r = await firestore(env, `${raiz(env)}:commit`, { method: 'POST', body: JSON.stringify({ writes: caminhos.map((c) => ({ delete: nomeCompleto(env, c) })) }) });
  if (!r.ok) throw new Error(`Firestore ${r.status} apagando`);
}

/** Quantas pessoas têm conta no Loft. */
async function quantasPessoas(env: Env): Promise<number> {
  const r = await firestore(env, `${raiz(env)}:runAggregationQuery`, {
    method: 'POST',
    body: JSON.stringify({ structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: 'users' }] }, aggregations: [{ alias: 'n', count: {} }] } }),
  });
  if (!r.ok) return 0;
  const linhas = (await r.json()) as { result?: { aggregateFields?: { n?: { integerValue?: string } } } }[];
  return Number(linhas[0]?.result?.aggregateFields?.n?.integerValue ?? 0);
}

/** O uid do criador (pelo @ guardado em usernames). */
async function uidDoCriador(env: Env): Promise<string | null> {
  const d = await ler(env, `usernames/${criadorDe(env)}`);
  return typeof d?.['uid'] === 'string' ? d['uid'] : null;
}

/** Denúncias por pessoa (memória do carteiro): no máximo 20 por hora. */
const denunciasPorPessoa = new Map<string, { n: number; desde: number }>();
function denunciouDemais(uid: string): boolean {
  const agora = Date.now();
  const c = denunciasPorPessoa.get(uid);
  if (c === undefined || agora - c.desde > 3_600_000) {
    denunciasPorPessoa.set(uid, { n: 1, desde: agora });
    return false;
  }
  c.n += 1;
  return c.n > 20;
}

/* ------------------------------ o que a pessoa recebe ------------------------------ */

/** As escritas que entregam um presente (ou um poder) a alguém. */
async function escritasDoPresente(env: Env, uid: string, tipo: string, valor: unknown, motivo: string): Promise<Escrita[] | null> {
  const agora = new Date().toISOString();
  if (tipo === 'moedas') {
    const q = Math.floor(Number(valor));
    if (!Number.isFinite(q) || q < 1 || q > MAX_MOEDAS) return null;
    return [escritaDeMoedas(uid, q, motivo)];
  }
  if (tipo === 'cosmetico') {
    const id = String(valor);
    if (!COSMETICO_POR_ID.has(id)) return null;
    return [{ caminho: `cosmeticos/${uid}`, definir: { [`tem.${id}`]: agora } }];
  }
  if (tipo === 'insignia') {
    const ins = POR_ID.get(String(valor));
    if (ins === undefined) return null;
    const doc = await ler(env, `insignias/${uid}`);
    const n = (doc?.['n'] ?? {}) as Dados;
    const definir: Dados = { [`tem.${ins.id}`]: agora, atualizadoEm: agora };
    if (ins.conta !== undefined && Number(n[ins.conta] ?? 0) < ins.alvo) definir[`n.${ins.conta}`] = ins.alvo;
    return [{ caminho: `insignias/${uid}`, definir }];
  }
  return null;
}

/* ------------------------------ a rota ------------------------------ */

export async function rotaPoderes(req: Request, env: Env): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const corpo = ((await req.json().catch(() => null)) ?? {}) as Dados;
  const acao = corpo['acao'];

  /* -------- qualquer pessoa: denunciar -------- */
  if (acao === 'denunciar') {
    const tipo = corpo['tipo'] === 'pv' ? 'pv' : corpo['tipo'] === 'grupo' ? 'grupo' : null;
    const id = typeof corpo['mensagem'] === 'string' && MSG.test(corpo['mensagem']) ? corpo['mensagem'] : null;
    const motivo = MOTIVOS.includes(String(corpo['motivo'])) ? String(corpo['motivo']) : null;
    if (tipo === null || id === null || motivo === null) return json({ erro: 'pedido errado' }, 400);
    if (denunciouDemais(uid)) return json({ erro: 'Muitas denúncias seguidas. Tente daqui a pouco.' }, 429);
    const msg = await ler(env, `${tipo === 'pv' ? 'dmMessages' : 'messages'}/${id}`);
    if (msg === null) return json({ erro: 'Essa mensagem não existe mais.' }, 404);
    const autor = String(msg['authorId'] ?? '');
    if (autor === uid) return json({ erro: 'Essa mensagem é sua.' }, 400);
    let onde = 'privado';
    if (tipo === 'pv') {
      if (!String(msg['threadId'] ?? '').split('_').includes(uid)) return json({ erro: 'Essa mensagem não é de uma conversa sua.' }, 403);
    } else {
      const grupo = String(msg['groupId'] ?? '');
      const canal = String(msg['channelId'] ?? '');
      const [membro, g, c] = await lerVarios(env, [`memberships/${grupo}_${uid}`, `groups/${grupo}`, `channels/${canal}`]);
      if (membro === null) return json({ erro: 'Você não está nesse servidor.' }, 403);
      onde = `#${String(c?.['name'] ?? 'canal')} · ${String(g?.['name'] ?? 'servidor')}`;
    }
    const agora = new Date().toISOString();
    const caminho = `denuncias/${tipo}_${id}_${uid}`;
    const nova = await gravarTudo(env, [
      {
        caminho,
        soSeNaoExiste: true,
        definir: {
          tipo,
          mensagem: id,
          autorId: autor,
          quem: uid,
          texto: String(msg['body'] ?? '').slice(0, 600),
          kind: String(msg['kind'] ?? 'text'),
          onde: onde.slice(0, 120),
          motivo,
          detalhe: texto(corpo['detalhe'], 300),
          em: agora,
        },
      },
    ]);
    if (nova) {
      const criador = await uidDoCriador(env);
      if (criador !== null && criador !== uid) {
        await avisarPessoa(env, criador, { mensagem: `denuncia-${tipo}-${id}-${uid}`, de: 'Loftchat', onde: 'Moderação', texto: `Nova denúncia: ${motivo}.`, conversa: '', abrir: '' }).catch(() => undefined);
      }
    }
    return json({ ok: true });
  }

  /* -------- quem ganhou: abrir o presente do criador -------- */
  if (acao === 'abrir') {
    const id = typeof corpo['mensagem'] === 'string' && MSG.test(corpo['mensagem']) ? corpo['mensagem'] : null;
    if (id === null) return json({ erro: 'pedido errado' }, 400);
    const msg = await ler(env, `dmMessages/${id}`);
    const p = msg?.['presenteCriador'] as Dados | undefined;
    if (msg === null || p === undefined) return json({ erro: 'esse presente não existe' }, 404);
    if (!String(msg['threadId'] ?? '').split('_').includes(uid) || msg['authorId'] === uid) return json({ erro: 'esse presente não é seu' }, 403);
    if (p['aberto'] === true) return json({ ok: true });
    const escritas = await escritasDoPresente(env, uid, String(p['tipo']), p['valor'], 'Presente do criador');
    if (escritas === null) return json({ erro: 'esse presente não vale mais' }, 410);
    const ok = await gravarTudo(env, [
      { caminho: `marcasDeConquista/presente_${id}`, definir: { em: new Date().toISOString() }, soSeNaoExiste: true },
      { caminho: `dmMessages/${id}`, definir: { 'presenteCriador.aberto': true } },
      ...escritas,
    ]);
    return json({ ok: true, jaAberto: !ok });
  }

  /* -------- daqui para baixo, só o criador -------- */
  const eu = await ler(env, `users/${uid}`);
  if (String(eu?.['username'] ?? '').toLowerCase() !== criadorDe(env)) return json({ erro: 'Só o criador do Loft tem esses poderes.' }, 403);
  const agora = new Date().toISOString();

  if (acao === 'estado') {
    const [[moedas, cosmeticos, insignias], hoje, semana, pessoas, denuncias, banidos] = await Promise.all([
      lerVarios(env, [`moedas/${uid}`, `cosmeticos/${uid}`, `insignias/${uid}`]),
      situacaoDasMissoes(env, uid, 'hoje'),
      situacaoDasMissoes(env, uid, 'semana'),
      quantasPessoas(env),
      listar(env, 'denuncias', ['tipo', 'mensagem', 'autorId', 'quem', 'texto', 'kind', 'onde', 'motivo', 'detalhe', 'em']),
      listar(env, 'banidosDoLoft', ['em']),
    ]);
    const temItens = (cosmeticos?.['tem'] ?? {}) as Dados;
    const temInsignias = (insignias?.['tem'] ?? {}) as Dados;
    const lista = denuncias.sort((a, b) => String(b.dados['em']).localeCompare(String(a.dados['em']))).slice(0, 60);
    const uids = [...new Set([...lista.flatMap((d) => [String(d.dados['autorId']), String(d.dados['quem'])]), ...banidos.map((b) => b.id)])].filter((u) => ID.test(u)).slice(0, 150);
    const perfis = await lerVarios(env, uids.map((u) => `users/${u}`));
    const porUid = new Map(uids.map((u, i) => [u, pessoa(u, perfis[i] ?? null)]));
    const de = (u: unknown): Pessoa => porUid.get(String(u)) ?? pessoa(String(u), null);
    return json({
      saldo: Number(moedas?.['saldo'] ?? 0),
      meusItens: COSMETICOS.filter((c) => temItens[c.id] !== undefined).length,
      totalItens: COSMETICOS.length,
      minhasInsignias: INSIGNIAS.filter((i) => temInsignias[i.id] !== undefined).length,
      totalInsignias: INSIGNIAS.length,
      insigniasQueTenho: Object.keys(temInsignias),
      missoesHoje: { faltam: hoje.faltam.length, premio: hoje.faltam.reduce((s, m) => s + m.moedas, 0) },
      missoesSemana: { faltam: semana.faltam.length, premio: semana.faltam.reduce((s, m) => s + m.moedas, 0) },
      pessoas,
      denuncias: lista.map((d) => ({
        id: d.id,
        tipo: d.dados['tipo'],
        texto: d.dados['texto'],
        kind: d.dados['kind'],
        onde: d.dados['onde'],
        motivo: d.dados['motivo'],
        detalhe: d.dados['detalhe'],
        em: d.dados['em'],
        autor: de(d.dados['autorId']),
        quem: de(d.dados['quem']),
      })),
      banidos: banidos.map((b) => ({ ...de(b.id), em: b.dados['em'] })),
    });
  }

  if (acao === 'moedas') {
    const q = Math.floor(Number(corpo['q']));
    if (!Number.isFinite(q) || q < 1 || q > MAX_MOEDAS) return json({ erro: `De 1 a ${MAX_MOEDAS.toLocaleString('pt-BR')} de uma vez.` }, 400);
    await gravarTudo(env, [escritaDeMoedas(uid, q, 'Poder do criador')]);
    return json({ ok: true });
  }

  if (acao === 'cosmeticos') {
    const definir: Dados = {};
    for (const c of COSMETICOS) definir[`tem.${c.id}`] = agora;
    const doc = await ler(env, `cosmeticos/${uid}`);
    const tem = (doc?.['tem'] ?? {}) as Dados;
    for (const k of Object.keys(definir)) if (tem[k.slice(4)] !== undefined) delete definir[k];
    if (Object.keys(definir).length > 0) await gravarTudo(env, [{ caminho: `cosmeticos/${uid}`, definir }]);
    return json({ ok: true, novos: Object.keys(definir).length });
  }

  if (acao === 'insignias') {
    const so = typeof corpo['id'] === 'string' ? POR_ID.get(corpo['id']) : undefined;
    if (corpo['id'] !== undefined && so === undefined) return json({ erro: 'essa insígnia não existe' }, 400);
    const doc = await ler(env, `insignias/${uid}`);
    const tem = (doc?.['tem'] ?? {}) as Dados;
    const n = (doc?.['n'] ?? {}) as Dados;
    const definir: Dados = { atualizadoEm: agora };
    for (const ins of so === undefined ? INSIGNIAS : [so]) {
      if (tem[ins.id] === undefined) definir[`tem.${ins.id}`] = agora;
      if (ins.conta !== undefined && Number(n[ins.conta] ?? 0) < ins.alvo) definir[`n.${ins.conta}`] = Math.max(ins.alvo, Number(definir[`n.${ins.conta}`] ?? 0));
    }
    await gravarTudo(env, [{ caminho: `insignias/${uid}`, definir }]);
    return json({ ok: true });
  }

  if (acao === 'missoes') {
    const qual = corpo['qual'] === 'semana' ? 'semana' : corpo['qual'] === 'hoje' ? 'hoje' : null;
    if (qual === null) return json({ erro: 'pedido errado' }, 400);
    return json({ ok: true, ...(await completarMissoes(env, uid, qual)) });
  }

  if (acao === 'presente') {
    const alvo = typeof corpo['uid'] === 'string' && ID.test(corpo['uid']) ? corpo['uid'] : null;
    const tipo = String(corpo['tipo']);
    if (alvo === null) return json({ erro: 'Escolha para quem.' }, 400);
    if (alvo === uid) return json({ erro: 'Esse é para dar para os outros.' }, 400);
    if (tipo === 'insignia' && NAO_DA_DE_PRESENTE.has(String(corpo['valor']))) return json({ erro: 'Essa é dada em Insígnias especiais.' }, 400);
    // Confere que o presente vale (sem entregar ainda: entrega quando abrir).
    const conferir = tipo === 'insignia' ? (POR_ID.has(String(corpo['valor'])) ? [] : null) : await escritasDoPresente(env, alvo, tipo, corpo['valor'], '');
    if (conferir === null) return json({ erro: 'Esse presente não vale.' }, 400);
    const quem = await ler(env, `users/${alvo}`);
    if (quem === null) return json({ erro: 'Essa pessoa não existe.' }, 404);
    const valor = tipo === 'moedas' ? Math.floor(Number(corpo['valor'])) : String(corpo['valor']);
    const msg = `pcri${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    await gravarTudo(env, [
      {
        caminho: `dmMessages/${msg}`,
        soSeNaoExiste: true,
        definir: { threadId: par(uid, alvo), authorId: uid, kind: 'text', body: '', sentAt: agora, presenteCriador: { tipo, valor, bilhete: texto(corpo['bilhete'], 140), aberto: false } },
      },
      {
        caminho: `dmThreads/${par(uid, alvo)}`,
        definir: { members: uid < alvo ? [uid, alvo] : [alvo, uid], lastMessage: { body: '🎁 Presente', authorId: uid, sentAt: agora }, lastMessageAt: agora },
      },
    ]);
    await avisarPessoa(env, alvo, {
      mensagem: msg,
      de: String(eu?.['displayName'] ?? 'Criador do Loft'),
      deUid: uid,
      onde: 'no seu privado',
      texto: 'te mandou um presente.',
      conversa: `pv:${uid}`,
      abrir: `pv/${uid}`,
    }).catch(() => undefined);
    return json({ ok: true, mensagem: msg });
  }

  if (acao === 'aviso') {
    const titulo = texto(corpo['titulo'], 60);
    const corpoDoAviso = texto(corpo['texto'], 180);
    if (titulo === '' || corpoDoAviso === '') return json({ erro: 'Escreva o título e o texto.' }, 400);
    const id = `aviso${Date.now().toString(36)}`;
    await gravarTudo(env, [{ caminho: 'config/aviso', definir: { id, titulo, texto: corpoDoAviso, em: agora } }]);
    const pessoas = (await listar(env, 'users', ['createdAt'])).map((u) => u.id).filter((u) => ID.test(u) && u !== uid);
    for (let i = 0; i < pessoas.length; i += 10) {
      await Promise.all(
        pessoas.slice(i, i + 10).map((p) =>
          avisarPessoa(env, p, { mensagem: `${id}-${p}`, de: 'Loftchat', onde: 'Aviso do Loft', texto: `${titulo} — ${corpoDoAviso}`, conversa: '', abrir: '' }).catch(() => undefined),
        ),
      );
    }
    return json({ ok: true, pessoas: pessoas.length });
  }

  if (acao === 'apagar' || acao === 'ignorar') {
    const id = typeof corpo['denuncia'] === 'string' && DEN.test(corpo['denuncia']) ? corpo['denuncia'] : null;
    if (id === null) return json({ erro: 'pedido errado' }, 400);
    const d = await ler(env, `denuncias/${id}`);
    if (d === null) return json({ ok: true });
    const tipo = String(d['tipo']);
    const mensagem = String(d['mensagem']);
    // Todas as denúncias da mesma mensagem saem juntas.
    const mesmas = (await listar(env, 'denuncias', ['tipo', 'mensagem'])).filter((x) => x.dados['tipo'] === tipo && x.dados['mensagem'] === mensagem).map((x) => `denuncias/${x.id}`);
    const caminhos = [...new Set([`denuncias/${id}`, ...mesmas])];
    if (acao === 'apagar' && MSG.test(mensagem)) caminhos.push(`${tipo === 'pv' ? 'dmMessages' : 'messages'}/${mensagem}`);
    await apagarDocs(env, caminhos);
    return json({ ok: true });
  }

  if (acao === 'banir' || acao === 'desbanir') {
    const alvo = typeof corpo['uid'] === 'string' && ID.test(corpo['uid']) ? corpo['uid'] : null;
    if (alvo === null) return json({ erro: 'pedido errado' }, 400);
    if (alvo === uid) return json({ erro: 'Você não pode se banir.' }, 400);
    if (acao === 'banir') {
      const quem = await ler(env, `users/${alvo}`);
      if (quem === null) return json({ erro: 'Essa pessoa não existe.' }, 404);
      await gravarTudo(env, [{ caminho: `banidosDoLoft/${alvo}`, definir: { em: agora } }]);
    } else {
      await apagarDocs(env, [`banidosDoLoft/${alvo}`]);
    }
    esquecerBanimento(alvo);
    return json({ ok: true });
  }

  return json({ erro: 'ação não existe' }, 400);
}
