import { expect, test } from '@playwright/test';
import { abrirOGrupo, createGroupThroughUi, limparTudo, newAccount, sendMessageThroughUi, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';

/*
 * 1.0: Configurações → Mensagens, Desempenho e Sistema (fotos "Abas (2)").
 * O que muda de verdade no chat: formatar, jeito do WhatsApp, "Sem sinais",
 * emoji grande, hora, animações e "Começar em".
 */

const contas: TestAccount[] = [];
test.afterAll(async () => {
  await limparTudo(contas, 'configurações 1.0');
});

async function abrirAba(page: import('@playwright/test').Page, aba: string): Promise<import('@playwright/test').Locator> {
  await page.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const d = page.getByRole('dialog', { name: 'Configurações' });
  await d.locator('.settings__nav-item', { hasText: aba }).click();
  await expect(d.getByRole('heading', { name: aba })).toBeVisible();
  return d;
}

test('mensagens (1.0): formatar nos 3 jeitos, emoji grande e Enter', async ({ page }) => {
  test.setTimeout(120_000);
  const conta = newAccount('Formatar');
  contas.push(conta);
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await createGroupThroughUi(page, 'Formatação');
  const lista = page.locator('.message__text');

  // Jeito do Discord (o padrão).
  await sendMessageThroughUi(page, 'O mapa tá **pronto**, *calma*, ~~hoje~~ __End__ ||segredo|| `código` 2\\*3');
  const primeira = lista.filter({ hasText: 'O mapa' });
  await expect(primeira.locator('strong')).toHaveText('pronto');
  await expect(primeira.locator('em')).toHaveText('calma');
  await expect(primeira.locator('s')).toHaveText('hoje');
  await expect(primeira.locator('u')).toHaveText('End');
  await expect(primeira.locator('.fmt-codigo')).toHaveText('código');
  await expect(primeira).toContainText('2*3');
  // O spoiler abre ao tocar.
  const spoiler = primeira.locator('.fmt-spoiler');
  await expect(spoiler).not.toHaveClass(/is-visto/);
  await spoiler.click();
  await expect(spoiler).toHaveClass(/is-visto/);

  // Emoji sozinho fica grande.
  await sendMessageThroughUi(page, '🔥😂');
  await expect(lista.filter({ hasText: '🔥😂' })).toHaveClass(/message__text--emoji/);

  // Jeito do WhatsApp: converte ao enviar; * solto continua *.
  let d = await abrirAba(page, 'Mensagens');
  await d.getByRole('radio', { name: /Jeito do WhatsApp/ }).click();
  await page.keyboard.press('Escape');
  await sendMessageThroughUi(page, 'zap *bora* _talvez_ ~não~ 2*3*4');
  const zap = lista.filter({ hasText: 'zap' });
  await expect(zap.locator('strong')).toHaveText('bora');
  await expect(zap.locator('em')).toHaveText('talvez');
  await expect(zap.locator('s')).toHaveText('não');
  await expect(zap).toContainText('2*3*4');

  // Sem sinais: o * digitado sai como está; Ctrl+B põe o negrito.
  d = await abrirAba(page, 'Mensagens');
  await d.getByRole('radio', { name: /Sem sinais/ }).click();
  await page.keyboard.press('Escape');
  const caixa = page.locator('.composer__input');
  await caixa.click();
  await caixa.fill('literal *assim* e ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('forte');
  await expect(caixa).toHaveValue('literal *assim* e **forte**');
  await caixa.press('Enter');
  const sem = lista.filter({ hasText: 'literal' });
  await expect(sem).toContainText('literal *assim* e');
  await expect(sem.locator('strong')).toHaveText('forte');

  // Enter "pula linha": Enter não envia, Ctrl+Enter envia.
  d = await abrirAba(page, 'Mensagens');
  await d.getByRole('radio', { name: /Pula linha · Ctrl\+Enter envia/ }).click();
  await page.keyboard.press('Escape');
  await caixa.click();
  await caixa.fill('linha um');
  await caixa.press('Enter');
  await expect(caixa).toHaveValue('linha um\n');
  await caixa.press('Control+Enter');
  await expect(caixa).toHaveValue('');
  await expect(lista.filter({ hasText: 'linha um' })).toBeVisible();
});

test('sistema e desempenho (1.0): hora 12h, animações e começar na última conversa', async ({ page }) => {
  test.setTimeout(120_000);
  const conta = newAccount('Sistema');
  contas.push(conta);
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await createGroupThroughUi(page, 'Primeiro');
  await createGroupThroughUi(page, 'Segundo');
  await sendMessageThroughUi(page, 'oi');

  let d = await abrirAba(page, 'Sistema');
  await d.getByRole('radio', { name: '8:30 PM' }).click();
  await page.keyboard.press('Escape');
  // A hora da mensagem redesenha na hora, no jeito de 12h.
  await expect(page.locator('.message').filter({ hasText: 'oi' }).locator('.message__time').first()).toHaveText(/\d{1,2}:\d{2} (AM|PM)/);

  d = await abrirAba(page, 'Desempenho');
  await d.getByRole('radio', { name: /^Nada/ }).first().click();
  await expect(page.locator('html')).toHaveClass(/mov-nada/);
  await d.getByRole('radio', { name: /^Tudo/ }).first().click();
  await expect(page.locator('html')).not.toHaveClass(/mov-nada/);
  await page.keyboard.press('Escape');

  // Começar em: última conversa (abrir do zero, não F5).
  await abrirOGrupo(page, 'Primeiro');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.locator('.group-bar__button.is-active')).toContainText('Primeiro', { timeout: 30_000 });
  // Início.
  d = await abrirAba(page, 'Sistema');
  await d.getByRole('radio', { name: 'Início' }).click();
  await page.keyboard.press('Escape');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.locator('.group-bar__button.is-active')).toHaveCount(0);
});
