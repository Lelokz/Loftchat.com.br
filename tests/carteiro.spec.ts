import { expect, test } from '@playwright/test';

import {
  activeGroupId,
  createAccountViaRest,
  createGroupThroughUi,
  limparTudo,
  newAccount,
  sendMessageThroughUi,
  signUpThroughUi,
} from './helpers';
import type { TestAccount } from './helpers';
import { avisar, campos, comoDono, FS, lerComoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * CARTEIRO DAS NOTIFICAÇÕES (0.4.0): o carteiro roda aqui (wrangler dev),
 * apontado para o emulador. Em vez de falar com o Google, ele anota cada
 * envio em `testeCarteiro/` — é isso que o teste confere.
 */

const FS_HOST = process.env['FIRESTORE_EMULATOR_HOST'];

const accounts: TestAccount[] = [];
let desligarCarteiro: (() => void) | undefined;

test.describe.configure({ mode: 'serial' });
test.skip(FS_HOST === undefined, 'só no emulador');

type Valor = string | number | Record<string, unknown>;
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

async function envios(): Promise<Record<string, string>[]> {
  const r = await fetch(`${FS}/testeCarteiro?pageSize=100`, { headers: { authorization: 'Bearer owner' } });
  const docs = ((await r.json()) as { documents?: { fields: Record<string, { stringValue: string }> }[] }).documents ?? [];
  return docs.map((d) => Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, v.stringValue])));
}

function avisarComo(conta: TestAccount | null, corpo: unknown): Promise<Response> {
  return avisar(conta === null ? null : (conta.idToken ?? null), corpo);
}

test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligarCarteiro = await ligarCarteiroLocal();
});

test.afterAll(async () => {
  desligarCarteiro?.();
  await limparTudo(accounts, 'carteiro — limpeza');
});

