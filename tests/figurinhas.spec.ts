import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { canaisDoGrupo, comoDono, FS, lerComoDono, ligarCarteiroLocal } from './carteiro-local';

const VIDEO_40S = readFileSync(join(import.meta.dirname, 'arquivos-de-teste', 'video-com-som-40s.webm'));

/** 0.19.0: o criador novo abre no "de onde vem"; o cartão Arquivo abre a escolha. */
async function escolherNoCriador(page: Page, arquivo: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  const criador = page.getByRole('dialog', { name: 'Criar figurinha' });
  await expect(criador.getByText('De onde vem a figurinha?')).toBeVisible();
  const escolha = page.waitForEvent('filechooser');
  await criador.getByRole('button', { name: /^Arquivo/ }).click();
  await (await escolha).setFiles(arquivo);
  await expect(criador.locator('.cfz__palco')).toBeVisible();
}

/**
 * FIGURINHAS (0.5.0): criar pelo Loftchat (formatos + ajustador), Recentes
 * em cima e Favoritas embaixo com "+ Criar figurinha" SEMPRE primeiro,
 * mandar (pequena, sem balão), favoritar a de outra pessoa, tirar das
 * favoritas, e a regra do banco.
 */

const accounts: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.describe.configure({ mode: 'serial' });
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(accounts, 'figurinhas — limpeza');
});

