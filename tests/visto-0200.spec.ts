import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import {
  activeGroupId,
  createAccountViaRest,
  createGroupThroughUi,
  limparTudo,
  newAccount,
  resolveTokens,
  sendMessageThroughUi,
  signUpThroughUi,
} from './helpers';
import type { TestAccount } from './helpers';
import { canaisDoGrupo, comoDono, FS, lerComoDono } from './carteiro-local';

/**
 * 0.20 "VISTO" (maquete aprovada em 01/12):
 *  - PV: "Visto às HH:MM" debaixo da minha mensagem que a pessoa viu;
 *  - grupo: fotinhas de quem viu; tocar abre "Visto por" / "Ainda não viu";
 *  - "Mostrar quando eu vi" desligado: some o meu e eu não vejo o dos outros;
 *  - regras: só quem é da conversa lê, ninguém grava pelo outro.
 */

const contas: TestAccount[] = [];
test.describe.configure({ mode: 'serial' });
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.afterAll(async () => {
  await limparTudo(contas, 'visto — limpeza');
});

const par = (a: string, b: string): string => (a < b ? `${a}_${b}` : `${b}_${a}`);

async function entrar(browser: import('@playwright/test').Browser, conta: TestAccount): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await resolveTokens(conta);
  return page;
}

async function abrirPv(page: Page, nome: string): Promise<void> {
  await page.bringToFront();
  await page.locator('.group-bar__home').click();
  await page.locator('[data-tela="amigos"]:visible').click();
  await page.locator('.friends__tab[data-tab="amigos"]').click();
  await page.locator('.friends__row--clickable', { hasText: nome }).click();
  await expect(page.locator('.dm-chat__name')).toHaveText(nome, { timeout: 15_000 });
}

async function status(conta: TestAccount, metodo: string, caminho: string, fields?: Record<string, unknown>): Promise<number> {
  const r = await fetch(`${FS}/${caminho}`, {
    method: metodo,
    headers: { authorization: `Bearer ${conta.idToken}`, 'content-type': 'application/json' },
    ...(fields === undefined ? {} : { body: JSON.stringify({ fields }) }),
  });
  return r.status;
}

const s = (v: string) => ({ stringValue: v });

test('PV: "Visto às" debaixo da minha mensagem; desligar esconde dos dois lados; regras', async ({ browser }) => {
  test.setTimeout(240_000);
  const beto = newAccount('Beto visto');
  const ana = newAccount('Ana visto');
  const caio = newAccount('Caio visto');
  contas.push(beto, ana, caio);
  const pBeto = await entrar(browser, beto);
  const pAna = await entrar(browser, ana);
  await createAccountViaRest(caio);
  const p = par(beto.uid!, ana.uid!);
  await comoDono(`friendships/${p}`, { members: [beto.uid!, ana.uid!], from: beto.uid!, to: ana.uid!, status: 'accepted', createdAt: new Date().toISOString() });

  await abrirPv(pBeto, ana.displayName);
  await sendMessageThroughUi(pBeto, 'oi Ana, bora jogar?');
  const vistoDoBeto = pBeto.locator('.message', { hasText: 'oi Ana' }).locator('.message__visto-texto');
  await expect(vistoDoBeto).toHaveCount(0);

  // Ana abre a conversa: Beto vê o "Visto às".
  await abrirPv(pAna, beto.displayName);
  await expect(pAna.locator('.message__text', { hasText: 'oi Ana' })).toBeVisible();
  await expect(vistoDoBeto).toHaveText(/^Visto às \d\d:\d\d$/, { timeout: 15_000 });
  // A Ana não vê "Visto" na mensagem do Beto (a mensagem não é dela).
  await expect(pAna.locator('.message__visto')).toHaveCount(0);

  // Regras: Caio (fora do par) não lê; Beto não grava pela Ana; Ana não grava num par que não é dela.
  expect(await status(caio, 'GET', `vistos/p_${p}_${ana.uid}`)).toBe(403);
  expect(await status(beto, 'GET', `vistos/p_${p}_${ana.uid}`)).toBe(200);
  const agora = new Date().toISOString();
  expect(await status(beto, 'PATCH', `vistos/p_${p}_${ana.uid}`, { uid: s(ana.uid!), par: s(p), ate: s(agora), em: s(agora) })).toBe(403);
  const outro = par(ana.uid!, caio.uid!).replace(ana.uid!, beto.uid!);
  expect(await status(ana, 'PATCH', `vistos/p_${outro}_${ana.uid}`, { uid: s(ana.uid!), par: s(outro), ate: s(agora), em: s(agora) })).toBe(403);

  // Ana desliga "Mostrar quando eu vi": o dela some na tela do Beto.
  await pAna.getByRole('button', { name: 'Configurações', exact: true }).click();
  const tela = pAna.getByRole('dialog', { name: 'Configurações' });
  await tela.getByRole('button', { name: 'Conta e segurança' }).click();
  const chave = tela.getByRole('switch', { name: 'Mostrar quando eu vi' });
  await expect(chave).toHaveAttribute('aria-checked', 'true');
  await chave.click();
  await expect(chave).toHaveAttribute('aria-checked', 'false');
  await expect(vistoDoBeto).toHaveCount(0, { timeout: 15_000 });
  await expect.poll(() => lerComoDono(`vistos/p_${p}_${ana.uid}`), { timeout: 10_000 }).toBeNull();
  await pAna.keyboard.press('Escape');

  // Ana manda; Beto (com o PV aberto) lê e grava o visto dele... mas a Ana não vê.
  await abrirPv(pAna, beto.displayName);
  await sendMessageThroughUi(pAna, 'bora, 21h');
  await pBeto.bringToFront();
  await expect(pBeto.locator('.message__text', { hasText: 'bora, 21h' })).toBeVisible();
  await expect.poll(async () => (await lerComoDono(`vistos/p_${p}_${beto.uid}`)) !== null, { timeout: 15_000 }).toBe(true);
  await pAna.waitForTimeout(1500);
  await expect(pAna.locator('.message__visto')).toHaveCount(0);
  // E enquanto desligado, ler a conversa não grava nada da Ana.
  expect(await lerComoDono(`vistos/p_${p}_${ana.uid}`)).toBeNull();
});

