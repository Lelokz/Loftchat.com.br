import { expect, test } from '@playwright/test';

import { limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, FS, avisar, comoDono, lerComoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.16.0 — FOGUINHO E ANIVERSÁRIOS:
 *   - os dois mandam mensagem no privado no mesmo dia → o dia conta
 *     (+2 moedas para cada); o 🔥 aparece a partir de 3 dias;
 *   - o aviso das 20h vai para quem ainda não mandou;
 *   - apagou ontem → reacender por 50 moedas;
 *   - aniversário no Perfil → 🎂, faixa "Mandar parabéns" no privado do amigo,
 *     aviso das 9h e o presente do Loft.
 */

const PASTA = 'test-results/amizade-0160';
const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'amizade 0.16.0 — limpeza');
});

const s = (v: string): Record<string, string> => ({ stringValue: v });
const numero = (doc: Record<string, Record<string, unknown>> | null, campo: string): number =>
  Number((doc?.[campo] as { integerValue?: string } | undefined)?.integerValue ?? 0);
const dia = (d = 0): string => new Date(Date.now() - 3 * 3600_000 + d * 86_400_000).toISOString().slice(0, 10);

async function envios(): Promise<Record<string, string>[]> {
  const r = await fetch(`${FS}/testeCarteiro?pageSize=500`, { headers: { authorization: 'Bearer owner' } });
  const docs = ((await r.json()) as { documents?: { fields: Record<string, { stringValue: string }> }[] }).documents ?? [];
  return docs.map((d) => Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, v.stringValue])));
}

