import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, patchDocViaRest, resolveTokens, sendMessageThroughUi, signUpFromInviteUi, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, comoDono, doGrupo, lerComoDono, ligarCarteiroLocal, mesclarComoDono } from './carteiro-local';

/**
 * 1.0 EVENTOS DO SERVIDOR: criar, "Eu vou", editar (avisa a hora nova), os
 * lembretes (15 minutos antes e na hora), toda semana, cancelar, e quem não
 * tem a permissão não cria nem mexe. E a quebra de linha nas mensagens.
 */

const PASTA = 'test-results/eventos-servidor';
const contas: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'eventos — limpeza');
});

const DIA = 86_400_000;
const aba = (p: Page): Promise<void> => p.locator('.channels__pagina').click();

async function aviso(uid: string): Promise<Record<string, string>> {
  const u = ((await lerComoDono(`avisos/${uid}`))?.['ultimo'] as { mapValue?: { fields?: Record<string, { stringValue?: string }> } } | undefined)?.mapValue?.fields ?? {};
  return Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v.stringValue ?? '']));
}

const cron = async (hora: number, agora: number): Promise<number> =>
  ((await (await fetch(`${CARTEIRO}/teste/cron?hora=${hora}&agora=${agora}`, { method: 'POST' })).json()) as { avisos: number }).avisos;