test('grupo: fotinha de quem viu e o cartão "Visto por / Ainda não viu"; regras', async ({ browser }) => {
  test.setTimeout(240_000);
  const beto = newAccount('Beto servidor visto');
  const ana = newAccount('Ana servidor visto');
  const carla = newAccount('Carla servidor visto');
  const davi = newAccount('Davi de fora');
  contas.push(beto, ana, carla, davi);
  const pBeto = await entrar(browser, beto);
  await createGroupThroughUi(pBeto, 'Turma do visto');
  const grupo = await activeGroupId(pBeto);
  const geral = (await canaisDoGrupo(grupo)).find((c) => c.nome === 'geral')!;
  const pAna = await entrar(browser, ana);
  for (const c of [carla, davi]) await createAccountViaRest(c);
  // A Ana entrou pela tela (já tem perfil); a Carla nasceu por REST e ganha um.
  await comoDono(`users/${carla.uid}`, { uid: carla.uid!, displayName: carla.displayName, initials: 'CA' });
  for (const c of [ana, carla]) await comoDono(`memberships/${grupo}_${c.uid}`, { groupId: grupo, memberId: c.uid!, role: 'member' });

  await pBeto.reload();
  await pBeto.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();
  await sendMessageThroughUi(pBeto, 'churrasco sábado?');
  const rostos = pBeto.locator('.message', { hasText: 'churrasco sábado?' }).locator('.message__vistos');
  await expect(rostos).toHaveCount(0);

  // Ana abre o #geral: a fotinha dela aparece debaixo da mensagem do Beto.
  await pAna.reload();
  await pAna.bringToFront();
  await pAna.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();
  await expect(pAna.locator('.message__text', { hasText: 'churrasco sábado?' })).toBeVisible();
  await pBeto.bringToFront();
  await expect(rostos).toHaveAttribute('aria-label', `Visto por ${ana.displayName}`, { timeout: 15_000 });

  await rostos.click();
  const cartao = pBeto.locator('.vistos-cartao');
  await expect(cartao).toBeVisible();
  await expect(cartao.locator('ul').first()).toContainText(ana.displayName);
  await expect(cartao).toContainText('Ainda não viu');
  await expect(cartao.locator('.vistos-cartao__nao')).toContainText(carla.displayName);
  await pBeto.keyboard.press('Escape');
  await expect(cartao).toHaveCount(0);

  // Regras: Carla (do grupo) lê; Davi (de fora) não lê nem grava.
  const doc = `vistos/c_${geral.id}_${ana.uid}`;
  expect(await status(carla, 'GET', doc)).toBe(200);
  expect(await status(davi, 'GET', doc)).toBe(403);
  const agora = new Date().toISOString();
  expect(
    await status(davi, 'PATCH', `vistos/c_${geral.id}_${davi.uid}`, { uid: s(davi.uid!), canal: s(geral.id), g: s(grupo), ate: s(agora), em: s(agora) }),
  ).toBe(403);
  // Carla grava o dela, mas não com o grupo trocado.
  expect(
    await status(carla, 'PATCH', `vistos/c_${geral.id}_${carla.uid}`, { uid: s(carla.uid!), canal: s(geral.id), g: s(grupo), ate: s(agora), em: s(agora) }),
  ).toBe(200);
  expect(
    await status(carla, 'PATCH', `vistos/c_${geral.id}_${carla.uid}`, { uid: s(carla.uid!), canal: s(geral.id), g: s('outro-grupo'), ate: s(agora), em: s(agora) }),
  ).toBe(403);
  // E aí a Carla também aparece.
  await expect(rostos).toHaveAttribute('aria-label', /Carla servidor visto/, { timeout: 15_000 });
});