test('carteiro: avisa quem é do servidor e do PV, com o texto cortado e a foto', async () => {
  const ana = newAccount('Ana carteiro');
  const beto = newAccount('Beto carteiro');
  const caio = newAccount('Caio carteiro');
  accounts.push(ana, beto, caio);
  await Promise.all([createAccountViaRest(ana), createAccountViaRest(beto), createAccountViaRest(caio)]);
  const [a, b, c] = [ana.uid!, beto.uid!, caio.uid!];

  const g = `g${Date.now()}`;
  const canal = `c${Date.now()}`;
  await comoDono(`users/${a}`, { uid: a, displayName: 'Ana', photo: `data:image/png;base64,${PNG}` });
  await comoDono(`groups/${g}`, { name: 'Turma', ownerId: a });
  await comoDono(`channels/${canal}`, { name: 'geral', groupId: g, kind: 'text' });
  await comoDono(`memberships/${g}_${a}`, { groupId: g, memberId: a, role: 'owner' });
  await comoDono(`memberships/${g}_${b}`, { groupId: g, memberId: b, role: 'member' });
  await comoDono(`aparelhos/${b}`, { lista: { aCel: { tipo: 'android', token: 'token-do-beto' }, aPc: { tipo: 'pc' } } });
  await comoDono(`aparelhos/${c}`, { lista: { aCel: { tipo: 'android', token: 'token-do-caio' } } });

  const agora = new Date().toISOString();
  const longo = 'palavra '.repeat(60);
  await comoDono(`messages/m1${g}`, { groupId: g, channelId: canal, authorId: a, kind: 'text', body: longo, sentAt: agora });

  // Sem login, com pedido torto e com a mensagem de outra pessoa: recusado.
  expect((await avisarComo(null, { tipo: 'grupo', id: `m1${g}` })).status).toBe(401);
  expect((await avisarComo(ana, { tipo: 'outro', id: `m1${g}` })).status).toBe(400);
  expect((await avisarComo(beto, { tipo: 'grupo', id: `m1${g}` })).status).toBe(403);
  expect((await avisarComo(ana, { tipo: 'grupo', id: 'naoExiste' })).status).toBe(404);

  // A Ana avisa: vai para o celular do Beto e para o PC dele; o Caio (fora do grupo) não recebe.
  expect((await avisarComo(ana, { tipo: 'grupo', id: `m1${g}` })).status).toBe(202);
  await expect.poll(async () => (await envios()).filter((e) => e['mensagem'] === `m1${g}`).length).toBe(1);
  const [envio] = (await envios()).filter((e) => e['mensagem'] === `m1${g}`);
  expect(envio!['para']).toBe(b);
  expect(envio!['token']).toBe('token-do-beto');
  expect(envio!['de']).toBe('Ana');
  expect(envio!['onde']).toBe('Turma · #geral');
  expect(envio!['conversa']).toBe(`canal:${canal}`);
  expect(envio!['abrir']).toBe(`grupo/${g}/${canal}`);
  expect(envio!['texto']!.length).toBeLessThanOrEqual(180);
  expect(envio!['texto']!.endsWith('…')).toBe(true);

  await expect.poll(async () => (await lerComoDono(`avisos/${b}`)) !== null).toBe(true);
  const aviso = await lerComoDono(`avisos/${b}`);
  const ultimo = (aviso!['ultimo']!['mapValue'] as { fields: Record<string, { stringValue: string }> }).fields;
  expect(ultimo['mensagem']!.stringValue).toBe(`m1${g}`);
  expect(await lerComoDono(`avisos/${a}`)).toBeNull();

  // A foto vem do carteiro, só com a assinatura certa.
  const foto = await fetch(envio!['foto']!);
  expect(foto.status).toBe(200);
  expect(foto.headers.get('content-type')).toBe('image/png');
  expect((await fetch(envio!['foto']!.replace(/a=[^&]+/, 'a=falsa'))).status).toBe(403);

  // Repetir o mesmo aviso não manda de novo.
  expect((await avisarComo(ana, { tipo: 'grupo', id: `m1${g}` })).status).toBe(200);

  // Mensagem velha (mais de 2 minutos): recusado.
  const velha = new Date(Date.now() - 10 * 60_000).toISOString();
  await comoDono(`messages/m2${g}`, { groupId: g, channelId: canal, authorId: a, kind: 'text', body: 'oi', sentAt: velha });
  expect((await avisarComo(ana, { tipo: 'grupo', id: `m2${g}` })).status).toBe(409);

  // PV: só o outro da dupla recebe, "no seu privado".
  const dupla = a < b ? `${a}_${b}` : `${b}_${a}`;
  await comoDono(`dmMessages/d1${g}`, { threadId: dupla, authorId: a, kind: 'text', body: 'oi Beto', sentAt: new Date().toISOString() });
  expect((await avisarComo(ana, { tipo: 'pv', id: `d1${g}` })).status).toBe(202);
  await expect.poll(async () => (await envios()).filter((e) => e['mensagem'] === `d1${g}`).length).toBe(1);
  const [pv] = (await envios()).filter((e) => e['mensagem'] === `d1${g}`);
  expect(pv!['para']).toBe(b);
  expect(pv!['onde']).toBe('no seu privado');
  expect(pv!['abrir']).toBe(`pv/${a}`);
  expect(pv!['texto']).toBe('oi Beto');

  // Nada foi para o Caio nem para a própria Ana.
  expect((await envios()).filter((e) => e['para'] === c || e['para'] === a)).toHaveLength(0);

  // 0.9.5: LIGAÇÃO tocando — o Beto recebe "está te ligando com câmera".
  const ligouEm = new Date().toISOString();
  await comoDono(`chamadas/${dupla}`, { de: a, para: b, comCamera: 'x', estado: 'tocando', criadaEm: ligouEm });
  await fetch(`${FS}/chamadas/${dupla}?updateMask.fieldPaths=comCamera`, {
    method: 'PATCH',
    headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
    body: JSON.stringify({ fields: { comCamera: { booleanValue: true } } }),
  });
  // Só quem ligou pode pedir o aviso.
  expect((await avisarComo(beto, { tipo: 'chamada', id: dupla })).status).toBe(403);
  expect((await avisarComo(ana, { tipo: 'chamada', id: dupla })).status).toBe(202);
  const daChamada = `chamada-${Date.parse(ligouEm)}`;
  await expect.poll(async () => (await envios()).filter((e) => e['mensagem'] === daChamada).length).toBeGreaterThan(0);
  const ligacao = (await envios()).filter((e) => e['mensagem'] === daChamada);
  expect(ligacao.every((e) => e['para'] === b)).toBe(true);
  expect(ligacao[0]!['tipo']).toBe('chamada');
  expect(ligacao[0]!['texto']).toBe('está te ligando com câmera…');
  expect(ligacao[0]!['abrir']).toBe(`pv/${a}`);
  // O PC do Beto também (avisos/{uid}).
  const noPc = (await (await fetch(`${FS}/avisos/${b}`, { headers: { authorization: 'Bearer owner' } })).json()) as {
    fields?: { ultimo?: { mapValue?: { fields?: Record<string, { stringValue?: string }> } } };
  };
  expect(noPc.fields?.ultimo?.mapValue?.fields?.['tipo']?.stringValue).toBe('chamada');
  // Parou de tocar (atendeu/recusou) ou é velha: nada de aviso.
  await comoDono(`chamadas/${dupla}`, { de: a, para: b, estado: 'recusada', criadaEm: ligouEm });
  expect((await avisarComo(ana, { tipo: 'chamada', id: dupla })).status).toBe(409);
  // 29/11: PAROU de tocar — os aparelhos do Beto recebem "chamada-parou" (o celular para de tocar, o PC fecha).
  expect((await avisarComo(caio, { tipo: 'chamada-parou', id: dupla })).status).toBe(403);
  expect((await avisarComo(beto, { tipo: 'chamada-parou', id: dupla })).status).toBe(202);
  const parou = `parou-${Date.parse(ligouEm)}-recusada`;
  await expect.poll(async () => (await envios()).filter((e) => e['mensagem'] === parou).length).toBeGreaterThan(0);
  const fim = (await envios()).filter((e) => e['mensagem'] === parou);
  expect(fim.every((e) => e['para'] === b && e['tipo'] === 'chamada-parou' && e['conversa'] === `pv:${a}`)).toBe(true);
  const fimNoPc = (await (await fetch(`${FS}/avisos/${b}`, { headers: { authorization: 'Bearer owner' } })).json()) as {
    fields?: { ultimo?: { mapValue?: { fields?: Record<string, { stringValue?: string }> } } };
  };
  expect(fimNoPc.fields?.ultimo?.mapValue?.fields?.['tipo']?.stringValue).toBe('chamada-parou');
  // Ainda tocando: não é "parou".
  await comoDono(`chamadas/${dupla}`, { de: a, para: b, estado: 'tocando', criadaEm: new Date().toISOString() });
  expect((await avisarComo(ana, { tipo: 'chamada-parou', id: dupla })).status).toBe(409);
  // 05/12: a idade é pela hora do servidor — relógio de quem liga 1 min atrasado ainda toca.
  await comoDono(`chamadas/${dupla}`, { de: a, para: b, estado: 'tocando', criadaEm: new Date(Date.now() - 60_000).toISOString() });
  expect((await avisarComo(ana, { tipo: 'chamada', id: dupla })).status).toBe(202);
});

