import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { activeGroupId, createAccountViaRest, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { canaisDoGrupo, comoDono } from './carteiro-local';

/**
 * 0.20 ARRASTAR PARA RESPONDER (celular; maquete aprovada 01/12). O dedo de
 * verdade (toques pelo protocolo do Chrome, que viram pointer events "touch"):
 * as dos outros para a direita, as minhas para a esquerda; lado errado, arrasto
 * curto e rolagem não respondem; "Tudo para a direita" na Aparência.
 */

const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.afterAll(async () => {
  await limparTudo(contas, 'arrastar — limpeza');
});

async function arrastar(page: Page, alvo: Locator, dx: number, dy = 0, meio?: () => Promise<void>): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const b = (await alvo.locator('.message__bubble').boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  const passos = 12;
  for (let i = 1; i <= passos; i += 1) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / passos, y: y + (dy * i) / passos }] });
    await page.waitForTimeout(16);
  }
  if (meio !== undefined) await meio();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('arrastar para responder no celular', async ({ browser }) => {
  test.setTimeout(150_000);
  const leo = newAccount('Arrasta');
  const ana = newAccount('Ana arrasta');
  contas.push(leo, ana);
  await createAccountViaRest(ana);
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, leo);
  await resolveTokens(leo);
  await createGroupThroughUi(page, 'Arrasta');
  const grupo = await activeGroupId(page);
  const geral = (await canaisDoGrupo(grupo)).find((c) => c.nome === 'geral')!;
  await comoDono(`users/${ana.uid}`, { uid: ana.uid!, displayName: 'Ana', initials: 'AN' });
  await comoDono(`memberships/${grupo}_${ana.uid}`, { groupId: grupo, memberId: ana.uid!, role: 'member' });
  const base = Date.now() - 10 * 60_000;
  await comoDono(`messages/arr1${grupo.slice(0, 6)}`, { groupId: grupo, channelId: geral.id, authorId: ana.uid!, kind: 'text', body: 'sábado tem churrasco', sentAt: new Date(base).toISOString() });
  await comoDono(`messages/arr2${grupo.slice(0, 6)}`, { groupId: grupo, channelId: geral.id, authorId: leo.uid!, kind: 'text', body: 'eu levo o bolo', sentAt: new Date(base + 60_000).toISOString() });
  await page.reload();
  await page.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();
  const daAna = page.locator('.message', { hasText: 'sábado tem churrasco' });
  const minha = page.locator('.message', { hasText: 'eu levo o bolo' });
  await expect(minha).toBeVisible();
  const barra = page.locator('.reply-bar');
  const fecharBarra = async (): Promise<void> => {
    await page.locator('.reply-bar__close').click();
    await expect(barra).toHaveCount(0);
  };

  // Padrão (WhatsApp): a da Ana para a DIREITA responde; a setinha aparece no meio do caminho.
  await arrastar(page, daAna, 90, 0, async () => {
    await expect(daAna.locator('.message__arrasto.is-pronto')).toHaveCount(1);
  });
  await expect(barra).toContainText('Respondendo a Ana');
  await expect(daAna.locator('.message__arrasto')).toHaveCount(0);
  await fecharBarra();

  // Lado errado, arrasto curto e rolagem: nada.
  await arrastar(page, daAna, -90);
  await arrastar(page, daAna, 30);
  await arrastar(page, daAna, 20, 120);
  await arrastar(page, minha, 70);
  await page.waitForTimeout(400);
  await expect(barra).toHaveCount(0);

  // A minha para a ESQUERDA responde.
  await arrastar(page, minha, -90);
  await expect(barra).toContainText('Respondendo a');
  await fecharBarra();

  // Aparência → "Tudo para a direita" (salva na conta): a minha agora vai para a direita.
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  const cfg = page.getByRole('dialog', { name: 'Configurações' });
  await cfg.locator('.settings__nav-item', { hasText: 'Aparência' }).click();
  const opcoes = cfg.getByRole('radiogroup', { name: 'Arrastar para responder' });
  await expect(opcoes.getByRole('radio', { name: /Como no WhatsApp/ })).toHaveAttribute('aria-checked', 'true');
  await opcoes.getByRole('radio', { name: /Tudo para a direita/ }).click();
  await cfg.locator('.settings__bar-save').click();
  await expect(cfg.locator('.settings__bar-save')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-arrastar', 'direita');
  await arrastar(page, minha, -90);
  await page.waitForTimeout(300);
  await expect(barra).toHaveCount(0);
  // (a minha fica na beirada direita: 70 px, sem o dedo sair da tela)
  await arrastar(page, minha, 70);
  await expect(barra).toContainText('Respondendo a');
});
