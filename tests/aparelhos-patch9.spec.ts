import { expect, test } from '@playwright/test';
import { limparTudo, newAccount, putDocViaRest, readDocViaRest, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';

/*
 * Patch 9: o Loft anota qual aparelho cada conta usa (sistema, app/programa/
 * site, versão, primeira e última vez), só para a contagem do Criador. Pelo
 * app ninguém lê, nem a própria pessoa; e ninguém anota no nome de outro.
 */

const FS = `http://${process.env['FIRESTORE_EMULATOR_HOST']}/v1/projects/loft-3d6c0f/databases/(default)/documents`;
const contas: TestAccount[] = [];
test.afterAll(async () => {
  await limparTudo(contas, 'aparelhos');
});

async function aparelhosDe(uid: string): Promise<Array<{ name: string; fields: Record<string, { stringValue?: string }> }>> {
  const r = await fetch(`${FS}/aparelhos?pageSize=300`, { headers: { authorization: 'Bearer owner' } });
  const dados = (await r.json()) as { documents?: Array<{ name: string; fields: Record<string, { stringValue?: string }> }> };
  return (dados.documents ?? []).filter((d) => d.fields['uid']?.stringValue === uid);
}

test('anota o aparelho ao entrar, uma vez só, e ninguém lê pelo app', async ({ page }) => {
  test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
  const eu = newAccount('Aparelho');
  contas.push(eu);
  await page.goto('/');
  await signUpThroughUi(page, eu);
  await resolveTokens(eu);
  const uid = eu.uid ?? '';

  await expect.poll(async () => (await aparelhosDe(uid)).length, { timeout: 30_000 }).toBe(1);
  const [doc] = await aparelhosDe(uid);
  const ua = await page.evaluate(() => navigator.userAgent);
  const esperado = /Windows/.test(ua) ? 'windows' : /Mac OS X/.test(ua) ? 'macos' : 'linux';
  expect(doc?.fields['sistema']?.stringValue).toBe(esperado);
  expect(doc?.fields['jeito']?.stringValue).toBe('site');

  // Recarregar no mesmo dia não cria outro.
  await page.reload();
  await page.waitForTimeout(6_000);
  expect((await aparelhosDe(uid)).length).toBe(1);

  // Nem a própria pessoa lê pelo app.
  const id = doc?.name.split('/').pop() ?? '';
  expect((await readDocViaRest(eu, `aparelhos/${id}`)).status).toBe(403);

  // Ninguém anota no nome de outra conta.
  const falso = await putDocViaRest(eu, `aparelhos/x_abcdefgh12`, {
    uid: 'x',
    aparelho: 'abcdefgh12',
    sistema: 'linux',
    jeito: 'site',
    versao: '1',
  });
  expect(falso).toBe(403);
});
