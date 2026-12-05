import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { comoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.20 LIGAÇÃO COM RELÓGIO ERRADO (bug do Léo, 05/12): o amigo ligava, o
 * celular dele mostrava "tocando" por minutos e no Léo não tocava nada (nem
 * no PC nem no celular). O toque conferia a hora da chamada pelo relógio de
 * cada aparelho. Agora: quem recebe conta do momento em que VIU a chamada
 * chegar, e o carteiro usa a hora do servidor.
 */
const contas: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'chamada-relogio');
});

const par = (a: string, b: string): string => (a < b ? `${a}_${b}` : `${b}_${a}`);

/** Relógio do aparelho `ms` fora e SEM conseguir acertar pelo carteiro (versão velha / sem rede). */
async function relogioErradoSemAcerto(page: Page, ms: number): Promise<void> {
  await page.route('**/hora', (r) => r.abort());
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

for (const [nome, desvio] of [
  ['atrasado 5 min', -5 * 60_000],
  ['adiantado 5 min', 5 * 60_000],
] as const) {
  test(`quem liga com o relógio ${nome}: toca no amigo e o carteiro avisa`, async ({ browser }) => {
    test.setTimeout(180_000);
    const a = newAccount(`Liga ${desvio < 0 ? 'atras' : 'adiant'}`);
    const b = newAccount(`Recebe ${desvio < 0 ? 'atras' : 'adiant'}`);
    contas.push(a, b);
    const pA = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    await relogioErradoSemAcerto(pA, desvio);
    await pA.goto('/');
    await signUpThroughUi(pA, a);
    await resolveTokens(a);
    const pB = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    await pB.goto('/');
    await signUpThroughUi(pB, b);
    await resolveTokens(b);
    await comoDono(`friendships/${par(a.uid!, b.uid!)}`, { members: [a.uid!, b.uid!], from: a.uid!, to: b.uid!, status: 'accepted', createdAt: new Date().toISOString() });

    await pA.reload();
    await pA.locator('.group-bar__home').click();
    await pA.locator('[data-tela="amigos"]:visible').click();
    await pA.locator('.friends__tab[data-tab="amigos"]').click();
    await pA.locator('.friends__row--clickable', { hasText: b.displayName }).click();
    await expect(pA.locator('.dm-chat__name')).toHaveText(b.displayName, { timeout: 15_000 });

    const aviso = pA.waitForResponse((r) => r.url().endsWith('/avisar') && r.request().method() === 'POST' && (r.request().postData() ?? '').includes('"chamada"'));
    await pA.locator('.chat__header').getByRole('button', { name: 'Ligar', exact: true }).click();
    await pA.getByRole('menuitem', { name: 'Chamada de voz' }).click();
    expect((await aviso).status()).toBe(202);

    const cartao = pB.getByRole('dialog', { name: `${a.displayName} está te ligando` });
    await expect(cartao).toBeVisible({ timeout: 20_000 });
    // E continua tocando (não some no próximo "conferir" de 3 s).
    await pB.waitForTimeout(7_000);
    await expect(cartao).toBeVisible();
    await cartao.getByRole('button', { name: 'Recusar' }).click();
    await expect(cartao).toBeHidden();
  });
}
