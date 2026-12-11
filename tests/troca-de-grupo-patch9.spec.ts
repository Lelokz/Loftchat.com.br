import { expect, test } from '@playwright/test';
import { clicarGrupo, createGroupThroughUi, limparTudo, newAccount, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';

/*
 * Patch 9 (reporte do Léo): trocar de grupo piscava "Este grupo não tem
 * canais / Crie um canal pelo menu…" por um instante, enquanto os canais do
 * grupo novo chegavam. Um observador na página anota se o texto aparece
 * NEM QUE SEJA por um quadro.
 */

const contas: TestAccount[] = [];
test.afterAll(async () => {
  await limparTudo(contas, 'troca de grupo');
});

test('trocar de grupo não pisca "Este grupo não tem canais"', async ({ page }) => {
  test.setTimeout(120_000);
  const eu = newAccount('Troca');
  contas.push(eu);
  await page.goto('/');
  await signUpThroughUi(page, eu);
  for (const nome of ['Primeiro', 'Segundo', 'Terceiro']) await createGroupThroughUi(page, nome);

  await page.evaluate(() => {
    const w = window as unknown as { __piscou: number };
    w.__piscou = 0;
    new MutationObserver(() => {
      if (document.body.textContent?.includes('Crie um canal pelo menu') === true) w.__piscou += 1;
      if (document.querySelector('.chat__title')?.textContent === 'Nenhum canal') w.__piscou += 1;
      if (document.body.textContent?.includes('Nenhum canal ainda') === true) w.__piscou += 1;
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });

  const aba = (nome: string) => page.locator('.group-bar__button[data-group-id]', { hasText: nome });
  for (const nome of ['Primeiro', 'Segundo', 'Terceiro', 'Segundo', 'Primeiro', 'Terceiro']) {
    await clicarGrupo(page, aba(nome));
    await expect(page.locator('.channels__group-name')).toHaveText(nome, { timeout: 30_000 });
    await expect(page.locator('.chat__title')).toHaveText(/geral/, { timeout: 30_000 });
  }
  expect(await page.evaluate(() => (window as unknown as { __piscou: number }).__piscou)).toBe(0);
});

test('trocar de grupo e dar F5 volta para o grupo em que estava', async ({ page }) => {
  test.setTimeout(120_000);
  const eu = newAccount('F5');
  contas.push(eu);
  await page.goto('/');
  await signUpThroughUi(page, eu);
  for (const nome of ['Alfa', 'Bravo', 'Charlie']) await createGroupThroughUi(page, nome);
  const aba = (nome: string) => page.locator('.group-bar__button[data-group-id]', { hasText: nome });
  for (const nome of ['Alfa', 'Bravo']) {
    await clicarGrupo(page, aba(nome));
    await expect(page.locator('.channels__group-name')).toHaveText(nome, { timeout: 30_000 });
    await page.reload();
    await expect(page.locator('.channels__group-name')).toHaveText(nome, { timeout: 30_000 });
  }
});
