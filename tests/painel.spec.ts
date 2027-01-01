import { expect, test } from '@playwright/test';

import { irParaOChat,
  createGroupThroughUi,
  limparTudo,
  newAccount,
  sendMessageThroughUi,
  signUpFromInviteUi,
  signUpThroughUi,
} from './helpers';
import type { TestAccount } from './helpers';

/**
 * Proposta A, etapa 1b — o painel da direita do grupo com abas Agora,
 * Membros e Fixadas.
 */

const accounts: TestAccount[] = [];

test.afterAll(async () => {
  await limparTudo(accounts, 'painel — limpeza');
});

test('o painel do grupo: Agora mostra quem está na voz e leva para a sala; Fixadas mostra o bilhete', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const dono = newAccount('Dono painel');
  const amigo = newAccount('Amigo painel');
  accounts.push(dono, amigo);

  const paginaDono = await (await browser.newContext()).newPage();
  await paginaDono.goto('/');
  await signUpThroughUi(paginaDono, dono);
  await createGroupThroughUi(paginaDono, 'Servidor painel');
  await paginaDono.getByRole('button', { name: 'Opções do servidor' }).click();
  await paginaDono.getByRole('menuitem', { name: 'Convidar pessoas' }).click();
  const link = paginaDono.locator('.modal__link');
  await expect(link).toBeVisible({ timeout: 30_000 });
  const convite = new URL(await link.inputValue()).pathname;
  await paginaDono.getByRole('button', { name: 'Fechar' }).first().click();

  const paginaAmigo = await (await browser.newContext()).newPage();
  await paginaAmigo.goto(convite);
  await signUpFromInviteUi(paginaAmigo, amigo);
  await paginaAmigo.getByRole('button', { name: 'Entrar no servidor' }).click({ timeout: 30_000 });
  await expect(paginaAmigo.locator('.channels__group-name')).toHaveText('Servidor painel', {
    timeout: 30_000,
  });
  await irParaOChat(paginaAmigo);

  // Começa em Membros, como a coluna era antes.
  const painel = paginaAmigo.locator('.group-panel');
  await expect(painel.getByRole('tab', { name: 'Membros' })).toHaveAttribute('aria-selected', 'true');
  await expect(painel.locator('.member')).toHaveCount(2, { timeout: 30_000 });

  // Ninguém na voz: a página do servidor diz isso.
  const abrirPagina = () => paginaAmigo.getByRole('button', { name: 'Página do servidor' }).click();
  await abrirPagina();
  const emCall = paginaAmigo.getByRole('region', { name: 'Em call agora' });
  await expect(emCall).toContainText('Ninguém em call');

  // O dono entra na voz: aparece na página do amigo, em tempo real.
  await paginaDono.locator('.channels__body').getByRole('button', { name: 'Sala Principal' }).click();
  await expect(emCall.locator('.servidor__sala', { hasText: 'Sala Principal' })).toContainText(dono.displayName, { timeout: 30_000 });

  // Entrar pela página leva para a sala; de volta à página, o botão é "Voltar para a call".
  await emCall.getByRole('button', { name: 'Entrar na call' }).click();
  await expect(paginaAmigo.locator('.room')).toBeVisible({ timeout: 30_000 });
  await expect(paginaAmigo.locator('.room-panel .group-panel__tab.is-active')).toHaveText('Chat da sala');
  await abrirPagina();
  await expect(emCall.locator('.servidor__rostos > span')).toHaveCount(2, { timeout: 30_000 });
  await expect(emCall.getByRole('button', { name: 'Voltar para a call' })).toBeVisible();
  await paginaAmigo.locator('.channels__body').getByRole('button', { name: 'geral' }).click();

  // Fixadas: o dono fixa uma mensagem e ela aparece na aba do amigo.
  await paginaDono.locator('.channels__body').getByRole('button', { name: 'geral' }).click();
  await sendMessageThroughUi(paginaDono, 'coords da base: x 1204, z -380');
  await paginaDono.locator('.message', { hasText: 'coords da base' }).click({ button: 'right' });
  await paginaDono.locator('.context-menu').getByRole('menuitem', { name: 'Fixar mensagem' }).click();
  await painel.getByRole('tab', { name: 'Fixadas' }).click();
  await expect(painel.locator('.pinned-item', { hasText: 'coords da base' })).toBeVisible({
    timeout: 30_000,
  });
});
