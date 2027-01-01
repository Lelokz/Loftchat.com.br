import { expect, test } from '@playwright/test';
import { createAccountViaRest, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, comoDono, ligarCarteiroLocal, mesclarComoDono } from './carteiro-local';

/*
 * Patch 10: o Painel do Criador em abas. Os números vêm do carteiro, que só
 * responde para o criador e só manda totais. O navegador (jeito 'site') não
 * entra na contagem: não existe Loft de navegador.
 */

const contas: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'painel do criador');
});

async function painel(conta: TestAccount): Promise<{ status: number; corpo: Record<string, any> }> {
  await resolveTokens(conta);
  const r = await fetch(`${CARTEIRO}/criador`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${conta.idToken}` },
    body: JSON.stringify({ acao: 'painel' }),
  });
  return { status: r.status, corpo: (await r.json().catch(() => ({}))) as Record<string, any> };
}

test('painel do criador: só o criador vê, só totais, e o navegador não conta', async ({ browser }) => {
  test.setTimeout(180_000);
  const leo = newAccount('Lelokz');
  const outro = newAccount('Curioso');
  contas.push(leo, outro);
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 950 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await signUpThroughUi(page, leo);
  await resolveTokens(leo);

  // Quem não é o criador não vê.
  await createAccountViaRest(outro);
  await comoDono(`users/${outro.uid}`, { uid: outro.uid!, displayName: 'Curioso', createdAt: new Date().toISOString() });
  expect((await painel(outro)).status).toBe(403);

  // Aparelhos: um programa no Windows e um app no Android do "outro"; o site do Leo não conta.
  const ontem = new Date(Date.now() - 86_400_000).toISOString();
  await comoDono(`aparelhos/${outro.uid}_aaaaaaaa11`, { uid: outro.uid!, aparelho: 'aaaaaaaa11', sistema: 'windows', jeito: 'programa', versao: '2026.1211.0', primeiraVez: ontem, ultimaVez: ontem });
  await comoDono(`aparelhos/${outro.uid}_bbbbbbbb22`, { uid: outro.uid!, aparelho: 'bbbbbbbb22', sistema: 'android', jeito: 'app', versao: '2026.1210.0', primeiraVez: ontem, ultimaVez: new Date().toISOString() });

  await mesclarComoDono(`users/${leo.uid}`, { username: 'criadorteste' });
  const r = await painel(leo);
  expect(r.status).toBe(200);
  expect(r.corpo['pessoas'].total).toBeGreaterThanOrEqual(2);
  expect(r.corpo['aparelhos'].sistemas.windows).toBeGreaterThanOrEqual(1);
  expect(r.corpo['aparelhos'].sistemas.android).toBeGreaterThanOrEqual(1);
  expect(r.corpo['aparelhos'].jeitos.site).toBeUndefined();
  expect(JSON.stringify(r.corpo)).not.toContain(outro.uid!);
  // A versão é a do aparelho usado por último (o Android, hoje).
  expect(r.corpo['versoes'].some((v: { versao: string }) => v.versao === '2026.1210.0')).toBe(true);

  // Na tela: abas, Resumo com os números, sem "Site"; as outras abas abrem.
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: 'Configurações' }).first().click();
  await page.locator('dialog.settings .settings__nav-item', { hasText: 'Criador' }).click();
  // 1.0: o painel abre nos Poderes.
  await expect(page.locator('.cri-aba.is-on')).toHaveText('Poderes');
  await page.locator('.cri-aba', { hasText: 'Resumo' }).click();
  await expect(page.locator('.crn-num').first()).toContainText('Pessoas no Loft');
  await expect(page.locator('.crn-c', { hasText: 'Como usam' })).toContainText('Programa do PC');
  await expect(page.locator('.crn-c', { hasText: 'Como usam' })).not.toContainText('Site');
  await expect(page.locator('.crn-c', { hasText: 'Sistemas' })).toContainText('Windows');
  await page.locator('.cri-aba', { hasText: 'Economia' }).click();
  await expect(page.locator('.crn-c', { hasText: 'Mais vendidos' })).toBeVisible();
  await page.locator('.cri-aba', { hasText: 'Eventos e testes' }).click();
  await expect(page.locator('[data-ferramenta="modo-teste"]')).toBeVisible();
  await page.locator('.cri-aba', { hasText: 'Insígnias especiais' }).click();
  await expect(page.locator('[data-especial="criador"]')).toBeVisible();
});
