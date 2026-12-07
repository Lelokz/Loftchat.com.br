import { expect, test } from '@playwright/test';

import { abrirSecao, activeGroupId, createAccountViaRest, createGroupThroughUi, limparTudo, newAccount, patchDocRawViaRest, resolveTokens, signInThroughUi, signUpThroughUi, writeMessageAt } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, canaisDoGrupo, comoDono, doGrupo, lerComoDono, ligarCarteiroLocal, mesclarComoDono } from './carteiro-local';
import { acharMencoes, digitandoMencao, filtrar, mencionaveis, separarMencoes } from '../src/lib/mencoes';
import type { Member } from '../src/types/models';

/**
 * 1.0: o cargo Membro (o @todos antigo vira ele), onde cada um aparece na
 * lista de membros, predefinições e "Ativar todas", e as menções com "@".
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
  await limparTudo(contas, 'membro e menções — limpeza');
});

async function noCarteiro(conta: TestAccount, corpo: Record<string, unknown>): Promise<{ status: number; corpo: Record<string, unknown> }> {
  await resolveTokens(conta);
  const r = await fetch(`${CARTEIRO}/cargos`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${conta.idToken}` },
    body: JSON.stringify(corpo),
  });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

test('menções no texto: ordem, busca, nome mais comprido, e-mail e link ficam de fora', () => {
  const p = (id: string, displayName: string, username: string): Member => ({ id, displayName, username, initials: 'X', status: 'online' });
  const membros = [p('eu', 'Léo', 'leo'), p('jv', 'João Vitor', 'joaovitor'), p('jp', 'João Pedro', 'joaopedro'), p('j', 'João', 'joao'), p('a1', 'Ana', 'ana'), p('a2', 'Ána', 'aninha')];
  const lista = mencionaveis({ eu: 'eu', membros, cargos: [], pode: () => true });
  expect(filtrar(lista, 'joão ').map((m) => m.nome)).toEqual(['João Pedro', 'João Vitor']);
  expect(filtrar(lista, 'JOAO').map((m) => m.nome)).toEqual(['João', 'João Pedro', 'João Vitor']);
  expect(lista.some((m) => m.alvo === 'u:eu')).toBe(false);
  expect(acharMencoes('oi @joao pedro e @João, @todos!', lista)).toEqual({ '@joao pedro': 'u:jp', '@João': 'u:j', '@todos': 'todos' });
  // Duas "Ana": entra o @ de cada uma.
  expect(lista.filter((m) => m.nome.endsWith('na')).map((m) => m.escreve).sort()).toEqual(['ana', 'aninha']);
  expect(acharMencoes('x@ana.com https://y.com/@ana @anabela', lista)).toEqual({});
  expect(separarMencoes('https://y.com/@ana e @ana', { '@ana': 'u:a1' })).toEqual(['https://y.com/@ana e ', { trecho: '@ana', alvo: 'u:a1' }]);
  expect(digitandoMencao('oi @jo')).toBe('jo');
  expect(digitandoMencao('a@jo')).toBeNull();
});

test('servidor antigo ganha o Membro; sem ele só lê; a lista segue a escolha; predefinições; menções', async ({ browser }) => {
  test.setTimeout(300_000);
  const dono = newAccount('Dono membro');
  const ana = newAccount('Ana membro');
  contas.push(dono, ana);
  await createAccountViaRest(ana);
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto('/');
  await signUpThroughUi(page, dono);
  await resolveTokens(dono);
  await createGroupThroughUi(page, 'Servidor membro');
  const grupo = await activeGroupId(page);
  // O servidor novo já nasce com o Membro, sem abrir as configurações.
  await expect.poll(async () => (await lerComoDono(`cargos/${grupo}_todos`))?.['entrada'], { timeout: 20_000 }).toEqual({ booleanValue: true });
  const geral = (await canaisDoGrupo(grupo)).find((c) => c.nome === 'geral')!;

  // --- volta no tempo: o @todos antigo, sem "Reagir" e com "Fixar" ---
  const antigas = ['ver-canal', 'ler-antigas', 'mandar-mensagens', 'mencionar-pessoas', 'fixar', 'ver-sala', 'entrar', 'falar'];
  await comoDono(`cargos/${grupo}_todos`, { groupId: grupo, nome: '@todos', posicao: 9999, separado: false, mencionavel: false, permissoes: antigas, todos: true, criadoEm: '2026-01-01' });
  await comoDono(`users/${ana.uid}`, { uid: ana.uid!, displayName: 'Ana', initials: 'AN', username: `t${ana.uid!.slice(0, 10).toLowerCase()}` });
  await comoDono(`memberships/${grupo}_${ana.uid}`, { groupId: grupo, memberId: ana.uid!, role: 'member', joinedAt: new Date().toISOString() });
  await resolveTokens(ana);
  const m = async (): Promise<Record<string, unknown>> => (await doGrupo('memberships', grupo)).find((x) => x.d['memberId'] === ana.uid)!.d;
  expect((await noCarteiro(ana, { grupo, acao: 'recalcular' })).status).toBe(200);
  const membro = (await doGrupo('cargos', grupo)).find((c) => c.d['entrada'] === true)!;
  expect(membro).toMatchObject({ id: `${grupo}_todos`, d: { nome: 'Membro', todos: false, permissoes: antigas } });
  expect((await m())['cargos']).toEqual([membro.id]);
  expect((await m())['perms']).toEqual([...antigas].sort());
  expect((await doGrupo('memberships', grupo)).find((x) => x.d['memberId'] === dono.uid)!.d['cargos'] ?? []).toEqual([]);
  expect((await noCarteiro(dono, { grupo, acao: 'apagar', cargo: membro.id })).status).toBe(400);

  // --- tirou o Membro: só vê e lê, e ele não volta sozinho ---
  const escrever = (body: string): Promise<number> => writeMessageAt(ana, { groupId: grupo, channelId: geral.id, body, sentAt: new Date().toISOString() });
  expect(await escrever('com Membro')).toBe(200);
  expect((await noCarteiro(dono, { grupo, acao: 'dar', membro: ana.uid, cargo: membro.id, dar: false })).status).toBe(200);
  await noCarteiro(ana, { grupo, acao: 'recalcular' });
  expect((await m())['cargos']).toEqual([]);
  expect((await m())['perms']).toEqual(['ler-antigas', 'ver-canal', 'ver-sala']);
  expect(await escrever('sem Membro')).toBe(403);
  expect((await noCarteiro(dono, { grupo, acao: 'dar', membro: ana.uid, cargo: membro.id, dar: true })).status).toBe(200);

  // --- dois cargos livres e separados ---
  const criar = async (nome: string, livre: boolean): Promise<string> => {
    const id = String((await noCarteiro(dono, { grupo, acao: 'criar' })).corpo['id']);
    const campos = { nome, cor: { a: '#3d6fd1' }, icone: '🎮', imagem: '', separado: true, mencionavel: true, permissoes: [] };
    expect((await noCarteiro(dono, { grupo, acao: 'salvar', cargo: id, campos })).status).toBe(200);
    if (livre) expect((await noCarteiro(dono, { grupo, acao: 'livre', cargo: id, livre: true })).status).toBe(200);
    return id;
  };
  const chefe = await criar('Chefe', false);
  await criar('Minecraft', true);
  const valo = await criar('Valorant', true);

  const cAna = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pAna = await cAna.newPage();
  await pAna.goto('/');
  await signInThroughUi(pAna, ana);
  await pAna.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();
  // O login de teste troca o nome pelo e-mail: volta a ser Ana.
  await mesclarComoDono(`users/${ana.uid}`, { displayName: 'Ana', initials: 'AN' });
  const abrirMeus = async (): Promise<ReturnType<typeof pAna.getByRole>> => {
    await pAna.getByRole('button', { name: 'Página do servidor' }).click();
    await pAna.locator('.servidor-pagina').getByRole('button', { name: 'Meus cargos' }).click();
    return pAna.getByRole('dialog', { name: 'Meus cargos' });
  };
  let meus = await abrirMeus();
  const pergunta = meus.getByRole('radiogroup', { name: 'Onde você quer aparecer na lista de membros?' });
  await meus.getByRole('checkbox', { name: 'Minecraft' }).click();
  await expect(pergunta).toHaveCount(0);
  await meus.getByRole('checkbox', { name: 'Valorant' }).click();
  await expect(pergunta.getByRole('radio')).toHaveCount(2);
  await expect(pergunta.getByRole('radio', { name: 'Minecraft' })).toHaveAttribute('aria-checked', 'true');
  await pergunta.getByRole('radio', { name: 'Valorant' }).click();
  await pAna.screenshot({ path: 'test-results/membro/meus-cargos.png' });
  await meus.getByRole('button', { name: 'Salvar' }).click();
  await expect(meus).toHaveCount(0, { timeout: 15_000 });
  const painel = page.locator('.app > .members');
  await painel.getByRole('tab', { name: 'Membros' }).click();
  const bloco = (nome: string) => expect(painel.locator('.members__section', { hasText: 'Ana' }).locator('.section-title')).toHaveText(`${nome} — 1`, { timeout: 20_000 });
  await bloco('valorant');

  // --- a moderação escolhe pela tela, e volta ao Automático ---
  await page.getByRole('button', { name: 'Opções do servidor' }).click();
  await page.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
  const tela = page.getByRole('dialog', { name: 'Configurações do servidor' });
  await abrirSecao(tela, 'Membros');
  const onde = tela.getByRole('radiogroup', { name: 'Onde Ana aparece na lista de membros?' });
  await expect(onde.getByRole('radio')).toHaveCount(3);
  await page.screenshot({ path: 'test-results/membro/moderador.png' });
  await onde.getByRole('radio', { name: 'Minecraft' }).click();
  await bloco('minecraft');
  meus = await abrirMeus();
  await expect(meus.getByRole('checkbox', { name: 'Minecraft' })).toHaveAttribute('aria-checked', 'true');
  await expect(pergunta).toHaveCount(0);
  await pAna.keyboard.press('Escape');
  await onde.getByRole('radio', { name: 'Automático' }).click();
  await bloco('valorant');
  // Cargo da moderação acima dos dela: prevalece. Ela não escolhe por fora.
  expect((await noCarteiro(dono, { grupo, acao: 'dar', membro: ana.uid, cargo: chefe, dar: true })).status).toBe(200);
  await bloco('chefe');
  expect((await noCarteiro(ana, { grupo, acao: 'na-lista', membro: ana.uid, cargo: valo })).status).toBe(403);
  expect((await noCarteiro(dono, { grupo, acao: 'na-lista', membro: ana.uid, cargo: valo })).status).toBe(200);
  await bloco('valorant');

  // --- predefinições e "Ativar todas" ---
  await abrirSecao(tela, 'Cargos');
  await page.screenshot({ path: 'test-results/membro/cargos.png' });
  await tela.locator('.cg-linha', { hasText: 'Chefe' }).click();
  await tela.getByRole('tab', { name: 'Permissões' }).click();
  const normal = tela.getByRole('radio', { name: /^Usuário Normal/ });
  const adm = tela.getByRole('radio', { name: /^Administrador/ });
  const vozTodas = tela.getByRole('switch', { name: 'Ativar todas: Voz, vídeo e tela' });
  const falar = tela.getByRole('switch', { name: 'Falar', exact: true });
  await normal.click();
  await expect(normal).toHaveAttribute('aria-checked', 'true');
  await expect(falar).toHaveAttribute('aria-checked', 'true');
  await falar.click();
  await expect(normal).toHaveAttribute('aria-checked', 'false');
  await expect(tela.getByRole('switch', { name: 'Entrar', exact: true })).toHaveAttribute('aria-checked', 'true');
  await falar.click();
  await expect(normal).toHaveAttribute('aria-checked', 'true');
  await vozTodas.click();
  await expect(vozTodas).toHaveAttribute('aria-checked', 'true');
  await expect(normal).toHaveAttribute('aria-checked', 'false');
  await page.screenshot({ path: 'test-results/membro/permissoes-voz.png' });
  await falar.click();
  await expect(vozTodas).toHaveAttribute('aria-checked', 'false');
  await adm.click();
  await expect(tela.getByRole('switch', { name: 'Banir', exact: true })).toHaveAttribute('aria-checked', 'true');
  for (const fora of ['Gerenciar cargos', 'Apagar canais', 'Editar cor do servidor', 'Acesso total']) {
    await expect(tela.getByRole('switch', { name: fora, exact: true })).toHaveAttribute('aria-checked', 'false');
  }
  await page.screenshot({ path: 'test-results/membro/permissoes-adm.png' });
  await tela.getByRole('switch', { name: 'Acesso total' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/membro/permissoes-total.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await tela.getByRole('radio', { name: /^Usuário Normal/ }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/membro/cel-permissoes.png' });
  await vozTodas.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/membro/cel-permissoes-voz.png' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await tela.getByRole('region', { name: 'Alterações não salvas' }).getByRole('button', { name: 'Desfazer' }).click();
  await page.keyboard.press('Escape');
  await expect(tela).toHaveCount(0);

  // --- menções: o dono chama a Ana ---
  await comoDono(`aparelhos/${ana.uid}`, { lista: { aabcdefghij: { tipo: 'pc' } } });
  await page.locator('.channel', { hasText: 'geral' }).click();
  const caixa = page.locator('main.chat .composer__input');
  const menu = page.locator('main.chat .cmd-menu');
  await caixa.fill('fechou ');
  await caixa.pressSequentially('@');
  await expect(menu.getByRole('option').locator('.cmd-menu__nome')).toHaveText(['Administrador', 'Ana', '@aqui', 'Chefe', 'Membro', 'Minecraft', '@todos', 'Valorant']);
  await expect(menu.getByRole('option', { name: /^Ana/ }).locator('small')).toHaveText(/^@t/);
  await page.screenshot({ path: 'test-results/membro/mencao-lista.png' });
  await caixa.pressSequentially('an');
  await expect(menu.getByRole('option')).toHaveCount(1);
  await caixa.press('Enter');
  await expect(caixa).toHaveValue('fechou @Ana ');
  await expect(menu).toBeHidden();
  await caixa.pressSequentially('20h');
  await caixa.press('Enter');
  await expect(page.locator('.message', { hasText: '20h' }).locator('.mencao')).toHaveText('@Ana');
  await pAna.locator('.channel', { hasText: 'geral' }).click();
  await expect(pAna.locator('.message--me-chama', { hasText: '20h' })).toBeVisible({ timeout: 20_000 });
  const aviso = async (): Promise<string> => JSON.stringify((await lerComoDono(`avisos/${ana.uid}`)) ?? {});
  await expect.poll(aviso, { timeout: 15_000 }).toContain('mencionou você: fechou @Ana 20h');
  // Pelo cargo, escolhendo com o clique.
  await caixa.pressSequentially('@valo');
  await menu.getByRole('option', { name: /Valorant/ }).click();
  await caixa.pressSequentially('bora');
  await caixa.press('Enter');
  await expect(pAna.locator('.message--me-chama', { hasText: 'bora' })).toBeVisible({ timeout: 20_000 });
  await expect.poll(aviso, { timeout: 15_000 }).toContain('mencionou você: @Valorant bora');
  await pAna.screenshot({ path: 'test-results/membro/mencao-conversa.png' });
  // Silenciado + "Só importantes": a menção avisa, o resto não. "Não perturbe" segura tudo.
  const mandar = async (texto: string): Promise<void> => {
    await caixa.fill(texto);
    await caixa.press('Enter');
    await expect(pAna.locator('.message', { hasText: texto })).toBeVisible({ timeout: 20_000 });
  };
  const status = (v: string): Promise<unknown> => comoDono(`silencios/${ana.uid}`, { status: v, mapa: { [`g_${grupo}`]: 'sempre' } });
  await status('ocupado');
  await mandar('sem chamar');
  await page.waitForTimeout(2500);
  expect(await aviso()).not.toContain('sem chamar');
  await mandar('@Ana pelo nome');
  await expect.poll(aviso, { timeout: 15_000 }).toContain('mencionou você: @Ana pelo nome');
  await mandar('@todos juntos');
  await expect.poll(aviso, { timeout: 15_000 }).toContain('mencionou você: @todos juntos');
  await status('naoPerturbe');
  await mandar('@Ana no vermelho');
  await page.waitForTimeout(2500);
  expect(await aviso()).not.toContain('no vermelho');
  await status('online');
  // Renomeou o cargo: a menção acompanha.
  await mesclarComoDono(`cargos/${valo}`, { nome: 'Valo' });
  await expect(pAna.locator('.message', { hasText: 'bora' }).locator('.mencao')).toHaveText('@Valo');
  // Editar mantém a menção nova e tira a que saiu.
  const minha = page.locator('.message', { hasText: 'bora' });
  await minha.locator('.message__bubble').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Editar' }).click();
  await page.locator('.messages textarea').fill('@Ana bora');
  await page.keyboard.press('Enter');
  await expect(pAna.locator('.message', { hasText: 'bora' }).locator('.mencao')).toHaveText('@Ana', { timeout: 15_000 });

  // A Ana não vê @todos nem o Membro na lista; e o banco recusa @todos dela.
  const caixaAna = pAna.locator('main.chat .composer__input');
  await caixaAna.pressSequentially('@');
  const nomes = pAna.locator('main.chat .cmd-menu .cmd-menu__nome');
  await expect(nomes.filter({ hasText: 'Minecraft' })).toBeVisible();
  await expect(nomes.filter({ hasText: /@todos|@aqui|^Membro$/ })).toHaveCount(0);
  await pAna.setViewportSize({ width: 390, height: 844 });
  await caixaAna.focus();
  await pAna.screenshot({ path: 'test-results/membro/cel-mencao.png' });
  const mandarTodos = (alvo: string): Promise<number> =>
    patchDocRawViaRest(ana, `messages/teste${alvo}${Date.now()}`, {
      groupId: { stringValue: grupo },
      channelId: { stringValue: geral.id },
      authorId: { stringValue: ana.uid! },
      kind: { stringValue: 'text' },
      body: { stringValue: '@x' },
      sentAt: { stringValue: new Date().toISOString() },
      mencoes: { mapValue: { fields: { '@x': { stringValue: alvo } } } },
    });
  expect(await mandarTodos('todos')).toBe(403);
  expect(await mandarTodos('aqui')).toBe(403);
  await page.context().close();
  await cAna.close();
});
