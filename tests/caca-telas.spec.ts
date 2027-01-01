import { writeFileSync, mkdirSync } from 'node:fs';

import { test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { abrirSecao, activeGroupId, createGroupThroughUi, newAccount, resolveTokens, sendMessageThroughUi, signUpThroughUi } from './helpers';
import type { TestAccount } from './helpers';
import { comoDono, ligarCarteiroLocal, mesclarComoDono } from './carteiro-local';

/**
 * CAÇA DE TELAS (28/11): passa por todas as telas em janelas de vários
 * tamanhos e anota o que fica CORTADO (fora da janela sem dar para rolar,
 * ou conteúdo escondido numa caixa que não rola) e os erros do console.
 * Não é teste de passar/falhar: é um relatório (test-results/caca-telas).
 * Só roda com CACA=1.
 */

test.skip(process.env['CACA'] === undefined || process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só com CACA=1');

const PASTA = 'test-results/caca-telas';
const TAMANHOS = (process.env['CACA_TAMANHOS'] ?? '1280x800,1024x700,900x600,800x500,1440x900,420x560')
  .split(',')
  .map((t) => t.split('x').map(Number) as [number, number]);

interface Achado {
  tela: string;
  tamanho: string;
  tipo: string;
  onde: string;
  detalhe: string;
}
const achados: Achado[] = [];
const erros: string[] = [];

async function medir(page: Page, tela: string): Promise<void> {
  const tamanho = `${page.viewportSize()!.width}x${page.viewportSize()!.height}`;
  await page.waitForTimeout(400);
  const nome = `${tamanho}-${tela}`.replace(/[^a-z0-9x.-]+/gi, '_');
  await page.screenshot({ path: `${PASTA}/${nome}.png` }).catch(() => undefined);
  const lista = await page.evaluate(() => {
    const vw = innerWidth;
    const vh = innerHeight;
    const out: Array<{ tipo: string; onde: string; detalhe: string }> = [];
    const descrever = (e: Element): string => {
      const c = typeof e.className === 'string' ? e.className.split(' ').filter(Boolean).slice(0, 2).join('.') : '';
      const txt = (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40);
      return `${e.tagName.toLowerCase()}${c ? '.' + c : ''} "${txt}"`;
    };
    const rola = (e: Element): boolean => {
      const s = getComputedStyle(e);
      return /(auto|scroll)/.test(s.overflowY + s.overflowX) && (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2);
    };
    const visivel = (e: Element): boolean => {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
      const r = e.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };
    const fora = new Set<Element>();
    for (const e of document.querySelectorAll('body *')) {
      if (!visivel(e) || e.closest('[hidden], .sr-only, [aria-hidden="true"]') !== null) continue;
      const s = getComputedStyle(e);
      // 1) Caixa que esconde conteúdo e não rola (texto de uma linha com "…" é de propósito).
      if (/(hidden|clip)/.test(s.overflowY) && e.clientHeight > 80 && e.scrollHeight > e.clientHeight + 8 && s.textOverflow !== 'ellipsis') {
        out.push({ tipo: 'esconde-sem-rolar', onde: descrever(e), detalhe: `mostra ${e.clientHeight}px de ${e.scrollHeight}px` });
      }
      // 2) Fora da janela e nenhum pai rola até lá.
      const r = e.getBoundingClientRect();
      const passa = r.bottom > vh + 2 || r.right > vw + 2 || r.left < -2 || r.top < -2;
      if (!passa) continue;
      if (s.position === 'fixed' && r.width < 2) continue;
      let p: Element | null = e.parentElement;
      let salvo = false;
      while (p !== null && p !== document.body) {
        if (rola(p)) {
          salvo = true;
          break;
        }
        p = p.parentElement;
      }
      if (salvo) continue;
      // Só o de cima (o filho de quem já passou não conta de novo).
      if (e.parentElement !== null && fora.has(e.parentElement)) {
        fora.add(e);
        continue;
      }
      fora.add(e);
      out.push({ tipo: 'fora-da-janela', onde: descrever(e), detalhe: `caixa ${Math.round(r.left)},${Math.round(r.top)} → ${Math.round(r.right)},${Math.round(r.bottom)} (janela ${vw}x${vh})` });
    }
    // 3) A página inteira rolando para o lado.
    if (document.documentElement.scrollWidth > vw + 2) out.push({ tipo: 'rola-pro-lado', onde: 'html', detalhe: `${document.documentElement.scrollWidth}px` });
    return out;
  });
  for (const a of lista) achados.push({ tela, tamanho, ...a });
}

async function tentar(page: Page, tela: string, passo: () => Promise<void>): Promise<void> {
  try {
    await passo();
    await medir(page, tela);
  } catch (e) {
    achados.push({ tela, tamanho: `${page.viewportSize()!.width}x${page.viewportSize()!.height}`, tipo: 'passo-falhou', onde: tela, detalhe: String(e).split('\n')[0]!.slice(0, 200) });
  }
}

async function fecharTudo(page: Page): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
  }
}

