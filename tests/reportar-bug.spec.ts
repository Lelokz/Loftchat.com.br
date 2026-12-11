import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

import { createAccountViaRest, limparTudo, newAccount, resolveTokens, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, CHAVE_REPORTES_DE_TESTE, FS, ligarCarteiroLocal, lerComoDono } from './carteiro-local';

/**
 * REPORTAR BUG 0.13.0: a aba nas Configurações (título, categoria, texto,
 * áudio, anexos), "Meus reportes" com Enviado → Visto → Consertado, o
 * Caçador de bugs por bug CONFIRMADO, o limite de 5 por dia, o lado do
 * criador (com a chave) e as regras.
 */

const PASTA = 'test-results/reportar-bug';
const contas: TestAccount[] = [];
let desligar: (() => void) | undefined;
test.describe.configure({ mode: 'serial' });
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(async () => {
  desligar?.();
  await limparTudo(contas, 'reportar bug — limpeza');
});

// Um PNG de 1×1 de verdade.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function admin(rota: string, init: RequestInit = {}, chave = CHAVE_REPORTES_DE_TESTE): Promise<Response> {
  return fetch(`${CARTEIRO}${rota}`, { ...init, headers: { authorization: `Chave ${chave}`, 'content-type': 'application/json' } });
}
const marcar = async (acao: string, ids: string[], versao?: string): Promise<Record<string, unknown>> =>
  (await (await admin('/reportes/admin', { method: 'POST', body: JSON.stringify({ acao, ids, ...(versao ? { versao } : {}) }) })).json()) as Record<string, unknown>;

async function mandarPelaApi(conta: TestAccount, titulo: string): Promise<number> {
  await resolveTokens(conta);
  const r = await fetch(`${CARTEIRO}/reportes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${conta.idToken}` },
    body: JSON.stringify({ titulo, categoria: 'outro', texto: 'teste de limite', anexos: [], aparelho: {} }),
  });
  return r.status;
}

