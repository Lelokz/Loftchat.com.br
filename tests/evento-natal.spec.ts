import { expect, test } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, FS, avisar, canaisDoGrupo, comoDono, lerComoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.15.5 — EVENTO SAZONAL: NATAL NO LOFT 2026 (nos testes o evento está
 * sempre no ar: EVENTO_TESTE no carteiro, `loft:evento-teste` no app).
 *   - o botão do evento na barra abre a tela;
 *   - caixinha do calendário dá o prêmio (moedas ou cosmético) uma vez só;
 *   - "feliz natal" numa mensagem conta para a missão;
 *   - o mini-jogo abre e fecha; os pontos viram recorde;
 *   - missões completas → prêmios → a insígnia Natal 2026;
 *   - a caixinha do dia 25 libera o tema Noite de Natal 2026 em Aparência.
 */

const PASTA = 'test-results/evento-natal';
const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'evento natal — limpeza');
});

const s = (v: string): Record<string, string> => ({ stringValue: v });
const numero = (doc: Record<string, Record<string, unknown>> | null, campo: string): number =>
  Number((doc?.[campo] as { integerValue?: string } | undefined)?.integerValue ?? 0);

test('0.15.5: Natal no Loft — caixinhas, missões, jogo, insígnia e tema', async ({ browser }) => {
  test.setTimeout(300_000);
  const ana = newAccount('Ana');
  ana.displayName = 'Ana';
  contas.push(ana);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('loft:evento-teste', '1'));
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, ana);
  await resolveTokens(ana);
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${ana.uid}`)), { timeout: 30_000 }).toContain('pioneiro');
  await expect.poll(async () => (await lerComoDono(`moedas/${ana.uid}`)) !== null, { timeout: 15_000 }).toBe(true);
  await comoDono(`moedas/${ana.uid}`, { saldo: 0, ganho: 0, inicial: 1 });
  const doc = `eventos/${ana.uid}_natal2026`;

  // "feliz natal" numa mensagem conta para a missão.
  await createGroupThroughUi(page, 'Grupo do Natal');
  const grupo = await activeGroupId(page);
  const canal = (await canaisDoGrupo(grupo))[0]!;
  const id = `msgNatal${Date.now()}`;
  const escrita = await fetch(`${FS}/messages/${id}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${ana.idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields: { groupId: s(grupo), channelId: s(canal.id), authorId: s(ana.uid!), kind: s('text'), body: s('Feliz Natal, galera! 🎄'), sentAt: s(new Date().toISOString()) } }),
  });
  expect(escrita.ok).toBe(true);
  expect((await avisar(ana.idToken!, { tipo: 'grupo', id })).status).toBe(202);
  await expect.poll(async () => JSON.stringify(await lerComoDono(doc)), { timeout: 15_000 }).toContain('felizNatal');
  // A mensagem também deu a insígnia "Primeira mensagem" (+10): a conta parte daqui.
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${ana.uid}`)), { timeout: 15_000 }).toContain('primeira');
  await page.waitForTimeout(800);
  const base = numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo');

  // O botão do evento abre a tela.
  await page.locator('.ev-pilula').click();
  const tela = page.getByRole('dialog', { name: 'Natal no Loft 2026' });
  await expect(tela).toBeVisible();
  await expect(tela.locator('.ev-missao[data-missao="feliz"]')).toContainText('1 de 5');

  // Caixinha do dia 15: 20 moedas, uma vez só.
  const c15 = tela.locator('.ev-caixa[data-dia="2026-12-15"]');
  await c15.click();
  await expect(c15).toHaveClass(/is-aberta/);
  await expect.poll(async () => numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo')).toBe(base + 20);
  const deNovo = await fetch(`${CARTEIRO}/eventos`, {
    method: 'POST',
    headers: { authorization: `Bearer ${ana.idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ acao: 'abrir', dia: '2026-12-15' }),
  });
  expect(deNovo.status).toBe(409);
  // Dia 25: o tema + 100 moedas.
  await tela.locator('.ev-caixa[data-dia="2026-12-25"]').click();
  await expect.poll(async () => JSON.stringify(await lerComoDono(`cosmeticos/${ana.uid}`))).toContain('tema-natal-2026');
  await page.screenshot({ path: `${PASTA}/1-evento.png` });

  // O mini-jogo abre e fecha.
  await tela.getByRole('button', { name: 'Jogar' }).click();
  await expect(page.locator('.pp-tela')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${PASTA}/2-jogo.png` });
  await page.getByRole('button', { name: 'Sair do jogo' }).click();
  await expect(page.locator('.pp')).toHaveCount(0);

  // Os pontos (como o jogo manda no fim): 45 → recorde, e a missão do jogo fica pronta.
  const pontos = await fetch(`${CARTEIRO}/eventos`, {
    method: 'POST',
    headers: { authorization: `Bearer ${ana.idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ acao: 'pontos', pontos: 45 }),
  });
  expect(pontos.ok).toBe(true);
  await expect(tela.locator('.ev-jogo__recorde')).toContainText('45');

  // As outras missões completas (como se a pessoa tivesse feito) → pegar tudo.
  await comoDono(doc, {
    uid: ana.uid!,
    evento: 'natal2026',
    recorde: 45,
    missoes: { felizNatal: 5, reacoesNatal: 15, minutosCall: 60 },
    caixas: { c1215: 'x', c1225: 'x' },
  });
  for (const m of ['feliz', 'clima', 'ceia', 'jogo']) {
    const linha = tela.locator(`.ev-missao[data-missao="${m}"]`);
    await linha.getByRole('button', { name: 'Pegar prêmio' }).click();
    await expect(linha).toHaveClass(/is-pega/);
  }
  await tela.getByRole('button', { name: 'Pegar a insígnia do evento' }).click();
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${ana.uid}`))).toContain('natal2026');
  await expect(tela.locator('.ev-final')).toHaveClass(/is-feito/);
  const meus = JSON.stringify(await lerComoDono(`cosmeticos/${ana.uid}`));
  expect(meus).toContain('aro-bengala-2026');
  expect(meus).toContain('ad-floco-2026');
  await page.screenshot({ path: `${PASTA}/3-completo.png` });
  await page.keyboard.press('Escape');
  await expect(tela).toHaveCount(0);

  // O tema do evento aparece em Aparência.
  await page.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const cfg = page.getByRole('dialog', { name: 'Configurações' });
  await cfg.getByRole('button', { name: 'Aparência' }).click();
  await cfg.getByRole('radio', { name: 'Noite de Natal 2026' }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset['tema'])).toBe('natal2026');
  await page.screenshot({ path: `${PASTA}/4-tema.png` });
  await ctx.close();
});
