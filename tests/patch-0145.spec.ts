import { expect, test } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { FS, avisar, canaisDoGrupo, comoDono, lerComoDono, ligarCarteiroLocal } from './carteiro-local';

/**
 * 0.14.5:
 *   - bolinhas de status (online, só importantes, não perturbe, invisível),
 *     vistas pelo amigo, e o carteiro obedecendo (não perturbe = nada avisa;
 *     só importantes = grupo não avisa);
 *   - bloquear pelo grupo: as mensagens da pessoa viram "pessoa bloqueada · Mostrar";
 *   - modo daltônico;
 *   - contadores da retrospectiva (nos testes contam desde 2026).
 */

const PASTA = 'test-results/patch-0145';
const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'patch 0.14.5 — limpeza');
});

const s = (v: string): Record<string, string> => ({ stringValue: v });

async function envios(): Promise<Record<string, string>[]> {
  const r = await fetch(`${FS}/testeCarteiro?pageSize=300`, { headers: { authorization: 'Bearer owner' } });
  const docs = ((await r.json()) as { documents?: { fields: Record<string, { stringValue: string }> }[] }).documents ?? [];
  return docs.map((d) => Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, v.stringValue])));
}

test('0.14.5: status, bloquear no grupo, daltônico e retrospectiva', async ({ browser }) => {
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
  await createGroupThroughUi(pa, 'Grupo do status');
  const grupo = await activeGroupId(pa);
  const geral = (await canaisDoGrupo(grupo)).find((c) => c.nome === 'geral') ?? (await canaisDoGrupo(grupo))[0]!;

  const bctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pb = await bctx.newPage();
  pb.setDefaultTimeout(20_000);
  await pb.goto('/');
  await signUpThroughUi(pb, beto);
  await resolveTokens(beto);
  await comoDono(`memberships/${grupo}_${beto.uid}`, { groupId: grupo, memberId: beto.uid!, role: 'member' });

  // Amigos.
  const par = [ana.uid!, beto.uid!].sort().join('_');
  const r = await fetch(`${FS}/friendships/${par}`, {
    method: 'PATCH',
    headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
    body: JSON.stringify({ fields: { members: { arrayValue: { values: par.split('_').map((u) => s(u)) } }, from: s(ana.uid!), to: s(beto.uid!), status: s('accepted'), createdAt: s(new Date().toISOString()) } }),
  });
  expect(r.ok).toBe(true);

  // O Beto vê a Ana ONLINE na lista de amigos.
  await pb.getByRole('button', { name: 'Privado', exact: true }).click();
  await pb.getByRole('button', { name: 'Amigos', exact: true }).click();
  const linhaDaAna = pb.locator('.friends__row', { hasText: 'Ana' });
  await expect(linhaDaAna.locator('.presenca')).toHaveClass(/presenca--online/, { timeout: 30_000 });

  // A Ana escolhe NÃO PERTURBE pelo Meu perfil.
  await pa.locator('.session-footer').getByRole('button', { name: 'Meu perfil' }).click();
  const pop = pa.locator('.person-popover');
  await pop.locator('.person-popover__status-botao').click();
  await expect(pop.getByRole('menuitemradio')).toHaveCount(4);
  await pa.screenshot({ path: `${PASTA}/1-escolher-status.png` });
  await pop.getByRole('menuitemradio', { name: /Não perturbe/ }).click();
  await expect(pop.locator('.person-popover__status-botao')).toContainText('Não perturbe');
  await expect.poll(async () => JSON.stringify(await lerComoDono(`silencios/${ana.uid}`))).toContain('naoPerturbe');
  await expect(linhaDaAna.locator('.presenca')).toHaveClass(/presenca--naoPerturbe/, { timeout: 30_000 });
  await pb.screenshot({ path: `${PASTA}/2-beto-ve-nao-perturbe.png` });
  await pa.keyboard.press('Escape');

  // O carteiro: com Não perturbe, a mensagem do Beto no grupo não avisa a Ana.
  await comoDono(`aparelhos/${ana.uid}`, { lista: { celDaAna: { tipo: 'android', token: 'token-da-ana' } } });
  const mandar = async (texto: string): Promise<string> => {
    const id = `msg0145${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const escrita = await fetch(`${FS}/messages/${id}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${beto.idToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ fields: { groupId: s(grupo), channelId: s(geral.id), authorId: s(beto.uid!), kind: s('text'), body: s(texto), sentAt: s(new Date().toISOString()) } }),
    });
    expect(escrita.ok).toBe(true);
    expect((await avisar(beto.idToken!, { tipo: 'grupo', id })).status).toBe(202);
    return id;
  };
  const m1 = await mandar('oi gente 😄');
  await pa.waitForTimeout(2500);
  expect((await envios()).filter((e) => e['mensagem'] === m1)).toHaveLength(0);

  // Só importantes: grupo também não avisa. Online: avisa.
  await comoDono(`silencios/${ana.uid}`, { status: 'ocupado' });
  const m2 = await mandar('segunda');
  await pa.waitForTimeout(2500);
  expect((await envios()).filter((e) => e['mensagem'] === m2)).toHaveLength(0);
  await comoDono(`silencios/${ana.uid}`, { status: 'online' });
  const m3 = await mandar('terceira');
  await expect.poll(async () => (await envios()).filter((e) => e['mensagem'] === m3).length, { timeout: 15_000 }).toBe(1);

  // RETROSPECTIVA: as mensagens do Beto contaram (nos testes vale desde 2026).
  const ano = String(new Date(Date.now() - 3 * 3600_000).getUTCFullYear());
  await expect
    .poll(async () => {
      const doc = await lerComoDono(`retrospectiva/${beto.uid}_${ano}`);
      return Number((doc?.['mensagens'] as { integerValue?: string } | undefined)?.integerValue ?? 0);
    }, { timeout: 15_000 })
    .toBeGreaterThanOrEqual(3);
  const retro = await lerComoDono(`retrospectiva/${beto.uid}_${ano}`);
  expect(JSON.stringify(retro)).toContain(`g${grupo}`);
  expect(JSON.stringify(retro)).toContain('😄');

  // INVISÍVEL: o Beto vê a Ana offline.
  await pa.locator('.session-footer').getByRole('button', { name: 'Meu perfil' }).click();
  await pop.locator('.person-popover__status-botao').click();
  await pop.getByRole('menuitemradio', { name: /Invisível/ }).click();
  await expect(linhaDaAna.locator('.presenca')).toHaveClass(/presenca--offline/, { timeout: 30_000 });
  await pa.keyboard.press('Escape');

  // BLOQUEAR NO GRUPO: a Ana bloqueia o Beto pela lista de membros.
  await pa.locator(`.channel[data-channel-id="${geral.id}"]`).click();
  await expect(pa.locator('.message', { hasText: 'terceira' })).toBeVisible({ timeout: 30_000 });
  const membros = pa.locator('.app > .members');
  await membros.getByRole('tab', { name: 'Membros' }).click();
  await membros.locator('.member', { hasText: 'Beto' }).first().click({ button: 'right' });
  await pa.getByRole('menuitem', { name: 'Bloquear' }).click();
  await pa.getByRole('dialog', { name: 'Bloquear' }).getByRole('button', { name: 'Bloquear', exact: true }).click();
  const linha = pa.locator('.message-bloqueada');
  await expect(linha).toContainText('3 mensagens de pessoa bloqueada', { timeout: 20_000 });
  await expect(pa.locator('.message', { hasText: 'terceira' })).toBeHidden();
  await pa.screenshot({ path: `${PASTA}/3-bloqueada.png` });
  await linha.getByRole('button', { name: 'Mostrar' }).click();
  await expect(pa.locator('.message', { hasText: 'terceira' })).toBeVisible();
  await expect(linha).toHaveCount(0);

  // MODO DALTÔNICO.
  await pa.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const tela = pa.getByRole('dialog', { name: 'Configurações' });
  await tela.getByRole('button', { name: 'Aparência' }).click();
  await tela.getByRole('radiogroup', { name: 'Modo daltônico' }).getByRole('radio', { name: 'Vermelho e verde' }).click();
  await expect.poll(() => pa.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--presenca-online').trim())).toBe('#56b4e9');
  await pa.screenshot({ path: `${PASTA}/4-daltonico.png` });

  await actx.close();
  await bctx.close();
});
