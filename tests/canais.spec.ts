import { expect, test } from '@playwright/test';

import { irParaOChat, abrirSecao,
  createGroupThroughUi,
  limparTudo,
  newAccount,
  patchDocRawViaRest,
  readDocViaRest,
  resolveTokens,
  signUpFromInviteUi,
  signUpThroughUi,
} from './helpers';
import type { TestAccount } from './helpers';

/**
 * Proposta A, etapa 3b — Configurações do grupo → Canais: emoji, nome,
 * ordem (arrastando ou pelas setas) e categorias. 1.0: a lista nova (clicar
 * edita, arrastar grava na hora, categoria criada pelo botão).
 */

const accounts: TestAccount[] = [];

test.afterAll(async () => {
  await limparTudo(accounts, 'canais — limpeza');
});

test('emoji, renomear, ordem pelo teclado e arrastando, categoria nova; o membro vê na coluna de canais', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const dono = newAccount('Dono canais');
  const membro = newAccount('Membro canais');
  accounts.push(dono, membro);

  const pDono = await (await browser.newContext()).newPage();
  await pDono.goto('/');
  await signUpThroughUi(pDono, dono);
  await resolveTokens(dono);
  await createGroupThroughUi(pDono, 'Servidor canais');
  await pDono.getByRole('button', { name: 'Opções do servidor' }).click();
  await pDono.getByRole('menuitem', { name: 'Convidar pessoas' }).click();
  const link = pDono.locator('.modal__link');
  await expect(link).toBeVisible({ timeout: 30_000 });
  const convite = new URL(await link.inputValue()).pathname;
  await pDono.getByRole('button', { name: 'Fechar' }).first().click();

  const pMembro = await (await browser.newContext()).newPage();
  await pMembro.goto(convite);
  await signUpFromInviteUi(pMembro, membro);
  await resolveTokens(membro);
  await pMembro.getByRole('button', { name: 'Entrar no servidor' }).click({ timeout: 30_000 });
  await expect(pMembro.locator('.channels__group-name')).toHaveText('Servidor canais', { timeout: 30_000 });
  await irParaOChat(pMembro);

  // --- o dono abre Configurações do grupo → Canais ---
  await pDono.getByRole('button', { name: 'Opções do servidor' }).click();
  await pDono.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
  const tela = pDono.getByRole('dialog', { name: 'Configurações do servidor' });
  await expect(tela.getByLabel('Nome do servidor')).toBeVisible({ timeout: 15_000 });
  await abrirSecao(tela, 'Canais');
  await expect(tela.getByRole('heading', { name: 'Canais' })).toBeVisible();

  // 1.0: a lista nova. Clicar num canal abre "Editar canal" (por cima das Configurações).
  const editar = pDono.locator('dialog.ec[open]');
  const salvarEditar = async (): Promise<void> => {
    const barraEc = editar.getByRole('region', { name: 'Alterações não salvas' });
    await barraEc.getByRole('button', { name: 'Salvar' }).click();
    await expect(barraEc).toBeHidden({ timeout: 15_000 });
    await editar.getByRole('button', { name: 'Fechar' }).click();
    await expect(editar).toBeHidden();
  };
  const semCategoriaTexto = tela.locator('.gc-list[data-kind="text"][data-cat=""]');
  const nomes = () => semCategoriaTexto.locator('.gcl-canal__nome').allTextContents();

  // Emoji em "anúncios".
  await tela.getByRole('button', { name: 'Editar canal anúncios' }).click();
  await editar.locator('.ec-emoji', { hasText: '📢' }).click();
  await salvarEditar();

  // Renomear "geral".
  await tela.getByRole('button', { name: 'Editar canal geral' }).click();
  await editar.locator('#ec-nome').fill('papo');
  await salvarEditar();
  await expect.poll(nomes, { timeout: 15_000 }).toEqual(['papo', 'anúncios']);

  // Teclado: seta para baixo na alça de "papo" troca com "anúncios" (grava na hora).
  await tela.getByRole('button', { name: 'Mover papo' }).focus();
  await pDono.keyboard.press('ArrowDown');
  await expect.poll(nomes, { timeout: 15_000 }).toEqual(['anúncios', 'papo']);
  await expect(tela.getByRole('button', { name: 'Mover papo' })).toBeFocused();

  // Categoria nova pelo botão; "anúncios" vai para ela pelo Editar canal.
  await tela.getByRole('button', { name: 'Criar categoria' }).click();
  const criarCat = pDono.getByRole('dialog', { name: 'Criar categoria' });
  await criarCat.getByLabel('Nome da categoria').fill('Jogos');
  await criarCat.getByRole('button', { name: 'Criar categoria' }).click();
  await expect(criarCat).toBeHidden({ timeout: 15_000 });
  const blocoJogos = tela.locator('.gcl-bloco', { has: pDono.locator('.gcl-cat__nome', { hasText: 'Jogos' }) });
  await expect(blocoJogos).toBeVisible({ timeout: 15_000 });
  await tela.getByRole('button', { name: 'Editar canal anúncios' }).click();
  await editar.locator('#ec-categoria').selectOption({ label: 'Jogos' });
  await salvarEditar();
  await expect(blocoJogos.locator('.gcl-canal__nome')).toHaveText(['anúncios'], { timeout: 15_000 });

  // Arrastar com o mouse: "Sala Principal" para a voz da categoria Jogos (o lugar de soltar aparece ao arrastar).
  const alca = tela.getByRole('button', { name: 'Mover Sala Principal' });
  const de = (await alca.boundingBox())!;
  await pDono.mouse.move(de.x + de.width / 2, de.y + de.height / 2);
  await pDono.mouse.down();
  await pDono.mouse.move(de.x + de.width / 2, de.y + 20, { steps: 4 });
  const destino = blocoJogos.locator('.gc-list[data-kind="voice"] .gc-empty');
  await expect(destino).toBeVisible();
  const para = (await destino.boundingBox())!;
  await pDono.mouse.move(para.x + para.width / 2, para.y + para.height / 2, { steps: 12 });
  await pDono.mouse.up();
  await expect(blocoJogos.locator('.gcl-canal__nome')).toHaveText(['anúncios', 'Sala Principal'], { timeout: 15_000 });

  // Nada fica "por salvar": tudo já foi gravado.
  await expect(tela.getByRole('region', { name: 'Alterações não salvas' })).toBeHidden();
  await pDono.keyboard.press('Escape');
  await expect(tela).toBeHidden();

  // --- no banco ---
  const grupoId = await pDono.locator('.group-bar__tab.is-active').getAttribute('data-group-id');
  const grupo = await readDocViaRest(dono, `groups/${grupoId}`);
  const categorias = grupo.fields?.['categories']?.arrayValue?.values ?? [];
  expect(categorias).toHaveLength(1);
  expect(categorias[0]?.mapValue?.fields?.['name']?.stringValue).toBe('Jogos');

  // --- o membro vê ---
  const colunaMembro = pMembro.locator('.channels');
  const jogos = colunaMembro.locator('.channels__section--category');
  await expect(jogos.locator('.section-title')).toHaveText('Jogos', { timeout: 15_000 });
  await expect(jogos.locator('.channel__name')).toHaveText(['anúncios', 'Sala Principal']);
  await expect(jogos.locator('.channel__emoji')).toHaveText('📢');
  await expect(colunaMembro.locator('.channels__section').first().locator('.channel__name')).toHaveText(['papo']);
  await expect(colunaMembro.locator('.channels__section', { hasText: 'voz' })).toHaveCount(0);
  // Quem já estava no canal vê o título mudar sem trocar de canal.
  await expect(pMembro.locator('.chat__title')).toHaveText('papo');
  await expect(pMembro.locator('.composer__input')).toHaveAttribute('placeholder', 'Mensagem para #papo');

  // 1.0: a categoria fecha e abre pelo título; fechada, mostra as não lidas (e continua fechada ao recarregar).
  const titulo = jogos.locator('.channels__categoria');
  await titulo.click();
  await expect(titulo).toHaveAttribute('aria-expanded', 'false');
  await expect(jogos.locator('.channel')).toHaveCount(0);
  await pDono.locator('.channel', { hasText: 'anúncios' }).click();
  await pDono.locator('.composer__input').fill('olha o aviso');
  await pDono.keyboard.press('Enter');
  await expect(titulo).toContainText('1', { timeout: 15_000 });
  await pMembro.reload();
  await expect(titulo).toHaveAttribute('aria-expanded', 'false', { timeout: 30_000 });
  await titulo.click();
  await expect(jogos.locator('.channel__name')).toHaveText(['anúncios', 'Sala Principal']);

  // --- regra ---
  const algumCanal = await pMembro.locator('.channel', { hasText: 'papo' }).getAttribute('data-channel-id');
  const caminho = `channels/${algumCanal}`;
  const s = (v: string) => ({ stringValue: v });
  expect(await patchDocRawViaRest(membro, caminho, { name: s('invadido') })).toBe(403);
  expect(await patchDocRawViaRest(dono, caminho, { name: s('   ') })).toBe(403);
  expect(await patchDocRawViaRest(dono, caminho, { kind: s('voice') })).toBe(403);
  expect(await patchDocRawViaRest(dono, caminho, { position: s('primeiro') })).toBe(403);
  expect(await patchDocRawViaRest(dono, caminho, { emoji: s('x'.repeat(17)) })).toBe(403);
  expect(await patchDocRawViaRest(dono, caminho, { emoji: s('🎮'), position: { integerValue: '3' } })).toBe(200);
  const muitas = Array.from({ length: 21 }, (_, i) => ({
    mapValue: { fields: { id: s(`c${i}`), name: s(`Cat ${i}`) } },
  }));
  expect(await patchDocRawViaRest(dono, `groups/${grupoId}`, { categories: { arrayValue: { values: muitas } } })).toBe(403);

  await pDono.context().close();
  await pMembro.context().close();
});

