import { expect, test } from '@playwright/test';

import { abrirSecao, activeGroupId, createAccountViaRest, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, comoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 1.0 — CONFIGURAÇÕES → MEMBROS: filtro por cargo e o painel da pessoa
 * (clicar na linha): dar cargo pelas etiquetas e moderar dali (castigo).
 */

const contas: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.describe.configure({ mode: 'serial' });
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'membros — limpeza');
});

test('Membros: filtro por cargo e painel da pessoa com cargos e castigo', async ({ browser }) => {
  test.setTimeout(240_000);
  const dono = newAccount('Dono painel');
  const ana = newAccount('Ana painel');
  contas.push(dono, ana);
  await createAccountViaRest(ana);

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await signUpThroughUi(page, dono);
  await resolveTokens(dono);
  await createGroupThroughUi(page, 'Servidor do painel');
  const grupo = await activeGroupId(page);
  await comoDono(`users/${ana.uid!}`, { uid: ana.uid!, displayName: 'Ana', initials: 'AN', username: `t${ana.uid!.slice(0, 10).toLowerCase()}` });
  await comoDono(`memberships/${grupo}_${ana.uid}`, { groupId: grupo, memberId: ana.uid!, role: 'member', joinedAt: new Date().toISOString() });
  const r = await fetch(`${CARTEIRO}/cargos`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${dono.idToken}` },
    body: JSON.stringify({ grupo, acao: 'recalcular' }),
  });
  expect(r.status).toBe(200);

  await page.addStyleTag({ content: '.ins-aviso, .ins-avisos{display:none!important}' });
  await page.getByRole('button', { name: 'Opções do servidor' }).click();
  await page.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
  const tela = page.getByRole('dialog', { name: 'Configurações do servidor' });
  await abrirSecao(tela, 'Membros');
  const linhas = tela.locator('.cg-mlinha');
  await expect(linhas).toHaveCount(2, { timeout: 20_000 });

  // Filtro: ninguém é Administrador ainda; "Membro" mostra só a Ana (o dono não tem cargo).
  const filtros = tela.getByRole('group', { name: 'Filtrar por cargo' });
  await filtros.getByRole('button', { name: 'Administrador' }).click();
  await expect(tela.getByText('Ninguém com isso.')).toBeVisible();
  await filtros.getByRole('button', { name: 'Membro', exact: true }).click();
  await expect(linhas).toHaveCount(1);
  await expect(linhas.first()).toContainText('Ana');
  await filtros.getByRole('button', { name: 'Todos' }).click();
  await expect(linhas).toHaveCount(2);

  // Painel da Ana: dar o Administrador pelo "+".
  await tela.getByRole('button', { name: 'Abrir Ana' }).click();
  const painel = page.getByRole('dialog', { name: 'Membro', exact: true });
  await expect(painel).toBeVisible();
  await expect(painel.getByRole('button', { name: 'Expulsar' })).toBeVisible();
  await expect(painel.getByRole('button', { name: 'Banir' })).toBeVisible();
  await page.screenshot({ path: 'test-results/membros-painel/painel.png' });
  await painel.getByRole('button', { name: 'Dar cargo' }).click();
  await page.getByRole('dialog', { name: 'Dar cargo' }).getByRole('checkbox', { name: /Administrador/ }).click();
  await expect(painel.locator('.cg-chip', { hasText: 'Administrador' })).toBeVisible();
  await expect(linhas.filter({ hasText: 'Ana' }).locator('.cg-chip', { hasText: 'Administrador' })).toBeVisible({ timeout: 20_000 });

  // Castigo pelo painel: o painel fecha e abre a janela do castigo.
  await painel.locator('.cg-pessoa__topo').click();
  await painel.getByRole('button', { name: 'Pôr de castigo' }).click();
  await expect(painel).toHaveCount(0);
  const janela = page.getByRole('dialog', { name: /Castigo para/ });
  await janela.getByRole('radio', { name: '5 minutos' }).click();
  await janela.getByRole('button', { name: 'Pôr de castigo' }).click();
  await expect(janela).toHaveCount(0, { timeout: 20_000 });
  await expect(linhas.filter({ hasText: 'Ana' })).toContainText('De castigo até', { timeout: 20_000 });
  await page.screenshot({ path: 'test-results/membros-painel/lista.png' });

  // Reaberto: oferece "Tirar castigo".
  await tela.getByRole('button', { name: 'Abrir Ana' }).click();
  await expect(painel.getByRole('button', { name: 'Tirar castigo' })).toBeVisible();
  await ctx.close();
});