let desligar: (() => void) | undefined;
test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(() => {
  desligar?.();
  mkdirSync(PASTA, { recursive: true });
  writeFileSync(`${PASTA}/achados.json`, JSON.stringify({ achados, erros }, null, 1));
});

test('caça de telas cortadas', async ({ browser }) => {
  test.setTimeout(1_800_000);
  mkdirSync(PASTA, { recursive: true });
  const ana: TestAccount = newAccount('Ana');
  ana.displayName = 'Ana Clara da Silva';
  const beto: TestAccount = newAccount('Beto');
  beto.displayName = 'Beto';

  const bctx = await browser.newContext();
  const pb = await bctx.newPage();
  await pb.goto('/');
  await signUpThroughUi(pb, beto);
  await resolveTokens(beto);

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['microphone', 'camera'] });
  await ctx.addInitScript(() => localStorage.setItem('loft:evento-teste', '1'));
  const page = await ctx.newPage();
  page.setDefaultTimeout(8_000);
  page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') erros.push(`${m.type()}: ${m.text().slice(0, 300)}`);
  });
  await page.goto('/');
  await signUpThroughUi(page, ana);
  await resolveTokens(ana);
  await createGroupThroughUi(page, 'Turma do Minecraft com um nome bem comprido');
  const grupo = await activeGroupId(page);

  // Um perfil CHEIO (o que deixa o cartão alto): bio longa, links, jogos.
  const jogo = (n: string): Record<string, string> => ({ nome: n });
  await mesclarComoDono(`users/${ana.uid}`, {
    bio: 'Uma bio bem comprida para ver se o cartão aguenta. '.repeat(4).trim(),
    links: ['https://youtube.com/@lelokz', 'https://twitch.tv/lelokz', 'https://github.com/lelokz'],
    jogos: {
      favorito: { nome: 'Minecraft', nota: 'O melhor jogo de todos, jogo desde pequeno com os amigos' },
      maisFavoritos: [{ nome: 'Terraria', nota: 'Muito bom' }, { nome: 'Hollow Knight', nota: 'Difícil' }],
      ultimamente: ['Valorant', 'Fortnite', 'Roblox', 'Cyberpunk 2077', 'GTA V'].map(jogo),
      quero: ['Elden Ring', 'Hades II', 'Silksong', 'Stardew Valley', 'Celeste', 'Portal 2'].map(jogo),
    },
  });
  await comoDono(`memberships/${grupo}_${beto.uid}`, { groupId: grupo, memberId: beto.uid!, role: 'member' });
  await page.reload();
  const abrirGrupo = async (): Promise<void> => {
    await page.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();
    await page.locator('.composer__input').waitFor({ timeout: 20_000 });
  };
  await abrirGrupo();
  for (let i = 0; i < 6; i++) await sendMessageThroughUi(page, `mensagem número ${i} ${'com bastante texto '.repeat(i)}`);
  await pb.reload();
  await pb.locator(`.group-bar__button[data-group-id="${grupo}"]`).click();
  await sendMessageThroughUi(pb, 'oi do Beto');

  for (const [w, h] of TAMANHOS) {
    await page.setViewportSize({ width: w, height: h });
    await fecharTudo(page);
    await tentar(page, 'grupo-chat', async () => {
      await abrirGrupo();
    });
    await tentar(page, 'painel-direita', async () => {
      await page.getByRole('button', { name: 'Painel da direita' }).first().click();
    });
    await tentar(page, 'painel-direita-de-novo', async () => {
      await page.getByRole('button', { name: 'Painel da direita' }).first().click();
    });
    await tentar(page, 'meu-cartao', async () => {
      await page.getByRole('button', { name: 'Meu perfil' }).first().click();
      await page.locator('.person-popover').waitFor();
    });
    await tentar(page, 'perfil-completo', async () => {
      await page.locator('.person-popover').getByRole('button', { name: 'Ver perfil completo' }).click();
      await page.locator('.pfc').waitFor();
    });
    for (const aba of ['Insígnias', 'Jogos']) {
      await tentar(page, `perfil-completo-${aba}`, async () => {
        await page.locator('.pfc').getByRole('tab', { name: aba }).click();
      });
    }
    await fecharTudo(page);
    await tentar(page, 'cartao-membro', async () => {
      const m = page.locator('.member', { hasText: 'Beto' });
      if (!(await m.first().isVisible())) await page.getByRole('button', { name: /Painel da direita|Membros/ }).first().click();
      await page.locator('.member', { hasText: 'Beto' }).first().click();
      await page.locator('.person-popover').waitFor();
    });
    await fecharTudo(page);
    await tentar(page, 'cartao-pela-mensagem', async () => {
      await page.locator('.message', { hasText: 'oi do Beto' }).locator('.message__author').click();
      await page.locator('.person-popover').waitFor();
    });
    await fecharTudo(page);
    await tentar(page, 'menu-da-mensagem', async () => {
      await page.locator('.message').last().click({ button: 'right' });
    });
    await fecharTudo(page);
    await tentar(page, 'emojis', async () => {
      await page.getByRole('button', { name: 'Emojis e figurinhas' }).click();
    });
    await fecharTudo(page);
    await tentar(page, 'eventos-do-grupo', async () => {
      await page.locator('.evg-faixa').click();
    });
    await tentar(page, 'marcar-evento', async () => {
      await page.getByRole('button', { name: '+ Marcar evento' }).click();
    });
    await fecharTudo(page);
    await tentar(page, 'menu-do-grupo', async () => {
      await page.getByRole('button', { name: 'Opções do servidor' }).click();
    });
    await tentar(page, 'convidar', async () => {
      await page.getByRole('menuitem', { name: 'Convidar pessoas' }).click();
    });
    await fecharTudo(page);
    await tentar(page, 'procurar-grupo', async () => {
      await page.getByRole('button', { name: 'Procurar servidor' }).click();
    });
    await fecharTudo(page);
    await tentar(page, 'criar-grupo', async () => {
      await page.getByRole('button', { name: 'Criar ou entrar num servidor' }).click();
    });
    await fecharTudo(page);


    // Telas que abrem por cima (as que a caça não visitava).
    await tentar(page, 'natal', async () => {
      await page.locator('.ev-pilula').click();
      await page.getByRole('dialog', { name: /Natal/ }).waitFor();
    });
    await tentar(page, 'natal-jogo', async () => {
      await page.getByRole('dialog', { name: /Natal/ }).getByRole('button', { name: 'Jogar' }).click();
      await page.locator('.pp-tela').waitFor();
    });
    await page.getByRole('button', { name: 'Sair do jogo' }).click().catch(() => undefined);
    await fecharTudo(page);
    await tentar(page, 'criar-insignia-grupo', async () => {
      await page.getByRole('button', { name: 'Opções do servidor' }).click();
      await page.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
      await abrirSecao(page.locator('dialog[open]'), 'Insígnias');
      await page.getByRole('button', { name: '+ Criar insígnia' }).click();
      await page.getByRole('dialog', { name: 'Criar insígnia' }).waitFor();
    });
    await fecharTudo(page);
    await tentar(page, 'criar-cargo', async () => {
      await page.getByRole('button', { name: 'Opções do servidor' }).click();
      await page.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
      await abrirSecao(page.locator('dialog[open]'), 'Cargos');
      await page.getByRole('button', { name: '+ Criar cargo' }).click();
    });
    await fecharTudo(page);
    await tentar(page, 'permissoes-canal', async () => {
      await page.locator('.channels__body').getByRole('button', { name: 'geral' }).click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Editar canal' }).click();
      await page.locator('dialog.ec[open] .ec-nav__item', { hasText: 'Permissões' }).click();
    });
    await fecharTudo(page);
    await tentar(page, 'galeria', async () => {
      const aba = page.getByRole('tab', { name: 'Mídia' });
      if (!(await aba.isVisible())) await page.getByRole('button', { name: 'Painel da direita' }).first().click();
      await page.getByRole('tab', { name: 'Mídia' }).click();
    });
    await fecharTudo(page);
    await tentar(page, 'chamada', async () => {
      await page.locator('.channels__body').getByRole('button', { name: 'Sala Principal' }).click();
      await page.locator('.room__controls').waitFor();
    });
    await tentar(page, 'previa-camera', async () => {
      await page.locator('.room__controls').getByRole('button', { name: 'Ligar câmera' }).click();
      await page.getByRole('dialog', { name: 'Ligar câmera' }).waitFor();
    });
    await fecharTudo(page);
    await tentar(page, 'mesa-de-sons', async () => {
      await page.getByRole('button', { name: 'Mesa de sons' }).click();
    });
    await fecharTudo(page);
    await page.locator('.room__controls').getByRole('button', { name: 'Sair da chamada' }).click().catch(() => undefined);

    // Configurações do grupo: todas as seções.
    await tentar(page, 'config-grupo', async () => {
      await page.getByRole('button', { name: 'Opções do servidor' }).click();
      await page.getByRole('menuitem', { name: 'Configurações do servidor' }).click();
    });
    const nomesGrupo = await page.locator('dialog[open] .settings__nav-item').allInnerTexts().catch(() => []);
    for (const [i, n] of nomesGrupo.entries()) {
      await tentar(page, `config-grupo-${n.trim()}`, async () => {
        const b = page.locator('dialog[open] .settings__nav-item').nth(i);
        if (!(await b.isVisible())) await page.locator('dialog[open] .settings__back').click();
        await b.click();
      });
    }
    await fecharTudo(page);

    // Configurações: todas as seções.
    await tentar(page, 'config', async () => {
      await page.getByRole('button', { name: 'Configurações', exact: true }).first().click();
      await page.getByRole('dialog', { name: 'Configurações' }).waitFor();
    });
    const nomes = await page.locator('dialog.settings .settings__nav-item:not(.settings__signout)').allInnerTexts().catch(() => []);
    for (const [i, n] of nomes.entries()) {
      await tentar(page, `config-${n.trim()}`, async () => {
        const b = page.locator('dialog.settings .settings__nav-item:not(.settings__signout)').nth(i);
        if (!(await b.isVisible())) await page.locator('dialog.settings .settings__back').click();
        await b.click();
      });
    }
    await fecharTudo(page);

    // Privado e Amigos.
    await tentar(page, 'privado', async () => {
      await page.locator('.group-bar__home').click();
    });
    await tentar(page, 'amigos', async () => {
      await page.locator('[data-tela="amigos"]:visible').click();
    });
    await tentar(page, 'adicionar-amigo', async () => {
      await page.getByRole('tab', { name: /Adicionar/ }).click();
    });
    await fecharTudo(page);
  }
  await ctx.close();
  await bctx.close();
});
