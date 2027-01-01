import { expect, test } from '@playwright/test';

import { createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, FS, comoDono, lerComoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.16.5:
 *   - PROMOÇÃO DO "QUERO JOGAR": o cron das 10h (preços de mentira no teste:
 *     50% off) avisa quem quer o jogo, uma vez por promoção, dizendo quem mais
 *     quer; o selo "−50%" e a faixa "Em promoção agora" aparecem em Jogos;
 *   - MANDAR PARA O LOFT: o que chega pelo Compartilhar (simulado no teste)
 *     abre o "Mandar para…" e vai para a conversa escolhida.
 */

const PASTA = 'test-results/jogos-celular-0165';
const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'jogos e celular 0.16.5 — limpeza');
});

const HK = { id: 'steam:367520', nome: 'Hollow Knight', capa: 'https://cdn.cloudflare.steamstatic.com/steam/apps/367520/library_600x900.jpg' };

async function envios(): Promise<Record<string, string>[]> {
  const r = await fetch(`${FS}/testeCarteiro?pageSize=500`, { headers: { authorization: 'Bearer owner' } });
  const docs = ((await r.json()) as { documents?: { fields: Record<string, { stringValue: string }> }[] }).documents ?? [];
  return docs.map((d) => Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, v.stringValue])));
}

test('0.16.5: promoção do Quero jogar e Mandar para o Loft', async ({ browser }) => {
  test.setTimeout(240_000);
  const ana = newAccount('Ana');
  ana.displayName = 'Ana';
  contas.push(ana);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, ana);
  await resolveTokens(ana);

  // A Ana quer Hollow Knight (e tem celular cadastrado, para ver o aviso).
  const r = await fetch(`${FS}/users/${ana.uid}?updateMask.fieldPaths=jogos`, {
    method: 'PATCH',
    headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
    body: JSON.stringify({ fields: { jogos: { mapValue: { fields: { ultimamente: { arrayValue: { values: [] } }, quero: { arrayValue: { values: [{ mapValue: { fields: { id: { stringValue: HK.id }, nome: { stringValue: HK.nome }, capa: { stringValue: HK.capa } } } }] } } } } } } }),
  });
  expect(r.ok).toBe(true);
  await comoDono(`aparelhos/${ana.uid}`, { lista: { celDaAna: { tipo: 'android', token: 'token-da-ana' } } });

  // O cron das 10h.
  expect((await fetch(`${CARTEIRO}/teste/cron?hora=10`, { method: 'POST' })).ok).toBe(true);
  await expect.poll(async () => (await envios()).filter((e) => e['para'] === ana.uid && (e['texto'] ?? '').includes('Hollow Knight está 50% off')).length, { timeout: 15_000 }).toBe(1);
  expect(JSON.stringify(await lerComoDono('promocoes/atual'))).toContain('Hollow Knight');
  // Rodar de novo não avisa de novo (a mesma promoção).
  expect((await fetch(`${CARTEIRO}/teste/cron?hora=10`, { method: 'POST' })).ok).toBe(true);
  await page.waitForTimeout(1500);
  expect((await envios()).filter((e) => e['para'] === ana.uid && (e['texto'] ?? '').includes('Hollow Knight está 50% off')).length).toBe(1);

  // Em Configurações → Jogos: o selo e a faixa.
  await page.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const cfg = page.getByRole('dialog', { name: 'Configurações' });
  await cfg.getByRole('button', { name: 'Jogos', exact: true }).click();
  await expect(cfg.locator('.jg-promo-faixa')).toContainText('Hollow Knight');
  await expect(cfg.locator('.jg-promo__selo').first()).toHaveText('−50%');
  await page.screenshot({ path: `${PASTA}/1-promocao.png` });
  await page.keyboard.press('Escape');

  // MANDAR PARA O LOFT: chega um link pelo Compartilhar → vai para o #geral.
  await createGroupThroughUi(page, 'Servidor do compartilhar');
  await page.evaluate(() => {
    (window as unknown as { __loftCompartilhar: (c: unknown) => void }).__loftCompartilhar({ texto: 'olha esse vídeo https://youtu.be/dQw4w9WgXcQ', destino: '', arquivos: [] });
  });
  const tela = page.getByRole('dialog', { name: 'Mandar para…' });
  await expect(tela).toBeVisible();
  await expect(tela.getByLabel('Mensagem junto')).toHaveValue(/youtu\.be/);
  await tela.getByRole('checkbox', { name: /#geral/ }).click();
  await page.screenshot({ path: `${PASTA}/2-mandar-para.png` });
  await tela.getByRole('button', { name: 'Enviar' }).click();
  await expect(tela).toHaveCount(0);
  await expect(page.locator('.message', { hasText: 'olha esse vídeo' })).toBeVisible({ timeout: 20_000 });

  // Com uma foto: vai como imagem.
  await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 40;
    c.height = 40;
    const g = c.getContext('2d')!;
    g.fillStyle = '#c8323e';
    g.fillRect(0, 0, 40, 40);
    const blob = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), 'image/png'));
    (window as unknown as { __loftCompartilhar: (c: unknown) => void }).__loftCompartilhar({ texto: '', destino: '', arquivos: [new File([blob], 'quadrado.png', { type: 'image/png' })] });
  });
  await expect(tela).toBeVisible();
  await expect(tela.locator('.compartilhado__img')).toHaveCount(1);
  await tela.getByRole('checkbox', { name: /#geral/ }).click();
  await tela.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.locator('.message .midia--image').last()).toBeVisible({ timeout: 30_000 });
  await ctx.close();
});
