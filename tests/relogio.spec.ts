import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, sendMessageThroughUi, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { comoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.20 O RELÓGIO DO LOFT (bug achado pelo Léo, 01/12): o horário da mensagem
 * vinha do relógio do aparelho. Com o relógio de um atrasado, a resposta dele
 * aparecia ACIMA da mensagem que ele estava respondendo. Agora o app acerta o
 * relógio pela hora do carteiro.
 */
const contas: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'relogio');
});

/** Põe o relógio do aparelho `ms` fora da hora (antes de o Loft carregar). */
async function relogioErrado(page: Page, ms: number): Promise<void> {
  await page.addInitScript((desvio) => {
    const D = Date;
    class Falso extends D {
      constructor(...a: ConstructorParameters<DateConstructor>) {
        if (a.length === 0) super(D.now() + desvio);
        else super(...a);
      }
      static override now(): number {
        return D.now() + desvio;
      }
    }
    (window as unknown as { Date: DateConstructor }).Date = Falso as unknown as DateConstructor;
  }, ms);
}

test('resposta de quem tem o relógio atrasado aparece embaixo, na ordem certa', async ({ browser }) => {
  test.setTimeout(240_000);
  const beto = newAccount('Beto relogio');
  const ana = newAccount('Ana relogio');
  contas.push(beto, ana);
  const cb = await browser.newContext();
  const ca = await browser.newContext();
  const pb = await cb.newPage();
  const pa = await ca.newPage();
  await relogioErrado(pa, -5 * 60_000);
  await pb.goto('/');
  await signUpThroughUi(pb, beto);
  await resolveTokens(beto);
  await createGroupThroughUi(pb, 'Relógio');
  const grupo = await activeGroupId(pb);
  await pa.goto('/');
  await signUpThroughUi(pa, ana);
  await resolveTokens(ana);
  await comoDono(`memberships/${grupo}_${ana.uid}`, { groupId: grupo, memberId: ana.uid!, role: 'member', joinedAt: new Date().toISOString() });
  await pa.reload();
  await pa.locator('.group-bar__button', { hasText: 'Relógio' }).click();
  // O relógio do Loft da Ana já foi acertado pelo carteiro.
  await pa.waitForTimeout(2000);

  await sendMessageThroughUi(pb, 'primeiro o Beto');
  await expect(pa.getByText('primeiro o Beto')).toBeVisible({ timeout: 20_000 });
  await sendMessageThroughUi(pa, 'depois a Ana');
  for (const p of [pa, pb]) {
    await expect(p.getByText('depois a Ana')).toBeVisible({ timeout: 20_000 });
    const ordem = await p.evaluate(() => {
      const t = document.body.innerText;
      return t.indexOf('primeiro o Beto') < t.indexOf('depois a Ana');
    });
    expect(ordem, 'a mensagem da Ana (mandada depois) fica embaixo').toBe(true);
  }
  await ca.close();
  await cb.close();
});
