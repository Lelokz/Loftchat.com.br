import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { abrirSecao, limparTudo, newAccount, openCreateGroupDialog, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { ligarCarteiroLocal } from './carteiro-local';

/**
 * 1.0 — Criar servidor em dois passos: o tipo (Amigos, Jogos, Escola, Do
 * zero) e depois foto e nome. O servidor nasce com as categorias, os canais
 * e os cargos do tipo.
 */

const contas: TestAccount[] = [];
let pararCarteiro: (() => void) | null = null;
test.afterAll(async () => {
  pararCarteiro?.();
  await limparTudo(contas, 'criar servidor — limpeza');
});

async function imagemDeTeste(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 600;
    c.height = 600;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 600, 600);
    g.addColorStop(0, '#a855f7');
    g.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 600, 600);
    return c.toDataURL('image/png').split(',')[1]!;
  });
  return Buffer.from(base64, 'base64');
}

test('servidor de jogos: nasce com categorias, canais, foto e o cargo Moderador', async ({ browser }) => {
  test.setTimeout(150_000);
  pararCarteiro = await ligarCarteiroLocal();
  const dono = newAccount('Criar servidor');
  contas.push(dono);
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto('/');
  await signUpThroughUi(page, dono);
  await resolveTokens(dono);

  // Passo 1: os quatro tipos.
  const janela = await openCreateGroupDialog(page, null);
  await expect(janela.locator('.cs-tipo')).toHaveCount(4);
  await expect(janela.locator('.cs-tipo b')).toHaveText(['Amigos', 'Jogos', 'Escola', 'Do zero']);
  await janela.locator('.cs-tipo', { hasText: 'Jogos' }).click();

  // Passo 2: nome vazio avisa; Voltar volta; foto pelo ajustador.
  await janela.getByRole('button', { name: 'Criar servidor' }).click();
  await expect(janela.getByText('Dê um nome ao servidor.')).toBeVisible();
  await janela.getByRole('button', { name: 'Voltar' }).click();
  await expect(janela.locator('.cs-tipo')).toHaveCount(4);
  await janela.locator('.cs-tipo', { hasText: 'Jogos' }).click();
  await expect(janela.getByText('cargo Moderador')).toBeVisible();
  const escolha = page.waitForEvent('filechooser');
  await janela.getByRole('button', { name: 'Escolher foto do servidor' }).click();
  await (await escolha).setFiles({ name: 'servidor.png', mimeType: 'image/png', buffer: await imagemDeTeste(page) });
  const ajustador = page.getByRole('dialog', { name: 'Ajustar foto do servidor' });
  await ajustador.getByRole('button', { name: 'Aplicar' }).click();
  await expect(ajustador).toBeHidden();
  await expect(janela.getByRole('button', { name: 'Trocar foto do servidor' })).toBeVisible();
  await janela.getByLabel('Nome do servidor').fill('Time do Minecraft');
  await janela.getByRole('button', { name: 'Criar servidor' }).click();
  await expect(janela).toBeHidden({ timeout: 30_000 });

  // Nasce arrumado: categorias e canais do tipo, e quem criou cai no #geral.
  await expect(page.locator('.channels__group-name')).toHaveText('Time do Minecraft', { timeout: 30_000 });
  const coluna = page.locator('.channels__body');
  await expect(coluna.locator('.channels__categoria-nome')).toHaveText(['Geral', 'Jogos', 'Salas de voz'], { timeout: 30_000 });
  await expect(coluna.locator('.channel__name')).toHaveText(['geral', 'anúncios', 'regras', 'clipes', 'procurando-time', 'Sala Principal', 'Partida 1', 'Partida 2']);
  await expect(page.locator('.chat__title')).toHaveText(/geral$/);
  await expect(page.locator('.group-bar__button.is-active img')).toHaveCount(1);

  // O cargo Moderador vem logo depois (pelo carteiro).
  await page.getByRole('button', { name: 'Opções do servidor' }).click();
  await page.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
  const tela = page.getByRole('dialog', { name: 'Configurações do servidor' });
  await abrirSecao(tela, 'Cargos');
  await expect(tela.getByText('Moderador', { exact: true }).first()).toBeVisible({ timeout: 30_000 });
});
