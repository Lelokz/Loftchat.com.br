import { expect, test } from '@playwright/test';

import { newAccount, resolveTokens, signUpThroughUi } from './helpers';
import { ligarCarteiroLocal, lerComoDono, mesclarComoDono } from './carteiro-local';

test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
// 28/11 (bug do Léo): com o perfil cheio de jogos, o jogo novo não salvava (teto de 1000 do Firestore).
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(() => desligar?.());

test('jogos com o perfil cheio salvam', async ({ browser }) => {
  test.setTimeout(300_000);
  const ana = newAccount('Ana');
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const avisos: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') avisos.push(m.text().slice(0, 300)); });
  await page.goto('/');
  await signUpThroughUi(page, ana);
  await resolveTokens(ana);
  const capa = (n: number): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${n}/library_600x900.jpg`;
  const j = (n: number, extra: Record<string, unknown> = {}) => ({ nome: `Jogo número ${n} com nome`, capa: capa(1000 + n), id: `steam:${1000 + n}`, loja: 'Steam, GOG, Xbox', ...extra });
  await mesclarComoDono(`users/${ana.uid}`, {
    jogos: {
      favorito: { ...j(1), nota: 'frase' },
      maisFavoritos: [{ ...j(2), nota: 'a' }],
      ultimamente: [1, 2, 3, 4].map((n) => j(n, { etiquetas: ['Casual', 'Competitivo'] })),
      quero: Array.from({ length: 19 }, (_, i) => j(10 + i)),
    },
  } as never);
  await page.reload();
  await page.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const cfg = page.getByRole('dialog', { name: 'Configurações' });
  await cfg.getByRole('button', { name: 'Jogos', exact: true }).click();
  // um a mais em cada lista
  await cfg.getByPlaceholder('Mais um favorito').fill('terraria');
  await cfg.locator('.jg-cfg__opcao', { hasText: 'Terraria' }).first().click();
  await page.waitForTimeout(1500);
  const ult = cfg.getByPlaceholder('Adicionar um jogo').first();
  await ult.fill('hollow');
  await cfg.locator('.jg-cfg__opcao', { hasText: 'Hollow Knight' }).first().click();
  await page.waitForTimeout(1500);
  await cfg.getByRole('button', { name: 'Adicionar', exact: true }).click();
  const quero = cfg.getByPlaceholder('Procurar um jogo').last();
  await quero.fill('lethal');
  await cfg.locator('.jg-cfg__opcao', { hasText: 'Lethal Company' }).first().click();
  await page.waitForTimeout(2500);
  const toasts = await page.locator('.toast').allInnerTexts();
  console.log('toasts:', toasts, 'erros:', avisos);
  const doc = JSON.stringify(await lerComoDono(`users/${ana.uid}`));
  console.log('tem terraria', doc.includes('Terraria'), 'hollow', doc.includes('Hollow Knight'), 'lethal', doc.includes('Lethal'));
  expect(doc).toContain('Lethal');
  expect(doc).toContain('Hollow Knight');
  expect(doc).toContain('Terraria');
  // Trocar de tela e voltar: continua lá.
  await cfg.getByRole('button', { name: 'Perfil', exact: true }).click();
  await cfg.getByRole('button', { name: 'Jogos', exact: true }).click();
  await expect(cfg.locator('.jg-cfg__quero')).toHaveCount(20);
  expect(avisos.filter((a) => a.includes('PERMISSION'))).toEqual([]);
});
