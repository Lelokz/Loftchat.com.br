import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { limparTudo, newAccount, putDocViaRest, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { comoDono, lerComoDono, ligarCarteiroLocal, mesclarComoDono } from './carteiro-local';

/*
 * 1.0 OS PODERES DO CRIADOR, de verdade: moedas, cosméticos, insígnias,
 * missões, presente no privado (o Lucas abre), denúncia (o Lucas denuncia,
 * o criador apaga), banimento (a tela de conta banida) e o aviso para todo mundo.
 */

const contas: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'poderes 1.0');
});

const inteiro = (doc: Record<string, Record<string, unknown>> | null, campo: string): number => Number(doc?.[campo]?.['integerValue'] ?? 0);

async function abrirPoderes(p: Page): Promise<void> {
  await p.getByRole('button', { name: 'Configurações' }).first().click();
  await p.locator('dialog.settings .settings__nav-item', { hasText: 'Criador' }).click();
  await p.locator('.cri-aba', { hasText: 'Poderes' }).click();
  await expect(p.locator('.pd [data-poder="moedas"]')).toBeVisible({ timeout: 30_000 });
}

test('poderes do criador: valem de verdade, e os outros veem', async ({ browser }) => {
  test.setTimeout(300_000);
  desligar = await ligarCarteiroLocal();
  const leo = newAccount('Lelokz');
  leo.displayName = 'Lelokz';
  const lucas = newAccount('Lucas');
  lucas.displayName = 'Lucas';
  contas.push(leo, lucas);
  const pagina = async (a: TestAccount): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
    const p = await ctx.newPage();
    p.setDefaultTimeout(20_000);
    await p.goto('/');
    await signUpThroughUi(p, a);
    await resolveTokens(a);
    return p;
  };
  const pl = await pagina(leo);
  const pu = await pagina(lucas);
  const erros: string[] = [];
  pl.on('pageerror', (e) => erros.push(String(e)));
  pu.on('pageerror', (e) => erros.push(String(e)));
  const [x, y] = [leo.uid!, lucas.uid!].sort() as [string, string];
  await comoDono(`friendships/${x}_${y}`, { members: [leo.uid!, lucas.uid!], from: leo.uid!, to: lucas.uid!, status: 'accepted' });
  await comoDono('usernames/criadorteste', { uid: leo.uid! });
  await mesclarComoDono(`users/${leo.uid}`, { username: 'criadorteste' });
  await comoDono('usernames/lucasteste', { uid: lucas.uid! });
  await mesclarComoDono(`users/${lucas.uid}`, { username: 'lucasteste' });
  await comoDono(`moedas/${leo.uid}`, { saldo: 100, ganho: 100, inicial: true });
  await comoDono(`moedas/${lucas.uid}`, { saldo: 50, ganho: 50, inicial: true });
  await pl.reload();
  await pu.reload();

  // ------------------------------------------------ para você
  await abrirPoderes(pl);
  // (Insígnias ganhas no caminho também dão moedas: confere a diferença.)
  const antes = inteiro(await lerComoDono(`moedas/${leo.uid}`), 'saldo');
  await pl.locator('[data-poder="moedas"]').getByRole('button', { name: '+1.000' }).click();
  await expect.poll(async () => inteiro(await lerComoDono(`moedas/${leo.uid}`), 'saldo') - antes, { timeout: 20_000 }).toBeGreaterThanOrEqual(1000);
  await expect(pl.locator('[data-poder="moedas"] .pd-saldo b')).toHaveText(/^1\.\d{3}$/);

  await pl.locator('[data-poder="cosmeticos"]').getByRole('button', { name: 'Liberar todos' }).click();
  await expect(pl.locator('[data-poder="cosmeticos"]').getByRole('button', { name: 'Você já tem todos' })).toBeDisabled({ timeout: 20_000 });

  await pl.locator('[data-poder="insignias"]').getByRole('button', { name: 'Ganhar todas' }).click();
  await expect(pl.locator('[data-poder="insignias"]').getByRole('button', { name: 'Ganhar todas' })).toBeDisabled({ timeout: 20_000 });

  await pl.locator('[data-missoes="hoje"]').getByRole('button', { name: 'Completar' }).click();
  await expect(pl.locator('[data-missoes="hoje"]')).toContainText('todas feitas', { timeout: 20_000 });
  expect(inteiro(await lerComoDono(`moedas/${leo.uid}`), 'saldo')).toBeGreaterThan(antes + 1000);

  // ------------------------------------------------ presente (o Lucas abre)
  const presente = pl.locator('[data-poder="presente"]');
  await presente.getByRole('searchbox').fill('lucas');
  await presente.locator('.pd-achados .pd-pessoa', { hasText: 'Lucas' }).getByRole('button', { name: 'Escolher' }).click();
  await presente.getByRole('button', { name: '500' }).click();
  await presente.getByRole('textbox', { name: 'Bilhete' }).fill('Feliz ano novo!');
  await presente.getByRole('button', { name: 'Mandar para Lucas' }).click();
  await expect(pl.locator('.toast').last()).toContainText('Presente mandado', { timeout: 20_000 });

  await pu.locator('.group-bar__home').click();
  await pu.locator(`.home-column__dm[data-friend-uid="${leo.uid}"]`).click();
  const abrir = pu.locator('[data-abrir-presente-criador]');
  await expect(abrir).toBeVisible({ timeout: 20_000 });
  await expect(pu.locator('.pc__bilhete')).toContainText('Feliz ano novo!');
  await abrir.click();
  await expect(pu.locator('.pr--aberto.pc')).toContainText('500 Loft Coins', { timeout: 20_000 });
  const doLucas = inteiro(await lerComoDono(`moedas/${lucas.uid}`), 'saldo');
  expect(doLucas).toBeGreaterThanOrEqual(550);

  // ------------------------------------------------ denúncia (o Lucas denuncia, o criador apaga)
  const agora = new Date().toISOString();
  await comoDono('dmMessages/feia1', { threadId: `${x}_${y}`, authorId: leo.uid!, kind: 'text', body: 'mensagem para denunciar', sentAt: agora });
  const feia = pu.locator('[data-message-id="feia1"]');
  await expect(feia).toBeVisible({ timeout: 20_000 });
  await feia.locator('.message__text').click({ button: 'right' });
  await pu.getByRole('menuitem', { name: 'Denunciar mensagem' }).click();
  await pu.locator('.dn-motivo', { hasText: 'Spam' }).click();
  await pu.getByRole('button', { name: 'Denunciar', exact: true }).click();
  await expect.poll(async () => (await lerComoDono(`denuncias/pv_feia1_${lucas.uid}`)) !== null, { timeout: 20_000 }).toBe(true);
  // Mensagem do próprio Lucas não tem "Denunciar".
  await comoDono('dmMessages/minha1', { threadId: `${x}_${y}`, authorId: lucas.uid!, kind: 'text', body: 'minha mensagem', sentAt: new Date().toISOString() });
  await pu.locator('[data-message-id="minha1"] .message__text').click({ button: 'right' });
  await expect(pu.getByRole('menuitem', { name: 'Denunciar mensagem' })).toHaveCount(0);
  await pu.keyboard.press('Escape');

  // A denúncia aparece ao abrir de novo (a aba busca os números ao montar).
  await pl.reload();
  await abrirPoderes(pl);
  const den = pl.locator('.pd-den', { hasText: 'mensagem para denunciar' });
  await expect(den).toContainText('Lucas denunciou: spam');
  await den.getByRole('button', { name: 'Apagar mensagem' }).click();
  await expect.poll(async () => await lerComoDono('dmMessages/feia1'), { timeout: 20_000 }).toBeNull();
  await expect(pl.locator('.pd-den')).toHaveCount(0, { timeout: 20_000 });

  // ------------------------------------------------ banir (a tela de conta banida) e tirar
  const moderacao = pl.locator('[data-poder="moderacao"]');
  await moderacao.getByRole('searchbox').fill('lucas');
  await moderacao.locator('.pd-achados .pd-pessoa', { hasText: 'Lucas' }).getByRole('button', { name: 'Banir do Loft' }).click();
  await pl.locator('.modal__confirm', { hasText: 'Banir do Loft' }).click();
  await expect(pu.locator('.av-fundo--banida')).toBeVisible({ timeout: 20_000 });
  // O banco não aceita mensagem nova de quem foi banido (e volta a aceitar depois).
  const mandar = (id: string): Promise<number> => putDocViaRest(lucas, `dmMessages/${id}`, { threadId: `${x}_${y}`, authorId: lucas.uid!, kind: 'text', body: 'oi', sentAt: new Date().toISOString() });
  expect(await mandar('ban1')).toBe(403);
  await expect(moderacao.locator('.pd-pessoa', { hasText: 'Lucas' }).getByRole('button', { name: 'Tirar banimento' })).toBeVisible({ timeout: 20_000 });
  await moderacao.locator('.pd-pessoa', { hasText: 'Lucas' }).getByRole('button', { name: 'Tirar banimento' }).click();
  await expect(pu.locator('.av-fundo--banida')).toHaveCount(0, { timeout: 20_000 });
  expect(await mandar('ban2')).toBe(200);

  // ------------------------------------------------ aviso para todo mundo
  const aviso = pl.locator('[data-poder="aviso"]');
  await aviso.getByRole('textbox', { name: 'Título' }).fill('Teste de aviso');
  await aviso.getByRole('textbox', { name: 'Texto' }).fill('Isto é um aviso para todo mundo.');
  await expect(aviso.locator('.pd-notif b')).toHaveText('Teste de aviso');
  await aviso.getByRole('button', { name: /Mandar para/ }).click();
  await pl.locator('.modal__confirm', { hasText: 'Mandar' }).click();
  await expect(pu.locator('.av', { hasText: 'Teste de aviso' })).toBeVisible({ timeout: 20_000 });
  await pu.getByRole('button', { name: 'Entendi' }).click();
  await expect(pu.locator('.av')).toHaveCount(0);
  // O criador não vê a janela do próprio aviso.
  await expect(pl.locator('.av')).toHaveCount(0);

  expect(erros).toEqual([]);
});

test('poderes: quem não é o criador recebe "não"', async ({ browser }) => {
  test.setTimeout(120_000);
  desligar ??= await ligarCarteiroLocal();
  const ana = newAccount('Ana');
  contas.push(ana);
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto('/');
  await signUpThroughUi(p, ana);
  const token = await resolveTokens(ana).then(() => ana.idToken!);
  const { CARTEIRO } = await import('./carteiro-local');
  for (const corpo of [{ acao: 'estado' }, { acao: 'moedas', q: 1000 }, { acao: 'banir', uid: 'abcdefghijklmnop' }, { acao: 'aviso', titulo: 'a', texto: 'b' }]) {
    const r = await fetch(`${CARTEIRO}/poderes`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
    expect(r.status).toBe(403);
  }
  await ctx.close();
});
