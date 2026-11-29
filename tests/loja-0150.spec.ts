import { expect, test } from '@playwright/test';

import { createAccountViaRest, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, comoDono, lerComoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.15.0 — COSMÉTICOS E MOEDAS:
 *   - a lojinha (Configurações → Loja): saldo, comprar com moedas, usar,
 *     prévia do cartão; item de insígnia só com a insígnia; caro demais
 *     fica travado;
 *   - o cartão (Meu perfil) mostra a moldura e os adesivos;
 *   - quem já tinha insígnias ganha as moedas delas na primeira conferida.
 */

const PASTA = 'test-results/loja-0150';
const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'loja 0.15.0 — limpeza');
});

const numero = (doc: Record<string, Record<string, unknown>> | null, campo: string): number =>
  Number((doc?.[campo] as { integerValue?: string } | undefined)?.integerValue ?? 0);

test('0.15.0: lojinha, usar cosmético e moedas das insígnias', async ({ browser }) => {
  test.setTimeout(240_000);

  // Moedas iniciais: quem já tinha insígnias ganha as moedas delas.
  const carla = newAccount('Carla');
  contas.push(carla);
  await createAccountViaRest(carla);
  await comoDono(`users/${carla.uid}`, { uid: carla.uid!, displayName: 'Carla', initials: 'CA', createdAt: new Date().toISOString() });
  const agora = new Date().toISOString();
  await comoDono(`insignias/${carla.uid}`, { tem: { primeira: agora, viral: agora }, n: { historico: 1, mensagens: 1, viral: 1 } });
  const r = await fetch(`${CARTEIRO}/conquistas`, {
    method: 'POST',
    headers: { authorization: `Bearer ${carla.idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ evento: 'conferir' }),
  });
  expect(r.ok).toBe(true);
  // primeira (comum, 10) + viral (rara, 40) = 50, mais o que a conferida der.
  await expect.poll(async () => numero(await lerComoDono(`moedas/${carla.uid}`), 'saldo')).toBeGreaterThanOrEqual(50);

  const ana = newAccount('Ana');
  ana.displayName = 'Ana';
  contas.push(ana);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, ana);
  await resolveTokens(ana);
  // Espera a conferida da entrada (dá o Pioneiro e as moedas dele) antes de pôr o saldo do teste.
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${ana.uid}`)), { timeout: 30_000 }).toContain('pioneiro');
  await expect.poll(async () => (await lerComoDono(`moedas/${ana.uid}`)) !== null, { timeout: 15_000 }).toBe(true);
  await comoDono(`moedas/${ana.uid}`, { saldo: 500, ganho: 500, inicial: 1 });

  await page.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const tela = page.getByRole('dialog', { name: 'Configurações' });
  await tela.getByRole('button', { name: 'Loja', exact: true }).click();
  await expect(tela.locator('.loja-saldo')).toContainText('500 Loft Coins');

  // Comprar e usar a moldura Neon roxo (60).
  const neon = tela.locator('.loja-item[data-item="aro-neon"]');
  await neon.getByRole('button', { name: /Comprar Neon roxo/ }).click();
  await expect(tela.locator('.loja-saldo')).toContainText('440 Loft Coins');
  await neon.getByRole('button', { name: 'Usar' }).click();
  await expect(neon.getByRole('button', { name: 'Usando' })).toBeVisible();
  await expect(tela.locator('.loja-previa .cos-moldura--aro-neon')).toBeVisible();
  await expect.poll(async () => JSON.stringify(await lerComoDono(`users/${ana.uid}`))).toContain('aro-neon');

  // Caro demais: Galáxia (1500) travada.
  await expect(tela.locator('.loja-item[data-item="aro-galaxia"]').getByRole('button')).toBeDisabled();

  // Adesivo Coroa (160).
  await tela.getByRole('tab', { name: 'Adesivos' }).click();
  const coroa = tela.locator('.loja-item[data-item="ad-coroa"]');
  await coroa.getByRole('button', { name: /Comprar Coroa/ }).click();
  await expect(tela.locator('.loja-saldo')).toContainText('280 Loft Coins');
  await coroa.getByRole('button', { name: 'Usar' }).click();
  await expect(tela.locator('.loja-previa .cos-adesivo')).toHaveText('👑');
  await page.screenshot({ path: `${PASTA}/1-loja.png` });

  // De insígnia: sem a insígnia, não pega; com ela, pega de graça.
  const joaninha = tela.locator('.loja-item[data-item="ad-joaninha"]');
  await joaninha.getByRole('button', { name: 'Pegar' }).click();
  await expect(page.locator('.toast')).toContainText('Precisa da insígnia');
  await comoDono(`insignias/${ana.uid}`, { tem: { bug1: agora }, n: { historico: 1, bugs: 1 } });
  await joaninha.getByRole('button', { name: 'Pegar' }).click();
  await expect(joaninha.getByRole('button', { name: 'Usar' })).toBeVisible();
  await expect(tela.locator('.loja-saldo')).toContainText('280 Loft Coins');
  await page.keyboard.press('Escape');

  // O cartão (Meu perfil) mostra a moldura e o adesivo.
  await page.locator('.session-footer').getByRole('button', { name: 'Meu perfil' }).click();
  const pop = page.locator('.person-popover');
  await expect(pop.locator('.cos-moldura--aro-neon')).toBeVisible();
  await expect(pop.locator('.cos-adesivo')).toHaveText('👑');
  await page.screenshot({ path: `${PASTA}/2-cartao.png` });
  await ctx.close();
});
