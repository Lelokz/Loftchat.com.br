import { expect, test } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpFromInviteUi, signUpThroughUi, abrirSecao } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, ligarCarteiroLocal, lerComoDono } from './carteiro-local';

/**
 * 1.0 ENTRADA: o dono libera cargos; quem entra escolhe, cai na página do
 * servidor e muda depois em "Meus cargos". Cargo com poder nunca se pega sozinho.
 */

const contas: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'entrada — limpeza');
});

/** Lê um documento como dono do banco, já em valores simples. */
async function ler(caminho: string): Promise<Record<string, unknown>> {
  const valor = (v: Record<string, unknown>): unknown => {
    if ('arrayValue' in v) return ((v['arrayValue'] as { values?: Record<string, unknown>[] }).values ?? []).map(valor);
    if ('integerValue' in v) return Number(v['integerValue']);
    return Object.values(v)[0];
  };
  return Object.fromEntries(Object.entries((await lerComoDono(caminho)) ?? {}).map(([k, v]) => [k, valor(v)]));
}

async function noCarteiro(conta: TestAccount, corpo: Record<string, unknown>): Promise<{ status: number; corpo: Record<string, unknown> }> {
  await resolveTokens(conta);
  const r = await fetch(`${CARTEIRO}/cargos`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${conta.idToken}` },
    body: JSON.stringify(corpo),
  });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

test('entrada: escolhe cargo livre, cai na página, muda em Meus cargos; cargo com poder é recusado', async ({ browser }) => {
  test.setTimeout(240_000);
  const dono = newAccount('Dono entrada');
  const novo = newAccount('Novo entrada');
  contas.push(dono, novo);

  const pDono = await (await browser.newContext()).newPage();
  await pDono.goto('/');
  await signUpThroughUi(pDono, dono);
  await resolveTokens(dono);
  await createGroupThroughUi(pDono, 'Servidor entrada');
  const grupo = await activeGroupId(pDono);

  expect((await noCarteiro(dono, { grupo, acao: 'recalcular' })).status).toBe(200);
  const criar = async (nome: string, permissoes: string[]): Promise<string> => {
    const id = String((await noCarteiro(dono, { grupo, acao: 'criar' })).corpo['id']);
    const campos = { nome, cor: { a: '#3d6fd1' }, icone: '', imagem: '', separado: false, mencionavel: false, permissoes };
    expect((await noCarteiro(dono, { grupo, acao: 'salvar', cargo: id, campos })).status).toBe(200);
    return id;
  };
  const mine = await criar('Minecraft', []);
  const mod = await criar('Moderador', ['expulsar']);

  // --- o dono libera o Minecraft; o Moderador não pode ---
  expect((await noCarteiro(dono, { grupo, acao: 'livre', cargo: mod, livre: true })).status).toBe(400);
  await pDono.getByRole('button', { name: 'Opções do servidor' }).click();
  await pDono.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
  const tela = pDono.getByRole('dialog', { name: 'Configurações do servidor' });
  await expect(tela.getByLabel('Nome do servidor')).toBeVisible({ timeout: 15_000 });
  await abrirSecao(tela, 'Entrada');
  await tela.getByLabel('Deixar escolher Minecraft').click();
  await expect.poll(async () => (await ler(`cargos/${mine}`))['livre'], { timeout: 15_000 }).toBe(true);
  await pDono.keyboard.press('Escape');

  await pDono.getByRole('button', { name: 'Opções do servidor' }).click();
  await pDono.getByRole('menuitem', { name: 'Convidar pessoas' }).click();
  const link = pDono.locator('.modal__link');
  await expect(link).toBeVisible({ timeout: 30_000 });
  const convite = new URL(await link.inputValue()).pathname;

  // --- quem entra ---
  const pNovo = await (await browser.newContext()).newPage();
  await pNovo.goto(convite);
  await signUpFromInviteUi(pNovo, novo);
  await resolveTokens(novo);
  await pNovo.getByRole('button', { name: 'Entrar no servidor' }).click({ timeout: 30_000 });
  const entrada = pNovo.getByRole('region', { name: 'Boas-vindas a Servidor entrada' });
  await expect(entrada.getByRole('checkbox')).toHaveCount(1, { timeout: 30_000 });
  await entrada.getByRole('checkbox', { name: 'Minecraft' }).click();
  await entrada.getByRole('button', { name: 'Continuar' }).click();
  const pagina = pNovo.locator('.servidor-pagina');
  await expect(pagina.getByRole('heading', { level: 1 })).toHaveText('Servidor entrada', { timeout: 30_000 });

  const eu = async (): Promise<Record<string, unknown>> => ler(`memberships/${grupo}_${novo.uid}`);
  await expect.poll(async () => (await eu())['cargos']).toEqual([`${grupo}_todos`, mine]);
  // Pegar cargo sozinho não sobe ninguém de nível.
  expect((await eu())['topo']).toBe(99999);

  // Tentar pegar o Moderador (ou liberar cargo) por fora: não leva.
  await noCarteiro(novo, { grupo, acao: 'escolher', cargos: [mine, mod] });
  expect((await eu())['cargos']).toEqual([`${grupo}_todos`, mine]);
  expect((await noCarteiro(novo, { grupo, acao: 'livre', cargo: mine, livre: false })).status).toBe(403);

  // --- Meus cargos ---
  await pagina.getByRole('button', { name: 'Meus cargos' }).click();
  const meus = pNovo.getByRole('dialog', { name: 'Meus cargos' });
  await expect(meus.getByRole('checkbox', { name: 'Minecraft' })).toHaveAttribute('aria-checked', 'true');
  await meus.getByRole('checkbox', { name: 'Minecraft' }).click();
  await meus.getByRole('button', { name: 'Salvar' }).click();
  await expect(meus).toHaveCount(0, { timeout: 15_000 });
  await expect.poll(async () => (await eu())['cargos']).toEqual([`${grupo}_todos`]);

  // O cargo ganhou poder: deixa de ser livre sozinho.
  const campos = { nome: 'Minecraft', cor: { a: '#3d6fd1' }, icone: '', imagem: '', separado: false, mencionavel: false, permissoes: ['expulsar'] };
  expect((await noCarteiro(dono, { grupo, acao: 'salvar', cargo: mine, campos })).status).toBe(200);
  expect((await ler(`cargos/${mine}`))['livre']).toBe(false);

  // --- o convite no app (com login) traz a cara do servidor; sem login, não ---
  const codigo = convite.split('/').pop()!;
  const comLogin = (await (await fetch(`${CARTEIRO}/convite/${codigo}`, { headers: { authorization: `Bearer ${novo.idToken}` } })).json()) as Record<string, unknown>;
  expect(comLogin).toMatchObject({ grupo: 'Servidor entrada', pessoas: 2, online: expect.any(Number), banner: '' });
  expect(await (await fetch(`${CARTEIRO}/convite/${codigo}`)).json()).not.toHaveProperty('online');

  await pDono.context().close();
  await pNovo.context().close();
});
