import { expect, test } from '@playwright/test';

import { limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { comoDono, lerComoDono } from './carteiro-local';

/**
 * 0.20 ITENS DO PERFIL (bug achado pelo Léo: só dava para mexer em Loja →
 * Meus itens). Configurações → Perfil: usar e tirar moldura, adesivos até 3,
 * a prévia do cartão acompanha e "Ver mais na Loja" leva para a Loja.
 */

const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.afterAll(async () => {
  await limparTudo(contas, 'itens — limpeza');
});

const visual = async (uid: string): Promise<string> => JSON.stringify((await lerComoDono(`users/${uid}`))?.['visual'] ?? null);

test('itens do perfil: usar, tirar, adesivos até 3, prévia e Loja', async ({ browser }) => {
  test.setTimeout(150_000);
  const conta = newAccount('Itens');
  contas.push(conta);
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await resolveTokens(conta);
  const agora = new Date().toISOString();
  const ids = ['aro-neon', 'aro-fogo', 'ad-controle', 'ad-gato', 'ad-coroa', 'ad-pizza'];
  await comoDono(`cosmeticos/${conta.uid}`, { tem: Object.fromEntries(ids.map((i) => [i, agora])) } as never);

  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  const cfg = page.getByRole('dialog', { name: 'Configurações' });
  const itens = cfg.locator('.itens-perfil');
  await expect(itens.getByRole('tab', { name: 'Moldura' })).toHaveAttribute('aria-selected', 'true');
  const fogo = itens.getByRole('button', { name: /Em chamas/ });
  await expect(fogo).toHaveAttribute('aria-pressed', 'false');
  await expect(itens.getByRole('button', { name: /Nenhuma/ })).toHaveAttribute('aria-pressed', 'true');

  // Usar: salva na conta e a prévia do cartão já mostra a moldura.
  await fogo.click();
  await expect(fogo).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => visual(conta.uid!)).toContain('aro-fogo');
  await expect(cfg.locator('.settings__preview .cos-moldura--aro-fogo')).toHaveCount(1);
  // Trocar por outra: uma de cada vez.
  await itens.getByRole('button', { name: /Neon roxo/ }).click();
  await expect(itens.getByRole('button', { name: /Neon roxo/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(fogo).toHaveAttribute('aria-pressed', 'false');
  // "Nenhuma" tira.
  await itens.getByRole('button', { name: /Nenhuma/ }).click();
  await expect(itens.getByRole('button', { name: /Nenhuma/ })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => visual(conta.uid!)).not.toContain('aro-neon');
  await expect(cfg.locator('.settings__preview .cos--moldura')).toHaveCount(0);

  // Adesivos: até 3; o quarto avisa e não entra.
  await itens.getByRole('tab', { name: 'Adesivos' }).click();
  for (const n of ['Controle', 'Gato', 'Coroa']) await itens.getByRole('button', { name: new RegExp(n) }).click();
  await expect(itens.getByRole('tab', { name: /Adesivos/ })).toContainText('3 de 3');
  await expect(cfg.locator('.settings__preview .cos-adesivo')).toHaveCount(3);
  await itens.getByRole('button', { name: /Pizza/ }).click();
  await expect(page.getByText('Dá para usar até 3 adesivos. Tire um antes.')).toBeVisible();
  await expect(itens.getByRole('button', { name: /Pizza/ })).toHaveAttribute('aria-pressed', 'false');

  // Aba sem nenhum item: explica onde ganhar.
  await itens.getByRole('tab', { name: 'Aura' }).click();
  await expect(itens).toContainText('Você ainda não tem nenhum.');

  // "Ver mais na Loja": fecha as Configurações e abre a Loja.
  await itens.getByRole('button', { name: 'Ver mais na Loja →' }).click();
  await expect(cfg).toHaveCount(0);
  await expect(page.locator('.in--loja')).toBeVisible();
});
