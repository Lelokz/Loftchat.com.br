import { expect, test } from '@playwright/test';

import { abrirSecao, irParaOChat,
  createGroupThroughUi,
  limparTudo,
  newAccount,
  patchDocViaRest,
  readDocViaRest,
  resolveTokens,
  signUpFromInviteUi,
  signUpThroughUi,
} from './helpers';
import type { TestAccount } from './helpers';

/**
 * Proposta A, etapa 3c — boas-vindas: o dono escreve; quem entra vê na
 * entrada do servidor (1.0), e isso fica guardado na conta.
 */

const accounts: TestAccount[] = [];

test.afterAll(async () => {
  await limparTudo(accounts, 'boas-vindas — limpeza');
});

test('o dono escreve as boas-vindas; quem entra vê na entrada, e não volta depois de recarregar', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const dono = newAccount('Dono boas');
  const novato = newAccount('Novato boas');
  accounts.push(dono, novato);

  const pDono = await (await browser.newContext()).newPage();
  await pDono.goto('/');
  await signUpThroughUi(pDono, dono);
  await resolveTokens(dono);
  await createGroupThroughUi(pDono, 'Servidor boas');

  await pDono.getByRole('button', { name: 'Opções do servidor' }).click();
  await pDono.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
  const tela = pDono.getByRole('dialog', { name: 'Configurações do servidor' });
  await expect(tela.getByLabel('Nome do servidor')).toBeVisible({ timeout: 15_000 });
  await abrirSecao(tela, 'Entrada');
  await tela.getByLabel('Texto de boas-vindas').fill('Leia o #anúncios.\nPartida toda sexta às 20h.');
  await tela.getByRole('button', { name: 'Salvar' }).click();
  await expect(tela.getByRole('region', { name: 'Alterações não salvas' })).toBeHidden({ timeout: 15_000 });
  await pDono.keyboard.press('Escape');

  // O dono não vê o próprio cartão.
  await expect(pDono.locator('.chat .welcome-card')).toHaveCount(0);

  await pDono.getByRole('button', { name: 'Opções do servidor' }).click();
  await pDono.getByRole('menuitem', { name: 'Convidar pessoas' }).click();
  const link = pDono.locator('.modal__link');
  await expect(link).toBeVisible({ timeout: 30_000 });
  const convite = new URL(await link.inputValue()).pathname;
  await pDono.getByRole('button', { name: 'Fechar' }).first().click();

  // --- quem entra ---
  const pNovo = await (await browser.newContext()).newPage();
  await pNovo.goto(convite);
  await signUpFromInviteUi(pNovo, novato);
  await resolveTokens(novato);
  await pNovo.getByRole('button', { name: 'Entrar no servidor' }).click({ timeout: 30_000 });
  // 1.0: as boas-vindas aparecem na entrada (sem cargo para escolher, só "Continuar").
  const entrada = pNovo.getByRole('region', { name: 'Boas-vindas a Servidor boas' });
  await expect(entrada).toContainText('Partida toda sexta às 20h.', { timeout: 30_000 });
  await expect(entrada.getByRole('button', { name: 'Pular' })).toHaveCount(0);
  await entrada.getByRole('button', { name: 'Continuar' }).click();
  await irParaOChat(pNovo);

  // Guardado na conta: recarregar não traz de volta.
  await expect
    .poll(async () => (await readDocViaRest(novato, `userPrivate/${novato.uid}`)).fields?.['welcomeSeen']?.mapValue?.fields)
    .toBeTruthy();
  await pNovo.goto('/');
  await expect(pNovo.locator('.channels__group-name')).toHaveText('Servidor boas', { timeout: 30_000 });
  await expect(pNovo.locator('.chat .welcome-card')).toHaveCount(0);

  // --- regra ---
  const grupoId = await pDono.locator('.group-bar__tab.is-active').getAttribute('data-group-id');
  expect(await patchDocViaRest(dono, `groups/${grupoId}`, { welcome: 'x'.repeat(501) })).toBe(403);
  expect(await patchDocViaRest(novato, `groups/${grupoId}`, { welcome: 'invadido' })).toBe(403);
  // O "já vi" é privado: o dono não lê o do novato.
  expect((await readDocViaRest(dono, `userPrivate/${novato.uid}`)).status).toBe(403);

  await pDono.context().close();
  await pNovo.context().close();
});