test('0.16.0: foguinho, reacender e aniversário', async ({ browser }) => {
  test.setTimeout(300_000);
  const ana = newAccount('Ana');
  ana.displayName = 'Ana';
  const beto = newAccount('Beto');
  beto.displayName = 'Beto';
  contas.push(ana, beto);

  const actx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pa = await actx.newPage();
  pa.setDefaultTimeout(20_000);
  await pa.goto('/');
  await signUpThroughUi(pa, ana);
  await resolveTokens(ana);
  const bctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pb = await bctx.newPage();
  pb.setDefaultTimeout(20_000);
  await pb.goto('/');
  await signUpThroughUi(pb, beto);
  await resolveTokens(beto);
  for (const c of [ana, beto]) {
    await expect.poll(async () => (await lerComoDono(`moedas/${c.uid}`)) !== null, { timeout: 30_000 }).toBe(true);
    await comoDono(`moedas/${c.uid}`, { saldo: 100, ganho: 100, inicial: 1 });
  }

  // Amigos + a conversa.
  const par = [ana.uid!, beto.uid!].sort().join('_');
  const membros = { arrayValue: { values: par.split('_').map((u) => s(u)) } };
  const agora = new Date().toISOString();
  for (const [col, extra] of [
    ['friendships', { from: s(ana.uid!), to: s(beto.uid!), status: s('accepted'), createdAt: s(agora) }],
    ['dmThreads', { lastMessageAt: s(agora), lastMessage: { mapValue: { fields: { body: s('oi'), authorId: s(beto.uid!), sentAt: s(agora) } } } }],
  ] as const) {
    const r = await fetch(`${FS}/${col}/${par}`, { method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields: { members: membros, ...extra } }) });
    expect(r.ok).toBe(true);
  }
  const mandar = async (quem: TestAccount, texto: string): Promise<void> => {
    const id = `dm0160${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const r = await fetch(`${FS}/dmMessages/${id}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${quem.idToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ fields: { threadId: s(par), authorId: s(quem.uid!), kind: s('text'), body: s(texto), sentAt: s(new Date().toISOString()) } }),
    });
    expect(r.ok, await r.text()).toBe(true);
    expect((await avisar(quem.idToken!, { tipo: 'pv', id })).status).toBe(202);
  };

  // Foguinho que vem de 5 dias (até ontem); hoje a Ana manda → aviso das 20h vai só pro Beto.
  await comoDono(`foguinhos/${par}`, { members: par.split('_'), dias: 5, ultimoDia: dia(-1), hoje: dia(-1), recorde: 5 });
  await mandar(ana, 'bom dia');
  await expect.poll(async () => JSON.stringify(await lerComoDono(`foguinhos/${par}`)), { timeout: 15_000 }).toContain(`u${ana.uid}`);
  // A primeira mensagem dá a insígnia "Primeira mensagem" (+10): a conta parte daqui.
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${ana.uid}`)), { timeout: 15_000 }).toContain('primeira');
  await pa.waitForTimeout(800);
  const baseAna = numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo');
  const cron = await fetch(`${CARTEIRO}/teste/cron?hora=20`, { method: 'POST' });
  expect(cron.ok).toBe(true);
  const avisosFogo = (await envios()).filter((e) => (e['mensagem'] ?? '').startsWith(`foguinho-${par}`));
  // O Beto não tem aparelho cadastrado: confere pelo número de avisos que o cron disse.
  expect(((await cron.json()) as { avisos: number }).avisos).toBeGreaterThanOrEqual(1);
  expect(avisosFogo.every((e) => e['para'] !== ana.uid)).toBe(true);

  // O Beto responde → o dia fecha: 6 dias, +2 moedas para cada.
  await mandar(beto, 'bom dia!');
  await expect.poll(async () => numero(await lerComoDono(`foguinhos/${par}`), 'dias'), { timeout: 15_000 }).toBe(6);
  await expect.poll(async () => numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo')).toBe(baseAna + 2);
  await pa.getByRole('button', { name: /^Privado/ }).first().click();
  const linhaBeto = pa.locator(`.home-column__dm[data-friend-uid="${beto.uid}"]`);
  await expect(linhaBeto.locator('.foguinho')).toHaveText('🔥6', { timeout: 30_000 });
  await pa.screenshot({ path: `${PASTA}/1-foguinho.png` });

  // Apagou ontem (o último dia completo foi anteontem): reacender por 50.
  await comoDono(`foguinhos/${par}`, { members: par.split('_'), dias: 10, ultimoDia: dia(-2), hoje: dia(-2), recorde: 10 });
  await linhaBeto.click();
  const faixa = pa.locator('.pv-faixa--apagou');
  await expect(faixa).toContainText('10 dias apagou ontem');
  await pa.screenshot({ path: `${PASTA}/2-apagou.png` });
  await faixa.getByRole('button', { name: /Reacender/ }).click();
  await expect.poll(async () => numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo')).toBe(baseAna + 2 - 50);
  await expect.poll(async () => JSON.stringify(await lerComoDono(`foguinhos/${par}`))).toContain(dia(-1));
  await expect(faixa).toHaveCount(0);

  // ANIVERSÁRIO: a Ana põe o de hoje no Perfil.
  await pa.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const cfg = pa.getByRole('dialog', { name: 'Configurações' });
  await cfg.getByRole('button', { name: 'Perfil', exact: true }).click();
  const [mm, dd] = dia().slice(5).split('-');
  await cfg.getByLabel('Mês do aniversário').selectOption(mm!);
  await cfg.getByLabel('Dia do aniversário').selectOption(dd!);
  await expect(cfg.getByText('Aniversário salvo.')).toBeVisible();
  await expect.poll(async () => JSON.stringify(await lerComoDono(`users/${ana.uid}`))).toContain(`${mm}-${dd}`);
  await pa.keyboard.press('Escape');

  // O Beto vê o 🎂 e a faixa, e manda os parabéns.
  await pb.reload();
  await pb.getByRole('button', { name: /^Privado/ }).first().click();
  const linhaAna = pb.locator(`.home-column__dm[data-friend-uid="${ana.uid}"]`);
  await expect(linhaAna.locator('.aniversario-selo')).toBeVisible({ timeout: 30_000 });
  await linhaAna.click();
  const parabens = pb.locator('.pv-faixa--aniversario');
  await expect(parabens).toContainText('Hoje é aniversário de Ana');
  await pb.screenshot({ path: `${PASTA}/3-aniversario.png` });
  await parabens.getByRole('button', { name: /Mandar parabéns/ }).click();
  await expect(pb.locator('.message', { hasText: 'Feliz aniversário!' })).toBeVisible();

  // O cron das 9h: presente de 100 moedas (uma vez) e a insígnia.
  const antes = numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo');
  expect((await fetch(`${CARTEIRO}/teste/cron?hora=9`, { method: 'POST' })).ok).toBe(true);
  await expect.poll(async () => numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo')).toBeGreaterThanOrEqual(antes + 100);
  expect(JSON.stringify(await lerComoDono(`insignias/${ana.uid}`))).toContain('parabensvoce');
  const depois = numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo');
  expect((await fetch(`${CARTEIRO}/teste/cron?hora=9`, { method: 'POST' })).ok).toBe(true);
  await pa.waitForTimeout(1500);
  expect(numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo')).toBe(depois);

  await actx.close();
  await bctx.close();
});
