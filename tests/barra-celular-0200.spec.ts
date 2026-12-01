import { expect, test } from '@playwright/test';

import { createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';

/**
 * 0.20 "ESCONDER A BARRA DE CIMA DO CELULAR" (maquete aprovada 01/12).
 * Com a barra do celular À MOSTRA, a barra dos grupos sobe por trás dela até
 * a borda (mesma cor, uma peça só) e os botões descem a altura que o celular
 * informa. A chave em Aparência só existe no app Android.
 */

const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.afterAll(async () => {
  await limparTudo(contas, 'barra — limpeza');
});

test('barra do celular à mostra: a barra dos grupos cobre ela e os botões descem a altura certa', async ({ browser }) => {
  test.setTimeout(120_000);
  const conta = newAccount('Barra');
  contas.push(conta);
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await resolveTokens(conta);
  await createGroupThroughUi(page, 'Barra');
  const barra = page.locator('.app > .group-bar');
  const inicio = page.locator('.group-bar__home');
  await expect(inicio).toBeVisible();

  // Escondida (ou celular sem barra): como sempre.
  const antes = (await barra.boundingBox())!;
  const botaoAntes = (await inicio.boundingBox())!;
  expect(antes.y).toBe(0);

  // Cada celular informa a sua: 30 aqui, 41 no outro.
  for (const altura of [30, 41]) {
    await page.evaluate((a) => document.documentElement.style.setProperty('--safe-area-inset-top', `${a}px`), altura);
    await expect.poll(async () => (await barra.boundingBox())!.height).toBe(antes.height + altura);
    expect((await barra.boundingBox())!.y).toBe(0);
    expect((await inicio.boundingBox())!.y).toBeCloseTo(botaoAntes.y + altura, 0);
  }

  // No navegador não tem barra para esconder: a chave não aparece.
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  const tela = page.getByRole('dialog', { name: 'Configurações' });
  await tela.getByRole('button', { name: 'Aparência' }).click();
  await expect(tela.getByText('Tema', { exact: true })).toBeVisible();
  await expect(tela.getByRole('switch', { name: 'Esconder a barra de cima do celular' })).toHaveCount(0);
});
