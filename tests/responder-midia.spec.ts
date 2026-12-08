import { expect, test } from '@playwright/test';

import { createGroupThroughUi, limparTudo, newAccount, sendMessageThroughUi, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { ligarCarteiroLocal } from './carteiro-local';

/** Responder com áudio, foto e figurinha: a citação vai junto e a faixa some. */

const accounts: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(accounts, 'responder com mídia — limpeza');
});

test('responder com áudio, fotos e figurinha leva a citação e tira a faixa', async ({ browser }) => {
  test.setTimeout(240_000);
  const conta = newAccount('Ana resposta');
  accounts.push(conta);
  const ctx = await browser.newContext({ permissions: ['microphone'] });
  const page = await ctx.newPage();
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await createGroupThroughUi(page, 'Grupo da resposta');
  await sendMessageThroughUi(page, 'bora jogar hoje?');
  const faixa = page.locator('.chat__reply-slot');
  const responder = async (): Promise<void> => {
    // O menu fecha se a lista rolar: tenta de novo.
    await expect(async () => {
      await page.locator('.message .message__text', { hasText: 'bora jogar hoje?' }).first().click({ button: 'right', timeout: 3_000 });
      await page.getByRole('menuitem', { name: 'Responder' }).click({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await expect(faixa).toContainText('Respondendo a');
  };

  // Áudio.
  await responder();
  await page.getByRole('button', { name: 'Gravar mensagem de voz' }).click();
  await expect(page.locator('.gravando-voz__tempo')).toHaveText('0:02', { timeout: 8000 });
  await expect(faixa).toContainText('Respondendo a');
  await page.getByRole('button', { name: 'Mandar mensagem de voz' }).click();
  await expect(faixa).toBeEmpty();
  const audio = page.locator('.message', { has: page.locator('.voz') });
  await expect(audio.locator('.quote')).toContainText('bora jogar hoje?', { timeout: 30_000 });

  // Duas fotos: só a primeira leva a citação.
  await responder();
  const buffer = await page.screenshot();
  const escolha = page.waitForEvent('filechooser');
  await expect(async () => {
    await page.getByRole('button', { name: 'Anexar' }).click();
    await page.getByRole('menuitem', { name: /Foto, GIF ou vídeo/ }).click({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await (await escolha).setFiles([1, 2].map((n) => ({ name: `foto${n}.png`, mimeType: 'image/png', buffer })));
  const fotos = page.locator('.message', { has: page.locator('.midia--image') });
  await expect(fotos).toHaveCount(2, { timeout: 30_000 });
  await expect(faixa).toBeEmpty();
  await expect(fotos.nth(0).locator('.quote')).toContainText('bora jogar hoje?');
  await expect(fotos.nth(1).locator('.quote')).toHaveCount(0);

  // Figurinha feita da foto.
  await page.getByRole('button', { name: 'Emojis e figurinhas' }).click();
  const painel = page.getByRole('dialog', { name: 'Emojis e figurinhas' });
  await painel.getByRole('tab', { name: 'Figurinhas' }).click();
  await painel.getByRole('button', { name: /Criar figurinha/ }).click();
  const criador = page.getByRole('dialog', { name: 'Criar figurinha' });
  const arquivo = page.waitForEvent('filechooser');
  await criador.getByRole('button', { name: /^Arquivo/ }).click();
  await (await arquivo).setFiles({ name: 'foto.png', mimeType: 'image/png', buffer });
  await expect(criador.locator('.cfz__palco')).toBeVisible();
  await criador.getByLabel('Nome da figurinha').fill('Oi');
  await criador.getByRole('button', { name: 'Criar figurinha', exact: true }).click();
  await expect(criador).toBeHidden({ timeout: 30_000 });
  await expect(painel.locator('[data-secao="favoritas"] [data-figurinha]')).toHaveCount(1, { timeout: 30_000 });
  await page.keyboard.press('Escape');
  await responder();
  await page.getByRole('button', { name: 'Emojis e figurinhas' }).click();
  await painel.getByRole('tab', { name: 'Figurinhas' }).click();
  await painel.locator('[data-secao="favoritas"] [data-figurinha]').click();
  const fig = page.locator('.message--figurinha');
  await expect(fig.locator('.quote')).toContainText('bora jogar hoje?', { timeout: 30_000 });
  await expect(faixa).toBeEmpty();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'test-results/responder-midia/figurinha.png' });
  await audio.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/responder-midia/audio.png' });
  await ctx.close();
});
