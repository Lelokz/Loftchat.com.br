import { expect, test } from '@playwright/test';

import { activeGroupId, createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, avisar, canaisDoGrupo, comoDono, lerComoDono, ligarCarteiroLocal, mesclarComoDono } from './carteiro-local';
import { CATALOGO_DE_JOGOS } from '../src/lib/catalogo-de-jogos';
import { deJogoDe, diaDeHoje, diariasDe, domingoDe, JOGO_POR_ID, semanaisDe } from '../src/lib/missoes';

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

// Este teste simula o Natal começando (dia 1 = 15/12) e o carteiro conta os dias pela data
// de verdade: com o Natal real no ar (15/12 a 30/12) ele não tem como passar, então pula.
test.skip(Date.now() >= Date.parse('2026-12-15T03:00:00Z') && Date.now() < Date.parse('2026-12-31T03:00:00Z'), 'o Natal de verdade está no ar');

test('0.19.5: Início, missões, Natal no Loft (caixinha, flocos, trilha, recorde conferido) e Loja do Natal', async ({ browser }) => {
  test.setTimeout(480_000);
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
  await createGroupThroughUi(page, 'Servidor do Natal');
  const grupo = await activeGroupId(page);
  const canal = (await canaisDoGrupo(grupo))[0]!;
  await page.waitForTimeout(1500);
  await comoDono(`moedas/${uid}`, { saldo: 0, ganho: 0, inicial: 1 });

  // ------------------------------------------------ abre no Início (não no grupo)
  // Abrir o Loft de novo (sessão nova): cai no Início. Só recarregar volta para onde estava.
  // 1.0: sem a última conversa guardada, abrir do zero cai no Início.
  await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('loft:ultima-conversa'); });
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
  // As missões são sorteadas por pessoa e por dia: escolhe uma que dá para fazer daqui
  // (mensagem, foto, áudio, figurinha, reação — ou jogo, mandando a sessão como o celular manda).
  const PELA_REST: Record<string, string> = { mensagens: 'text', grupo: 'text', figurinhas: 'sticker', midia: 'image', audios: 'audio', reacoes: 'reagir' };
  const minutosDeHoje = Math.floor((Date.now() - Date.parse(`${hoje}T03:00:00Z`)) / 60_000);
  const deJogo = deJogoDe(uid, hoje).filter((m) => m.semanal !== true && !m.conta.startsWith('ja_') && m.conta !== 'jogoAmigoTotal' && m.alvo <= minutosDeHoje - 1);
  // Se o sorteio de hoje desta conta não tiver nenhuma (acontece cedo, antes de dar tempo
  // de jogo), vale uma semanal que dá para fazer mandando mensagens.
  const pelaRest = (m: { conta: string; alvo: number }): boolean => PELA_REST[m.conta] !== undefined && m.alvo <= 30;
  const escolha = diariasDe(uid, hoje).find(pelaRest) ?? deJogo[0] ?? semanaisDe(uid, domingoDe(hoje)).find(pelaRest)!;
  expect(escolha, 'alguma missão de hoje que dá para fazer pelo teste').toBeDefined();
  const mandar = async (kind: string, corpo = 'oi'): Promise<string> => {
    const id = `m${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    await comoDono(`messages/${id}`, { groupId: grupo, channelId: canal.id, authorId: uid, kind, body: corpo, sentAt: new Date().toISOString() });
    let r = await avisar(token, { tipo: 'grupo', id });
    // O carteiro aceita 40 avisos por minuto por pessoa: passou, espera a janela virar.
    if (r.status === 429) {
      await new Promise((ok) => setTimeout(ok, 61_000));
      r = await avisar(token, { tipo: 'grupo', id });
    }
    expect(r.status).toBe(202);
    return id;
  };
  const tipo = PELA_REST[escolha.conta];
  if (tipo === 'reagir') {
    const ids: string[] = [];
    for (let i = 0; i < escolha.alvo; i++) ids.push(await mandar('text'));
    for (const id of ids) {
      await mesclarComoDono(`messages/${id}`, { reacoes: { [uid]: ['😂'] } });
      await fetch(`${CARTEIRO}/conquistas`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ evento: 'reagir', tipo: 'grupo', id, emoji: '😂' }) });
    }
  } else if (tipo !== undefined) {
    for (let i = 0; i < escolha.alvo; i++) await mandar(tipo);
  } else {
    // De jogo: o jogo da missão (ou um do gênero, ou qualquer um), pelo "Acesso ao uso" do celular.
    const genero = escolha.conta.startsWith('g_') ? escolha.conta.slice(2) : null;
    const jogo = escolha.jogo !== undefined ? JOGO_POR_ID.get(escolha.jogo)! : CATALOGO_DE_JOGOS.find((j) => genero === null || j.genero === genero)!;
    const fim = Date.now();
    const r = await fetch(`${CARTEIRO}/conquistas`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ evento: 'sessoes', sessoes: [{ nome: jogo.nome, inicio: fim - (escolha.alvo + 1) * 60_000, fim }] }),
    });
    expect(r.status).toBe(200);
  }
  const docDaMissao = semanaisDe(uid, domingoDe(hoje)).some((m) => m.id === escolha.id) ? `missoes/${uid}_s${domingoDe(hoje)}` : `missoes/${uid}_${hoje}`;
  await expect.poll(async () => JSON.stringify(dentro(await lerComoDono(docDaMissao), 'pego', escolha.id) ?? null), { timeout: 20_000 }).not.toBe('null');
  await expect.poll(async () => numero(await lerComoDono(`moedas/${uid}`), 'saldo')).toBeGreaterThanOrEqual(escolha.moedas);
  await page.locator('.in-nav__item[data-tela="missoes"]').click();
  await expect(page.locator(`.in-m[data-missao="${escolha.id}"]`)).toContainText('✓ Pego');
  await page.screenshot({ path: `${PASTA}/1-missao-paga.png` });

  // ------------------------------------------------ o Natal (modo de teste)
  await page.evaluate(() => localStorage.setItem('loft:evento-teste', '1'));
  await page.reload();
  await expect(page.locator('.in--missoes, .in--inicio')).toBeVisible({ timeout: 30_000 });
  await page.locator('.in-nav__item[data-tela="inicio"]').click();
  await expect(page.locator('.in-banner')).toContainText('Dia 1 de 16');
  await expect(page.locator('.in-nav__item[data-tela="eventos"]')).toContainText('NOVO');
  await page.locator('.in-nav__item[data-tela="eventos"]').click();
  // A missão sorteada pode completar OUTRA junto (ou uma insígnia ainda estar pagando), que cai
  // um instante depois: espera o saldo ficar parado antes de tirar a base.
  let base = -1;
  let parado = 0;
  while (parado < 4) {
    const agora = numero(await lerComoDono(`moedas/${uid}`), 'saldo');
    parado = agora === base ? parado + 1 : 0;
    base = agora;
    await page.waitForTimeout(1000);
  }
  const doc = `eventos/${uid}_natal2026`;

  const pegas = async (): Promise<string[]> => Object.keys(((await lerComoDono(doc))?.['pegas'] as { mapValue?: { fields?: Record<string, unknown> } } | undefined)?.mapValue?.fields ?? {});
  const flocos = async (): Promise<number> => numero(await lerComoDono(doc), 'flocos');

  // Caixinha do dia 15: 20 Loft Coins e 30 flocos, uma vez só (e paga a missão "Abra uma caixinha").
  await page.locator('.in-cx--hoje').click();
  await expect(page.getByRole('dialog', { name: /Caixinha de 15\/12/ })).toContainText('20 LOFT COINS');
  // A janela entra crescendo: um clique no meio da animação pode se perder. Clica até fechar.
  await expect(async () => {
    const legal = page.getByRole('button', { name: 'Legal!' });
    if (await legal.isVisible()) await legal.click({ timeout: 2000 });
    await expect(legal).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect.poll(async () => numero(await lerComoDono(`moedas/${uid}`), 'saldo')).toBe(base + 20);
  await expect.poll(pegas).toContain('caixas-1');
  expect(await flocos()).toBeGreaterThanOrEqual(30 + 10);
  expect((await pedir(token, { acao: 'abrir', dia: '2026-12-15' })).status).toBe(409);

  // "feliz natal" 5 vezes: as missões de 1, 3 e 5 pagam sozinhas (5 + 10 + 20 flocos).
  const antesDoFeliz = await flocos();
  for (let i = 0; i < 5; i++) await mandar('text', 'Feliz Natal, galera! 🎄');
  await expect.poll(pegas, { timeout: 20_000 }).toEqual(expect.arrayContaining(['feliz-1', 'feliz-3', 'feliz']));
  expect(await flocos()).toBeGreaterThanOrEqual(antesDoFeliz + 35);
  // Paga uma vez só: a missão some da lista (só ficam as que faltam).
  await expect(page.locator('.in-m[data-missao="feliz"]')).toHaveCount(0);

  // A trilha NÃO dá sozinha: com 50 flocos o 1º degrau fica liberado e o prêmio vem no clique.
  expect(JSON.stringify(await lerComoDono(`insignias/${uid}`) ?? {})).not.toContain('natal2026');
  const degrau0 = page.locator('.in-trilha [data-degrau="0"]');
  await expect(degrau0).toHaveClass(/is-liberado/);
  // O 2º degrau (100 flocos) só fica trancado se a missão sorteada lá em cima não deu flocos a mais.
  await expect(page.locator('.in-trilha [data-degrau="1"]')).toHaveClass((await flocos()) >= 100 ? /is-liberado/ : /is-trancado/);
  await degrau0.getByRole('button', { name: /Resgatar/ }).click();
  await expect(page.getByRole('dialog', { name: /Prêmio da trilha: Insígnia Natal I/ })).toBeVisible();
  // A janela entra crescendo: um clique no meio da animação pode se perder. Clica até fechar.
  await expect(async () => {
    const legal = page.getByRole('button', { name: 'Legal!' });
    if (await legal.isVisible()) await legal.click({ timeout: 2000 });
    await expect(legal).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${uid}`)), { timeout: 15_000 }).toContain('natal2026');
  await expect(degrau0).toHaveClass(/is-pego/);
  await expect.poll(pegas).toContain('trilha-1');
  // Duas vezes não; sem flocos, não.
  expect((await pedir(token, { acao: 'resgatar', degrau: 0 })).status).toBe(409);
  expect((await pedir(token, { acao: 'resgatar', degrau: 9 })).status).toBe(403);

  // Partida do Pega-presente: 30 pontos em 40 s valem (recorde, moedas e flocos).
  const p1 = String((await pedir(token, { acao: 'comecar', jogo: 'pega' })).corpo['partida']);
  await mesclarComoDono(doc, { partida: { id: p1, jogo: 'pega', em: Date.now() - 45_000 } });
  const r1 = await pedir(token, { acao: 'partida', jogo: 'pega', partida: p1, pontos: 30, segundos: 40 });
  expect(r1.status).toBe(200);
  expect(r1.corpo['novo']).toBe(true);
  // 30/11: bônus = 1,5 por presente depois dos 20 → 15.
  expect(r1.corpo['moedas']).toBe(15);
  expect(r1.corpo['flocos']).toBe(20);
  await expect.poll(pegas).toEqual(expect.arrayContaining(['pega-20', 'ppega-1']));
  // Só a melhor partida do dia paga: uma pior não paga nada; uma melhor paga só a diferença.
  const jogarPega = async (pontos: number): Promise<{ status: number; corpo: Record<string, unknown> }> => {
    const id = String((await pedir(token, { acao: 'comecar', jogo: 'pega' })).corpo['partida']);
    await mesclarComoDono(doc, { partida: { id, jogo: 'pega', em: Date.now() - 45_000 } });
    return pedir(token, { acao: 'partida', jogo: 'pega', partida: id, pontos, segundos: 40 });
  };
  const pior = await jogarPega(25);
  expect(pior.corpo['moedas']).toBe(0);
  expect(pior.corpo['melhorHoje']).toBe(15);
  const melhor = await jogarPega(40);
  expect(melhor.corpo['moedas']).toBe(15);
  expect(melhor.corpo['melhorHoje']).toBe(30);
  // O sem fim do Pega só depois de zerar (200).
  expect((await pedir(token, { acao: 'comecar', jogo: 'pegasemfim' })).status).toBe(403);
  // Impossível: 500 pontos em 3 segundos não valem.
  const p2 = String((await pedir(token, { acao: 'comecar', jogo: 'pega' })).corpo['partida']);
  const r2 = await pedir(token, { acao: 'partida', jogo: 'pega', partida: p2, pontos: 500, segundos: 3 });
  expect(r2.status).toBe(422);
  expect(Number((dentro(await lerComoDono(doc), 'recordes', 'pega') as { integerValue?: string } | undefined)?.integerValue)).toBe(40);
  // Sem começar no carteiro, também não vale.
  expect((await pedir(token, { acao: 'partida', jogo: 'pega', partida: 'inventada', pontos: 5, segundos: 5 })).status).toBe(409);

  // Corrida: 500 na sacola (depois de 3 minutos) zera: a missão paga 150 flocos, 500 moedas e a insígnia Piloto.
  const moedasAntes = numero(await lerComoDono(`moedas/${uid}`), 'saldo');
  const p3 = String((await pedir(token, { acao: 'comecar', jogo: 'corrida' })).corpo['partida']);
  await mesclarComoDono(doc, { partida: { id: p3, jogo: 'corrida', em: Date.now() - 180_000 } });
  const r3 = await pedir(token, { acao: 'partida', jogo: 'corrida', partida: p3, pontos: 500, segundos: 175, parcial: true });
  expect(r3.status).toBe(200);
  expect(r3.corpo['missoes']).toEqual(expect.arrayContaining(['corrida', 'corrida-50', 'corrida-400']));
  // 500 da missão de zerar + 150 da insígnia Piloto (lendária), no mínimo (a de "Junte 100 flocos" paga moedas também).
  await expect.poll(async () => numero(await lerComoDono(`moedas/${uid}`), 'saldo')).toBeGreaterThanOrEqual(moedasAntes + 500 + 150);
  // Zerou a Corrida: o sem fim dela libera.
  expect((await pedir(token, { acao: 'comecar', jogo: 'corridasemfim' })).status).toBe(200);
  await expect.poll(async () => JSON.stringify(await lerComoDono(`insignias/${uid}`))).toContain('treno2026');
  expect(await flocos()).toBeGreaterThanOrEqual(200);
  // Resgata a Árvore 2026 e as 150 Loft Coins na trilha.
  const antesDaTrilha = numero(await lerComoDono(`moedas/${uid}`), 'saldo');
  for (const i of [1, 2]) {
    const d = page.locator(`.in-trilha [data-degrau="${i}"]`);
    await expect(d).toHaveClass(/is-liberado/);
    await d.getByRole('button', { name: /Resgatar/ }).click();
    await expect(page.getByRole('dialog', { name: /Prêmio da trilha/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: /Prêmio da trilha/ })).toHaveCount(0);
    await expect(d).toHaveClass(/is-pego/);
  }
  await expect.poll(async () => JSON.stringify(await lerComoDono(`cosmeticos/${uid}`))).toContain('ad-arvore-2026');
  await expect.poll(async () => numero(await lerComoDono(`moedas/${uid}`), 'saldo')).toBeGreaterThanOrEqual(antesDaTrilha + 150);
  await expect(page.locator('.in-trilha .is-pego')).toHaveCount(3);
  await page.screenshot({ path: `${PASTA}/2-natal.png` });

  // O placar do jogo mostra o meu recorde.
  await expect(page.locator('.in-jogo[data-jogo="pega"] .in-rank')).toContainText('40');

  // Rumo à Vila: o modo sem fim só depois de chegar na Vila.
  expect((await pedir(token, { acao: 'comecar', jogo: 'semfim' })).status).toBe(403);
  // 5.000 m em 60 s é impossível (o teto é 26 m/s).
  const p4 = String((await pedir(token, { acao: 'comecar', jogo: 'salto' })).corpo['partida']);
  expect((await pedir(token, { acao: 'partida', jogo: 'salto', partida: p4, pontos: 5000, segundos: 60, presentes: 100 })).status).toBe(422);
  // Chegou na Vila (5.000 m em 4 min 15 s) com 300 presentes: recorde, missões do jogo pagas.
  const p5 = String((await pedir(token, { acao: 'comecar', jogo: 'salto' })).corpo['partida']);
  await mesclarComoDono(doc, { partida: { id: p5, jogo: 'salto', em: Date.now() - 260_000 } });
  // O bônus que o jogo manda (pelos gorros) não passa do máximo: 300 presentes + 4.000 m / 30 = 433.
  const r5 = await pedir(token, { acao: 'partida', jogo: 'salto', partida: p5, pontos: 5000, segundos: 255, presentes: 300, bonus: 99_999 });
  expect(r5.status).toBe(200);
  expect(r5.corpo['bonus']).toBe(433);
  expect(r5.corpo['novo']).toBe(true);
  expect(r5.corpo['missoes']).toEqual(expect.arrayContaining(['salto-500', 'salto-5000', 'psalto-1', 'tsalto-250']));
  // Empatou nos metros: vale quem pegou mais presentes.
  const vila = async (presentes: number): Promise<boolean> => {
    const id = String((await pedir(token, { acao: 'comecar', jogo: 'salto' })).corpo['partida']);
    await mesclarComoDono(doc, { partida: { id, jogo: 'salto', em: Date.now() - 260_000 } });
    return (await pedir(token, { acao: 'partida', jogo: 'salto', partida: id, pontos: 5000, segundos: 255, presentes })).corpo['novo'] === true;
  };
  expect(await vila(280)).toBe(false);
  expect(await vila(320)).toBe(true);
  expect(Number((dentro(await lerComoDono(doc), 'recordesP', 'salto') as { integerValue?: string } | undefined)?.integerValue)).toBe(320);
  // Agora o sem fim abre.
  expect((await pedir(token, { acao: 'comecar', jogo: 'semfim' })).status).toBe(200);
  await expect(page.locator('.in-jogo[data-jogo="salto"] .in-rank')).toContainText('5.000 m');

  // ------------------------------------------------ a Loja do Natal
  await comoDono(`moedas/${uid}`, { saldo: 500, ganho: 500, inicial: 1 });
  await page.locator('.in-nav__item[data-tela="loja"]').click();
  // Patch 9: o Natal fica no topo da Loja (a lista de flocos abre no "Ver todos").
  if (await page.locator('.lj-it[data-item="ad-gorro-2026"]').count() === 0) await page.locator('.lj-mais').first().click();
  await page.locator('.lj-it[data-item="ad-gorro-2026"]').click();
  await page.locator('.in-previa').getByRole('button', { name: /Comprar/ }).click();
  await page.getByRole('dialog', { name: 'Comprar Gorro de Noel' }).getByRole('button', { name: /Comprar/ }).click();
  // 0.20: paga com flocos (60); as Loft Coins e o total da trilha não mudam.
  await expect.poll(async () => numero(await lerComoDono(doc), 'gastos')).toBe(60);
  await expect(page.locator('.in--loja .in-saldo')).toContainText('500 Loft Coins');
  await expect.poll(async () => JSON.stringify(await lerComoDono(`cosmeticos/${uid}`))).toContain('ad-gorro-2026');
  // O de evento não se compra.
  const r4 = await fetch(`${CARTEIRO}/loja`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'comprar', item: 'aro-bengala-2026' }) });
  expect(r4.status).toBe(403);
  await page.screenshot({ path: `${PASTA}/3-loja-natal.png` });
  await ctx.close();
});
