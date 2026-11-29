import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { campos, comoDono, FS } from './carteiro-local';

/**
 * ENQUETES (0.18.5): criar pelo "+" e pelo /enquete, votar, mudar o voto,
 * tirar, "Ver votos", encerrar (🏆), no grupo e no privado — e o banco
 * recusando o que não pode (votar pelos outros, duas opções sem "várias
 * respostas", votar depois de encerrada ou do prazo, encerrar a dos outros,
 * enquete malformada).
 */

const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.afterAll(async () => {
  await limparTudo(contas, 'enquetes — limpeza');
});

const par = (a: string, b: string): string => (a < b ? `${a}_${b}` : `${b}_${a}`);

type Valor = string | number | boolean | Valor[] | Record<string, unknown>;

/** Mexe só nestes campos (updateMask), como a pessoa — o ataque de verdade. */
async function mexer(conta: TestAccount, caminho: string, mascara: string[], dados: Record<string, Valor>): Promise<number> {
  const m = mascara.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const r = await fetch(`${FS}/${caminho}?${m}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${conta.idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields: campos(dados) }),
  });
  return r.status;
}

/** O voto de `dono` (votos.`uid`) gravado pela conta `quem`. */
const votar = (quem: TestAccount, caminho: string, dono: string, opcoes: number[]): Promise<number> =>
  mexer(quem, caminho, [`votos.\`${dono}\``], { votos: { [dono]: opcoes } });

