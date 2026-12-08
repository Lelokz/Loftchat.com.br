import { expect, test } from '@playwright/test';

import { abrirPainelCelular, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';

/**
 * 0.20 "ESCONDER A BARRA DE CIMA DO CELULAR" (maquete aprovada 01/12).
 * Com a barra do celular À MOSTRA, o fundo vai até a borda e os botões descem
 * a altura que o celular informa. A chave em Aparência só existe no app
 * Android. 0.20: sem barra de cima — confere o cabeçalho do chat e, com o
 * painel aberto, a coluna dos grupos (que sobe até a borda).
 */

const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.afterAll(async () => {
  await limparTudo(contas, 'barra — limpeza');
});

test('barra do celular à mostra: o fundo cobre ela e os botões descem a altura certa', async ({ browser }) => {
  test.setTimeout(120_000);
  const conta = newAccount('Barra');
  contas.push(conta);
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await resolveTokens(conta);
  await createGroupThroughUi(page, 'Barra');
  const cabecalho = page.locator('.chat__header').first();
  const cabecalhoAntes = (await cabecalho.boundingBox())!;
  expect(cabecalhoAntes.y).toBe(0);
  await abrirPainelCelular(page);
  const coluna = page.locator('.app > .group-bar');
  const inicio = page.locator('.group-bar__home');
  await expect(inicio).toBeVisible();
  const botaoAntes = (await inicio.boundingBox())!;
  expect((await coluna.boundingBox())!.y).toBe(0);

  // Cada celular informa a sua: 30 aqui, 41 no outro.
  for (const altura of [30, 41]) {
    await page.evaluate((a) => document.documentElement.style.setProperty('--safe-area-inset-top', `${a}px`), altura);
    // Folga de 1 px: com o mouse em cima a casinha sobe 1 px, animando.
    await expect.poll(async () => Math.abs((await inicio.boundingBox())!.y - botaoAntes.y - altura)).toBeLessThanOrEqual(1.1);
    // A coluna continua colada na borda de cima (o fundo cobre a barra do celular).
    expect((await coluna.boundingBox())!.y).toBe(0);
  }
  await page.goBack();
  await expect(page.locator('.app.drawer-left')).toHaveCount(0);
  expect((await cabecalho.boundingBox())!.y).toBeCloseTo(41, 0);

  await abrirPainelCelular(page);
  // No navegador não tem barra para esconder: a chave não aparece.
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  const tela = page.getByRole('dialog', { name: 'Configurações' });
  await tela.getByRole('button', { name: 'Aparência' }).click();
  await expect(tela.getByText('Tema', { exact: true })).toBeVisible();
  await expect(tela.getByRole('switch', { name: 'Esconder a barra de cima do celular' })).toHaveCount(0);
});
