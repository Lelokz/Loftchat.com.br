import { expect, test } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, avisar, canaisDoGrupo, comoDono, lerComoDono, ligarCarteiroLocal, mesclarComoDono } from './carteiro-local';
import { diaDeHoje, diariasDe } from '../src/lib/missoes';

/**
 * 0.19.5 — INÍCIO, LOJA, MISSÕES E O NATAL NO LOFT REFEITO.
 *   - o Loft abre no Início (não no primeiro grupo), com o menu do Privado;
 *   - uma missão do dia completa paga sozinha (Loft Coins);
 *   - "me avise quando começar" (antes do evento) e o aviso no primeiro dia;
 *   - no evento (EVENTO_TESTE / `loft:evento-teste`): a caixinha dá moedas e
 *     flocos; a missão "feliz natal" paga flocos; os flocos liberam a trilha
 *     (a insígnia Natal I); a partida guarda o recorde e dá moedas e flocos;
 *     pontuação impossível para o tempo NÃO vale; 500 na Corrida paga a
 *     missão (flocos, moedas e a insígnia Piloto de Trenó);
 *   - a Loja do Natal vende o Gorro.
 */

const PASTA = 'test-results/natal-0195';
const contas: TestAccount[] = [];
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'natal 0.19.5 — limpeza');
});

type Doc = Record<string, Record<string, unknown>> | null;
const numero = (doc: Doc, campo: string): number => Number((doc?.[campo] as { integerValue?: string } | undefined)?.integerValue ?? 0);
const dentro = (doc: Doc, mapa: string, campo: string): Record<string, unknown> | undefined =>
  ((doc?.[mapa] as { mapValue?: { fields?: Record<string, Record<string, unknown>> } } | undefined)?.mapValue?.fields ?? {})[campo];