/** Cria uma mensagem nova como a pessoa (POST na coleção). */
async function criar(conta: TestAccount, colecao: string, dados: Record<string, Valor>): Promise<number> {
  const r = await fetch(`${FS}/${colecao}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${conta.idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields: campos(dados) }),
  });
  return r.status;
}

async function criarEnqueteNaTela(page: Page, pergunta: string, opcoes: string[], multipla = false): Promise<void> {
  await page.locator('.composer__tool[title="Anexar"]').last().click();
  await page.getByRole('menuitem', { name: /Enquete/ }).click();
  const janela = page.getByRole('dialog', { name: 'Criar enquete' });
  await expect(janela).toBeVisible();
  await janela.getByLabel('Pergunta').fill(pergunta);
  for (let i = 0; i < opcoes.length; i++) {
    if (i >= 3) await janela.getByRole('button', { name: '+ Adicionar opção' }).click();
    await janela.getByLabel(`Opção ${i + 1}`, { exact: true }).fill(opcoes[i]!);
  }
  if (multipla) await janela.getByText('Várias respostas').click();
  await janela.getByRole('button', { name: 'Mandar enquete' }).click();
  await expect(janela).toBeHidden();
}

const cartao = (page: Page, pergunta: string) => page.locator('.enquete', { hasText: pergunta });
const opcao = (page: Page, pergunta: string, texto: string) => cartao(page, pergunta).locator('.enquete__opcao', { hasText: texto });

test('enquete no grupo: criar, votar, mudar, ver votos, encerrar; o banco recusa o resto', async ({ browser }) => {
  test.setTimeout(240_000);
  const ana = newAccount('Ana');
  ana.displayName = 'Ana';
  const beto = newAccount('Beto');
  beto.displayName = 'Beto';
  contas.push(ana, beto);

  const pa = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  pa.setDefaultTimeout(20_000);
  await pa.goto('/');
  await signUpThroughUi(pa, ana);
  await resolveTokens(ana);
  await createGroupThroughUi(pa, 'Grupo da enquete');
  const grupo = await activeGroupId(pa);

  const pb = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  pb.setDefaultTimeout(20_000);
  await pb.goto('/');
  await signUpThroughUi(pb, beto);
  await resolveTokens(beto);
  await comoDono(`memberships/${grupo}_${beto.uid}`, { groupId: grupo, memberId: beto.uid!, role: 'member' });
  await pb.reload();
  await pb.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();

  // 1) A Ana cria pelo "+" → Enquete.
  const P = 'Sábado a gente joga o quê?';
  await criarEnqueteNaTela(pa, P, ['Minecraft', 'Doors', 'Rocket League']);
  await expect(cartao(pa, P)).toBeVisible();
  await expect(cartao(pb, P)).toBeVisible();
  await expect(cartao(pb, P)).toContainText('Escolha uma');
  const id = (await cartao(pa, P).getAttribute('data-enquete'))!;
  const caminho = `messages/${id}`;

  // 2) Votos: Beto em Doors, Ana em Minecraft; Beto muda para Minecraft.
  await opcao(pb, P, 'Doors').click();
  await expect(opcao(pa, P, 'Doors')).toContainText('100%');
  await opcao(pa, P, 'Minecraft').click();
  await expect(opcao(pb, P, 'Minecraft')).toContainText('50%');
  await opcao(pb, P, 'Minecraft').click();
  await expect(opcao(pa, P, 'Minecraft')).toContainText('100%');
  await expect(opcao(pa, P, 'Doors')).toContainText('0%');
  await expect(cartao(pa, P)).toContainText('2 votos');
  await expect(opcao(pb, P, 'Minecraft')).toHaveAttribute('aria-pressed', 'true');

  // 3) Ver votos: quem votou em quê.
  await cartao(pa, P).getByRole('button', { name: 'Ver votos' }).click();
  const votos = pa.getByRole('dialog', { name: 'Votos' });
  await expect(votos.locator('.enquete-votos__opcao', { hasText: 'Minecraft' })).toContainText('Beto');
  await expect(votos.locator('.enquete-votos__opcao', { hasText: 'Minecraft' })).toContainText('Ana (você)');
  await expect(votos.locator('.enquete-votos__opcao', { hasText: 'Doors' })).toContainText('ninguém');
  await votos.getByRole('button', { name: 'Fechar' }).click();

  // 4) Tirar o voto (clicar de novo na minha).
  await opcao(pb, P, 'Minecraft').click();
  await expect(cartao(pa, P)).toContainText('1 voto');
  await opcao(pb, P, 'Rocket League').click();
  await expect(cartao(pa, P)).toContainText('2 votos');

  // 5) O banco: votar pela Ana, duas opções sem "várias", opção de mentira na
  //    lista grande, e encerrar a enquete dela — tudo recusado.
  expect(await votar(beto, caminho, ana.uid!, [1])).toBe(403);
  expect(await votar(beto, caminho, beto.uid!, [0, 1])).toBe(403);
  expect(await mexer(beto, caminho, ['encerrada'], { encerrada: true })).toBe(403);
  expect(await mexer(beto, caminho, ['body'], { body: 'mudei a pergunta' })).toBe(403);

  // 6) Enquete malformada ou fora da regra: recusada na criação.
  const canal = await (async () => {
    const r = await fetch(`${FS}/${caminho}`, { headers: { authorization: 'Bearer owner' } });
    return (((await r.json()) as { fields: { channelId: { stringValue: string } } }).fields.channelId.stringValue);
  })();
  const base = { groupId: grupo, channelId: canal, authorId: beto.uid!, kind: 'enquete', sentAt: new Date().toISOString() };
  const onze = Array.from({ length: 11 }, (_, i) => `op ${i}`);
  expect(await criar(beto, 'messages', { ...base, body: 'Onze?', enquete: { opcoes: onze, multipla: false, fimMs: 0 } })).toBe(403);
  expect(await criar(beto, 'messages', { ...base, body: 'Uma só?', enquete: { opcoes: ['a'], multipla: false, fimMs: 0 } })).toBe(403);
  expect(await criar(beto, 'messages', { ...base, body: 'Já votada?', enquete: { opcoes: ['a', 'b'], multipla: false, fimMs: 0 }, votos: { [beto.uid!]: [0] } })).toBe(403);
  expect(await criar(beto, 'messages', { ...base, body: 'x'.repeat(151), enquete: { opcoes: ['a', 'b'], multipla: false, fimMs: 0 } })).toBe(403);
  expect(await criar(beto, 'messages', { ...base, kind: 'text', body: 'texto com voto', votos: { a: [0] } })).toBe(403);
  // A certa passa (prova que as de cima caíram pelo motivo certo).
  expect(await criar(beto, 'messages', { ...base, body: 'Pela REST', enquete: { opcoes: ['a', 'b'], multipla: true, fimMs: 0 } })).toBe(200);

  // 7) Prazo vencido: ninguém vota mais (a tela mostra "encerrou").
  const vencida = `enqVencida${Date.now()}`;
  await comoDono(`messages/${vencida}`, {
    ...base,
    authorId: ana.uid!,
    body: 'Já passou do prazo?',
    enquete: { opcoes: ['sim', 'não'], multipla: false, fimMs: Date.now() - 60_000 },
  });
  expect(await votar(beto, `messages/${vencida}`, beto.uid!, [0])).toBe(403);
  await expect(cartao(pb, 'Já passou do prazo?')).toContainText('Encerrada');
  await expect(opcao(pb, 'Já passou do prazo?', 'sim')).toBeDisabled();

  // 8) A Ana encerra a dela: 🏆 na que ganhou, ninguém vota mais.
  await opcao(pb, P, 'Minecraft').click();
  await expect(opcao(pa, P, 'Minecraft')).toContainText('100%');
  await expect(cartao(pb, P).getByRole('button', { name: 'Encerrar' })).toHaveCount(0);
  await cartao(pa, P).getByRole('button', { name: 'Encerrar' }).click();
  await pa.getByRole('dialog', { name: 'Encerrar enquete?' }).getByRole('button', { name: 'Encerrar' }).click();
  await expect(cartao(pb, P)).toContainText('Encerrada');
  await expect(opcao(pb, P, 'Minecraft')).toContainText('🏆');
  await expect(opcao(pb, P, 'Doors')).toBeDisabled();
  expect(await votar(beto, caminho, beto.uid!, [1])).toBe(403);

  // 9) /enquete abre a janela com a pergunta já escrita.
  await pb.locator('.composer textarea').last().fill('/enquete Pizza ou hambúrguer?');
  await pb.locator('.composer textarea').last().press('Enter');
  const janela = pb.getByRole('dialog', { name: 'Criar enquete' });
  await expect(janela.getByLabel('Pergunta')).toHaveValue('Pizza ou hambúrguer?');
  await janela.getByLabel('Opção 1', { exact: true }).fill('Pizza');
  await janela.getByLabel('Opção 2', { exact: true }).fill('pizza');
  await janela.getByRole('button', { name: 'Mandar enquete' }).click();
  await expect(janela).toContainText('Tem duas opções iguais.');
  await janela.getByLabel('Opção 2', { exact: true }).fill('Hambúrguer');
  await janela.getByRole('button', { name: 'Mandar enquete' }).click();
  await expect(cartao(pa, 'Pizza ou hambúrguer?')).toBeVisible();

  await pa.screenshot({ path: 'test-results/enquetes/pc.png' });
  // 10) Celular: o cartão cabe na tela.
  await pa.setViewportSize({ width: 390, height: 844 });
  await expect(cartao(pa, 'Pizza ou hambúrguer?')).toBeVisible();
  await pa.screenshot({ path: 'test-results/enquetes/celular.png' });
  const caixa = (await cartao(pa, 'Pizza ou hambúrguer?').boundingBox())!;
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(390);
});

test('enquete no privado: várias respostas e só quem criou encerra', async ({ browser }) => {
  test.setTimeout(180_000);
  const a = newAccount('Enq A');
  const b = newAccount('Enq B');
  contas.push(a, b);

  const pA = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  pA.setDefaultTimeout(20_000);
  await pA.goto('/');
  await signUpThroughUi(pA, a);
  await resolveTokens(a);
  const pB = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  pB.setDefaultTimeout(20_000);
  await pB.goto('/');
  await signUpThroughUi(pB, b);
  await resolveTokens(b);
  await comoDono(`friendships/${par(a.uid!, b.uid!)}`, {
    members: [a.uid!, b.uid!],
    from: a.uid!,
    to: b.uid!,
    status: 'accepted',
    createdAt: new Date().toISOString(),
  });

  const abrirPv = async (page: Page, nome: string): Promise<void> => {
    await page.getByRole('button', { name: 'Privado', exact: true }).click();
    await page.getByRole('button', { name: 'Amigos', exact: true }).click();
    await page.locator('.friends__tab[data-tab="amigos"]').click();
    await page.locator('.friends__row--clickable', { hasText: nome }).click();
    await expect(page.locator('.dm-chat__name')).toHaveText(nome, { timeout: 15_000 });
  };
  await abrirPv(pA, b.displayName);
  await abrirPv(pB, a.displayName);

  const P = 'Que dia a gente grava?';
  await criarEnqueteNaTela(pA, P, ['Sexta', 'Sábado', 'Domingo', 'Segunda'], true);
  await expect(cartao(pB, P)).toBeVisible();
  await expect(cartao(pB, P)).toContainText('Escolha uma ou mais');
  await opcao(pB, P, 'Sábado').click();
  await opcao(pB, P, 'Domingo').click();
  await expect(opcao(pA, P, 'Sábado')).toContainText('100%');
  await expect(opcao(pA, P, 'Domingo')).toContainText('100%');
  await opcao(pA, P, 'Sábado').click();
  await expect(cartao(pB, P)).toContainText('2 votos');
  const id = (await cartao(pA, P).getAttribute('data-enquete'))!;
  // B não encerra a de A; A encerra.
  await expect(cartao(pB, P).getByRole('button', { name: 'Encerrar' })).toHaveCount(0);
  expect(await mexer(b, `dmMessages/${id}`, ['encerrada'], { encerrada: true })).toBe(403);
  expect(await votar(b, `dmMessages/${id}`, a.uid!, [0])).toBe(403);
  await cartao(pA, P).getByRole('button', { name: 'Encerrar' }).click();
  await pA.getByRole('dialog', { name: 'Encerrar enquete?' }).getByRole('button', { name: 'Encerrar' }).click();
  await expect(cartao(pB, P)).toContainText('Encerrada');
  await expect(opcao(pB, P, 'Sábado')).toContainText('🏆');
  // A conversa da lista mostra a enquete.
  await expect(pB.locator('body')).toContainText(`📊 ${P}`);
});