test('no celular: a seção Canais abre pela lista e o arrastar com o dedo muda a ordem', async ({ browser }) => {
  test.setTimeout(120_000);
  const dono = newAccount('Celular canais');
  accounts.push(dono);
  const contexto = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await contexto.newPage();
  await page.goto('/');
  await signUpThroughUi(page, dono);
  await createGroupThroughUi(page, 'Servidor celular');

  await page.getByRole('button', { name: 'Abrir canais' }).click();
  await page.getByRole('button', { name: 'Opções do servidor' }).click();
  await page.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
  const tela = page.getByRole('dialog', { name: 'Configurações do servidor' });
  await expect(tela.getByLabel('Nome do servidor')).toBeVisible({ timeout: 15_000 });
  await tela.getByRole('button', { name: 'Voltar para as seções' }).click();
  await abrirSecao(tela, 'Canais');

  const lista = tela.locator('.gc-list[data-kind="text"][data-cat=""]');
  const nomes = () => lista.locator('.gcl-canal__nome').allTextContents();
  await expect.poll(nomes).toEqual(['geral', 'anúncios']);

  // Dedo: segura a alça de "anúncios" e sobe até em cima de "geral".
  const alca = tela.getByRole('button', { name: 'Mover anúncios' });
  const de = (await alca.boundingBox())!;
  const para = (await tela.getByRole('button', { name: 'Mover geral' }).boundingBox())!;
  const ponto = (x: number, y: number) => ({ pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y, bubbles: true });
  await alca.dispatchEvent('pointerdown', ponto(de.x + 10, de.y + 10));
  for (let i = 1; i <= 6; i++) {
    const y = de.y + 10 + ((para.y + 2 - (de.y + 10)) * i) / 6;
    await page.evaluate((p) => document.dispatchEvent(new PointerEvent('pointermove', p)), ponto(de.x + 10, y));
  }
  await page.evaluate((p) => document.dispatchEvent(new PointerEvent('pointerup', p)), ponto(de.x + 10, para.y + 2));
  await expect.poll(nomes).toEqual(['anúncios', 'geral']);
  // 1.0: grava na hora (nada de "Salvar"); a coluna de canais já mostra a ordem nova.
  await expect(tela.getByRole('region', { name: 'Alterações não salvas' })).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(tela).toBeHidden();
  await expect(page.locator('.channels__body .channel__name').first()).toHaveText('anúncios', { timeout: 15_000 });

  await contexto.close();
});