async function noCarteiro(conta: TestAccount, acao: string, id: string): Promise<number> {
  await resolveTokens(conta);
  const r = await fetch(`${CARTEIRO}/eventos-grupo`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${conta.idToken}` },
    body: JSON.stringify({ acao, id }),
  });
  return r.status;
}

test('eventos: criar, eu vou, editar, lembretes, toda semana e cancelar', async ({ browser }) => {
  test.setTimeout(300_000);
  const dono = newAccount('Dono eventos');
  const amigo = newAccount('Amigo eventos');
  contas.push(dono, amigo);
  const pDono = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  await pDono.goto('/');
  await signUpThroughUi(pDono, dono);
  await resolveTokens(dono);
  await createGroupThroughUi(pDono, 'Os de sempre');
  const grupo = await activeGroupId(pDono);

  // Quebra de linha (reporte do Lucas, 08/12).
  await sendMessageThroughUi(pDono, 'primeira linha');
  const campo = pDono.locator('.composer textarea').first();
  await campo.fill('linha um\n\nlinha dois');
  await campo.press('Enter');
  const texto = pDono.locator('.message__text', { hasText: 'linha dois' });
  await expect(texto).toBeVisible();
  await expect.poll(async () => (await texto.boundingBox())?.height ?? 0).toBeGreaterThan(50);
  await pDono.screenshot({ path: `${PASTA}/0-quebra.png` });

  await pDono.getByRole('button', { name: 'Opções do servidor' }).click();
  await pDono.getByRole('menuitem', { name: 'Convidar pessoas' }).click();
  const link = pDono.locator('.modal__link');
  await expect(link).toBeVisible({ timeout: 30_000 });
  const convite = new URL(await link.inputValue()).pathname;
  await pDono.keyboard.press('Escape');

  // O amigo entra pelo celular.
  const pAmigo = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await pAmigo.goto(convite);
  await signUpFromInviteUi(pAmigo, amigo);
  await resolveTokens(amigo);
  await pAmigo.getByRole('button', { name: 'Entrar no servidor' }).click({ timeout: 30_000 });
  await pAmigo.getByRole('button', { name: 'Continuar' }).click({ timeout: 8_000 }).catch(() => undefined);
  if (!(await pAmigo.locator('.servidor-pagina').isVisible())) await pAmigo.evaluate(() => (document.querySelector('.channels__pagina') as HTMLElement | null)?.click());
  const cartaoAmigo = pAmigo.locator('.ev-cartao');
  await expect(cartaoAmigo).toContainText('Nada marcado ainda.', { timeout: 20_000 });
  await expect(cartaoAmigo.getByRole('button', { name: 'Criar evento' })).toHaveCount(0);

  // O dono cria: sem nome reclama; depois vai.
  if (!(await pDono.locator('.servidor-pagina').isVisible())) await aba(pDono);
  const cartao = pDono.locator('.ev-cartao');
  await pDono.screenshot({ path: `${PASTA}/1-vazio.png` });
  await cartao.getByRole('button', { name: 'Criar evento' }).click();
  const form = pDono.getByRole('dialog', { name: 'Criar evento' });
  await form.getByRole('button', { name: 'Criar evento' }).click();
  await expect(form.getByRole('alert')).toHaveText('Dá um nome para o evento.');
  await form.getByLabel('Nome').fill('Minecraft 100%: zerar o End');
  const amanha = new Date(Date.now() + DIA);
  const dia = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, '0')}-${String(amanha.getDate()).padStart(2, '0')}`;
  await form.getByLabel('Dia').fill(dia);
  await form.getByLabel('Hora').fill('20:00');
  await form.getByLabel('Descrição (opcional)').fill('Levem poção e cama reserva.');
  // A capa passa pelo ajustador.
  const png = await pDono.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 280;
    const x = c.getContext('2d')!;
    x.fillStyle = '#5aa9e6';
    x.fillRect(0, 0, 960, 280);
    x.fillStyle = '#3f8f3a';
    x.fillRect(0, 170, 960, 110);
    return c.toDataURL('image/png').split(',')[1]!;
  });
  const escolha = pDono.waitForEvent('filechooser');
  await form.getByRole('button', { name: 'Escolher imagem' }).click();
  await (await escolha).setFiles({ name: 'capa.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await pDono.screenshot({ path: `${PASTA}/2-ajustador.png` });
  await pDono.locator('dialog.modal .modal__confirm').click();
  await expect(form.getByRole('button', { name: 'Tirar' })).toBeVisible();
  await pDono.screenshot({ path: `${PASTA}/3-criar.png` });
  await form.getByRole('button', { name: 'Criar evento' }).click();
  await expect(form).toHaveCount(0);
  await expect(cartao).toContainText('Minecraft 100%: zerar o End');
  await expect(cartao).toContainText('1 vai');
  await expect(cartao.locator('.ev-capa')).toHaveAttribute('style', /data:image/);
  await pDono.screenshot({ path: `${PASTA}/4-pagina.png` });
  const id = (await doGrupo('eventosDoGrupo', grupo))[0]!.id;

  // O amigo marca "Eu vou" e vê o evento por dentro, sem editar nem cancelar.
  await cartaoAmigo.getByRole('button', { name: 'Eu vou' }).click();
  await expect(cartaoAmigo.getByRole('button', { name: 'Você vai' })).toBeVisible();
  await expect(cartao).toContainText('2 vão');
  await pAmigo.screenshot({ path: `${PASTA}/5-cel-pagina.png` });
  await cartaoAmigo.locator('button.ev-titulo').click();
  const aberto = pAmigo.getByRole('dialog', { name: 'Evento', exact: true });
  await expect(aberto).toContainText('Quem vai · 2');
  await expect(aberto).toContainText('Você recebe um aviso 15 minutos antes e outro na hora.');
  await expect(aberto.getByRole('button', { name: 'Editar' })).toHaveCount(0);
  await pAmigo.screenshot({ path: `${PASTA}/6-cel-evento.png` });

  // Quem não tem a permissão não passa nem por fora do app.
  expect((await patchDocViaRest(amigo, `eventosDoGrupo/${id}`, { titulo: 'invadido' }))).toBe(403);
  expect(await noCarteiro(amigo, 'cancelar', id)).toBe(403);
  expect(await noCarteiro(amigo, 'mudou', id)).toBe(403);

  // Editar a hora: o amigo recebe; salvar sem mudar a hora não avisa de novo.
  await comoDono(`aparelhos/${amigo.uid}`, { lista: { pc: { tipo: 'pc' } } });
  await cartao.locator('button.ev-titulo').click();
  const evDono = pDono.getByRole('dialog', { name: 'Evento', exact: true });
  await pDono.screenshot({ path: `${PASTA}/7-evento-dono.png` });
  await evDono.getByRole('button', { name: 'Editar' }).click();
  const editar = pDono.getByRole('dialog', { name: 'Editar evento' });
  await editar.getByLabel('Hora').fill('21:30');
  await editar.getByRole('button', { name: 'Salvar' }).click();
  await expect(editar).toHaveCount(0);
  await expect.poll(async () => (await aviso(amigo.uid))['texto']).toMatch(/^Mudou para .*21:30$/);
  expect((await aviso(amigo.uid))['de']).toBe('Minecraft 100%: zerar o End');
  await expect(aberto).toContainText('21:30');

  // Lembretes: 15 minutos antes e na hora, uma vez cada.
  const comeca = new Date(`${dia}T21:30`).getTime();
  expect(await cron(-1, comeca - 20 * 60_000)).toBe(0);
  expect(await cron(-1, comeca - 15 * 60_000)).toBe(2);
  expect((await aviso(amigo.uid))['texto']).toBe('Começa em 15 minutos');
  expect((await aviso(amigo.uid))['onde']).toBe('Os de sempre');
  expect(await cron(-1, comeca - 10 * 60_000)).toBe(0);
  expect(await cron(-1, comeca)).toBe(2);
  expect((await aviso(amigo.uid))['texto']).toBe('Começou agora');
  expect(await cron(-1, comeca + 5 * 60_000)).toBe(0);

  // Acontecendo agora.
  await mesclarComoDono(`eventosDoGrupo/${id}`, { quando: new Date(Date.now() - 60_000).toISOString() });
  await pDono.keyboard.press('Escape');
  await expect(cartao).toContainText('Acontecendo agora');
  await expect(cartao.getByRole('button', { name: 'Entrar na call' })).toBeVisible();
  await pDono.screenshot({ path: `${PASTA}/8-agora.png` });

  // Toda semana: depois que acaba, vai para a próxima, na tela e no banco.
  const velho = Date.now() - DIA;
  await mesclarComoDono(`eventosDoGrupo/${id}`, { quando: new Date(velho).toISOString(), semanal: true });
  await expect(cartao).toContainText('Toda semana');
  await expect(cartao).not.toContainText('Acontecendo agora');
  expect(await cron(-3, Date.now())).toBe(1);
  expect((await lerComoDono(`eventosDoGrupo/${id}`))!['quando']!['stringValue']).toBe(new Date(velho + 7 * DIA).toISOString());
  expect(await cron(-3, Date.now())).toBe(0);

  // A lista, na janela pequena também.
  await cartao.getByRole('button', { name: 'Ver todos (1)' }).click();
  const lista = pDono.getByRole('dialog', { name: 'Eventos' });
  await expect(lista.locator('.ev-item')).toHaveCount(1);
  await pDono.screenshot({ path: `${PASTA}/9-lista.png` });
  for (const [w, h] of [[900, 600], [480, 560]] as const) {
    await pDono.setViewportSize({ width: w, height: h });
    await lista.getByRole('button', { name: 'Criar evento' }).click();
    const f = pDono.getByRole('dialog', { name: 'Criar evento' });
    await expect(f.getByRole('button', { name: 'Criar evento' })).toBeInViewport();
    await pDono.screenshot({ path: `${PASTA}/10-criar-${w}.png` });
    await f.getByRole('button', { name: 'Cancelar' }).click();
    await expect(f).toHaveCount(0);
  }
  await pDono.screenshot({ path: `${PASTA}/11-lista-480.png` });
  await pDono.setViewportSize({ width: 1600, height: 900 });

  // Cancelar: some para todos e quem ia recebe.
  await lista.locator('button.ev-titulo').click();
  await evDono.getByRole('button', { name: 'Cancelar evento' }).click();
  const certeza = pDono.getByRole('dialog', { name: 'Cancelar este evento?' });
  await expect(certeza).toContainText('A pessoa que ia em Minecraft 100%: zerar o End vai receber um aviso.');
  await pDono.screenshot({ path: `${PASTA}/12-cancelar.png` });
  await certeza.getByRole('button', { name: 'Cancelar evento' }).click();
  await expect(certeza).toHaveCount(0);
  await expect(evDono).toHaveCount(0);
  await expect(lista).toContainText('Nada marcado ainda');
  await expect(aberto).toHaveCount(0);
  await expect.poll(async () => (await aviso(amigo.uid))['texto']).toBe('Foi cancelado');
  expect(await lerComoDono(`eventosDoGrupo/${id}`)).toBeNull();
  expect(await lerComoDono(`capasDeEvento/${id}`)).toBeNull();
});