test('reportar bug: mandar pela tela, acompanhar, Caçador de bugs, limite e regras', async ({ browser }) => {
  test.setTimeout(300_000);
  mkdirSync(PASTA, { recursive: true });
  const lucas = newAccount('Lucas');
  lucas.displayName = 'Lucas';
  const ana = newAccount('Ana');
  contas.push(lucas, ana);
  await createAccountViaRest(ana);

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto('/');
  await signUpThroughUi(page, lucas);
  await resolveTokens(lucas);

  // Configurações → Reportar bug (na seção Loftchat).
  await page.getByRole('button', { name: 'Configurações' }).first().click();
  await page.locator('.settings__nav-item', { hasText: 'Reportar bug' }).click();
  const cfg = page.locator('.settings__content');
  await expect(cfg.getByRole('heading', { name: 'Reportar bug' })).toBeVisible();
  await expect(cfg.getByRole('tab', { name: 'Novo reporte' })).toHaveAttribute('aria-selected', 'true');
  await expect(cfg.locator('.rbg-cacador')).toContainText('Nenhum bug confirmado ainda');
  // 0.20: TRÊS PASSOS. 1) O que é: 13 cartões; sem escolher não continua.
  await expect(cfg.getByRole('list', { name: 'Passos do reporte' })).toContainText('O que é');
  const cats = cfg.getByRole('radiogroup', { name: 'Categoria' });
  await expect(cats.getByRole('radio')).toHaveCount(13);
  await expect(cfg.getByRole('button', { name: 'Continuar' }).first()).toBeDisabled();
  await cats.getByRole('radio', { name: 'Chamada de voz e vídeo' }).click();
  await expect(cats.getByRole('radio', { name: 'Chamada de voz e vídeo' })).toHaveAttribute('aria-checked', 'true');
  await page.screenshot({ path: `${PASTA}/2-categorias.png` });
  await cfg.getByRole('button', { name: 'Continuar' }).first().click();

  // 2) Conte: a categoria escolhida em cima (dá para trocar); sem resumo não continua.
  await expect(cfg.locator('.rbg-escolhida')).toContainText('Chamada de voz e vídeo');
  const continuar = cfg.locator('.rbg-etapa:not([hidden])').getByRole('button', { name: 'Continuar' });
  await continuar.click();
  await expect(cfg.getByRole('alert')).toHaveText('Escreva um resumo em uma frase.');
  await cfg.getByLabel('Resumo em uma frase').fill('O áudio corta quando alguém entra na sala');
  await expect(cfg.locator('.settings__count')).toHaveText('41/80');
  await continuar.click();
  await expect(cfg.getByRole('alert')).toHaveText('Conte o que aconteceu (por escrito ou em áudio).');
  await cfg.getByLabel('O que aconteceu').fill('Eu estava na Sala Principal. Quando a Bia entrou, o áudio cortou por uns 3 segundos.');

  // Áudio (microfone de mentira do Chromium).
  await cfg.getByRole('button', { name: 'Gravar áudio' }).click();
  await expect(cfg.locator('.rbg-audio--gravando')).toBeVisible();
  // A barra fica do tamanho da caixa (antes cada onda esticava e os botões sumiam).
  const cabe = async (nome: string): Promise<void> => {
    for (const [width, height] of [[1440, 900], [820, 600], [360, 780]] as const) {
      await page.setViewportSize({ width, height });
      await page.locator('.rbg-falar').scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      const fora = await page.evaluate(() => {
        const c = document.querySelector('.rbg-falar')!.getBoundingClientRect();
        return [...document.querySelectorAll('.rbg-falar .rbg-audio, .rbg-falar .rbg-audio > *')].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom || c.right > innerWidth;
        }).map((e) => e.className);
      });
      await page.screenshot({ path: `${PASTA}/audio-${nome}-${width}.png` });
      expect(fora, `${nome} em ${width}px`).toEqual([]);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  await expect(cfg.locator('.rbg-audio__onda i')).toHaveCount(60, { timeout: 20_000 });
  await cabe('gravando');
  await cfg.getByRole('button', { name: 'Parar a gravação' }).click();
  await expect(cfg.getByRole('button', { name: 'Ouvir o áudio' })).toBeVisible();
  await cabe('gravado');
  await expect(cfg.locator('.rbg-audio__tm')).toContainText('0:00 / 0:');
  // "trocar" volta ao passo 1 sem perder nada.
  await cfg.locator('.rbg-escolhida__trocar').click();
  await expect(cats).toBeVisible();
  await cfg.getByRole('button', { name: 'Continuar' }).first().click();
  await expect(cfg.getByLabel('Resumo em uma frase')).toHaveValue('O áudio corta quando alguém entra na sala');
  await continuar.click();

  // 3) Enviar: anexos, o resumo e o que vai junto.
  await expect(cfg.locator('.rbg-resumo')).toContainText('Chamada de voz e vídeo');
  await expect(cfg.locator('.rbg-resumo')).toContainText('O áudio corta quando alguém entra na sala');
  await expect(cfg.locator('.rbg-vai')).toContainText(/Versão\d+\.\d+\.\d+/);
  await expect(cfg.locator('.rbg-fim__restam')).toContainText('Você ainda pode mandar 5 hoje.');
  // 08/12: "Colar foto" (botão e Ctrl+V) no lugar do "Tirar print agora".
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const copiar = (texto: boolean) =>
    page.evaluate(async (soTexto) => {
      if (soTexto) return navigator.clipboard.writeText('oi');
      const c = document.createElement('canvas');
      c.width = c.height = 40;
      c.getContext('2d')!.fillRect(0, 0, 40, 40);
      const png = await new Promise<Blob>((r) => c.toBlob((b) => r(b!)));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    }, texto);
  await copiar(true);
  await cfg.getByRole('button', { name: 'Colar foto' }).click();
  await expect(cfg.locator('.settings__error:visible')).toContainText('Nenhuma foto copiada');
  await copiar(false);
  await cfg.getByRole('button', { name: 'Colar foto' }).click();
  await expect(cfg.locator('.rbg-anx img')).toHaveCount(1);
  await page.keyboard.press('Control+v');
  await expect(cfg.locator('.rbg-anx img')).toHaveCount(2);
  await page.screenshot({ path: `${PASTA}/0-colar.png` });

  // Sair da tela (outra seção e fechar tudo) não apaga o reporte começado.
  const menu = page.locator('dialog.settings');
  await menu.locator('.settings__nav-item', { hasText: 'Aparência' }).click();
  await menu.getByRole('button', { name: 'Fechar configurações' }).click();
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  await menu.locator('.settings__nav-item', { hasText: 'Reportar bug' }).click();
  await expect(cfg.locator('.rbg-resumo')).toBeVisible();
  await expect(cfg.locator('.rbg-resumo')).toContainText('O áudio corta quando alguém entra na sala');
  await expect(cfg.locator('.rbg-anx img')).toHaveCount(2);
  for (let k = 0; k < 2; k += 1) await cfg.locator('.rbg-anx__x').first().click();
  await page.locator('#rbg-arquivos').setInputFiles([
    { name: 'print.png', mimeType: 'image/png', buffer: PNG },
    { name: 'log.txt', mimeType: 'text/plain', buffer: Buffer.from('erro: áudio cortou') },
  ]);
  await expect(cfg.locator('.rbg-anx')).toHaveCount(2);
  await expect(cfg.locator('.rbg-etapa:not([hidden]) .rbg-rot .settings__help')).toHaveText('2 de 5');
  await page.screenshot({ path: `${PASTA}/1-novo-reporte.png` });

  // Manda: pula para "Meus reportes".
  await cfg.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(cfg.getByRole('tab', { name: /Meus reportes/ })).toHaveAttribute('aria-selected', 'true');
  await expect(cfg.locator('.rbg-feito')).toHaveText('Reporte enviado. Valeu por ajudar!');
  const cartao = cfg.locator('.rbg-card').first();
  await expect(cartao).toContainText('O áudio corta quando alguém entra na sala');
  await expect(cartao).toHaveClass(/rbg-card--novo/);
  await expect(cartao.locator('.rbg-est')).toHaveText('Enviado');
  await expect(cartao).toContainText('2 anexos');
  await expect(cfg.locator('.rbg-aba__n')).toHaveText('1');
  await page.screenshot({ path: `${PASTA}/3-meus-reportes.png` });

  // No banco: tudo junto, e só o dono lê.
  const docs = (await (await fetch(`${FS}/reportes`, { headers: { authorization: 'Bearer owner' } })).json()) as { documents?: { name: string; fields: Record<string, Record<string, unknown>> }[] };
  const doc = docs.documents!.find((d) => (d.fields['uid'] as { stringValue: string }).stringValue === lucas.uid)!;
  const id = doc.name.split('/').at(-1)!;
  const salvo = JSON.stringify(doc.fields);
  expect(salvo).toContain('"categoria":{"stringValue":"chamada"}');
  expect(salvo).toContain('reporte/');
  expect(salvo).toContain('log.txt');
  expect(salvo).toContain('"tipo":{"stringValue":"navegador"}');
  const chaveDoPrint = /"chave":\{"stringValue":"(reporte\/[^"]+)"\},"tipo":\{"stringValue":"imagem"\}/.exec(salvo)?.[1] ?? /(reporte\/[A-Za-z0-9_-]+\/[a-z0-9]{20})/.exec(salvo)![1]!;

  await resolveTokens(ana);
  expect((await fetch(`${FS}/reportes/${id}`, { headers: { authorization: `Bearer ${ana.idToken}` } })).status).toBe(403);
  expect((await fetch(`${FS}/reportes/${id}`, { headers: { authorization: `Bearer ${lucas.idToken}` } })).status).toBe(200);
  const criar = await fetch(`${FS}/reportes?documentId=falso`, {
    method: 'POST',
    headers: { authorization: `Bearer ${lucas.idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields: { uid: { stringValue: lucas.uid }, titulo: { stringValue: 'x' } } }),
  });
  expect(criar.status).toBe(403);
  // Os arquivos não saem pelo endereço público.
  expect((await fetch(`${CARTEIRO}/arquivo/${chaveDoPrint}`)).status).toBe(404);

  // O lado do criador: sem a chave, nada.
  expect((await admin('/reportes/admin/lista', {}, 'x'.repeat(CHAVE_REPORTES_DE_TESTE.length))).status).toBe(403);
  const listaAdmin = (await (await admin('/reportes/admin/lista')).json()) as { reportes: Array<Record<string, unknown>> };
  const meu = listaAdmin.reportes.find((r) => r['id'] === id)!;
  expect(meu['titulo']).toBe('O áudio corta quando alguém entra na sala');
  expect((meu['quem'] as { nome: string }).nome).toBe('Lucas');
  const baixado = await admin(`/reportes/admin/arquivo/${encodeURIComponent(chaveDoPrint)}`);
  expect(baixado.status).toBe(200);

  // Visto → Confirmado (conta para o Caçador) → Consertado.
  expect((await marcar('visto', [id]))['feito']).toEqual({ [id]: 'visto' });
  await expect(cartao.locator('.rbg-est')).toHaveText('Visto');
  const confirmou = (await marcar('confirmar', [id]))['feito'] as Record<string, string>;
  expect(confirmou[id]).toContain('confirmado');
  expect(confirmou[id]).toContain('bug1');
  expect((await marcar('confirmar', [id]))['feito']).toEqual({ [id]: 'nada a mudar' });
  await expect(cartao.locator('.rbg-ponto')).toContainText('Bug confirmado');
  await expect(cfg.locator('.rbg-cacador')).toContainText('Exterminador');
  await expect(cfg.locator('.rbg-cacador')).not.toContainText('Caçador de Bugs');
  await expect(cfg.locator('.rbg-cacador')).toContainText('1 de 5 bugs confirmados · faltam 4');
  await cfg.locator('.rbg-cacador').screenshot({ path: `${PASTA}/cacador.png` });
  expect(await marcar('consertado', [id], 'x')).toEqual({ erro: 'versao (ex.: 0.13.5 ou Patch 8)' });
  await marcar('consertado', [id], '0.13.0');
  await expect(cartao.locator('.rbg-est')).toHaveText('Consertado na 0.13.0');
  // Patch tem nome próprio (10/12/2026).
  await marcar('consertado', [id], 'Patch 8');
  await expect(cartao.locator('.rbg-est')).toHaveText('Consertado no Patch 8');
  await marcar('consertado', [id], '0.13.0');
  await expect(cartao.locator('.rbg-est')).toHaveText('Consertado na 0.13.0');
  await expect(cartao.locator('.rbg-passo--verde')).toHaveCount(3);
  const ins = await lerComoDono(`insignias/${lucas.uid}`);
  expect(JSON.stringify(ins)).toContain('"bugs":{"integerValue":"1"}');
  await page.screenshot({ path: `${PASTA}/4-consertado.png` });

  // Limite: 5 por dia (1 pela tela + 4 pela API; o 6º volta).
  for (let i = 0; i < 4; i += 1) expect(await mandarPelaApi(lucas, `Teste ${i}`)).toBe(200);
  expect(await mandarPelaApi(lucas, 'Sexto')).toBe(429);
  await expect(cfg.locator('.rbg-aba__n')).toHaveText('5');
  await cfg.getByRole('tab', { name: 'Novo reporte' }).click();
  await expect(cfg.locator('.rbg-fim__restam')).toHaveText('Você já mandou 5 hoje. Amanhã libera de novo.');
  await expect(cfg.locator('.rbg-enviar')).toBeDisabled();

  // 0.20: acabou o limite → o aviso já aparece no passo 1 e não dá para continuar.
  await expect(cfg.locator('.rbg-limite')).toHaveText('Você já mandou 5 hoje. Amanhã libera de novo.');
  await cats.getByRole('radio', { name: 'Outro' }).click();
  await expect(cfg.getByRole('button', { name: 'Continuar' }).first()).toBeDisabled();

  // Celular: os cartões em duas colunas e sem o buraco entre o título e o Caçador.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${PASTA}/c1-celular-novo.png` });
  // Passo 1 sem o Caçador (cabe numa tela); ele fica em Meus reportes.
  await expect(cfg.locator('.rbg-cacador')).toBeHidden();
  const [c1, c2] = await Promise.all([cats.getByRole('radio').nth(0).boundingBox(), cats.getByRole('radio').nth(1).boundingBox()]);
  expect(Math.round(c1!.y)).toBe(Math.round(c2!.y));
  await cfg.getByRole('tab', { name: /Meus reportes/ }).click();
  const titulo = await cfg.getByRole('heading', { name: 'Reportar bug' }).boundingBox();
  const cacador = await cfg.locator('.rbg-cacador').boundingBox();
  expect(cacador!.y - (titulo!.y + titulo!.height)).toBeLessThan(90);
  await page.screenshot({ path: `${PASTA}/c3-celular-meus.png` });
  await ctx.close();
});
