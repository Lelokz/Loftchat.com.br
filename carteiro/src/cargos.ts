/**
 * CARGOS E PERMISSÕES (0.8.5) — o carteiro é quem GRAVA cargos e calcula o
 * que cada pessoa pode. O app pede; o carteiro confere quem pediu (token do
 * Firebase), se a pessoa pode (permissão + hierarquia) e grava como dono do
 * projeto. As regras do banco só deixam o carteiro mexer em cargos e nos
 * campos calculados das memberships (perms, topo, canais, castigoAte).
 *
 * POST /cargos  { grupo, acao, ... }  (Authorization: Bearer <token>)
 *
 * O cálculo (igual ao Discord):
 *   base = todos os cargos da pessoa (soma); quem entra recebe o Membro, e
 *   sem cargo nenhum só vê e lê;
 *   "administrador" ou dono = tudo, e passa por cima dos canais;
 *   em cada canal: @todos nega/permite → cargos negam/permitem → a pessoa
 *   nega/permite (a pessoa vence); negar "Ver canal" tira o canal inteiro.
 */

import {
  PERMISSOES_DO_ADMINISTRADOR,
  PERMISSOES_DO_CANAL,
  PERMISSOES_DO_TODOS,
  TODAS_AS_PERMISSOES,
  calcCanal,
  calcServidor,
  lerRegras,
  podeSerLivre,
  regrasQueValem,
} from '../../src/lib/permissoes';
import type { RegrasDoCanal } from '../../src/lib/permissoes';
import { firestore, json, lerCampos, nomeCompleto, quemChamou, raiz } from './index';
import { acaoDeInsignia, contarNoGrupo, depoisDeSalvar } from './insignias-grupo';
import type { Env } from './index';

type Dados = Record<string, unknown>;

const IDS = new Set(TODAS_AS_PERMISSOES.map((p) => p.id));
const DO_CANAL = PERMISSOES_DO_CANAL;
const HEX = /^#[0-9a-f]{6}$/i;

export interface Cargo {
  id: string;
  nome: string;
  posicao: number;
  permissoes: string[];
  todos: boolean;
  /** 1.0: o Membro, que quem entra recebe. */
  entrada: boolean;
  separado: boolean;
  /** 1.0: a pessoa pode pegar sozinha, na entrada do servidor. */
  livre: boolean;
}

interface Membro {
  id: string;
  uid: string;
  cargos: string[];
  perms?: string[];
  topo?: number;
}


interface Canal {
  id: string;
  kind: string;
  categoryId?: string;
  permissoes: RegrasDoCanal;
}

/* --------------------------- Firestore (REST) --------------------------- */

/** Data/hora gravada como timestamp do Firestore (as regras comparam com request.time). */
export class Momento {
  constructor(readonly iso: string) {}
}

/** Valor comum → valor do Firestore. */
export function valor(v: unknown): Dados {
  if (v instanceof Momento) return { timestampValue: v.iso };
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(valor) } };
  return { mapValue: { fields: campos(v as Dados) } };
}

export function campos(d: Dados): Dados {
  const f: Dados = {};
  for (const [k, v] of Object.entries(d)) if (v !== undefined) f[k] = valor(v);
  return f;
}

/** Uma escrita do :commit (atualiza só os campos dados, ou apaga). */
export type Escrita = { atualizar: string; dados: Dados; criar?: boolean } | { apagar: string };

/** "a.b" vira { a: { b } } (a máscara de atualização mexe só em a.b). */
function aninhar(d: Dados): Dados {
  const saida: Dados = {};
  for (const [k, v] of Object.entries(d)) {
    const partes = k.split('.');
    let alvo = saida;
    for (const p of partes.slice(0, -1)) {
      if (typeof alvo[p] !== 'object' || alvo[p] === null) alvo[p] = {};
      alvo = alvo[p] as Dados;
    }
    alvo[partes[partes.length - 1]!] = v;
  }
  return saida;
}

function segmento(k: string): string {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : `\`${k.replace(/`/g, '\\`')}\``;
}

export async function gravarTudo(env: Env, escritas: Escrita[]): Promise<void> {
  for (let i = 0; i < escritas.length; i += 400) {
    const parte = escritas.slice(i, i + 400).map((e) =>
      'apagar' in e
        ? { delete: nomeCompleto(env, e.apagar) }
        : {
            update: { name: nomeCompleto(env, e.atualizar), fields: campos(aninhar(e.dados)) },
            updateMask: { fieldPaths: Object.keys(e.dados).map((k) => k.split('.').map(segmento).join('.')) },
            ...(e.criar === true ? {} : { currentDocument: { exists: true } }),
          },
    );
    const r = await firestore(env, `${raiz(env)}:commit`, { method: 'POST', body: JSON.stringify({ writes: parte }) });
    if (!r.ok) throw new Error(`Firestore ${r.status} no commit: ${(await r.text()).slice(0, 200)}`);
  }
}

