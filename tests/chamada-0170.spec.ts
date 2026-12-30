import { expect, test } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { comoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.17.0 — CHAMADA:
 *   - SALA DE ESPERA: o dono liga no canal de voz; o Beto chega com gente
 *     dentro e espera; o dono deixa entrar; o Beto entra;
 *   - MESA DE SONS: o Beto toca um som e a Ana ouve (o aviso aparece);
 *   - FILTRO DA CÂMERA: com a câmera ligada, o botão ✨ troca o filtro.
 */

const PASTA = 'test-results/chamada-0170';
const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'chamada 0.17.0 — limpeza');
});

test('0.17.0: sala de espera, mesa de sons e filtro da câmera', async ({ browser }) => {
  test.setTimeout(300_000);
  const ana = newAccount('Ana');
  ana.displayName = 'Ana';
  const beto = newAccount('Beto');
  beto.displayName = 'Beto';
  contas.push(ana, beto);

  const actx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['microphone', 'camera'] });
  const pa = await actx.newPage();
  pa.setDefaultTimeout(20_000);
  await pa.goto('/');
  await signUpThroughUi(pa, ana);
  await resolveTokens(ana);
  await createGroupThroughUi(pa, 'Servidor da call');
  const grupo = await activeGroupId(pa);

  const bctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['microphone', 'camera'] });
  const pb = await bctx.newPage();
  pb.setDefaultTimeout(20_000);
  await pb.goto('/');
  await signUpThroughUi(pb, beto);
  await resolveTokens(beto);
  await comoDono(`memberships/${grupo}_${beto.uid}`, { groupId: grupo, memberId: beto.uid!, role: 'member' });

  // A Ana liga a sala de espera e entra.
  const salaDaAna = pa.locator('.channels__body').getByRole('button', { name: 'Sala Principal' });
  await salaDaAna.click({ button: 'right' });
  await pa.getByRole('menuitem', { name: 'Editar sala' }).click();
  const editar = pa.locator('dialog.ec[open]');
  await editar.getByRole('switch', { name: 'Sala de espera' }).click();
  await editar.getByRole('region', { name: 'Alterações não salvas' }).getByRole('button', { name: 'Salvar' }).click();
  await expect(pa.locator('.toast')).toContainText('Alterações salvas');
  await pa.keyboard.press('Escape');
  await expect(editar).toBeHidden();
  await salaDaAna.click();
  await expect(pa.locator('.room__person')).toHaveCount(1, { timeout: 30_000 });

  // O Beto chega: espera.
  await pb.reload();
  await pb.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();
  await pb.locator('.channels__body').getByRole('button', { name: 'Sala Principal' }).click();
  const espera = pb.getByRole('dialog', { name: 'Sala de espera' });
  await expect(espera).toBeVisible();
  await pb.screenshot({ path: `${PASTA}/1-esperando.png` });

  // A Ana vê e deixa entrar.
  const faixa = pa.locator('.espera-faixa__item', { hasText: 'Beto quer entrar' });
  await expect(faixa).toBeVisible({ timeout: 20_000 });
  await pa.screenshot({ path: `${PASTA}/2-quer-entrar.png` });
  await faixa.getByRole('button', { name: 'Deixar entrar' }).click();
  await expect(espera).toHaveCount(0, { timeout: 20_000 });
  await expect(pb.locator('.room__person')).toHaveCount(2, { timeout: 30_000 });

  // MESA DE SONS: o Beto toca; a Ana fica sabendo.
  await pb.getByRole('button', { name: 'Mesa de sons' }).click();
  const mesa = pb.getByRole('dialog', { name: 'Mesa de sons' });
  await expect(mesa.locator('.mesa-sons__som')).toHaveCount(12);
  await pb.screenshot({ path: `${PASTA}/3-mesa.png` });
  await mesa.locator('.mesa-sons__som[data-som="badumtss"]').click();
  await expect(pa.locator('.toast', { hasText: 'Beto tocou Ba-dum-tss' })).toBeVisible({ timeout: 20_000 });
  // Duas vezes seguidas: espera 3 s.
  await mesa.locator('.mesa-sons__som[data-som="plim"]').click();
  await expect(pb.locator('.toast', { hasText: 'um som a cada 3 segundos' })).toBeVisible();

  // FILTRO: a Ana liga a câmera e escolhe Preto e branco.
  await pa.locator('.room__controls').getByRole('button', { name: 'Ligar câmera' }).click();
  await pa.getByRole('dialog', { name: 'Ligar câmera' }).getByRole('button', { name: 'Ligar câmera' }).click();
  await expect(pa.getByRole('button', { name: 'Desligar câmera' })).toBeVisible({ timeout: 20_000 });
  await pa.getByRole('button', { name: 'Filtros da câmera' }).click();
  await pa.getByRole('menuitem', { name: 'Preto e branco' }).click();
  await expect.poll(() => pa.evaluate(() => localStorage.getItem('loft:filtro-camera'))).toBe('pb');
  await pa.waitForTimeout(1500);
  await expect(pa.getByRole('button', { name: 'Desligar câmera' })).toBeVisible();
  await pa.screenshot({ path: `${PASTA}/4-filtro.png` });

  await actx.close();
  await bctx.close();
});
