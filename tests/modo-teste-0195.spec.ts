import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createGroupThroughUi, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, comoDono, lerComoDono, ligarCarteiroLocal, mesclarComoDono } from './carteiro-local';

/*
 * 0.19.5 O MODO DE TESTE DO CRIADOR e o LANÇAMENTO DO EVENTO.
 *
 * No modo de teste: moedas ∞, o evento no dia escolhido, caixinha, jogo,
 * missões, Loja (comprar, pegar o do evento, usar) — e NADA chega no banco.
 * Sair volta tudo como estava. O evento só começa quando o criador lança.
 */

const contas: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'modo de teste — limpeza');
});

/** Todos os .ts de src/ (a trava só vale se ninguém grava por fora dela). */
function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((n) => {
    const c = join(pasta, n);
    return statSync(c).isDirectory() ? arquivos(c) : c.endsWith('.ts') ? [c] : [];
  });
}

test('ninguém grava no banco nem chama o carteiro por fora das travas', () => {
  const raiz = join(import.meta.dirname, '..', 'src');
  const furos: string[] = [];
  for (const arq of arquivos(raiz)) {
    if (arq.endsWith('lib/escrita.ts')) continue;
    const s = readFileSync(arq, 'utf8');
    for (const m of s.matchAll(/import \{([^}]*)\} from ['"]firebase\/firestore['"]/g)) {
      if (/\b(setDoc|addDoc|updateDoc|deleteDoc|writeBatch|runTransaction)\b/.test(m[1]!)) furos.push(`${arq}: grava sem passar por lib/escrita.ts`);
    }
    if (/\bfetch\(`\$\{CARTEIRO\}/.test(s)) furos.push(`${arq}: chama o carteiro sem pedirAoCarteiro`);
  }
  expect(furos).toEqual([]);
});

test('modo de teste: moedas ∞, Natal no dia escolhido, jogo, Loja e missões — e nada salvo', async ({ browser }) => {
  test.setTimeout(240_000);
  const leo = newAccount('Lelokz');
  leo.displayName = 'Lelokz';
  contas.push(leo);
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 950 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  const erros: string[] = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.goto('/');
  await signUpThroughUi(page, leo);
  await resolveTokens(leo);
  const uid = leo.uid!;
  await createGroupThroughUi(page, 'Servidor do teste');
  await comoDono(`moedas/${uid}`, { saldo: 300, ganho: 300, inicial: true });
  // Vira o criador (o @ que o emulador e o carteiro de teste reconhecem).
  await mesclarComoDono(`users/${uid}`, { username: 'criadorteste' });
  // 1.0: sem a última conversa guardada, abrir do zero cai no Início.
  await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('loft:ultima-conversa'); });
  await page.reload();
  await expect(page.locator('.in--inicio')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.in-nav__item[data-tela="loja"] .in-nav__moedas')).toContainText('300');

  // ---------------------------------------- Configurações → Criador → Entrar
  await page.getByRole('button', { name: 'Configurações' }).first().click();
  await page.locator('dialog.settings .settings__nav-item', { hasText: 'Criador' }).click();
  await page.locator('.cri-aba', { hasText: 'Eventos e testes' }).click();
  const cartaoEvento = page.locator('[data-ferramenta="evento"]');
  // Antes de 15/12 diz quando começa; depois, que está no ar (o teste roda em qualquer dia).
  await expect(cartaoEvento).toContainText(/começa em 15\/12|no ar|acabou/);
  await page.locator('[data-ferramenta="modo-teste"]').getByRole('button', { name: 'Entrar no modo de teste' }).click();
  await expect(page.locator('dialog.settings[open]')).toHaveCount(0);
  await expect(page.locator('.mt-faixa')).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/modo-teste/);
  const painel = page.locator('.mt-painel');
  await expect(painel).toBeVisible();
  await expect(page.locator('.in-nav__item[data-tela="loja"] .in-nav__moedas')).toContainText('∞');

  // ---------------------------------------- o Natal no dia 15 (hoje é antes da data, de verdade)
  await painel.locator('.mt-dias .mt-op[data-op="antes"]').click();
  await expect(page.locator('.in-cont')).toBeVisible();
  await painel.locator('.mt-dias .mt-op[data-op="2026-12-15"]').click();
  await expect(page.locator('.in-banner--durante')).toContainText('Dia 1 de 16');
  await page.locator('.in-nav__item[data-tela="eventos"]').click();
  await page.locator('.in-cx--hoje').click();
  await expect(page.locator('.in-modal')).toContainText('Caixinha');
  await page.keyboard.press('Escape');
  // 30 da caixinha + 10 da missão "Abra uma caixinha" (paga sozinha).
  await expect(painel.locator('.mt-flocos')).toContainText('40');
  // A caixinha do dia 16 ainda não chegou; no dia 16, chega.
  await painel.locator('.mt-dias .mt-op[data-op="2026-12-16"]').click();
  await expect(page.locator('.in-cx--hoje')).toBeVisible();
  // +50 flocos: libera a Insígnia Natal I na trilha — ela só vem no clique em Resgatar (o aviso aparece, só no teste).
  await painel.getByRole('button', { name: '+50', exact: true }).click();
  await expect(painel.locator('.mt-flocos')).toContainText('90');
  await expect(page.locator('.ins-aviso')).toHaveCount(0);
  await painel.locator('.mt-painel__x').click();
  const degrau0 = page.locator('.in-trilha [data-degrau="0"]');
  await expect(degrau0).toHaveClass(/is-liberado/);
  await degrau0.getByRole('button', { name: /Resgatar/ }).click();
  await page.getByRole('dialog', { name: /Prêmio da trilha: Insígnia Natal I/ }).getByRole('button', { name: 'Legal!' }).click();
  await expect(degrau0).toHaveClass(/is-pego/);
  await expect(page.locator('.ins-aviso').first()).toBeVisible({ timeout: 10_000 });
  await page.locator('.mt-faixa').getByRole('button', { name: 'Painel de teste' }).click();
  // A missão "Resgate um prêmio da trilha" só libera no dia 17: nada ainda.
  await expect(painel.locator('.mt-flocos')).toContainText('90');
  await painel.locator('.mt-dias .mt-op[data-op="2026-12-17"]').click();
  // No dia 17 ela libera e paga sozinha (+10).
  await expect(painel.locator('.mt-flocos')).toContainText('100');

  // ---------------------------------------- uma partida do Pega-presente
  await painel.locator('.mt-painel__x').click();
  await page.locator('[data-jogo="pega"] .in-btn').click();
  await page.waitForTimeout(4500);
  await page.evaluate(() => {
    (window as unknown as { __loftJogo: { pegos: number } }).__loftJogo.pegos = 18;
  });
  await expect(page.locator('.in-fim')).toBeVisible({ timeout: 60_000 });
  // 18 pegos (pode pegar mais um antes de cair).
  expect(Number(await page.locator('.in-fim__num').textContent())).toBeGreaterThanOrEqual(18);
  await page.keyboard.press('Escape');

  // ---------------------------------------- uma partida do Rumo à Vila
  type Salto = { noChao: boolean; vidas: number };
  await page.locator('[data-jogo="salto"] .in-btn').click();
  await expect(page.locator('.in-jogar--salto .in-lado h2')).toContainText('RUMO À VILA');
  // Sem chegar na Vila, nada de modo sem fim.
  await expect(page.locator('.in-trocar-modo')).toHaveCount(0);
  await page.waitForTimeout(800);
  // Espaço pula (segurando, sobe mais).
  await page.keyboard.down('Space');
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => (window as unknown as { __loftJogo: Salto }).__loftJogo.noChao)).toBe(false);
  await page.keyboard.up('Space');
  // Último gorro: bate no primeiro carvão e acaba.
  await page.evaluate(() => {
    (window as unknown as { __loftJogo: Salto }).__loftJogo.vidas = 1;
  });
  await expect(page.locator('.in-fim')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.in-fim__num')).toContainText(' m');
  await expect(page.locator('.in-fim__ganhos')).toContainText('+');
  await page.keyboard.press('Escape');
  // Chegou na Vila (pelo painel): o modo sem fim abre.
  await page.evaluate(async () => {
    const t = await import('/src/lib/modo-teste-dados.ts');
    const ev = await import('/src/lib/eventos.ts');
    t.completarMissaoDoEventoNoTeste(ev.NATAL_2026, 'salto-5000');
  });
  await page.locator('[data-jogo="salto"] .in-btn').click();
  await page.locator('.in-lado .in-trocar-modo').click();
  await expect(page.locator('.in-jogar--salto .in-lado h2')).toContainText('SEM FIM');
  await page.keyboard.press('Escape');
  await expect(page.locator('.in-jogar')).toHaveCount(0);

  // ---------------------------------------- Loja: comprar, pegar o do evento, usar
  await page.locator('.in-nav__item[data-tela="loja"]').click();
  // 1.0: prateleiras; "Ver todos" abre as molduras inteiras.
  await page.locator('[data-prateleira="moldura"] .lj-sec__acao').click();
  await page.locator('.lj-it[data-item="aro-neon"]').click();
  // 12/12/2026: a prévia abre primeiro (Comprar nela) e depois a janela de compra.
  await page.locator('.in-previa').getByRole('button', { name: /Comprar/ }).click();
  await page.getByRole('dialog', { name: 'Comprar Neon roxo' }).getByRole('button', { name: /Comprar/ }).click();
  // Já é seu = sai da Loja (fica em Meus itens).
  await expect(page.locator('.lj-it[data-item="aro-neon"]')).toHaveCount(0);
  await page.locator('.lj-voltar').click();
  await page.locator('.lj-it[data-item="ad-arvore-2026"]').click();
  await page.getByRole('button', { name: 'Experimentar no teste' }).click();
  await expect(page.locator('.lj-it[data-item="ad-arvore-2026"]')).toHaveCount(0);

  // ---------------------------------------- missões pelo painel
  await page.locator('.mt-faixa').getByRole('button', { name: 'Painel de teste' }).click();
  await painel.getByRole('button', { name: 'Completar todas' }).click();
  await expect(painel.locator('.mt-sec').nth(2)).toContainText(/(\d+) de \1 feitas/);
  await page.locator('.in-nav__item[data-tela="missoes"]').click();
  await expect(page.locator('.in-m').first()).toContainText('✓ Pego');

  // ---------------------------------------- conversa: só ler; chamada: não
  await page.locator('.group-bar__button[data-group-id]').first().click();
  await expect(page.locator('.mt-sem-mandar').first()).toBeVisible();
  await expect(page.locator('.composer__input')).toBeHidden();

  // ---------------------------------------- a trava de gravação, direto
  const recusa = await page.evaluate(async (meu) => {
    const { updateDoc } = await import('/src/lib/escrita.ts');
    try {
      // A trava olha o caminho antes de tudo (no teste nem chega ao Firestore).
      await (updateDoc as unknown as (ref: { path: string }, d: unknown) => Promise<void>)({ path: `users/${meu}` }, { bio: 'gravou no teste' });
      return 'gravou';
    } catch (e) {
      return (e as Error).message;
    }
  }, uid);
  expect(recusa).toBe('No modo de teste nada é salvo.');

  // ---------------------------------------- NADA chegou no banco
  expect(await lerComoDono(`eventos/${uid}_natal2026`)).toBeNull();
  expect(await lerComoDono(`missoes/${uid}_${new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)}`)).toBeNull();
  const cos = await lerComoDono(`cosmeticos/${uid}`);
  expect(JSON.stringify(cos ?? {})).not.toContain('ad-arvore-2026');
  const moedas = await lerComoDono(`moedas/${uid}`);
  expect(JSON.stringify(moedas)).toContain('"integerValue":"300"');
  const eu = await lerComoDono(`users/${uid}`);
  expect(JSON.stringify(eu)).not.toContain('gravou no teste');
  expect(JSON.stringify(eu)).not.toContain('"visual"');

  // ---------------------------------------- resetar e sair
  await page.locator('.group-bar__home').click();
  await painel.getByRole('button', { name: 'Começar de novo' }).click();
  await painel.getByRole('button', { name: 'Zerar tudo' }).click();
  await expect(painel.locator('.mt-flocos')).toContainText('0');
  await page.locator('.mt-faixa').getByRole('button', { name: 'Sair do modo de teste' }).click();
  await expect(page.locator('.mt-faixa')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('body')).not.toHaveClass(/modo-teste/);
  // De volta ao de verdade: o saldo do banco (a conta pode ter ganhado insígnia de verdade fora do teste).
  await expect
    .poll(async () => {
      const real = String((await lerComoDono(`moedas/${uid}`))?.['saldo']?.['integerValue'] ?? '');
      return (await page.locator('.in-nav__item[data-tela="loja"] .in-nav__moedas').textContent())?.replace(/\D/g, '') === real;
    }, { timeout: 20_000 })
    .toBe(true);
  expect(erros).toEqual([]);
  await ctx.close();
});

test('evento: começa sozinho na data; só o criador adianta, e dá para tirar do ar', async ({ browser }) => {
  test.setTimeout(150_000);
  test.skip(new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10) > '2026-12-30', 'O Natal de 2026 já acabou.');
  const leo = newAccount('Lelokz');
  const outro = newAccount('Outro');
  contas.push(leo, outro);
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 950 } });
  const page = await ctx.newPage();
  await page.goto('/');
  await signUpThroughUi(page, leo);
  await resolveTokens(leo);
  await mesclarComoDono(`users/${leo.uid}`, { username: 'criadorteste' });
  await page.reload();
  await page.getByRole('button', { name: 'Configurações' }).first().click();
  await page.locator('dialog.settings .settings__nav-item', { hasText: 'Criador' }).click();
  await page.locator('.cri-aba', { hasText: 'Eventos e testes' }).click();
  const cartao = page.locator('[data-ferramenta="evento"]');
  await expect(cartao).toBeVisible({ timeout: 20_000 });
  // Nas datas o evento já liga sozinho (sem "Começar agora"); antes delas, o criador adianta.
  if (!(await cartao.getByRole('button', { name: 'Tirar do ar' }).isVisible())) {
    await cartao.getByRole('button', { name: /Começar agora|Voltar pro ar/ }).click();
    await expect(cartao).toContainText('para todo mundo?');
    await cartao.getByRole('button', { name: 'Começar', exact: true }).click();
    await expect(cartao).toContainText('no ar', { timeout: 20_000 });
    await expect.poll(async () => JSON.stringify(await lerComoDono('config/eventos'))).toMatch(/natal2026.*lancadoEm.*stringValue":"20/);
  }
  await cartao.getByRole('button', { name: 'Tirar do ar' }).click();
  await cartao.getByRole('button', { name: 'Tirar do ar' }).last().click();
  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  if (hoje >= '2026-12-15') {
    // 1.0 (Léo, 30/12): tirado no meio das datas = acabou de vez. Some o cartão e some o Natal do Início.
    await expect(cartao).toHaveCount(0, { timeout: 20_000 });
    await page.keyboard.press('Escape');
    await page.locator('.in-nav__item[data-tela="inicio"]').first().click();
    await expect(page.getByText(/natal no loft|começa em 15\/12|começa em breve/i)).toHaveCount(0);
  } else {
    // Antes das datas, tirar só desfaz o adiantamento: volta a esperar o dia.
    await expect(cartao).toContainText('começa em', { timeout: 20_000 });
  }

  // Quem não é o criador não lança.
  await page.context().close();
  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await p2.goto('/');
  await signUpThroughUi(p2, outro);
  await resolveTokens(outro);
  const r = await fetch(`${CARTEIRO}/eventos`, {
    method: 'POST',
    headers: { authorization: `Bearer ${outro.idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ acao: 'lancar', evento: 'natal2026' }),
  });
  expect(r.status).toBe(403);
  await ctx2.close();
});
