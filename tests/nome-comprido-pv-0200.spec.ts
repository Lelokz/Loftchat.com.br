import { expect, test } from '@playwright/test';

import { createAccountViaRest, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { FS } from './carteiro-local';

/**
 * 0.20 (05/12): nome comprido no topo do PV passava por cima dos botões de
 * ligar. Agora o nome corta com "…" e ligar é UM botão com setinha.
 */

const contas: TestAccount[] = [];
test.afterAll(async () => {
  await limparTudo(contas, 'nome comprido — limpeza');
});

const par = (a: string, b: string): string => (a < b ? `${a}_${b}` : `${b}_${a}`);

for (const tela of [
  { nome: 'celular', viewport: { width: 390, height: 844 } },
  { nome: 'PC', viewport: { width: 1000, height: 700 } },
]) {
  test(`nome comprido no PV não passa por cima de ligar (${tela.nome})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const a = newAccount('Nome A');
    const b = { ...newAccount('x'), displayName: 'Loren Virtuoso Albuquerque Mendes' };
    contas.push(a, b);
    const ctx = await browser.newContext({ viewport: tela.viewport });
    const p = await ctx.newPage();
    await p.goto('/');
    await signUpThroughUi(p, a);
    await resolveTokens(a);
    await createAccountViaRest(b);
    const perfil = await fetch(`${FS}/users/${b.uid!}`, {
      method: 'PATCH',
      headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      body: JSON.stringify({ fields: { displayName: { stringValue: b.displayName }, createdAt: { stringValue: new Date().toISOString() } } }),
    });
    expect(perfil.ok).toBe(true);
    const r = await fetch(`${FS}/friendships/${par(a.uid!, b.uid!)}`, {
      method: 'PATCH',
      headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      body: JSON.stringify({
        fields: {
          members: { arrayValue: { values: [{ stringValue: a.uid! }, { stringValue: b.uid! }] } },
          from: { stringValue: a.uid! },
          to: { stringValue: b.uid! },
          status: { stringValue: 'accepted' },
          createdAt: { stringValue: new Date().toISOString() },
        },
      }),
    });
    expect(r.ok).toBe(true);

    await p.locator('.group-bar__home').click();
    await p.locator('[data-tela="amigos"]:visible').click();
    await p.locator('.friends__tab[data-tab="amigos"]').click();
    await p.locator('.friends__row--clickable', { hasText: b.displayName }).click();
    const nome = p.locator('.dm-chat__name');
    await expect(nome).toHaveText(b.displayName, { timeout: 15_000 });

    const ligar = p.locator('.chat__header').getByRole('button', { name: 'Ligar', exact: true });
    await expect(ligar).toBeVisible();
    await expect(p.locator('.chat__header').getByRole('button', { name: 'Ligar com câmera' })).toHaveCount(0);
    const caixaNome = (await nome.boundingBox())!;
    const caixaLigar = (await ligar.boundingBox())!;
    expect(caixaNome.x + caixaNome.width).toBeLessThanOrEqual(caixaLigar.x);
    // cortou com reticências (o texto é maior que a caixa)
    if (tela.nome === 'celular') expect(await nome.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);

    await ligar.click();
    await expect(p.getByRole('menuitem', { name: 'Chamada de voz' })).toBeVisible();
    await expect(p.getByRole('menuitem', { name: 'Chamada de vídeo' })).toBeVisible();
    await p.screenshot({ path: `test-results/nome-comprido-${tela.nome}.png` });
    await ctx.close();
  });
}
