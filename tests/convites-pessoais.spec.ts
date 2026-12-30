import { expect, test } from '@playwright/test';

import { CARTEIRO, comoDono, lerComoDono, ligarCarteiroLocal } from './carteiro-local';
import { limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';

/**
 * 1.0 CONVITES PESSOAIS: Amigos → Convidar mostra o link e quantos restam;
 * quem abre o link cai no cadastro com o código; o carteiro conta o convite;
 * no 3º dia de uso do convidado, quem convidou ganha 500 Loft Coins; e a Loja
 * vende convites a mais.
 */

const PASTA = 'test-results/convites-pessoais';
const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'convites pessoais — limpeza');
});

const numero = (doc: Record<string, Record<string, unknown>> | null, campo: string): number =>
  Number((doc?.[campo] as { integerValue?: string } | undefined)?.integerValue ?? 0);

test('convite de amigo: link, cadastro com o código, prêmio no 3º dia e convites na Loja', async ({ browser }) => {
  test.setTimeout(240_000);
  const ana = newAccount('Ana Convida');
  ana.displayName = 'Ana';
  const bia = newAccount('Bia Chegou');
  bia.displayName = 'Bia';
  contas.push(ana, bia);

  // Ana abre Amigos → Convidar: o link e 5 convites.
  const pa = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await pa.goto('/');
  await signUpThroughUi(pa, ana);
  await resolveTokens(ana);
  const abrirConvidar = async (): Promise<void> => {
    await pa.locator('.group-bar__home').click();
    await pa.locator('[data-tela="amigos"]:visible').click();
    await pa.locator('.friends__tab[data-tab="convidar"]').click();
  };
  await abrirConvidar();
  await expect(pa.locator('.cv__conta')).toContainText('Restam 5 de 5 convites.', { timeout: 30_000 });
  const codigo = (await pa.locator('.cv__codigo b').textContent())!.trim();
  expect(codigo).toMatch(/^[23456789A-HJ-NP-Z]{8}$/);
  await expect(pa.locator('.cv__link')).toHaveValue(new RegExp(`/convite/amigo/${codigo}$`));
  await pa.screenshot({ path: `${PASTA}/convidar.png` });

  // Bia abre o link: o cadastro já vem com o código.
  const pb = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await pb.goto(`/convite/amigo/${codigo}`);
  await expect(pb.getByLabel('Código de convite (opcional)')).toHaveValue(codigo);
  await pb.screenshot({ path: `${PASTA}/cadastro.png` });
  await signUpThroughUi(pb, bia);
  await resolveTokens(bia);
  await expect.poll(async () => (await lerComoDono(`convidados/${bia.uid}`)) !== null, { timeout: 30_000 }).toBe(true);

  // Ana vê: 4 restam, e a Bia na lista.
  await pa.reload();
  await abrirConvidar();
  await expect(pa.locator('.cv__conta')).toContainText('Restam 4 de 5 convites.', { timeout: 30_000 });
  await expect(pa.locator('.cv__pessoa')).toContainText('Bia');

  // Já usou dois dias antes: abrir o Loft hoje é o 3º → a Ana ganha 500.
  await comoDono(`convidados/${bia.uid}`, {
    dono: ana.uid!,
    codigo,
    em: new Date().toISOString(),
    pago: false,
    dias: { '2026-01-01': true, '2026-01-02': true },
  });
  const antes = numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo');
  const r = await fetch(`${CARTEIRO}/conquistas`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${bia.idToken}` },
    body: JSON.stringify({ evento: 'conferir' }),
  });
  expect(r.ok).toBe(true);
  await expect.poll(async () => numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo'), { timeout: 20_000 }).toBe(antes + 500);
  const conv = await lerComoDono(`convidados/${bia.uid}`);
  expect((conv?.['pago'] as { booleanValue?: boolean } | undefined)?.booleanValue).toBe(true);

  // Bia não consegue usar outro convite (nem o próprio).
  const deNovo = await fetch(`${CARTEIRO}/convites`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${bia.idToken}` },
    body: JSON.stringify({ acao: 'usar', codigo }),
  });
  expect(deNovo.status).toBe(409);

  // Loja: 3 convites por 2500. Com o saldo certo, compra; o Convidar mostra 7 de 8.
  await comoDono(`moedas/${ana.uid}`, { saldo: 3000, ganho: 3000 });
  await pa.locator('.group-bar__home').click();
  await pa.locator('[data-tela="loja"]:visible').click();
  const pacote = pa.locator('.lj-cv__pacote[data-pacote="3"]');
  await pacote.scrollIntoViewIfNeeded();
  await pa.screenshot({ path: `${PASTA}/loja.png` });
  await pacote.getByRole('button').click();
  await pa.getByRole('dialog', { name: 'Comprar 3 convites' }).getByRole('button', { name: /Comprar/ }).click();
  await expect(pa.locator('.toast')).toContainText('Mais 3 convites', { timeout: 20_000 });
  expect(numero(await lerComoDono(`moedas/${ana.uid}`), 'saldo')).toBe(500);
  await abrirConvidar();
  await expect(pa.locator('.cv__conta')).toContainText('Restam 7 de 8 convites.', { timeout: 30_000 });
  await expect(pa.locator('.cv__status.is-pago')).toContainText('+500 Loft Coins');
  await pa.screenshot({ path: `${PASTA}/convidar-depois.png` });
});
