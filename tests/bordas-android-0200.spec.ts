import { expect, test } from '@playwright/test';

import { createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';

/**
 * 0.20 REPORTE DO SR. LIBIO (Samsung, Android 17, 3 botões): a barra de
 * botões do sistema ficava POR CIMA da caixa de mensagem. O Capacitor 8 diz
 * a altura das barras em `--safe-area-inset-*` (o `env()` da WebView pode vir
 * 0); o Loft agora lê essa variável primeiro.
 */

const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.afterAll(async () => {
  await limparTudo(contas, 'bordas — limpeza');
});

test('a caixa de mensagem e as gavetas sobem acima da barra do sistema', async ({ browser }) => {
  test.setTimeout(120_000);
  const conta = newAccount('Bordas');
  contas.push(conta);
  const page = await (await browser.newContext({ viewport: { width: 384, height: 832 }, hasTouch: true, isMobile: true })).newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await resolveTokens(conta);
  await createGroupThroughUi(page, 'Bordas');
  const composer = page.locator('.composer').first();
  await expect(composer).toBeVisible();
  const folga = (): Promise<number> => composer.evaluate((e) => parseFloat(getComputedStyle(e).paddingBottom));
  // Sem barra do sistema: a folga de sempre (16 px).
  expect(await folga()).toBe(16);

  // O que o Capacitor faz no celular com barra de 3 botões (48 dp).
  await page.evaluate(() => document.documentElement.style.setProperty('--safe-area-inset-bottom', '48px'));
  // Com a barra: 8 px de folga acima dela.
  await expect.poll(folga).toBe(56);
  // O fundo da caixa de texto fica acima da faixa de 48 px de baixo.
  const caixa = await page.locator('.composer textarea, .composer [contenteditable="true"]').first().boundingBox();
  expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(832 - 48);
});