async function pedir(token: string, corpo: Record<string, unknown>): Promise<{ status: number; corpo: Record<string, unknown> }> {
  const r = await fetch(`${CARTEIRO}/eventos`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

test('0.19.5: Início, missões, Natal no Loft (caixinha, flocos, trilha, recorde conferido) e Loja do Natal', async ({ browser }) => {
  test.setTimeout(360_000);
  const ana = newAccount('Ana');
  ana.displayName = 'Ana';
  contas.push(ana);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, ana);
  await resolveTokens(ana);
  const uid = ana.uid!;
  const token = ana.idToken!;
  // Conta nova: o Início com o convite de começar.
  await expect(page.locator('.in--inicio .in-boas-vindas')).toBeVisible();
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${uid}`)), { timeout: 30_000 }).toContain('pioneiro');
  await createGroupThroughUi(page, 'Grupo do Natal');
  const grupo = await activeGroupId(page);
  const canal = (await canaisDoGrupo(grupo))[0]!;
  await page.waitForTimeout(1500);
  await comoDono(`moedas/${uid}`, { saldo: 0, ganho: 0, inicial: 1 });

  // ------------------------------------------------ abre no Início (não no grupo)
  // Abrir o Loft de novo (sessão nova): cai no Início. Só recarregar volta para onde estava.
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.locator('.in--inicio')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.channels__group-name')).toHaveCount(0);
  await expect(page.locator('.in-nav__item.is-on')).toHaveAttribute('data-tela', 'inicio');
  for (const t of ['loja', 'missoes', 'eventos', 'amigos', 'inicio']) {
    await page.locator(`.in-nav__item[data-tela="${t}"]`).click();
    await expect(page.locator('.in-nav__item.is-on')).toHaveAttribute('data-tela', t);
  }

  // ------------------------------------------------ "me avise quando começar"
  await page.getByRole('button', { name: 'Me avise quando começar' }).click();
  await expect(page.getByRole('button', { name: '✓ Vou te avisar' })).toBeVisible();
  await expect.poll(async () => JSON.stringify(await lerComoDono(`lembretes/natal2026_${uid}`))).toContain('booleanValue":true');
  const cron = await fetch(`${CARTEIRO}/teste/cron?hora=-2`, { method: 'POST' });
  expect(((await cron.json()) as { avisos: number }).avisos).toBeGreaterThanOrEqual(1);

  // ------------------------------------------------ uma missão do dia paga sozinha
  const hoje = diaDeHoje();
  const doDia = diariasDe(uid, hoje);
  const escolha = doDia.find((m) => ['d-foto', 'd-audio', 'd-figurinhas', 'd-grupo', 'd-reagir'].includes(m.id))!;
  expect(escolha, 'alguma das diárias que dá para fazer pela REST').toBeDefined();
  const mandar = async (kind: string, corpo = 'oi'): Promise<string> => {
    const id = `m${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    await comoDono(`messages/${id}`, { groupId: grupo, channelId: canal.id, authorId: uid, kind, body: corpo, sentAt: new Date().toISOString() });
    expect((await avisar(token, { tipo: 'grupo', id })).status).toBe(202);
    return id;
  };
  if (escolha.id === 'd-reagir') {
    const ids: string[] = [];
    for (let i = 0; i < 10; i++) ids.push(await mandar('text'));
    for (const id of ids) {
      await mesclarComoDono(`messages/${id}`, { reacoes: { [uid]: ['😂'] } });
      await fetch(`${CARTEIRO}/conquistas`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ evento: 'reagir', tipo: 'grupo', id, emoji: '😂' }) });
    }
  } else {
    const kind = escolha.id === 'd-foto' ? 'image' : escolha.id === 'd-audio' ? 'audio' : escolha.id === 'd-figurinhas' ? 'sticker' : 'text';
    for (let i = 0; i < escolha.alvo; i++) await mandar(kind);
  }
  await expect.poll(async () => JSON.stringify(dentro(await lerComoDono(`missoes/${uid}_${hoje}`), 'pego', escolha.id) ?? null), { timeout: 20_000 }).not.toBe('null');
  await expect.poll(async () => numero(await lerComoDono(`moedas/${uid}`), 'saldo')).toBeGreaterThanOrEqual(escolha.moedas);
  await page.locator('.in-nav__item[data-tela="missoes"]').click();
  await expect(page.locator(`.in-m[data-missao="${escolha.id}"]`)).toContainText('✓ Pego');
  await page.screenshot({ path: `${PASTA}/1-missao-paga.png` });

  // ------------------------------------------------ o Natal (modo de teste)
  await page.evaluate(() => localStorage.setItem('loft:evento-teste', '1'));
  await page.reload();
  await expect(page.locator('.in--missoes, .in--inicio')).toBeVisible({ timeout: 30_000 });
  await page.locator('.in-nav__item[data-tela="inicio"]').click();
  await expect(page.locator('.in-banner')).toContainText('Dia 1 de 17');
  await expect(page.locator('.in-nav__item[data-tela="eventos"]')).toContainText('NOVO');
  await page.locator('.in-nav__item[data-tela="eventos"]').click();
  const base = numero(await lerComoDono(`moedas/${uid}`), 'saldo');
  const doc = `eventos/${uid}_natal2026`;

  // Caixinha do dia 15: 20 Loft Coins e 30 flocos, uma vez só.
  await page.locator('.in-cx--hoje').click();
  await expect(page.getByRole('dialog', { name: /Caixinha de 15\/12/ })).toContainText('20 LOFT COINS');
  await page.getByRole('button', { name: 'Legal!' }).click();
  await expect.poll(async () => numero(await lerComoDono(`moedas/${uid}`), 'saldo')).toBe(base + 20);
  await expect.poll(async () => numero(await lerComoDono(doc), 'flocos')).toBe(30);
  expect((await pedir(token, { acao: 'abrir', dia: '2026-12-15' })).status).toBe(409);

  // "feliz natal" 5 vezes: a missão paga 40 flocos sozinha → 70 → a trilha dá a Insígnia Natal I (50).
  for (let i = 0; i < 5; i++) await mandar('text', 'Feliz Natal, galera! 🎄');
  await expect.poll(async () => numero(await lerComoDono(doc), 'flocos'), { timeout: 20_000 }).toBe(70);
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${uid}`)), { timeout: 15_000 }).toContain('natal2026');
  await expect(page.locator('.in-m[data-missao="feliz"]')).toContainText('✓ Pego');
  await expect(page.locator('.in-trilha .in-no').first()).toHaveClass(/is-ok/);

  // Partida do Pega-presente: 30 pontos em 40 s valem (recorde, moedas e flocos).
  const p1 = String((await pedir(token, { acao: 'comecar', jogo: 'pega' })).corpo['partida']);
  await mesclarComoDono(doc, { partida: { id: p1, jogo: 'pega', em: Date.now() - 45_000 } });
  const r1 = await pedir(token, { acao: 'partida', jogo: 'pega', partida: p1, pontos: 30, segundos: 40 });
  expect(r1.status).toBe(200);
  expect(r1.corpo['novo']).toBe(true);
  expect(r1.corpo['moedas']).toBe(7);
  expect(r1.corpo['flocos']).toBe(20);
  // Impossível: 500 pontos em 3 segundos não valem.
  const p2 = String((await pedir(token, { acao: 'comecar', jogo: 'pega' })).corpo['partida']);
  const r2 = await pedir(token, { acao: 'partida', jogo: 'pega', partida: p2, pontos: 500, segundos: 3 });
  expect(r2.status).toBe(422);
  expect(Number((dentro(await lerComoDono(doc), 'recordes', 'pega') as { integerValue?: string } | undefined)?.integerValue)).toBe(30);
  // Sem começar no carteiro, também não vale.
  expect((await pedir(token, { acao: 'partida', jogo: 'pega', partida: 'inventada', pontos: 5, segundos: 5 })).status).toBe(409);

  // Corrida: 500 na sacola (depois de 3 minutos) paga a missão — 150 flocos, 60 moedas e a insígnia.
  const moedasAntes = numero(await lerComoDono(`moedas/${uid}`), 'saldo');
  const p3 = String((await pedir(token, { acao: 'comecar', jogo: 'corrida' })).corpo['partida']);
  await mesclarComoDono(doc, { partida: { id: p3, jogo: 'corrida', em: Date.now() - 180_000 } });
  const r3 = await pedir(token, { acao: 'partida', jogo: 'corrida', partida: p3, pontos: 500, segundos: 175, parcial: true });
  expect(r3.status).toBe(200);
  expect(r3.corpo['missoes']).toEqual(['corrida']);
  await expect.poll(async () => numero(await lerComoDono(doc), 'flocos')).toBe(70 + 20 + 150);
  // 60 da missão + 150 da insígnia Piloto (lendária) + 150 do degrau "150 Loft Coins" da trilha.
  await expect.poll(async () => numero(await lerComoDono(`moedas/${uid}`), 'saldo')).toBe(moedasAntes + 60 + 150 + 150);
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${uid}`))).toContain('treno2026');
  // A trilha: 240 flocos → até o degrau de 200 (Árvore 2026 e 150 Loft Coins).
  await expect.poll(async () => JSON.stringify(await lerComoDono(`cosmeticos/${uid}`))).toContain('ad-arvore-2026');
  await expect(page.locator('.in-trilha .in-no.is-ok')).toHaveCount(3);
  await page.screenshot({ path: `${PASTA}/2-natal.png` });

  // O placar do jogo mostra o meu recorde.
  await expect(page.locator('.in-jogo[data-jogo="pega"] .in-rank')).toContainText('30');

  // ------------------------------------------------ a Loja do Natal
  await comoDono(`moedas/${uid}`, { saldo: 500, ganho: 500, inicial: 1 });
  await page.locator('.in-nav__item[data-tela="loja"]').click();
  await page.getByRole('tab', { name: /Natal 2026/ }).click();
  await page.locator('.in-it[data-item="ad-gorro-2026"]').click();
  await page.getByRole('dialog', { name: 'Comprar Gorro de Noel' }).getByRole('button', { name: /Comprar/ }).click();
  await expect(page.locator('.in--loja .in-saldo')).toContainText('350 Loft Coins');
  await expect.poll(async () => JSON.stringify(await lerComoDono(`cosmeticos/${uid}`))).toContain('ad-gorro-2026');
  // O de evento não se compra.
  const r4 = await fetch(`${CARTEIRO}/loja`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'comprar', item: 'aro-bengala-2026' }) });
  expect(r4.status).toBe(403);
  await page.screenshot({ path: `${PASTA}/3-loja-natal.png` });
  await ctx.close();
});