export async function porGrupo(env: Env, colecao: string, grupo: string): Promise<{ id: string; d: Dados }[]> {
  const r = await firestore(env, `${raiz(env)}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: colecao }],
        where: { fieldFilter: { field: { fieldPath: 'groupId' }, op: 'EQUAL', value: { stringValue: grupo } } },
      },
    }),
  });
  if (!r.ok) throw new Error(`Firestore ${r.status} lendo ${colecao}`);
  const linhas = (await r.json()) as { document?: { name: string; fields?: Dados } }[];
  return linhas
    .filter((l) => l.document !== undefined)
    .map((l) => ({ id: l.document!.name.split('/').pop()!, d: lerCampos(l.document!.fields ?? {}) }));
}

async function lerDoc(env: Env, caminho: string): Promise<Dados | null> {
  const r = await firestore(env, `${raiz(env)}/${caminho}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Firestore ${r.status} lendo ${caminho.split('/')[0]}`);
  return lerCampos(((await r.json()) as { fields?: Dados }).fields ?? {});
}

/* -------------------------------- cálculo -------------------------------- */

function lista(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

function validas(v: unknown): string[] {
  return [...new Set(lista(v).filter((p) => IDS.has(p)))];
}

export function lerCargo(id: string, d: Dados): Cargo {
  return {
    id,
    nome: typeof d['nome'] === 'string' ? d['nome'] : 'cargo',
    posicao: typeof d['posicao'] === 'number' ? d['posicao'] : 999,
    permissoes: validas(d['permissoes']),
    todos: d['todos'] === true,
    entrada: d['entrada'] === true,
    separado: d['separado'] === true,
    livre: d['livre'] === true,
  };
}

function regrasDoCanal(c: Canal, porCategoria: Dados): RegrasDoCanal {
  const cats: Record<string, RegrasDoCanal> = {};
  for (const [k, v] of Object.entries(porCategoria)) cats[k] = lerRegras(v);
  return regrasQueValem(c.permissoes, c.categoryId, cats);
}

/** Todas as regras de canais e categorias do servidor (para saber se um cargo dá poder em algum canal). */
async function todasAsRegras(env: Env, grupo: string, g: Dados): Promise<RegrasDoCanal[]> {
  const canais = await porGrupo(env, 'channels', grupo);
  const cats = (typeof g['permsCategorias'] === 'object' && g['permsCategorias'] !== null ? g['permsCategorias'] : {}) as Dados;
  return [...canais.map((c) => lerRegras(c.d['permissoes'])), ...Object.values(cats).map(lerRegras)];
}

/**
 * 1.0 O CARGO MEMBRO: o @todos deixou de ser cargo. O documento dele
 * (`{grupo}_todos`) vira o "Membro", com as mesmas permissões — assim as
 * regras do banco continuam lendo dali enquanto quem acabou de entrar ainda
 * não foi calculado. Servidor sem cargo nenhum ganha o Membro e o
 * Administrador. Devolve os cargos já prontos.
 */
async function prepararMembro(env: Env, grupo: string, docs: { id: string; d: Dados }[]): Promise<{ id: string; d: Dados }[]> {
  if (docs.some((c) => c.d['entrada'] === true)) return docs;
  const id = `${grupo}_todos`;
  const antigo = docs.find((c) => c.id === id);
  const outros = docs.filter((c) => c.id !== id);
  const agora = new Date().toISOString();
  const escritas: Escrita[] = [];
  const prontos: { id: string; d: Dados }[] = [];
  for (const c of outros) {
    // Todo cargo ganha a menção com o nome dele (antes, mencionar não existia).
    escritas.push({ atualizar: `cargos/${c.id}`, dados: { mencionavel: true } });
    prontos.push({ id: c.id, d: { ...c.d, mencionavel: true } });
  }
  if (docs.length === 0) {
    const adm = { groupId: grupo, nome: 'Administrador', cor: { a: '#b23a48' }, icone: '⚡', imagem: '', posicao: 0, separado: true, mencionavel: true, permissoes: PERMISSOES_DO_ADMINISTRADOR, criadoEm: agora };
    // Id fixo: dois pedidos ao mesmo tempo não criam dois.
    escritas.push({ atualizar: `cargos/${grupo}_adm`, criar: true, dados: adm });
    prontos.push({ id: `${grupo}_adm`, d: adm });
  }
  const membro = {
    groupId: grupo,
    nome: 'Membro',
    cor: { a: '#b9a7d9' },
    icone: '🙂',
    imagem: '',
    posicao: prontos.reduce((m, c) => Math.max(m, lerCargo(c.id, c.d).posicao), -1) + 1,
    separado: false,
    // Chamar o Membro é chamar quase todo mundo: só quem tem "Mencionar qualquer cargo".
    mencionavel: false,
    permissoes: antigo === undefined ? PERMISSOES_DO_TODOS : validas(antigo.d['permissoes']),
    todos: false,
    entrada: true,
    criadoEm: typeof antigo?.d['criadoEm'] === 'string' ? antigo.d['criadoEm'] : agora,
  };
  escritas.push({ atualizar: `cargos/${id}`, criar: true, dados: membro });
  await gravarTudo(env, escritas);
  return [...prontos, { id, d: membro }];
}

/**
 * Os cargos da pessoa, com o Membro se ela ainda não recebeu. `recebeuMembro`
 * marca quem já recebeu: se a moderação tirar depois, ele não volta sozinho.
 */
function cargosDaPessoa(m: Dados, dono: string, cargos: Cargo[]): string[] {
  const tem = lista(m['cargos']);
  const membro = cargos.find((c) => c.entrada);
  if (membro === undefined || m['recebeuMembro'] === true || m['memberId'] === dono || tem.includes(membro.id)) return tem;
  return [...tem, membro.id];
}

/** Recalcula perms/topo/canais de TODO MUNDO do grupo e grava o que mudou. */
export async function recalcular(env: Env, grupo: string): Promise<void> {
  const [g, cargosDocs, membros, canaisDocs] = await Promise.all([
    lerDoc(env, `groups/${grupo}`),
    porGrupo(env, 'cargos', grupo),
    porGrupo(env, 'memberships', grupo),
    porGrupo(env, 'channels', grupo),
  ]);
  if (g === null) return;
  const cargosProntos = await prepararMembro(env, grupo, cargosDocs);
  const dono = String(g['ownerId'] ?? '');
  const categorias = (typeof g['permsCategorias'] === 'object' && g['permsCategorias'] !== null ? g['permsCategorias'] : {}) as Dados;
  const cargos = cargosProntos.map((c) => lerCargo(c.id, c.d));
  const canais: Canal[] = canaisDocs.map((c) => ({
    id: c.id,
    kind: String(c.d['kind'] ?? 'text'),
    ...(typeof c.d['categoryId'] === 'string' && c.d['categoryId'] !== '' ? { categoryId: c.d['categoryId'] } : {}),
    permissoes: lerRegras(c.d['permissoes']),
  }));
  const escritas: Escrita[] = [];
  for (const m of membros) {
    const uid = String(m.d['memberId'] ?? '');
    if (uid === '') continue;
    const meus = cargosDaPessoa(m.d, dono, cargos);
    const s = calcServidor(uid, dono, cargos, meus);
    const porCanal: Dados = {};
    for (const c of canais) {
      const regras = regrasDoCanal(c, categorias);
      if (Object.keys(regras).length === 0) continue;
      porCanal[c.id] = calcCanal(uid, s.perms, s.admin, meus, regras, c.kind === 'voice');
    }
    const novo = { perms: s.perms.sort(), topo: s.topo, canais: porCanal };
    const antes = { perms: lista(m.d['perms']).sort(), topo: m.d['topo'], canais: m.d['canais'] ?? {} };
    const receber = uid !== dono && m.d['recebeuMembro'] !== true;
    if (receber || JSON.stringify(novo) !== JSON.stringify(antes)) {
      escritas.push({ atualizar: `memberships/${m.id}`, dados: { ...novo, ...(receber ? { cargos: meus, recebeuMembro: true } : {}) } });
    }
  }
  if (escritas.length > 0) await gravarTudo(env, escritas);
}

/* -------------------------------- ações -------------------------------- */

interface Quem {
  uid: string;
  dono: boolean;
  perms: Set<string>;
  topo: number;
}

class Recusa extends Error {
  constructor(
    msg: string,
    readonly status = 403,
  ) {
    super(msg);
  }
}

function precisa(q: Quem, p: string): void {
  if (!q.dono && !q.perms.has('administrador') && !q.perms.has(p)) throw new Recusa('Você não tem permissão para isso.');
}

function abaixo(q: Quem, posicao: number): void {
  if (!q.dono && !(posicao > q.topo)) throw new Recusa('Esse cargo está acima (ou no nível) do seu.');
}

export async function registrar(env: Env, grupo: string, quem: string, acao: string, alvo: string, detalhe: string): Promise<Escrita> {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  // Os nomes vão junto: quem saiu do grupo continua com nome no registro.
  const nome = async (uid: string): Promise<string> => {
    if (!/^[A-Za-z0-9]{20,40}$/.test(uid)) return '';
    const u = await lerDoc(env, `users/${uid}`).catch(() => null);
    return typeof u?.['displayName'] === 'string' ? u['displayName'] : '';
  };
  const [quemNome, alvoNome] = await Promise.all([nome(quem), nome(alvo)]);
  return {
    atualizar: `registro/${id}`,
    criar: true,
    dados: { groupId: grupo, quem, quemNome, acao, alvo, alvoNome, detalhe: detalhe.slice(0, 300), em: new Date().toISOString() },
  };
}

function lerCamposDoCargo(c: Dados): Dados {
  const nome = typeof c['nome'] === 'string' ? c['nome'].trim().slice(0, 40) : '';
  if (nome === '') throw new Recusa('O cargo precisa de um nome.', 400);
  const cor = c['cor'] as Dados | null | undefined;
  let corOk: Dados | null = null;
  if (cor !== null && cor !== undefined) {
    if (typeof cor['a'] !== 'string' || !HEX.test(cor['a'])) throw new Recusa('Cor inválida.', 400);
    corOk = typeof cor['b'] === 'string' && HEX.test(cor['b']) ? { a: cor['a'], b: cor['b'] } : { a: cor['a'] };
  }
  const icone = typeof c['icone'] === 'string' ? c['icone'].slice(0, 16) : '';
  const imagem = typeof c['imagem'] === 'string' && c['imagem'].startsWith('data:image/') && c['imagem'].length <= 30000 ? c['imagem'] : '';
  return { nome, cor: corOk, icone, imagem, separado: c['separado'] === true, mencionavel: c['mencionavel'] === true, permissoes: validas(c['permissoes']) };
}

export async function rotaCargos(req: Request, env: Env): Promise<Response> {
  const uid = await quemChamou(req, env);
  if (uid === null) return json({ erro: 'sem login' }, 401);
  const corpo = ((await req.json().catch(() => null)) ?? {}) as Dados;
  const grupo = corpo['grupo'];
  const acao = corpo['acao'];
  if (typeof grupo !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(grupo) || typeof acao !== 'string') return json({ erro: 'pedido errado' }, 400);

  try {
    const [g, eu, cargosLidos] = await Promise.all([
      lerDoc(env, `groups/${grupo}`),
      lerDoc(env, `memberships/${grupo}_${uid}`),
      porGrupo(env, 'cargos', grupo),
    ]);
    if (g === null || eu === null) return json({ erro: 'você não está nesse servidor' }, 403);
    const dono = String(g['ownerId'] ?? '');
    const cargosDocs = await prepararMembro(env, grupo, cargosLidos);
    const cargos = cargosDocs.map((c) => ({ ...lerCargo(c.id, c.d), d: c.d }));
    const cargosDe = (m: Dados): string[] => cargosDaPessoa(m, dono, cargos);
    const calc = calcServidor(uid, dono, cargos, cargosDe(eu));
    const castigo = typeof eu['castigoAte'] === 'string' && Date.parse(eu['castigoAte']) > Date.now();
    const q: Quem = { uid, dono: uid === dono, perms: new Set(castigo && uid !== dono && !calc.admin ? [] : calc.perms), topo: calc.topo };
    const cargo = (id: unknown): (typeof cargos)[number] => {
      const c = cargos.find((x) => x.id === id);
      if (c === undefined) throw new Recusa('Esse cargo não existe mais.', 404);
      return c;
    };
    const escritas: Escrita[] = [];
    let resposta: Dados = { ok: true };

    switch (acao) {
      case 'recalcular':
        // O recálculo vem depois de toda ação (e o Membro já nasceu aí em cima).
        break;
      case 'criar': {
        precisa(q, 'gerenciar-cargos');
        const normais = cargos.filter((c) => !c.todos);
        if (normais.length >= 100) throw new Recusa('Limite de 100 cargos.', 400);
        const id = `${grupo.slice(0, 8)}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        // O cargo novo entra embaixo de todos; com o Membro no fim, logo acima dele.
        const ultimo = normais.reduce<(typeof normais)[number] | null>((m, c) => (m === null || c.posicao > m.posicao ? c : m), null);
        const posicao = ultimo === null ? 0 : ultimo.entrada ? ultimo.posicao : ultimo.posicao + 1;
        if (ultimo?.entrada === true) escritas.push({ atualizar: `cargos/${ultimo.id}`, dados: { posicao: posicao + 1 } });
        escritas.push({
          atualizar: `cargos/${id}`,
          criar: true,
          dados: { groupId: grupo, nome: 'cargo novo', cor: null, icone: '', imagem: '', posicao, separado: false, mencionavel: true, permissoes: [], criadoEm: new Date().toISOString() },
        });
        escritas.push(await registrar(env, grupo, uid, 'criou o cargo', id, 'cargo novo'));
        resposta = { ok: true, id };
        break;
      }
      case 'salvar': {
        precisa(q, 'gerenciar-cargos');
        const c = cargo(corpo['cargo']);
        abaixo(q, c.posicao);
        const novos = lerCamposDoCargo((corpo['campos'] ?? {}) as Dados);
        const novas = novos['permissoes'] as string[];
        // Ninguém dá a um cargo uma permissão que não tem.
        if (!q.dono && !q.perms.has('administrador')) {
          const ganhou = novas.filter((p) => !c.permissoes.includes(p) && !q.perms.has(p));
          if (ganhou.length > 0) throw new Recusa('Você não pode dar uma permissão que você não tem.');
        }
        // 1.0: ganhou poder? Deixa de ser um cargo que a pessoa pega sozinha.
        if (c.livre && !podeSerLivre({ id: c.id, permissoes: novas })) novos['livre'] = false;
        escritas.push({ atualizar: `cargos/${c.id}`, dados: novos });
        escritas.push(await registrar(env, grupo, uid, 'editou o cargo', c.id, String(novos['nome'])));
        break;
      }
      case 'apagar': {
        precisa(q, 'gerenciar-cargos');
        const c = cargo(corpo['cargo']);
        if (c.entrada) throw new Recusa('Quem entra no servidor recebe este cargo: ele não pode ser apagado.', 400);
        abaixo(q, c.posicao);
        const membros = await porGrupo(env, 'memberships', grupo);
        for (const m of membros) {
          const tem = lista(m.d['cargos']);
          if (tem.includes(c.id)) escritas.push({ atualizar: `memberships/${m.id}`, dados: { cargos: tem.filter((x) => x !== c.id) } });
        }
        escritas.push({ apagar: `cargos/${c.id}` });
        escritas.push(await registrar(env, grupo, uid, 'apagou o cargo', c.id, c.nome));
        break;
      }
      case 'ordenar': {
        precisa(q, 'gerenciar-cargos');
        const ids = lista(corpo['ids']);
        const normais = [...cargos.filter((c) => !c.todos)].sort((a, b) => a.posicao - b.posicao);
        if (ids.length !== normais.length || !normais.every((c) => ids.includes(c.id))) throw new Recusa('A lista de cargos mudou. Tente de novo.', 409);
        // Quem não é dono não mexe na posição dos cargos do nível dele para cima.
        if (!q.dono) {
          normais.forEach((c, i) => {
            if (c.posicao <= q.topo && ids[i] !== c.id) throw new Recusa('Você só muda a ordem dos cargos abaixo do seu.');
          });
        }
        ids.forEach((id, i) => {
          if (cargo(id).posicao !== i) escritas.push({ atualizar: `cargos/${id}`, dados: { posicao: i } });
        });
        break;
      }
      case 'dar': {
        precisa(q, 'dar-cargos');
        const c = cargo(corpo['cargo']);
        abaixo(q, c.posicao);
        const alvo = String(corpo['membro'] ?? '');
        const dele = await lerDoc(env, `memberships/${grupo}_${alvo}`);
        if (dele === null) throw new Recusa('Essa pessoa não está no servidor.', 404);
        if (alvo === dono && !q.dono) throw new Recusa('Ninguém mexe nos cargos do dono.');
        const topoDele = calcServidor(alvo, dono, cargos, cargosDe(dele)).topo;
        if (!q.dono && alvo !== uid && !(topoDele > q.topo)) throw new Recusa('Essa pessoa está no seu nível ou acima.');
        const tem = cargosDe(dele);
        const dar = corpo['dar'] === true;
        const nova = dar ? [...new Set([...tem, c.id])] : tem.filter((x) => x !== c.id);
        escritas.push({ atualizar: `memberships/${grupo}_${alvo}`, dados: { cargos: nova, ...(alvo === dono ? {} : { recebeuMembro: true }) } });
        escritas.push(await registrar(env, grupo, uid, dar ? 'deu o cargo' : 'tirou o cargo', alvo, c.nome));
        break;
      }
      case 'na-lista': {
        // 1.0: em que cargo separado a pessoa aparece na lista ('' = Automático).
        precisa(q, 'dar-cargos');
        const alvo = String(corpo['membro'] ?? '');
        const dele = await lerDoc(env, `memberships/${grupo}_${alvo}`);
        if (dele === null) throw new Recusa('Essa pessoa não está no servidor.', 404);
        if (alvo === dono) throw new Recusa('O dono aparece sempre no bloco dele.', 400);
        if (!q.dono && !(calcServidor(alvo, dono, cargos, cargosDe(dele)).topo > q.topo)) throw new Recusa('Essa pessoa está no seu nível ou acima.');
        const id = String(corpo['cargo'] ?? '');
        const c = id === '' ? null : cargo(id);
        if (c !== null && (!c.separado || !cargosDe(dele).includes(c.id))) throw new Recusa('A pessoa não tem esse cargo separado.', 400);
        escritas.push({ atualizar: `memberships/${grupo}_${alvo}`, dados: { naLista: id } });
        escritas.push(await registrar(env, grupo, uid, 'mudou na lista de membros', alvo, c?.nome ?? 'Automático'));
        break;
      }
      case 'livre': {
        // 1.0 ENTRADA: liga/desliga "a pessoa pode escolher este cargo".
        precisa(q, 'gerenciar-cargos');
        const c = cargo(corpo['cargo']);
        abaixo(q, c.posicao);
        const livre = corpo['livre'] === true;
        if (livre && !podeSerLivre(c, await todasAsRegras(env, grupo, g))) throw new Recusa('Esse cargo dá poder de moderação: ninguém pega sozinho.', 400);
        escritas.push({ atualizar: `cargos/${c.id}`, dados: { livre } });
        escritas.push(await registrar(env, grupo, uid, livre ? 'liberou na entrada o cargo' : 'tirou da entrada o cargo', c.id, c.nome));
        break;
      }
      case 'escolher': {
        // 1.0 ENTRADA: os MEUS cargos livres passam a ser exatamente estes.
        const quero = lista(corpo['cargos']);
        const livres = cargos.filter((c) => c.livre && !c.todos);
        const regras = livres.length === 0 ? [] : await todasAsRegras(env, grupo, g);
        const tem = cargosDe(eu);
        const nova = tem.filter((id) => !livres.some((c) => c.id === id) || quero.includes(id));
        for (const c of livres) if (quero.includes(c.id) && !nova.includes(c.id) && podeSerLivre(c, regras)) nova.push(c.id);
        const naLista = corpo['naLista'];
        escritas.push({
          atualizar: `memberships/${grupo}_${uid}`,
          dados: {
            cargos: nova,
            ...(q.dono ? {} : { recebeuMembro: true }),
            ...(typeof naLista === 'string' && livres.some((c) => c.id === naLista && c.separado) && nova.includes(naLista) ? { naListaMinha: naLista } : {}),
          },
        });
        break;
      }
      case 'expulsar': {
        precisa(q, 'expulsar');
        const alvo = String(corpo['membro'] ?? '');
        if (alvo === uid) throw new Recusa('Para sair, use "Sair do servidor".', 400);
        if (alvo === dono) throw new Recusa('O dono não pode ser expulso.');
        const dele = await lerDoc(env, `memberships/${grupo}_${alvo}`);
        if (dele === null) throw new Recusa('Essa pessoa não está no servidor.', 404);
        const topoDele = calcServidor(alvo, dono, cargos, cargosDe(dele)).topo;
        if (!q.dono && !(topoDele > q.topo)) throw new Recusa('Essa pessoa está no seu nível ou acima.');
        escritas.push({ apagar: `memberships/${grupo}_${alvo}` });
        escritas.push(await registrar(env, grupo, uid, 'expulsou', alvo, String(corpo['motivo'] ?? '')));
        break;
      }
      case 'regras': {
        // 0.8.5 etapa 3: regras próprias de um canal (ou de uma categoria).
        const canalId = typeof corpo['canal'] === 'string' ? corpo['canal'] : null;
        const catId = typeof corpo['categoria'] === 'string' ? corpo['categoria'] : null;
        if ((canalId === null) === (catId === null)) throw new Recusa('Diga o canal ou a categoria.', 400);
        const regras = lerRegras(corpo['regras']);
        if (Object.keys(regras).length > 60) throw new Recusa('Regras demais.', 400);
        let antes: RegrasDoCanal = {};
        // O registro mostra o nome ("#geral"), não só "canal".
        let nomeDoAlvo = '';
        if (canalId !== null) {
          const canal = await lerDoc(env, `channels/${canalId}`);
          if (canal === null || canal['groupId'] !== grupo) throw new Recusa('Esse canal não existe.', 404);
          nomeDoAlvo = typeof canal['name'] === 'string' ? `canal #${canal['name']}` : 'canal';
          antes = lerRegras(canal['permissoes']);
          // Quem mexe precisa de "Gerenciar permissões dos canais" NAQUELE canal.
          if (!q.dono && !q.perms.has('administrador')) {
            const eu = await lerDoc(env, `memberships/${grupo}_${uid}`);
            const noCanal = ((eu?.['canais'] ?? {}) as Dados)[canalId];
            const minhas = new Set(Array.isArray(noCanal) ? lista(noCanal) : [...q.perms]);
            if (!minhas.has('permissoes-canais')) throw new Recusa('Você não tem permissão para isso.');
            q.perms = minhas;
          }
        } else {
          precisa(q, 'permissoes-canais');
          antes = lerRegras(((g['permsCategorias'] ?? {}) as Dados)[catId!]);
          const cats = Array.isArray(g['categories']) ? (g['categories'] as Dados[]) : [];
          const cat = cats.find((c) => c['id'] === catId);
          nomeDoAlvo = typeof cat?.['name'] === 'string' ? `categoria ${cat['name']}` : 'categoria';
        }
        if (!q.dono && !q.perms.has('administrador')) {
          for (const [alvo, r] of Object.entries(regras)) {
            const velha = antes[alvo] ?? { permite: [], nega: [] };
            // Só o que mudou é cobrado: não dá permissão (nem tira) que não tem…
            const mexeu = [...r.permite, ...r.nega].filter((x) => !velha.permite.includes(x) && !velha.nega.includes(x));
            if (mexeu.some((x) => !q.perms.has(x))) throw new Recusa('Você não pode mexer numa permissão que você não tem.');
            // …e não mexe na regra de cargo do seu nível ou acima.
            const c = cargos.find((x) => x.id === alvo);
            if (c !== undefined && !c.todos && c.posicao <= q.topo && JSON.stringify(velha) !== JSON.stringify(r)) {
              throw new Recusa('Esse cargo está acima (ou no nível) do seu.');
            }
          }
        }
        if (canalId !== null) escritas.push({ atualizar: `channels/${canalId}`, dados: { permissoes: regras } });
        else escritas.push({ atualizar: `groups/${grupo}`, dados: { [`permsCategorias.${catId}`]: regras } });
        escritas.push(await registrar(env, grupo, uid, 'mudou as permissões', canalId ?? catId!, nomeDoAlvo));
        break;
      }
      case 'castigo':
      case 'tirar-castigo':
      case 'banir':
      case 'apelido': {
        const alvo = String(corpo['membro'] ?? '');
        const proprio = acao === 'apelido' && alvo === uid;
        precisa(q, acao === 'apelido' ? (proprio ? 'apelido-proprio' : 'apelido-outros') : acao);
        if (alvo === dono && !q.dono) throw new Recusa('Ninguém mexe no dono.');
        if (acao !== 'apelido' && alvo === uid) throw new Recusa('Isso não dá para fazer em você mesmo.', 400);
        const dele = await lerDoc(env, `memberships/${grupo}_${alvo}`);
        if (dele === null) throw new Recusa('Essa pessoa não está no servidor.', 404);
        const topoDele = calcServidor(alvo, dono, cargos, cargosDe(dele)).topo;
        if (!q.dono && !proprio && !(topoDele > q.topo)) throw new Recusa('Essa pessoa está no seu nível ou acima.');
        const motivo = String(corpo['motivo'] ?? '').slice(0, 200);
        if (acao === 'castigo') {
          const segundos = Number(corpo['segundos']);
          if (!Number.isFinite(segundos) || segundos < 60 || segundos > 7 * 24 * 3600) throw new Recusa('Tempo de castigo inválido.', 400);
          const ate = new Date(Date.now() + segundos * 1000).toISOString();
          escritas.push({ atualizar: `memberships/${grupo}_${alvo}`, dados: { castigoAte: new Momento(ate) } });
          // Quem estava falando ou transmitindo na sala fica mudo na hora.
          for (const v of await porGrupo(env, 'voiceParticipants', grupo)) {
            if (v.d['uid'] === alvo) escritas.push({ atualizar: `voiceParticipants/${v.id}`, dados: { muted: true, sharingScreen: false } });
          }
          escritas.push(await registrar(env, grupo, uid, 'pôs de castigo', alvo, `${Math.round(segundos / 60)} min${motivo === '' ? '' : ` · ${motivo}`}`));
        } else if (acao === 'tirar-castigo') {
          escritas.push({ atualizar: `memberships/${grupo}_${alvo}`, dados: { castigoAte: null } });
          escritas.push(await registrar(env, grupo, uid, 'tirou o castigo de', alvo, ''));
        } else if (acao === 'banir') {
          const perfil = await lerDoc(env, `users/${alvo}`);
          escritas.push({ apagar: `memberships/${grupo}_${alvo}` });
          escritas.push({
            atualizar: `banidos/${grupo}_${alvo}`,
            criar: true,
            dados: { groupId: grupo, uid: alvo, nome: String(perfil?.['displayName'] ?? 'Alguém'), motivo, por: uid, em: new Date().toISOString() },
          });
          for (const v of await porGrupo(env, 'voiceParticipants', grupo)) {
            if (v.d['uid'] === alvo) escritas.push({ apagar: `voiceParticipants/${v.id}` });
          }
          escritas.push(await registrar(env, grupo, uid, 'baniu', alvo, motivo));
        } else {
          const apelido = String(corpo['apelido'] ?? '').trim().slice(0, 32);
          escritas.push({ atualizar: `memberships/${grupo}_${alvo}`, dados: { apelido } });
          escritas.push(await registrar(env, grupo, uid, 'mudou o apelido de', alvo, apelido === '' ? '(tirou)' : apelido));
        }
        break;
      }
      case 'desbanir': {
        precisa(q, 'desbanir');
        const alvo = String(corpo['membro'] ?? '');
        escritas.push({ apagar: `banidos/${grupo}_${alvo}` });
        escritas.push(await registrar(env, grupo, uid, 'desbaniu', alvo, ''));
        break;
      }
      case 'dono': {
        if (!q.dono) throw new Recusa('Só o dono passa o servidor.');
        const alvo = String(corpo['membro'] ?? '');
        if (alvo === uid) throw new Recusa('Você já é o dono.', 400);
        if ((await lerDoc(env, `memberships/${grupo}_${alvo}`)) === null) throw new Recusa('Essa pessoa não está no servidor.', 404);
        escritas.push({ atualizar: `groups/${grupo}`, dados: { ownerId: alvo } });
        escritas.push({ atualizar: `memberships/${grupo}_${alvo}`, dados: { role: 'owner' } });
        escritas.push({ atualizar: `memberships/${grupo}_${uid}`, dados: { role: 'member' } });
        escritas.push(await registrar(env, grupo, uid, 'passou o servidor para', alvo, ''));
        break;
      }
      case 'limpar': {
        // /limpar N: as últimas N mensagens do canal ("Apagar várias de uma vez" NAQUELE canal).
        const canalId = String(corpo['canal'] ?? '');
        const n = Math.round(Number(corpo['quantidade']));
        if (!Number.isFinite(n) || n < 1 || n > 100) throw new Recusa('Diga quantas (de 1 a 100).', 400);
        const canal = await lerDoc(env, `channels/${canalId}`);
        if (canal === null || canal['groupId'] !== grupo) throw new Recusa('Esse canal não existe.', 404);
        if (!q.dono && !q.perms.has('administrador')) {
          const eu = await lerDoc(env, `memberships/${grupo}_${uid}`);
          const noCanal = ((eu?.['canais'] ?? {}) as Dados)[canalId];
          const minhas = new Set(Array.isArray(noCanal) ? lista(noCanal) : [...q.perms]);
          if (!minhas.has('apagar-varias')) throw new Recusa('Você não tem permissão para isso.');
        }
        const r = await firestore(env, `${raiz(env)}:runQuery`, {
          method: 'POST',
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'messages' }],
              where: {
                compositeFilter: {
                  op: 'AND',
                  filters: [
                    { fieldFilter: { field: { fieldPath: 'groupId' }, op: 'EQUAL', value: { stringValue: grupo } } },
                    { fieldFilter: { field: { fieldPath: 'channelId' }, op: 'EQUAL', value: { stringValue: canalId } } },
                  ],
                },
              },
              orderBy: [{ field: { fieldPath: 'sentAt' }, direction: 'DESCENDING' }],
              limit: n,
            },
          }),
        });
        if (!r.ok) throw new Error(`Firestore ${r.status} no limpar`);
        const linhas = (await r.json()) as { document?: { name: string } }[];
        for (const l of linhas) if (l.document !== undefined) escritas.push({ apagar: `messages/${l.document.name.split('/').pop()!}` });
        escritas.push(await registrar(env, grupo, uid, 'limpou', canalId, `${escritas.length} mensagens em #${String(canal['name'] ?? '')}`));
        resposta = { ok: true, apagadas: linhas.filter((l) => l.document !== undefined).length };
        break;
      }
      case 'comando-salvar':
      case 'comando-apagar': {
        // Comandos personalizados do grupo (etapa 6).
        const id = typeof corpo['comando'] === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(corpo['comando']) ? corpo['comando'] : null;
        const velho = id === null ? null : await lerDoc(env, `comandos/${id}`);
        if (velho !== null && velho['groupId'] !== grupo) throw new Recusa('Esse comando não é deste servidor.', 404);
        const meu = velho === null || velho['criadoPor'] === uid;
        precisa(q, meu ? 'criar-comandos' : 'gerenciar-comandos');
        if (acao === 'comando-apagar') {
          if (velho === null) throw new Recusa('Esse comando não existe mais.', 404);
          escritas.push({ apagar: `comandos/${id}` });
          escritas.push(await registrar(env, grupo, uid, 'apagou o comando', id!, `/${String(velho['nome'] ?? '')}`));
          break;
        }
        const c = (corpo['campos'] ?? {}) as Dados;
        const nome = String(c['nome'] ?? '').trim().toLowerCase();
        if (!/^[a-z0-9-]{1,32}$/.test(nome)) throw new Recusa('O nome do comando usa só letras sem acento, números e "-" (até 32).', 400);
        const PRONTOS = ['dado', 'moeda', 'sortear', 'escolher', 'spoiler', 'shrug', 'me', 'castigo', 'expulsar', 'banir', 'cargo', 'apelido', 'limpar', 'lento', 'convite'];
        if (PRONTOS.includes(nome)) throw new Recusa(`/${nome} já é um comando pronto do Loftchat.`, 400);
        const iguais = (await porGrupo(env, 'comandos', grupo)).filter((x) => x.d['nome'] === nome && x.id !== id);
        if (iguais.length > 0) throw new Recusa(`Já existe /${nome} neste servidor.`, 409);
        const respostaTexto = String(c['resposta'] ?? '').trim().slice(0, 2000);
        if (respostaTexto === '') throw new Recusa('O comando precisa de uma resposta.', 400);
        const novoId = id ?? `${grupo.slice(0, 8)}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        escritas.push({
          atualizar: `comandos/${novoId}`,
          criar: true,
          dados: {
            groupId: grupo,
            nome,
            descricao: String(c['descricao'] ?? '').trim().slice(0, 100),
            resposta: respostaTexto,
            cargos: lista(c['cargos']).filter((x) => cargos.some((k) => k.id === x)),
            criadoPor: String(velho?.['criadoPor'] ?? uid),
            em: new Date().toISOString(),
          },
        });
        escritas.push(await registrar(env, grupo, uid, velho === null ? 'criou o comando' : 'editou o comando', novoId, `/${nome}`));
        resposta = { ok: true, id: novoId };
        break;
      }
      default: {
        // 0.12.5: as insígnias do servidor (ver insignias-grupo.ts).
        const daInsignia = await acaoDeInsignia(env, acao, grupo, q, dono, cargos, corpo, escritas);
        if (daInsignia !== null) {
          resposta = daInsignia;
          break;
        }
        const extra = await acoesExtras(env, acao, grupo, q, dono, cargos, corpo, escritas);
        if (extra === null) return json({ erro: 'ação não existe' }, 400);
        resposta = extra;
      }
    }

    if (escritas.length > 0) await gravarTudo(env, escritas);
    await recalcular(env, grupo);
    // 0.12.5: insígnia nova/editada vale para quem já cumpre; cargo dado/tirado mexe nas de cargo.
    if (acao === 'insignia-salvar') await depoisDeSalvar(env, grupo).catch((e: unknown) => console.log('insígnias do grupo:', e instanceof Error ? e.message : String(e)));
    if (acao === 'dar' && typeof corpo['membro'] === 'string') await contarNoGrupo(env, corpo['membro'], grupo, {}).catch((e: unknown) => console.log('insígnias do grupo:', e instanceof Error ? e.message : String(e)));
    if (acao === 'escolher') await contarNoGrupo(env, uid, grupo, {}).catch((e: unknown) => console.log('insígnias do grupo:', e instanceof Error ? e.message : String(e)));
    return json(resposta);
  } catch (e) {
    if (e instanceof Recusa) return json({ erro: e.message }, e.status);
    throw e;
  }
}

/* Ganchos das próximas etapas (canais, moderação). Devolve null = ação desconhecida. */
type Extras = (
  env: Env,
  acao: string,
  grupo: string,
  q: Quem,
  dono: string,
  cargos: Cargo[],
  corpo: Dados,
  escritas: Escrita[],
) => Promise<Dados | null>;
let acoesExtras: Extras = async () => null;
export function ligarAcoesExtras(f: Extras): void {
  acoesExtras = f;
}
export { Recusa, precisa, abaixo, lista, validas, lerDoc, DO_CANAL };
export type { Quem };

/**
 * Quem VÊ o canal (para as notificações): o mesmo que as regras do banco —
 * o que o carteiro calculou; sem cálculo, canal com regra própria fica fora.
 */
export async function quemVeOCanal(env: Env, grupo: string, canalId: string, g: Dados | null, canal: Dados | null): Promise<string[]> {
  const membros = await porGrupo(env, 'memberships', grupo);
  const dono = String(g?.['ownerId'] ?? '');
  const proprias = lerRegras(canal?.['permissoes']);
  const cat = typeof canal?.['categoryId'] === 'string' ? (canal['categoryId'] as string) : '';
  const daCategoria = cat === '' ? {} : lerRegras(((g?.['permsCategorias'] ?? {}) as Dados)[cat]);
  const temRegras = Object.keys(proprias).length > 0 || Object.keys(daCategoria).length > 0;
  const saida: string[] = [];
  for (const m of membros) {
    const uid = String(m.d['memberId'] ?? '');
    if (uid === '') continue;
    if (uid === dono) {
      saida.push(uid);
      continue;
    }
    const porCanal = (m.d['canais'] ?? {}) as Dados;
    const lista_ = Array.isArray(porCanal[canalId]) ? lista(porCanal[canalId]) : temRegras ? [] : lista(m.d['perms'] ?? PERMISSOES_DO_TODOS);
    if (!Array.isArray(m.d['perms']) && !temRegras) {
      saida.push(uid);
      continue;
    }
    const ver = canal?.['kind'] === 'voice' ? 'ver-sala' : 'ver-canal';
    if (lista_.some((p) => p === 'administrador' || p === ver)) saida.push(uid);
  }
  return saida;
}

/**
 * 0.10.5: UMA pessoa pode fazer `p` neste canal? O mesmo que `podeNoCanal`
 * das regras do banco: dono sempre; castigo tira; senão as permissões do
 * canal (ou do servidor, se o canal não tem regra própria).
 */
export async function podeNoCanal(env: Env, grupo: string, canalId: string, uid: string, p: string, g: Dados | null, canal: Dados | null): Promise<boolean> {
  if (String(g?.['ownerId'] ?? '') === uid) return true;
  const m = await lerDoc(env, `memberships/${grupo}_${uid}`);
  if (m === null) return false;
  if (typeof m['castigoAte'] === 'string' && Date.parse(m['castigoAte']) > Date.now()) return false;
  const proprias = lerRegras(canal?.['permissoes']);
  const cat = typeof canal?.['categoryId'] === 'string' ? (canal['categoryId'] as string) : '';
  const daCategoria = cat === '' ? {} : lerRegras(((g?.['permsCategorias'] ?? {}) as Dados)[cat]);
  const temRegras = Object.keys(proprias).length > 0 || Object.keys(daCategoria).length > 0;
  const porCanal = (m['canais'] ?? {}) as Dados;
  const perms = Array.isArray(porCanal[canalId]) ? lista(porCanal[canalId]) : temRegras ? [] : lista(m['perms'] ?? PERMISSOES_DO_TODOS);
  return perms.some((x) => x === 'administrador' || x === p);
}
