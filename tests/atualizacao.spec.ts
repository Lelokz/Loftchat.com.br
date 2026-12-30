import { expect, test } from '@playwright/test';

import { limparTudo, newAccount, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';

/**
 * ATUALIZAÇÃO (17/11/2026): a faixa "Atualização disponível" e
 * Configurações → Sobre o Loftchat.
 *
 * O programa é de mentira (um `window.loftDesktop` que o teste comanda) e a
 * lista de novidades do GitHub também (`page.route`) — nada sai para a
 * internet.
 */

const accounts: TestAccount[] = [];

test.afterAll(async () => {
  await limparTudo(accounts, 'atualização — limpeza');
});

async function abrirSobre(page: import('@playwright/test').Page): Promise<void> {
  await page.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  await page.getByRole('button', { name: 'Sobre o Loftchat' }).click();
  await expect(page.getByRole('heading', { name: 'Sobre o Loftchat' })).toBeVisible();
}

test('site: Sobre mostra a versão e as novidades, sem nada para atualizar', async ({ page }) => {
  const conta = newAccount('Sobre site');
  accounts.push(conta);
  await page.goto('/');
  await signUpThroughUi(page, conta);
  await abrirSobre(page);
  await expect(page.locator('.sobre__numero')).toContainText(/Versão \d+\.\d+\.\d+( \(beta\))?( · Patch \d+)? · site/);
  await expect(page.getByText('No site você sempre usa a versão mais nova.')).toBeVisible();
  await expect(page.locator('.sobre__versao').first()).toContainText('Atualização');
  // 1.0 (29/12/2026): a 1.0 com o selo, a beta embaixo da linha e os patches na outra aba.
  await expect(page.locator('.sobre__versao--marco')).toContainText('Lançamento oficial');
  await expect(page.locator('.sobre__beta')).toContainText('Beta');
  await expect(page.locator('.sobre__versao--beta').last()).toContainText('Atualização 0.1.0');
  await page.getByRole('radio', { name: /Patches · \d+/ }).click();
  await expect(page.locator('.sobre__vazio')).toHaveText('Nenhum patch desde a 1.0.');
  await expect(page.locator('.sobre__versao--beta').first()).toContainText('Patch 11');
  await expect(page.locator('.sobre__versao--beta').last()).toContainText('Patch 1');
  await expect(page.locator('.update-bar')).toHaveCount(0);
});

test('programa: acha a versão nova e só baixa depois do clique; Depois some; Sobre instala', async ({ page }) => {
  const conta = newAccount('Sobre programa');
  accounts.push(conta);

  // As novidades vêm do novidades.json da etiqueta (0.5.5: não da API, que tem limite).
  // Etiqueta de antes do lancamento.json: a versão é o próprio número.
  await page.route('https://raw.githubusercontent.com/Lelokz/Loftchat.com.br/v9.9.0/lancamento.json', (rota) => rota.fulfill({ status: 404 }));
  await page.route('https://raw.githubusercontent.com/Lelokz/Loftchat.com.br/v9.9.0/novidades.json', (rota) =>
    rota.fulfill({
      json: [
        { versao: '9.9.0', data: '2099-01-01', itens: ['Coisa nova um', 'Coisa nova dois'] },
        { versao: '0.2.0', data: '2026-11-17', itens: ['Velha'] },
      ],
    }),
  );
  await page.addInitScript(() => {
    const ouvintes: Record<string, (v: unknown) => void> = {};
    (window as unknown as { __programa: unknown }).__programa = {
      disparar: (qual: string, valor: unknown) => ouvintes[qual]?.(valor),
      atualizou: 0,
    };
    (window as unknown as { loftDesktop: unknown }).loftDesktop = {
      fontesDeTela: async () => [],
      escolherFonte: async () => {},
      ligarAudioDoPc: async () => false,
      soltarAudioDoPc: async () => {},
      desligarAudioDoPc: async () => {},
      versao: async () => '0.2.0',
      atualizacaoPronta: async () => null,
      aoAtualizacaoPronta: (f: (v: unknown) => void) => (ouvintes['pronta'] = f),
      aoAtualizacaoDisponivel: (f: (v: unknown) => void) => (ouvintes['disponivel'] = f),
      aoProgressoDaAtualizacao: (f: (v: unknown) => void) => (ouvintes['progresso'] = f),
      procurarAtualizacao: async () => null,
      atualizarAgora: async () => {
        (window as unknown as { __programa: { atualizou: number } }).__programa.atualizou++;
      },
    };
  });
  const disparar = (qual: string, valor: unknown) =>
    page.evaluate(([q, v]) => (window as unknown as { __programa: { disparar: (q: unknown, v: unknown) => void } }).__programa.disparar(q, v), [qual, valor] as const);

  await page.goto('/');
  await signUpThroughUi(page, conta);

  const atualizou = () => page.evaluate(() => (window as unknown as { __programa: { atualizou: number } }).__programa.atualizou);

  // O programa acha a 9.9.0: a faixa OFERECE, nada baixa sem o clique (10/12/2026).
  await disparar('disponivel', '9.9.0');
  const faixa = page.locator('.update-bar');
  await expect(faixa).toContainText('Versão 9.9.0 disponível');
  await expect(faixa.getByRole('button', { name: 'Atualizar' })).toBeEnabled();
  expect(await atualizou()).toBe(0);
  await page.screenshot({ path: 'test-results/atualizacao/faixa.png' });

  // Depois: a faixa some e o chat segue funcionando.
  await faixa.getByRole('button', { name: 'Depois' }).click();
  await expect(faixa).toHaveCount(0);
  await expect(page.locator('#join-code')).toBeEditable();

  // Em Configurações → Sobre: a versão nova, o que mudou nela e Instalar.
  await abrirSobre(page);
  await expect(page.locator('.sobre__numero')).toContainText(/Versão \d+\.\d+\.\d+( \(beta\))?( · Patch \d+)? · programa do computador/);
  await expect(page.getByText('Versão 9.9.0 disponível')).toBeVisible();
  await expect(page.locator('.sobre__versao').first()).toContainText('Coisa nova um');
  await expect(page.locator('.sobre__versao').first()).toContainText('ainda não instalada');
  await page.screenshot({ path: 'test-results/atualizacao/sobre.png' });

  // Clicou: SÓ AGORA baixa (com a barra), e baixada o programa reinicia nela.
  await page.getByRole('button', { name: 'Instalar atualização' }).click();
  await expect.poll(atualizou).toBe(1);
  await disparar('progresso', 40);
  await expect(page.locator('.sobre__estado')).toContainText('baixando 40%');
  await disparar('pronta', '9.9.0');
  await expect(page.getByRole('button', { name: 'Reiniciando…' })).toBeVisible();
});

test('patch: o mesmo nome em todo lugar — "Patch 9 disponível", "Baixando o Patch 9"', async ({ page }) => {
  const conta = newAccount('Patch programa');
  accounts.push(conta);
  // A etiqueta do patch é o número de máquina (a data); o que ele é vem do lancamento.json dela.
  const raw = 'https://raw.githubusercontent.com/Lelokz/Loftchat.com.br/v2099.101.0';
  await page.route(`${raw}/lancamento.json`, (rota) => rota.fulfill({ json: { versao: '0.20.0', patch: 9 } }));
  await page.route(`${raw}/patches.json`, (rota) =>
    rota.fulfill({ json: [{ patch: 9, versao: '0.20.0', maquina: '2099.101.0', data: '2099-01-01', itens: ['Conserto um'] }] }),
  );
  await page.addInitScript(() => {
    const ouvintes: Record<string, (v: unknown) => void> = {};
    (window as unknown as { __programa: unknown }).__programa = { disparar: (q: string, v: unknown) => ouvintes[q]?.(v) };
    (window as unknown as { loftDesktop: unknown }).loftDesktop = {
      fontesDeTela: async () => [],
      escolherFonte: async () => {},
      ligarAudioDoPc: async () => false,
      soltarAudioDoPc: async () => {},
      desligarAudioDoPc: async () => {},
      versao: async () => '2026.1210.0',
      atualizacaoPronta: async () => null,
      aoAtualizacaoPronta: (f: (v: unknown) => void) => (ouvintes['pronta'] = f),
      aoAtualizacaoDisponivel: (f: (v: unknown) => void) => (ouvintes['disponivel'] = f),
      aoProgressoDaAtualizacao: (f: (v: unknown) => void) => (ouvintes['progresso'] = f),
      procurarAtualizacao: async () => null,
      atualizarAgora: async () => true,
    };
  });
  const disparar = (qual: string, valor: unknown) =>
    page.evaluate(([q, v]) => (window as unknown as { __programa: { disparar: (q: unknown, v: unknown) => void } }).__programa.disparar(q, v), [qual, valor] as const);
  await page.goto('/');
  await signUpThroughUi(page, conta);

  await disparar('disponivel', '2099.101.0');
  const faixa = page.locator('.update-bar');
  await expect(faixa).toContainText('Patch 9 disponível');
  await expect(faixa).not.toContainText('2099');
  await page.screenshot({ path: 'test-results/atualizacao/faixa-patch.png' });

  await faixa.getByRole('button', { name: 'Atualizar' }).click();
  await disparar('progresso', 30);
  await expect(faixa).toContainText('Baixando o Patch 9 · 30%');
  await page.screenshot({ path: 'test-results/atualizacao/faixa-patch-baixando.png' });

  await faixa.getByRole('button', { name: 'Depois' }).click();
  await abrirSobre(page);
  await expect(page.locator('.sobre__numero')).toContainText(/Versão \d+\.\d+\.\d+( \(beta\))?( · Patch \d+)? · programa do computador/);
  await expect(page.locator('.sobre__estado')).toContainText('Patch 9 disponível');
  // Patch não entra nas novidades.
  await expect(page.locator('.sobre__novidades')).not.toContainText('Patch 9');
  await expect(page.getByText('2099')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/atualizacao/sobre-patch.png' });
});

/** Programa de mentira para os testes da 1.0 (abrir já atualizando e "o que mudou"). */
async function programaDeMentira(page: import('@playwright/test').Page, aoAbrir: string | null): Promise<void> {
  await page.addInitScript((versaoAoAbrir) => {
    const ouvintes: Record<string, (v: unknown) => void> = {};
    (window as unknown as { __programa: unknown }).__programa = { disparar: (q: string, v: unknown) => ouvintes[q]?.(v) };
    (window as unknown as { loftDesktop: unknown }).loftDesktop = {
      fontesDeTela: async () => [],
      escolherFonte: async () => {},
      ligarAudioDoPc: async () => false,
      soltarAudioDoPc: async () => {},
      desligarAudioDoPc: async () => {},
      versao: async () => '2026.1210.0',
      atualizacaoPronta: async () => null,
      aoAtualizacaoPronta: (f: (v: unknown) => void) => (ouvintes['pronta'] = f),
      aoAtualizacaoDisponivel: (f: (v: unknown) => void) => (ouvintes['disponivel'] = f),
      aoProgressoDaAtualizacao: (f: (v: unknown) => void) => (ouvintes['progresso'] = f),
      procurarAtualizacao: async () => null,
      atualizarAgora: async () => true,
      atualizandoAoAbrir: async () => versaoAoAbrir,
      aoAtualizandoAoAbrir: (f: (v: unknown) => void) => (ouvintes['aoAbrir'] = f),
    };
  }, aoAbrir);
}

test('1.0: versão nova achada ao abrir baixa sozinha com a tela "Atualizando o Loft"', async ({ page }) => {
  const raw = 'https://raw.githubusercontent.com/Lelokz/Loftchat.com.br/v2099.101.0';
  await page.route(`${raw}/lancamento.json`, (rota) => rota.fulfill({ json: { versao: '1.1.0', patch: null } }));
  await page.route(`${raw}/novidades.json`, (rota) => rota.fulfill({ json: [{ versao: '1.1.0', data: '2099-01-01', itens: ['Nova'] }] }));
  await programaDeMentira(page, '2099.101.0');
  const disparar = (qual: string, valor: unknown) =>
    page.evaluate(([q, v]) => (window as unknown as { __programa: { disparar: (q: unknown, v: unknown) => void } }).__programa.disparar(q, v), [qual, valor] as const);
  await page.goto('/');

  const tela = page.locator('.carregando--atualizando');
  await expect(tela).toBeVisible();
  await expect(tela).toContainText('Atualizando o Loft');
  await expect(tela).toContainText('Versão 1.1.0');
  await disparar('progresso', 40);
  await expect(tela.locator('.atualizando__pct')).toHaveText('40%');
  await page.screenshot({ path: 'test-results/atualizacao/atualizando.png' });
  // Baixou: o programa reinicia nela.
  await disparar('pronta', '2099.101.0');
  await expect(tela.locator('.atualizando__pct')).toHaveText('Abrindo a versão nova…');

  // Internet caiu no meio: a tela some e o Loft oferece a faixa de sempre, com o erro.
  await disparar('aoAbrir', null);
  await expect(tela).toHaveCount(0);
  await expect(page.locator('.update-bar')).toContainText('Não deu para baixar');
});

test('1.0: depois de atualizar, a janela do que mudou (ou só o aviso no canto)', async ({ page }) => {
  test.setTimeout(120_000);
  const conta = newAccount('Depois de atualizar');
  accounts.push(conta);
  await programaDeMentira(page, null);
  await page.goto('/');
  await signUpThroughUi(page, conta);
  // Acabou de entrar: nada de "o que mudou".
  await page.waitForTimeout(2500);
  await expect(page.locator('.oqm')).toHaveCount(0);

  // Veio da 0.20 · Patch 11 com a conta aberta: abre "O Loft atualizou".
  await page.evaluate(() => localStorage.setItem('loft:versao-vista', '0.20.0|11'));
  await page.reload();
  const janela = page.getByRole('dialog', { name: 'O Loft atualizou' });
  await expect(janela).toBeVisible({ timeout: 20_000 });
  await expect(janela).toContainText('Atualização 1.0.0');
  await expect(janela.locator('.oqm__destaque')).toHaveCount(3);
  await expect(janela.locator('.oqm__destaque img').first()).toHaveJSProperty('complete', true);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'test-results/atualizacao/o-que-mudou.png' });
  await janela.getByRole('button', { name: 'Fechar', exact: true }).last().click();
  await expect(janela).toHaveCount(0);

  // Abriu de novo na mesma versão: não aparece outra vez.
  await page.reload();
  await page.waitForTimeout(3000);
  await expect(page.locator('.oqm')).toHaveCount(0);

  // "Só um aviso no canto": o aviso abre a mesma janela.
  await page.evaluate(() => {
    localStorage.setItem('loft:versao-vista', '0.20.0|11');
    const pref = JSON.parse(localStorage.getItem('loft:pref-aparelho') ?? '{}') as Record<string, unknown>;
    localStorage.setItem('loft:pref-aparelho', JSON.stringify({ ...pref, depoisDeAtualizar: 'aviso' }));
  });
  await page.reload();
  const aviso = page.locator('.oqm-aviso');
  await expect(aviso).toContainText('O Loft atualizou', { timeout: 20_000 });
  await page.screenshot({ path: 'test-results/atualizacao/aviso-no-canto.png' });
  await aviso.getByRole('button', { name: 'Ver o que mudou' }).click();
  await expect(janela).toBeVisible();
});
