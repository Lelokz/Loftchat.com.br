import { expect, test } from '@playwright/test';

import { CARTEIRO, comoDono, FS, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.20 (pedido do Léo): leu a conversa num aparelho → a notificação some nos
 * outros. O PC olha `lidas/{uid}` sozinho; o CELULAR (app fechado) só sabe pelo
 * carteiro: `/avisar` tipo 'lida' manda {tipo:'lida', conversa} ao Android, que
 * apaga a notificação daquela conversa (ServicoDosAvisos.java).
 */

const PROJETO = 'loft-3d6c0f';
let desligar: (() => void) | undefined;
test.describe.configure({ mode: 'serial' });
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(() => desligar?.());

function token(uid: string): string {
  const b64 = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString('base64url');
  const agora = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none' })}.${b64({ aud: PROJETO, iss: `https://securetoken.google.com/${PROJETO}`, sub: uid, iat: agora, exp: agora + 3600 })}.x`;
}

async function enviosPara(uid: string): Promise<Array<Record<string, string>>> {
  const r = await fetch(`${FS}/testeCarteiro?pageSize=500`, { headers: { authorization: 'Bearer owner' } });
  const d = (await r.json()) as { documents?: Array<{ fields: Record<string, { stringValue?: string }> }> };
  return (d.documents ?? [])
    .map((doc) => Object.fromEntries(Object.entries(doc.fields).map(([k, v]) => [k, v.stringValue ?? ''])))
    .filter((e) => e['para'] === uid);
}

test('leu no PC: o celular recebe "lida" daquela conversa; pedido torto é recusado', async () => {
  const uid = `lida${Date.now().toString(36)}`;
  await comoDono(`aparelhos/${uid}`, { lista: { celular1: { tipo: 'android', token: 'token-de-teste' }, pc1: { tipo: 'pc' } } } as never);
  const avisar = (id: string): Promise<Response> =>
    fetch(`${CARTEIRO}/avisar`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token(uid)}`, 'content-type': 'application/json' },
      body: JSON.stringify({ tipo: 'lida', id }),
    });

  expect((await avisar('pv:amigo123')).status).toBe(202);
  await expect
    .poll(async () => (await enviosPara(uid)).filter((e) => e['tipo'] === 'lida').map((e) => e['conversa']), { timeout: 15_000 })
    .toEqual(['pv:amigo123']);
  expect((await avisar('canal:abc')).status).toBe(202);
  await expect.poll(async () => (await enviosPara(uid)).filter((e) => e['tipo'] === 'lida').length, { timeout: 15_000 }).toBe(2);

  expect((await avisar('qualquer/coisa')).status).toBe(400);
  expect((await fetch(`${CARTEIRO}/avisar`, { method: 'POST', body: JSON.stringify({ tipo: 'lida', id: 'pv:x' }) })).status).toBe(401);
});
