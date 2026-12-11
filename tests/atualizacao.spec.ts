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
  await expect(page.locator('.sobre__numero')).toContainText(/Versão \d+\.\d+\.\d+ \(beta\)( · Patch \d+)? · site/);
  await expect(page.getByText('No site você sempre usa a versão mais nova.')).toBeVisible();
  await expect(page.locator('.sobre__versao').first()).toContainText('Versão');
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
  await expect(page.locator('.sobre__numero')).toContainText(/Versão \d+\.\d+\.\d+ \(beta\)( · Patch \d+)? · programa do computador/);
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
  await expect(page.locator('.sobre__numero')).toContainText(/Versão \d+\.\d+\.\d+ \(beta\)( · Patch \d+)? · programa do computador/);
  await expect(page.locator('.sobre__estado')).toContainText('Patch 9 disponível');
  // Patch não entra nas novidades.
  await expect(page.locator('.sobre__novidades')).not.toContainText('Patch 9');
  await expect(page.getByText('2099')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/atualizacao/sobre-patch.png' });
});