test('figurinhas: criar, mandar, recentes, favoritar a de outro e tirar', async ({ browser }) => {
  test.setTimeout(240_000);
  const ana = newAccount('Ana fig');
  const beto = newAccount('Beto fig');
  accounts.push(ana, beto);

  const cAna = await browser.newContext();
  const pAna = await cAna.newPage();
  await pAna.goto('/');
  await signUpThroughUi(pAna, ana);
  await createGroupThroughUi(pAna, 'Servidor das figurinhas');
  const grupo = await activeGroupId(pAna);
  const foto = await pAna.screenshot();

  const painel = pAna.getByRole('dialog', { name: 'Emojis e figurinhas' });
  await pAna.getByRole('button', { name: 'Emojis e figurinhas' }).click();
  await painel.getByRole('tab', { name: 'Figurinhas' }).click();
  // Recentes em cima, Favoritas embaixo; o 1º das Favoritas é o Criar.
  const secoes = painel.locator('.painel__secao h3');
  await expect(secoes).toHaveText(['Recentes', 'Favoritas']);
  await expect(painel.getByText('As figurinhas que você mandar aparecem aqui.')).toBeVisible();
  const favoritas = painel.locator('[data-secao="favoritas"] .figurinhas__grade > *');
  await expect(favoritas.first()).toHaveText(/Criar figurinha/);

  // Criar (0.19.0: o criador novo): escolhe a imagem, formato círculo, texto e nome.
  await painel.getByRole('button', { name: /Criar figurinha/ }).click();
  const criador = pAna.getByRole('dialog', { name: 'Criar figurinha' });
  await escolherNoCriador(pAna, { name: 'foto.png', mimeType: 'image/png', buffer: foto });
  for (const forma of ['Quadrado', 'Retângulo', 'Círculo', 'Original']) {
    await expect(criador.getByRole('button', { name: forma, exact: true })).toBeVisible();
  }
  await criador.getByRole('button', { name: 'Círculo', exact: true }).click();
  await expect(criador.getByRole('button', { name: 'Círculo', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await criador.getByLabel('Texto em cima').fill('OI GENTE');
  await criador.getByLabel('Nome da figurinha').fill('Oi da Ana');
  await pAna.screenshot({ path: 'test-results/figurinhas/criador.png' });
  await criador.getByRole('button', { name: 'Criar figurinha', exact: true }).click();
  await expect(criador).toBeHidden({ timeout: 30_000 });
  await expect(favoritas).toHaveCount(2, { timeout: 15_000 });
  await expect(favoritas.first()).toHaveText(/Criar figurinha/);

  // Formato original: inteira, sem recorte (1280×720 → 512×288).
  await painel.getByRole('button', { name: /Criar figurinha/ }).click();
  await escolherNoCriador(pAna, { name: 'foto.png', mimeType: 'image/png', buffer: foto });
  await criador.getByRole('button', { name: 'Original', exact: true }).click();
  await criador.getByRole('button', { name: 'Criar figurinha', exact: true }).click();
  await expect(criador).toBeHidden({ timeout: 30_000 });
  await expect(favoritas).toHaveCount(3, { timeout: 15_000 });
  await resolveTokens(ana);
  const docAna = await lerComoDono(`figurinhas/${ana.uid}`);
  const lista = (docAna!['favoritas']!['arrayValue'] as { values: { mapValue: { fields: Record<string, { integerValue?: string }> } }[] }).values;
  // A mais nova vem primeiro.
  expect(Number(lista[0]!.mapValue.fields['largura']!.integerValue)).toBe(512);
  expect(Number(lista[0]!.mapValue.fields['altura']!.integerValue)).toBe(288);
  await pAna.screenshot({ path: 'test-results/figurinhas/painel.png' });
  // Procurar pelo nome.
  await painel.getByLabel('Procurar figurinha pelo nome').fill('oi da');
  await expect(painel.locator('[data-secao="busca"] [data-figurinha]')).toHaveCount(1);
  await painel.getByLabel('Procurar figurinha pelo nome').fill('');

  // Mandar a do círculo (a 2ª favorita): vai pequena, sem balão, e o painel fecha.
  await favoritas.nth(2).click();
  await expect(painel).toBeHidden();
  const figNoChat = pAna.locator('.message--figurinha img.figurinha');
  await expect(figNoChat).toBeVisible({ timeout: 30_000 });
  const caixa = await figNoChat.boundingBox();
  expect(caixa!.width).toBeLessThanOrEqual(160);
  await pAna.screenshot({ path: 'test-results/figurinhas/chat.png' });
  // Entrou nas recentes.
  await pAna.getByRole('button', { name: 'Emojis e figurinhas' }).click();
  await expect(painel.locator('[data-secao="recentes"] [data-figurinha]')).toHaveCount(1);
  await pAna.keyboard.press('Escape');

  // O Beto vê e favorita pelo botão direito.
  const cBeto = await browser.newContext();
  const pBeto = await cBeto.newPage();
  await pBeto.goto('/');
  await signUpThroughUi(pBeto, beto);
  await resolveTokens(beto);
  await comoDono(`memberships/${grupo}_${beto.uid}`, { groupId: grupo, memberId: beto.uid!, role: 'member' });
  await pBeto.reload();
  await pBeto.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();
  const figBeto = pBeto.locator('.message--figurinha img.figurinha');
  await expect(figBeto).toBeVisible({ timeout: 30_000 });
  await figBeto.click({ button: 'right' });
  await pBeto.getByRole('menuitem', { name: 'Favoritar figurinha' }).click();
  await expect(pBeto.getByText('Figurinha nas favoritas.')).toBeVisible();
  await pBeto.getByRole('button', { name: 'Emojis e figurinhas' }).click();
  const painelBeto = pBeto.getByRole('dialog', { name: 'Emojis e figurinhas' });
  await painelBeto.getByRole('tab', { name: 'Figurinhas' }).click();
  const favBeto = painelBeto.locator('[data-secao="favoritas"] .figurinhas__grade > *');
  await expect(favBeto).toHaveCount(2);
  // Tirar: Editar → ✕.
  await painelBeto.getByRole('button', { name: 'Editar' }).click();
  await painelBeto.getByRole('button', { name: 'Tirar das favoritas' }).click();
  await expect(favBeto).toHaveCount(1);
  await expect(favBeto.first()).toHaveText(/Criar figurinha/);

  // Regra: ninguém lê as figurinhas de outra pessoa.
  const status = await fetch(`${FS}/figurinhas/${ana.uid}`, { headers: { authorization: `Bearer ${beto.idToken}` } }).then((r) => r.status);
  expect(status).toBe(403);

  await cAna.close();
  await cBeto.close();
});

test('figurinhas no celular: painel e criador cabem na tela', async ({ browser }) => {
  const conta = newAccount('Fig cel');
  accounts.push(conta);
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await createGroupThroughUi(page, 'Servidor fig cel');
  const foto = await page.screenshot();
  await page.getByRole('button', { name: 'Emojis e figurinhas' }).click();
  const painel = page.getByRole('dialog', { name: 'Emojis e figurinhas' });
  await painel.getByRole('tab', { name: 'Figurinhas' }).click();
  await page.screenshot({ path: 'test-results/figurinhas/celular-painel.png' });
  await painel.getByRole('button', { name: /Criar figurinha/ }).click();
  const criador = page.getByRole('dialog', { name: 'Criar figurinha' });
  await expect(criador.getByRole('button', { name: /^Câmera/ })).toBeInViewport();
  await page.screenshot({ path: 'test-results/figurinhas/celular-origem.png' });
  await escolherNoCriador(page, { name: 'foto.png', mimeType: 'image/png', buffer: foto });
  const palco = await criador.locator('.cfz__palco').boundingBox();
  expect(palco!.x).toBeGreaterThanOrEqual(0);
  expect(palco!.x + palco!.width).toBeLessThanOrEqual(360);
  await expect(criador.getByRole('button', { name: 'Criar figurinha', exact: true })).toBeInViewport();
  // Uma ferramenta por vez: Texto abre os campos.
  await criador.getByRole('button', { name: /Texto$/ }).click();
  await expect(criador.getByLabel('Texto em cima')).toBeVisible();
  await page.screenshot({ path: 'test-results/figurinhas/celular-criador.png' });
  await ctx.close();
});

test('figurinha com áudio: trecho de 30 s, capa, 🔊 no chat, e "Transformar em figurinha"', async ({ browser }) => {
  test.setTimeout(300_000);
  const leo = newAccount('Leo fig som');
  accounts.push(leo);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await signUpThroughUi(page, leo);
  await resolveTokens(leo);
  await createGroupThroughUi(page, 'Servidor do som');
  const grupo = await activeGroupId(page);

  await page.getByRole('button', { name: 'Emojis e figurinhas' }).click();
  const painel = page.getByRole('dialog', { name: 'Emojis e figurinhas' });
  await painel.getByRole('tab', { name: 'Figurinhas' }).click();
  await painel.getByRole('button', { name: /Criar figurinha/ }).click();
  const criador = page.getByRole('dialog', { name: 'Criar figurinha' });
  await criador.getByRole('button', { name: /Com áudio/ }).click();
  await escolherNoCriador(page, { name: 'video.webm', mimeType: 'video/webm', buffer: VIDEO_40S });
  // Vídeo de 40 s: a janela de 30 s, que anda (teclado = arrastar).
  await expect(criador.locator('.cfz__trecho-inteiro')).toHaveText(/vídeo inteiro: 0:40/);
  await expect(criador.locator('.cfz__trecho-tempo')).toHaveText('0:00 – 0:30 · 30 s');
  const faixa = criador.getByRole('slider', { name: 'Trecho do vídeo' });
  for (let i = 0; i < 5; i++) await faixa.press('ArrowRight');
  await expect(criador.locator('.cfz__trecho-tempo')).toHaveText('0:05 – 0:35 · 30 s');
  // A capa: 6 quadros do trecho.
  await expect(criador.locator('.cfz__capa')).toHaveCount(6, { timeout: 20_000 });
  await criador.locator('.cfz__capa').nth(3).click();
  await expect(criador.locator('.cfz__capa').nth(3)).toHaveAttribute('aria-pressed', 'true');
  await criador.getByLabel('Nome da figurinha').fill('Bipe do teste');
  await page.screenshot({ path: 'test-results/figurinhas/criador-audio.png' });
  await criador.getByRole('button', { name: 'Criar figurinha', exact: true }).click();
  await expect(criador.locator('.cfz__progresso')).toContainText(/Gravando|Enviando|Preparando/);
  await expect(criador).toBeHidden({ timeout: 120_000 });

  // Nas favoritas, com a marquinha 🔊; o documento diz o que é.
  const fav = painel.locator('[data-secao="favoritas"] .figurinhas__grade .figurinha--video');
  await expect(fav).toHaveCount(1, { timeout: 15_000 });
  await expect(fav.locator('.figurinha__marca')).toHaveText('🔊');
  const doc = await lerComoDono(`figurinhas/${leo.uid}`);
  const f = (doc!['favoritas']!['arrayValue'] as { values: { mapValue: { fields: Record<string, { stringValue?: string; integerValue?: string }> } }[] }).values[0]!.mapValue.fields;
  expect(f['tipo']!.stringValue).toBe('audio');
  expect(Number(f['duracaoMs']!.integerValue)).toBe(30_000);
  expect(f['nome']!.stringValue).toBe('Bipe do teste');
  const arquivo = await fetch(f['url']!.stringValue!);
  expect(arquivo.headers.get('content-type')).toBe('video/webm');
  const tamanho = (await arquivo.arrayBuffer()).byteLength;
  expect(tamanho).toBeGreaterThan(10_000);
  expect(tamanho).toBeLessThanOrEqual(5 * 1024 * 1024);

  // Manda: no chat fica na capa; mouse em cima toca sem som; o 🔊 toca com som.
  await fav.first().click();
  const noChat = page.locator('.message--figurinha .figurinha--audio');
  await expect(noChat).toBeVisible({ timeout: 30_000 });
  await expect(noChat.locator('.figurinha__capa')).toBeVisible();
  await noChat.hover();
  await expect(noChat).toHaveClass(/is-tocando/, { timeout: 15_000 });
  expect(await noChat.locator('video').evaluate((v) => (v as HTMLVideoElement).muted)).toBe(true);
  await noChat.getByRole('button', { name: 'Ouvir a figurinha com som' }).click();
  await expect(noChat).toHaveClass(/is-com-som/);
  expect(await noChat.locator('video').evaluate((v) => (v as HTMLVideoElement).muted)).toBe(false);
  await page.screenshot({ path: 'test-results/figurinhas/chat-audio.png' });
  // Tocar de novo para.
  await noChat.getByRole('button', { name: 'Ouvir a figurinha com som' }).click();
  await expect(noChat).not.toHaveClass(/is-com-som/);

  // "Transformar em figurinha": uma foto do chat abre o criador com ela.
  const geral = (await canaisDoGrupo(grupo)).find((c) => c.nome === 'geral')!.id;
  const capa = f['capa']!.stringValue!;
  await comoDono(`messages/foto${Date.now()}`, {
    groupId: grupo,
    channelId: geral,
    authorId: leo.uid!,
    kind: 'image',
    body: '',
    sentAt: new Date().toISOString(),
    attachment: { url: capa, fileName: 'foto.webp', mimeType: 'image/webp', sizeBytes: 1000, largura: 512, altura: 512 },
  });
  const foto = page.locator('.message figure.midia--image');
  await expect(foto).toBeVisible({ timeout: 20_000 });
  await foto.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Transformar em figurinha' }).click();
  await expect(criador.locator('.cfz__palco')).toBeVisible({ timeout: 20_000 });
  await expect(criador.getByRole('button', { name: /Imagem/ })).toHaveAttribute('aria-pressed', 'true');
  await ctx.close();
});

test('criador em janela pequena do PC (900×600): cabe tudo, com a régua do vídeo', async ({ browser }) => {
  test.setTimeout(120_000);
  const conta = newAccount('Fig janela');
  accounts.push(conta);
  const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await createGroupThroughUi(page, 'Servidor fig janela');
  await page.getByRole('button', { name: 'Emojis e figurinhas' }).click();
  const painel = page.getByRole('dialog', { name: 'Emojis e figurinhas' });
  await painel.getByRole('tab', { name: 'Figurinhas' }).click();
  await painel.getByRole('button', { name: /Criar figurinha/ }).click();
  const criador = page.getByRole('dialog', { name: 'Criar figurinha' });
  await criador.getByRole('button', { name: /^Vídeo/ }).click();
  await escolherNoCriador(page, { name: 'video.webm', mimeType: 'video/webm', buffer: VIDEO_40S });
  await expect(criador.locator('.cfz__capa')).toHaveCount(6, { timeout: 20_000 });
  for (const alvo of [criador.getByRole('button', { name: 'Criar figurinha', exact: true }), criador.getByRole('slider', { name: 'Trecho do vídeo' }), criador.getByRole('button', { name: 'Círculo', exact: true })]) {
    await expect(alvo).toBeInViewport();
  }
  const palco = (await criador.locator('.cfz__palco').boundingBox())!;
  expect(palco.height).toBeGreaterThan(150);
  await page.screenshot({ path: 'test-results/figurinhas/janela-pequena.png' });
  await ctx.close();
});
