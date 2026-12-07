import { expect, test } from '@playwright/test';

import { CARTEIRO, comoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.20 SITE NOVO: a página /convite/CÓDIGO pergunta ao carteiro o nome do
 * grupo, quem chamou e quantas pessoas tem. O carteiro devolve SÓ isso.
 */

let desligar: (() => void) | undefined;
test.describe.configure({ mode: 'serial' });
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');

test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(() => desligar?.());

test('convite do site: mostra o servidor sem login, e só o necessário', async () => {
  const sufixo = Date.now().toString(36);
  const grupo = `g-site-${sufixo}`;
  const codigo = 'SXTE' + 'ABCDEFGH'.charAt(Date.now() % 8) + '7';
  await comoDono(`users/dono-${sufixo}`, { displayName: 'Lelokz', initials: 'LE', username: 'lelokz' });
  await comoDono(`users/ana-${sufixo}`, { displayName: 'Ana', initials: 'AN' });
  await comoDono(`groups/${grupo}`, { name: 'Os de sempre', initials: 'OD', ownerId: `dono-${sufixo}` });
  await comoDono(`memberships/${grupo}_dono-${sufixo}`, { groupId: grupo, memberId: `dono-${sufixo}`, role: 'owner' });
  await comoDono(`memberships/${grupo}_ana-${sufixo}`, { groupId: grupo, memberId: `ana-${sufixo}`, role: 'member' });
  await comoDono(`invites/${codigo}`, { code: codigo, groupId: grupo, groupName: 'Os de sempre', createdBy: `dono-${sufixo}` });

  const r = await fetch(`${CARTEIRO}/convite/${codigo.toLowerCase()}`);
  expect(r.status).toBe(200);
  expect(r.headers.get('access-control-allow-origin')).toBe('*');
  const d = (await r.json()) as Record<string, unknown>;
  expect(d).toEqual({ grupo: 'Os de sempre', iniciais: 'OD', chamou: 'Lelokz', pessoas: 2, rostos: expect.arrayContaining(['LE', 'AN']) });
  // Nada de @, id ou ownerId vazando.
  expect(JSON.stringify(d)).not.toContain('lelokz');
  expect(JSON.stringify(d)).not.toContain(sufixo);

  // Código que não existe: "sumiu" (o site mostra "expirou"); código torto: 400.
  const sumiu = await fetch(`${CARTEIRO}/convite/ZZZZZZ`);
  expect(sumiu.status).toBe(404);
  expect(await sumiu.json()).toEqual({ erro: 'sumiu' });
  expect((await fetch(`${CARTEIRO}/convite/errado!`)).status).toBe(400);
});
