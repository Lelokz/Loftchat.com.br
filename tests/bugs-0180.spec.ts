import { expect, test } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, sendMessageThroughUi, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { comoDono } from './carteiro-local';

/**
 * 0.18.0 — BUGS ACHADOS NA CAÇA (28/11), cada um com o seu teste:
 *   - editando uma mensagem, chega outra: o que eu digitei NÃO some;
 *   - janela estreita no PC: o painel da direita abre por cima do chat e
 *     fecha clicando fora; o cartão de perfil rola por dentro.
 */

const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.afterAll(async () => {
  await limparTudo(contas, 'bugs 0.18.0 — limpeza');
});

test('editando, chega mensagem nova e o texto da edição fica; janela estreita', async ({ browser }) => {
  test.setTimeout(240_000);
  const ana = newAccount('Ana');
  ana.displayName = 'Ana';
  const beto = newAccount('Beto');
  beto.displayName = 'Beto';
  contas.push(ana, beto);

  const pa = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  pa.setDefaultTimeout(20_000);
  await pa.goto('/');
  await signUpThroughUi(pa, ana);
  await resolveTokens(ana);
  await createGroupThroughUi(pa, 'Servidor da edição');
  const grupo = await activeGroupId(pa);

  const pb = await (await browser.newContext()).newPage();
  pb.setDefaultTimeout(20_000);
  await pb.goto('/');
  await signUpThroughUi(pb, beto);
  await resolveTokens(beto);
  await comoDono(`memberships/${grupo}_${beto.uid}`, { groupId: grupo, memberId: beto.uid!, role: 'member' });
  await pb.reload();
  await pb.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();

  // A Ana começa a editar e digita.
  await sendMessageThroughUi(pa, 'texto original');
  await pa.locator('.message', { hasText: 'texto original' }).click({ button: 'right' });
  await pa.getByRole('menuitem', { name: /Editar/ }).click();
  const campo = pa.locator('.message__editor');
  await campo.fill('texto corrigido pela metade');
  // O Beto manda uma mensagem: a lista da Ana é redesenhada.
  await sendMessageThroughUi(pb, 'chegou mensagem nova');
  await expect(pa.locator('.message', { hasText: 'chegou mensagem nova' })).toBeVisible();
  await expect(pa.locator('.message__editor')).toHaveValue('texto corrigido pela metade');
  await pa.locator('.message__editor').press('Enter');
  await expect(pa.locator('.message', { hasText: 'texto corrigido pela metade' })).toBeVisible();

  // Janela estreita (900 de largura): o chat não fica espremido.
  await pa.setViewportSize({ width: 900, height: 600 });
  await expect(pa.locator('.app > .members')).toBeHidden();
  await pa.getByRole('button', { name: 'Painel da direita' }).first().click();
  await expect(pa.locator('.app > .members')).toBeVisible();
  await expect(pa.locator('.app > .members .member', { hasText: 'Beto' })).toBeVisible();
  // Clicar fora fecha.
  await pa.locator('.chat .message-list, .chat [aria-label="Mensagens"]').first().click({ position: { x: 20, y: 20 } });
  await expect(pa.locator('.app > .members')).toBeHidden();

  // O cartão de perfil cabe na janela (rola por dentro).
  await pa.getByRole('button', { name: 'Meu perfil' }).first().click();
  const cartao = pa.locator('.person-popover');
  await expect(cartao).toBeVisible();
  const caixa = (await cartao.boundingBox())!;
  expect(caixa.y + caixa.height).toBeLessThanOrEqual(600);
});
