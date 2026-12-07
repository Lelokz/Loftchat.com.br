import { expect, test } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, sendMessageThroughUi, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { lerComoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.17.5 — AS IDEIAS DO ARTHUR E DO LUCAS:
 *   - editar no jeito do WhatsApp (cartão com Salvar e Cancelar);
 *   - procurar grupo (lista de cima para baixo com busca);
 *   - 3 jogos favoritos; jogos do Roblox na busca;
 *   - tema livre (a cor do fundo);
 *   - sons do Loft (pacotes);
 *   - eventos de grupo (marcar, responder, lembrete).
 */

const PASTA = 'test-results/ideias-0175';
const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'ideias 0.17.5 — limpeza');
});

test('0.17.5: editar, procurar servidor, favoritos, Roblox, tema livre, sons e eventos de servidor', async ({ browser }) => {
  test.setTimeout(300_000);
  const ana = newAccount('Ana');
  ana.displayName = 'Ana';
  contas.push(ana);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, ana);
  await resolveTokens(ana);
  await createGroupThroughUi(page, 'Primeiro servidor');
  await createGroupThroughUi(page, 'Turma do Minecraft');
  const grupo = await activeGroupId(page);

  // EDITAR: o cartão claro, com Salvar.
  await sendMessageThroughUi(page, 'mensagem com erro de digitassão');
  const msg = page.locator('.message', { hasText: 'digitassão' });
  await msg.click({ button: 'right' });
  await page.getByRole('menuitem', { name: /Editar/ }).click();
  const cartao = page.locator('.message__editando');
  await expect(cartao).toBeVisible();
  await expect(cartao).toContainText('Editando mensagem');
  await cartao.locator('.message__editor').fill('mensagem sem erro de digitação');
  await page.screenshot({ path: `${PASTA}/1-editando.png` });
  await cartao.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('.message', { hasText: 'sem erro de digitação' })).toBeVisible();
  await expect(cartao).toHaveCount(0);

  // PROCURAR GRUPO.
  await page.getByRole('button', { name: 'Procurar servidor' }).click();
  const procurar = page.getByRole('dialog', { name: 'Procurar servidor' });
  await procurar.getByRole('searchbox').fill('prim');
  await expect(procurar.locator('.procurar-grupo__item')).toHaveCount(1);
  await page.screenshot({ path: `${PASTA}/2-procurar-grupo.png` });
  await procurar.locator('.procurar-grupo__item').click();
  await expect(page.locator('.channels__group-name')).toHaveText('Primeiro servidor');
  await page.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();

  // EVENTO DE GRUPO: escondido até a 1.0 (EVENTOS_DO_GRUPO_LIGADOS em app.ts,
  // 0.20) — a faixa nem aparece. Quando voltar, o teste volta junto.
  await expect(page.locator('.evg-faixa')).toHaveCount(0);

  // 3 FAVORITOS e ROBLOX (Configurações → Jogos).
  await page.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const cfg = page.getByRole('dialog', { name: 'Configurações' });
  await cfg.getByRole('button', { name: 'Jogos', exact: true }).click();
  const busca = cfg.getByPlaceholder('Procurar o seu jogo favorito');
  await busca.fill('hollow');
  await cfg.locator('.jg-cfg__opcao', { hasText: 'Hollow Knight' }).first().click();
  await cfg.getByPlaceholder('Mais um favorito').fill('terraria');
  await cfg.locator('.jg-cfg__opcao', { hasText: 'Terraria' }).first().click();
  // O terceiro vem do Roblox.
  const mais = cfg.getByPlaceholder('Mais um favorito');
  await mais.locator('xpath=ancestor::div[contains(@class,"jg-cfg__busca")]').getByRole('radio', { name: 'No Roblox' }).click();
  await mais.fill('doors');
  await cfg.locator('.jg-cfg__opcao', { hasText: 'DOORS' }).first().click();
  await expect(cfg.getByText('3 de 3')).toBeVisible();
  await expect.poll(async () => JSON.stringify(await lerComoDono(`users/${ana.uid}`))).toContain('roblox:2440500124');
  await page.screenshot({ path: `${PASTA}/4-favoritos.png` });

  // TEMA LIVRE.
  await cfg.getByRole('button', { name: 'Aparência' }).click();
  await cfg.getByLabel('Cor do fundo do tema livre').fill('#3a1f1f');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--surface-chat').trim())).toBe('#3a1f1f');
  await page.screenshot({ path: `${PASTA}/5-tema-livre.png` });

  // SONS DO LOFT.
  await cfg.getByRole('button', { name: 'Notificações' }).click();
  await cfg.getByRole('radiogroup', { name: 'Pacote de sons' }).getByRole('radio', { name: 'Retrô 8-bit' }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('loft:sons'))).toContain('retro');
  await ctx.close();
});