test('regras: aparelhos só a própria pessoa; avisos só o carteiro escreve', async () => {
  const [ana, beto] = accounts;
  const url = (caminho: string) => `${FS}/${caminho}`;
  const como = (conta: TestAccount) => ({ authorization: `Bearer ${conta.idToken}`, 'content-type': 'application/json' });

  expect((await fetch(url(`aparelhos/${beto!.uid}`), { headers: como(beto!) })).status).toBe(200);
  expect((await fetch(url(`aparelhos/${beto!.uid}`), { headers: como(ana!) })).status).toBe(403);
  expect((await fetch(url(`avisos/${beto!.uid}`), { headers: como(beto!) })).status).toBe(200);
  expect((await fetch(url(`avisos/${beto!.uid}`), { headers: como(ana!) })).status).toBe(403);

  const escreverAviso = await fetch(url(`avisos/${beto!.uid}`), {
    method: 'PATCH',
    headers: como(beto!),
    body: JSON.stringify({ fields: campos({ ultimo: { de: 'falso' } }) }),
  });
  expect(escreverAviso.status).toBe(403);

  const muitos: Record<string, Valor> = {};
  for (let i = 0; i < 11; i += 1) muitos[`a${i}`] = { tipo: 'pc' };
  const demais = await fetch(url(`aparelhos/${ana!.uid}`), {
    method: 'PATCH',
    headers: como(ana!),
    body: JSON.stringify({ fields: campos({ lista: muitos }) }),
  });
  expect(demais.status).toBe(403);

  const umPc = await fetch(url(`aparelhos/${ana!.uid}`), {
    method: 'PATCH',
    headers: como(ana!),
    body: JSON.stringify({ fields: campos({ lista: { aPc: { tipo: 'pc' } } }) }),
  });
  expect(umPc.status).toBe(200);
});

test('pela tela: mandar no servidor chama o carteiro e o outro membro recebe', async ({ page }) => {
  const dona = newAccount('Dona tela');
  const outro = newAccount('Outro tela');
  accounts.push(dona, outro);
  await createAccountViaRest(outro);

  await page.goto('/');
  await signUpThroughUi(page, dona);
  await createGroupThroughUi(page, 'Turma da tela');
  const grupo = await activeGroupId(page);
  await comoDono(`memberships/${grupo}_${outro.uid}`, { groupId: grupo, memberId: outro.uid!, role: 'member' });
  await comoDono(`aparelhos/${outro.uid}`, { lista: { aCel: { tipo: 'android', token: 'token-do-outro' } } });

  await sendMessageThroughUi(page, 'oi turma, chegou?');
  await expect
    .poll(async () => (await envios()).find((e) => e['para'] === outro.uid && e['texto'] === 'oi turma, chegou?'), {
      timeout: 20_000,
    })
    .toBeDefined();
  const envio = (await envios()).find((e) => e['texto'] === 'oi turma, chegou?');
  expect(envio!['onde']).toBe('Turma da tela · #geral');
  expect(envio!['de']).toBe(dona.displayName);
});
