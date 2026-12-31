import { expect, test } from '@playwright/test';

import { createAccountViaRest, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, comoDono, lerComoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.15.0 — COSMÉTICOS E MOEDAS:
 *   - a Loja (0.19.5: tela do Privado): saldo, comprar com moedas (janela de
 *     confirmação), usar; item de insígnia só com a insígnia; caro demais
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

  // 0.19.5: a Loja saiu das Configurações e virou tela do Privado.
  await page.locator('.in-nav__item[data-tela="loja"]').click();
  const tela = page.locator('.in--loja');
  await expect(tela.locator('.in-saldo')).toContainText('500 Loft Coins');
  // 1.0: a Loja abre em prateleiras (uma por tipo); "Ver todos" abre o tipo inteiro.
  const tipo = async (id: string): Promise<void> => {
    if (await tela.locator('.lj-voltar').count() > 0) await tela.locator('.lj-voltar').click();
    await tela.locator(`[data-prateleira="${id}"] .lj-sec__acao`).click();
  };
  await tipo('moldura');

  // Comprar a moldura Neon roxo (60): a janela de confirmação, e já fica em uso.
  await tela.locator('.lj-it[data-item="aro-neon"]').click();
  // 12/12/2026: todo item abre a prévia primeiro; o Comprar fica nela.
  await page.locator('.in-previa').getByRole('button', { name: /Comprar/ }).click();
  const compra = page.getByRole('dialog', { name: 'Comprar Neon roxo' });
  await expect(compra).toContainText('vai ficar com');
  await compra.getByRole('button', { name: /Comprar/ }).click();
  await expect(tela.locator('.in-saldo')).toContainText('440 Loft Coins');
  await expect.poll(async () => JSON.stringify(await lerComoDono(`users/${ana.uid}`))).toContain('aro-neon');

  // Caro demais: Galáxia (1500) — a janela avisa e o botão fica travado.
  await tela.locator('.lj-it[data-item="aro-galaxia"]').click();
  // 12/12/2026: todo item abre a prévia primeiro; o Comprar fica nela.
  await page.locator('.in-previa').getByRole('button', { name: /Comprar/ }).click();
  const cara = page.getByRole('dialog', { name: 'Comprar Galáxia' });
  await expect(cara).toContainText('Faltam 1.060 Loft Coins');
  await expect(cara.getByRole('button', { name: /Comprar/ })).toBeDisabled();
  await page.keyboard.press('Escape');

  // Adesivo Coroa (160).
  await tipo('adesivo');
  await tela.locator('.lj-it[data-item="ad-coroa"]').click();
  // 12/12/2026: todo item abre a prévia primeiro; o Comprar fica nela.
  await page.locator('.in-previa').getByRole('button', { name: /Comprar/ }).click();
  await page.getByRole('dialog', { name: 'Comprar Coroa' }).getByRole('button', { name: /Comprar/ }).click();
  await expect(tela.locator('.in-saldo')).toContainText('280 Loft Coins');
  await expect.poll(async () => JSON.stringify(await lerComoDono(`users/${ana.uid}`))).toContain('ad-coroa');
  await page.screenshot({ path: `${PASTA}/1-loja.png` });

  // Meus itens: a moldura em uso, com Tirar.
  await tela.locator('.lj-topo .in-btn', { hasText: 'Meus itens' }).click();
  await expect(tela.locator('.lj-it.is-usando[data-item="aro-neon"]')).toBeVisible();

  // De insígnia (Navegar → Adesivos): não tem botão de pegar (29/11) — a janela mostra
  // a insígnia e o progresso; quando a pessoa ganha a insígnia, o item chega sozinho.
  await tela.locator('.lj-voltar').click();
  // 1.0: os de insígnia têm a prateleira própria ("Ganhe com insígnias").
  await tipo('insignia');
  await tela.locator('.lj-it[data-item="ad-joaninha"]').click();
  await expect(page.locator('.in-vem-com')).toContainText('Vem com a insígnia');
  await expect(page.getByRole('button', { name: /^Pegar/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await comoDono(`insignias/${ana.uid}`, { tem: { bug1: agora }, n: { historico: 1, bugs: 1 } });
  // 12/12/2026: ganhou = sai da Loja (fica só em Meus itens).
  await expect(tela.locator('.lj-it[data-item="ad-joaninha"]')).toHaveCount(0, { timeout: 20_000 });
  await expect(tela.locator('.in-saldo')).toContainText('280 Loft Coins');

  // O cartão (Meu perfil) mostra a moldura e o adesivo.
  await page.locator('.session-footer').getByRole('button', { name: 'Meu perfil' }).click();
  const pop = page.locator('.person-popover');
  await expect(pop.locator('.cos-moldura--aro-neon')).toBeVisible();
  await expect(pop.locator('.cos-adesivo').first()).toHaveText('👑');
  await page.screenshot({ path: `${PASTA}/2-cartao.png` });
  await ctx.close();
});
