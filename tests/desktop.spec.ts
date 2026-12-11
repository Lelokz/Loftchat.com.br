import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { irParaOChat,
  activeGroupId,
  createAccountViaRest,
  createGroupThroughUi,
  limparTudo,
  newAccount,
  sendMessageThroughUi,
  signInThroughUi,
  signUpFromInviteUi,
  signUpThroughUi,
  resolveTokens,
  abrirOGrupo,
} from './helpers';
import type { TestAccount } from './helpers';
import { avisar, canaisDoGrupo, comoDono, lerComoDono, ligarCarteiroLocal } from './carteiro-local';
import { MEDIA_ARGS } from '../playwright.config';

/**
 * Janela do Loft (desktop/, Electron) — etapa 1 do app de computador.
 *
 * A janela é aberta de verdade, com uma pasta de dados descartável. Desde a
 * etapa 9a ela abre o chat EMBUTIDO (`app://loftchat/`), como o programa
 * instalado: o `vite build` é feito uma vez aqui, apontado para o emulador.
 */

const PASTA = join(import.meta.dirname, '..', 'desktop');
const BINARIO = join(
  PASTA,
  'node_modules',
  'electron',
  'dist',
  process.platform === 'win32' ? 'electron.exe' : 'electron',
);

test.skip(!existsSync(BINARIO), 'Electron não instalado em desktop/');

/*
 * MUDO, SEMPRE. O Xvfb esconde a tela, não o som: o microfone falso bipa, e
 * numa chamada entre a janela e o navegador o bipe sai no alto-falante de
 * verdade (aconteceu em 15/11/2026).
 */
test.use({ launchOptions: { args: MEDIA_ARGS } });

const accounts: TestAccount[] = [];
let chatEmbutido: string;

test.beforeAll(() => {
  // O mesmo build do programa, mas falando com o emulador deste teste.
  chatEmbutido = mkdtempSync(join(process.env['LOFT_TMP'] ?? tmpdir(), 'loft-chat-'));
  execFileSync('npx', ['vite', 'build', '--outDir', chatEmbutido, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: join(import.meta.dirname, '..'),
    env: {
      ...process.env,
      VITE_USE_EMULATOR: `${process.env['FIREBASE_AUTH_EMULATOR_HOST']}|${process.env['FIRESTORE_EMULATOR_HOST']}`,
    },
    stdio: 'inherit',
  });
});

let app: ElectronApplication;
let janela: Page;
let dados: string;

test.beforeEach(async () => {
  dados = mkdtempSync(join(process.env['LOFT_TMP'] ?? tmpdir(), 'loft-janela-'));
  // O terminal do VS Code define ELECTRON_RUN_AS_NODE, que faz o Electron
  // rodar como Node em vez de abrir janela.
  const { ELECTRON_RUN_AS_NODE: _fora, ...ambiente } = process.env;
  /*
   * O microfone falso esconde TODOS os dispositivos de áudio, inclusive o
   * microfone virtual do venmic. O teste do som do PC abre sem ele, com o
   * microfone padrão apontado para o alto-falante de mentira (nunca o
   * microfone de verdade da máquina), e a saída também para lá. Esse teste
   * não tem ninguém na chamada: o Loft só toca o silêncio que o teste manda.
   */
  const semFalso = test.info().titlePath.includes('som do PC no Linux');
  app = await electron.launch({
    executablePath: BINARIO,
    args: semFalso ? [PASTA] : [PASTA, '--use-fake-device-for-media-stream', '--mute-audio'],
    env: {
      ...ambiente,
      LOFT_PASTA: chatEmbutido,
      LOFT_DADOS: dados,
      // O tom de teste toca num alto-falante de mentira, que não é o padrão.
      LOFT_AUDIO_TESTE: '1',
      // As notificações ficam guardadas para o teste, nunca na tela de verdade.
      LOFT_AVISOS_TESTE: '1',
      // 1.0: os atalhos aceitam tecla de mentira (o Xvfb não entrega a de verdade).
      LOFT_ATALHOS_TESTE: '1',
      // 0.12.0: um jogo "aberto" de mentira (o teste do jogando agora).
      ...(test.info().title.startsWith('jogando agora')
        ? { LOFT_JOGO_TESTE: JSON.stringify({ nome: 'Terraria', loja: 'Steam', steamId: 105600 }) }
        : {}),
      ...(semFalso
        ? { PULSE_SOURCE: 'loft-teste-mudo.monitor', PULSE_SINK: 'loft-teste-mudo' }
        : {}),
    } as Record<string, string>,
  });
  janela = await app.firstWindow();
  if (!semFalso) {
    // Segunda trava de silêncio: toda página da janela nasce muda.
    const mudo = await app.evaluate(({ app: eletron, webContents }) => {
      eletron.on('web-contents-created', (_evento, conteudo) => conteudo.setAudioMuted(true));
      for (const conteudo of webContents.getAllWebContents()) conteudo.setAudioMuted(true);
      return eletron.commandLine.hasSwitch('mute-audio');
    });
    expect(mudo, 'a janela de teste precisa abrir muda').toBe(true);
  }
});

test.afterEach(async () => {
  await app.close();
  rmSync(dados, { recursive: true, force: true });
});

test.afterAll(async () => {
  await limparTudo(accounts, 'desktop — limpeza');
  rmSync(chatEmbutido, { recursive: true, force: true });
});

// 0.20 BUG: o Loft atrás de outra janela gastava um núcleo inteiro desenhando enfeites.
test('enfeites: no máximo 30 quadros por segundo, e parados com o Loft atrás de outra janela', async () => {
  await expect(janela.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible({ timeout: 30_000 });
  await janela.evaluate(() => {
    const caixa = document.createElement('div');
    caixa.style.cssText = 'position:fixed;left:40px;top:60px;z-index:99';
    caixa.innerHTML =
      '<span class="cos cos--aura cos-aura--aura-arcoiris cos--moldura cos-moldura--aro-fogo"><i style="width:60px;height:60px"></i></span><b class="nome-brilho nome-brilho--roxo">Nome que brilha</b>';
    document.body.append(caixa);
  });
  // Quantas animações sem fim andaram, e quantas posições diferentes a primeira teve, em 1 segundo.
  const medir = () =>
    janela.evaluate(async () => {
      const lista = document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity);
      const comeco = lista.map((a) => Number(a.currentTime));
      const posicoes = new Set<number>();
      const fim = performance.now() + 1000;
      while (performance.now() < fim) {
        posicoes.add(Number(lista[0]?.currentTime));
        await new Promise((r) => setTimeout(r, 4));
      }
      return { andaram: lista.filter((a, n) => Number(a.currentTime) !== comeco[n]).length, quadros: posicoes.size };
    });
  const rodando = async () => (await medir()).andaram;
  const gasto = async (): Promise<number> => {
    const soma = () => app.evaluate(({ app: e }) => e.getAppMetrics().reduce((s, m) => s + m.cpu.percentCPUUsage, 0));
    await soma();
    await janela.waitForTimeout(3000);
    return soma();
  };
  await expect.poll(rodando).toBe(3);
  // No máximo 30 quadros por segundo, seja qual for o monitor.
  const { quadros } = await medir();
  expect(quadros).toBeGreaterThan(10);
  expect(quadros).toBeLessThanOrEqual(33);
  const naFrente = await gasto();
  // O Playwright finge que a página está sempre em foco: o foco muda à mão.
  const foco = (tem: boolean) =>
    janela.evaluate((t) => {
      document.hasFocus = () => t;
      window.dispatchEvent(new Event(t ? 'focus' : 'blur'));
    }, tem);
  await foco(false);
  await expect.poll(rodando).toBe(0);
  const atras = await gasto();
  console.log(`processador: na frente ${naFrente.toFixed(1)}%, atrás ${atras.toFixed(1)}%`);
  expect(atras).toBeLessThan(naFrente / 2);
  await foco(true);
  await expect.poll(rodando).toBe(3);
});

// 07/12 BUG: a janela inteira escutava a rodinha sem `passive`, e toda rolagem esperava o programa desocupar.
test('rodinha: só a faixa de lado segura a rolagem, e ela continua rolando de lado', async () => {
  await expect(janela.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible({ timeout: 30_000 });
  await janela.evaluate(() => {
    const faixa = document.createElement('div');
    faixa.id = 'prova-lado';
    faixa.style.cssText = 'position:fixed;left:40px;top:60px;width:300px;height:60px;z-index:99;overflow-x:auto;overflow-y:hidden';
    faixa.innerHTML = '<div style="width:2000px;height:40px"></div>';
    document.body.append(faixa);
  });
  await janela.mouse.move(150, 80);
  await janela.mouse.wheel(0, 300);
  await expect.poll(() => janela.evaluate(() => document.querySelector('#prova-lado')!.scrollLeft)).toBeGreaterThan(200);

  // Quem ainda faz a rolagem esperar, perguntando ao próprio Chromium.
  const cdp = await janela.context().newCDPSession(janela);
  const seguram = async (expression: string): Promise<number> => {
    const { result } = await cdp.send('Runtime.evaluate', { expression });
    const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId! });
    return listeners.filter((l) => /wheel|touchstart|touchmove/.test(l.type) && !l.passive).length;
  };
  expect(await seguram("document.querySelector('#prova-lado')")).toBe(1);
  for (const alvo of ['window', 'document', 'document.documentElement', 'document.body']) {
    expect(await seguram(alvo), alvo).toBe(0);
  }
});

test('a janela abre o Loft', async () => {
  await expect(janela.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible({
    timeout: 30_000,
  });
  expect(await janela.title()).toContain('Loft');
  // O chat embutido (etapa 9a), não um site.
  expect(janela.url()).toMatch(/^app:\/\/loftchat\//);
  // Sem barra de menu do Electron.
  expect(await app.evaluate(({ Menu }) => Menu.getApplicationMenu())).toBeNull();

  // Rota interna (o chat tem /convite/…): o programa entrega o chat, não um erro.
  await janela.goto('app://loftchat/convite/ABCD2345');
  await expect(janela.locator('body')).not.toBeEmpty();
  await expect(janela.locator('#app, .auth, .invite, main').first()).toBeVisible({ timeout: 30_000 });
  // Arquivo que não existe fora da pasta: nada vaza.
  const fora = await janela.evaluate(async () => (await fetch('app://loftchat/..%2F..%2Fpackage.json')).text());
  expect(fora).not.toContain('"loft-desktop"');

  // 0.10.0: a proteção contra print (visualização única) liga e desliga sem quebrar a janela.
  await janela.evaluate(() => {
    const d = (window as unknown as { loftDesktop: { protegerTela: (l: boolean) => void } }).loftDesktop;
    d.protegerTela(true);
    d.protegerTela(false);
  });
  await expect(janela.locator('body')).not.toBeEmpty();
});

test('janela e navegador conversam: a mesma conta troca mensagens nos dois sentidos', async ({
  browser,
}) => {
  const conta = newAccount('Janela');
  accounts.push(conta);

  await signUpThroughUi(janela, conta);
  await createGroupThroughUi(janela, 'Servidor da janela');
  await sendMessageThroughUi(janela, 'oi da janela');
  await expect(janela.getByText('oi da janela')).toBeVisible();

  const contexto = await browser.newContext();
  const navegador = await contexto.newPage();
  await navegador.goto('/');
  await signInThroughUi(navegador, conta);
  await abrirOGrupo(navegador);
  await expect(navegador.locator('.channels__group-name')).toHaveText('Servidor da janela', {
    timeout: 30_000,
  });
  await expect(navegador.getByText('oi da janela')).toBeVisible({ timeout: 15_000 });
  // A ponte da janela só existe na janela.
  expect(await navegador.evaluate(() => 'loftDesktop' in window)).toBe(false);
  expect(await janela.evaluate(() => 'loftDesktop' in window)).toBe(true);

  await sendMessageThroughUi(navegador, 'oi do navegador');
  await expect(janela.getByText('oi do navegador')).toBeVisible({ timeout: 15_000 });

  await contexto.close();
});

test('link de fora abre no navegador, e o microfone funciona dentro do Loft', async () => {
  await expect(janela.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible({
    timeout: 30_000,
  });

  await app.evaluate(({ shell }) => {
    const abertos: string[] = [];
    (globalThis as unknown as { abertos: string[] }).abertos = abertos;
    shell.openExternal = async (url: string) => {
      abertos.push(url);
    };
  });

  await janela.evaluate(() => window.open('https://example.com/fora', '_blank'));
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { abertos: string[] }).abertos))
    .toEqual(['https://example.com/fora']);
  expect(app.windows()).toHaveLength(1);

  const temAudio = await janela.evaluate(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ok = stream.getAudioTracks().length > 0;
    stream.getTracks().forEach((t) => t.stop());
    return ok;
  });
  expect(temAudio).toBe(true);
});

/* --- etapa 2: seletor de tela ------------------------------------------- */

/** Uma segunda janela, com cor chapada, para ter o que transmitir. */
async function abrirPalco(): Promise<void> {
  /*
   * Numa tela sem gerenciador de janelas (xvfb-run puro) o Electron não lista
   * NADA — o próprio Electron pula esse caso nos testes dele. Rode via
   * scripts/tela-de-teste.sh, que sobe o metacity junto.
   */
  const fontes = await app.evaluate(async ({ desktopCapturer }) =>
    (await desktopCapturer.getSources({ types: ['screen'] })).length,
  );
  test.skip(fontes === 0, 'tela sem gerenciador de janelas: use scripts/tela-de-teste.sh');

  await app.evaluate(({ BrowserWindow }) => {
    const palco = new BrowserWindow({ width: 640, height: 360, x: 0, y: 0 });
    void palco.loadURL(
      'data:text/html,<title>PalcoDeTeste</title><body style="margin:0;background:%2333aa77"></body>',
    );
  });
  await expect.poll(() => app.windows().length).toBe(2);
}

async function entrarNaSala(pagina: Page): Promise<void> {
  await pagina.locator('.channels__body').getByRole('button', { name: 'Sala Principal' }).click();
  await expect(pagina.locator('.room')).toBeVisible({ timeout: 30_000 });
}

test('seletor: mostra telas e janelas, esconde a própria janela do Loft, e desistir não transmite', async () => {
  const conta = newAccount('Seletor');
  accounts.push(conta);
  await signUpThroughUi(janela, conta);
  await createGroupThroughUi(janela, 'Servidor seletor');
  await abrirPalco();
  await entrarNaSala(janela);

  await janela.getByRole('button', { name: 'Compartilhar tela' }).click();
  const seletor = janela.getByRole('dialog');
  await expect(seletor.getByRole('heading', { name: 'Compartilhar tela' })).toBeVisible();
  await expect(seletor.locator('.screen-picker__heading', { hasText: 'Telas' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(seletor.locator('.screen-picker__card', { hasText: 'PalcoDeTeste' })).toBeVisible();
  // A janela do Loft não aparece: transmitir ela mesma vira túnel.
  const titulo = await janela.title();
  // Pelo nome EXATO: uma aba do Loftchat aberta no navegador do PC também aparece, e pode.
  await expect(seletor.locator(`.screen-picker__card[title="${titulo}"]`)).toHaveCount(0);

  // Sem escolher, o botão fica travado.
  await expect(seletor.getByRole('button', { name: 'Transmitir' })).toBeDisabled();
  await seletor.locator('.screen-picker__card', { hasText: 'PalcoDeTeste' }).click();
  await expect(seletor.getByRole('button', { name: 'Transmitir' })).toBeEnabled();

  // Desistir fecha sem transmitir e sem mensagem de erro.
  await seletor.getByRole('button', { name: 'Cancelar' }).click();
  await expect(seletor).toBeHidden();
  await expect(janela.locator('.room__preview')).toHaveCount(0);
  await expect(janela.locator('.toast')).toHaveCount(0);

  // E depois de desistir, um getDisplayMedia por fora não pega tela nenhuma.
  const recusado = await janela.evaluate(() =>
    navigator.mediaDevices.getDisplayMedia({ video: true }).then(
      () => 'capturou',
      (erro: Error) => erro.name,
    ),
  );
  expect(recusado).not.toBe('capturou');
});

test.describe('seletor: transmitir pela janela', () => {
  // Mesmo defeito conhecido da etapa 9 (vídeo que às vezes não chega na
  // negociação inicial) — ver loft.spec.ts, "chegada da faixa de vídeo".
  test.describe.configure({ retries: 2 });

  test('a janela transmite outra janela pelo seletor e o amigo no navegador recebe o vídeo', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const dono = newAccount('Dono janela');
    const amigo = newAccount('Amigo navegador');
    accounts.push(dono, amigo);

    await signUpThroughUi(janela, dono);
    await createGroupThroughUi(janela, 'Servidor tela');
    await janela.getByRole('button', { name: 'Opções do servidor' }).click();
    await janela.getByRole('menuitem', { name: 'Convidar pessoas' }).click();
    const link = janela.locator('.modal__link');
    await expect(link).toBeVisible({ timeout: 30_000 });
    // No programa o link de convite é o do SITE público (etapa 9a), nunca o app://.
    expect(await link.inputValue()).toMatch(/^https:\/\/loftchat\.com\.br\/convite\//);
    const convite = new URL(await link.inputValue()).pathname;
    await janela.getByRole('button', { name: 'Fechar', exact: true }).first().click();

    const contexto = await browser.newContext();
    const navegador = await contexto.newPage();
    await navegador.goto(convite);
    await signUpFromInviteUi(navegador, amigo);
    await navegador.getByRole('button', { name: 'Entrar no servidor' }).click({ timeout: 30_000 });
    await expect(navegador.locator('.channels__group-name')).toHaveText('Servidor tela', {
      timeout: 30_000,
    });
    await irParaOChat(navegador);

    await abrirPalco();
    await entrarNaSala(janela);
    await entrarNaSala(navegador);
    await expect(janela.locator('#voice-audio audio')).toHaveCount(1, { timeout: 30_000 });
    await expect(navegador.locator('#voice-audio audio')).toHaveCount(1, { timeout: 30_000 });
    // Na janela, a voz dos outros toca sozinha: sem o aviso de áudio bloqueado.
    await expect(janela.getByText('bloqueou o áudio automático')).toHaveCount(0);

    await janela.getByRole('button', { name: 'Compartilhar tela' }).click();
    const seletor = janela.getByRole('dialog');
    await seletor.locator('.screen-picker__card', { hasText: 'PalcoDeTeste' }).click();
    await seletor.getByRole('button', { name: 'Transmitir' }).click();
    await expect(seletor).toBeHidden();

    // Quem transmite vê a miniatura, com o nome da janela escolhida.
    await expect(janela.locator('.room__preview')).toBeVisible({ timeout: 30_000 });
    await expect(janela.locator('.room__preview-label')).toContainText('PalcoDeTeste');

    // O amigo recebe pixel de verdade.
    await expect(navegador.locator('.room__video-slot video')).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(
        () =>
          navegador.evaluate(
            () => document.querySelector<HTMLVideoElement>('.room__video-slot video')?.videoWidth ?? 0,
          ),
        { timeout: 60_000, message: 'o vídeo precisa ter dimensão real' },
      )
      .toBeGreaterThan(0);

    // Proposta A: o canal de voz do amigo ganha o selo AO VIVO.
    await expect(navegador.locator('.channels__body .channel__on-air')).toHaveText('AO VIVO');

    await janela.getByRole('button', { name: 'Parar de transmitir' }).click();
    await expect(janela.locator('.room__preview')).toHaveCount(0, { timeout: 15_000 });
    await expect(navegador.locator('.channel__on-air')).toHaveCount(0, { timeout: 15_000 });
    await contexto.close();
  });
});

/* --- etapa 3: som do PC no Linux (venmic) -------------------------------- */

/*
 * SEM SOM NENHUM SAIR. O tom de teste toca num alto-falante DE MENTIRA
 * (null sink do PipeWire), com ligação automática DESLIGADA: ele só é ligado,
 * à mão, a esse ralo. Antes de seguir, o teste confere que o tom não está
 * ligado a mais nada.
 */
const RALO = 'loft-teste-mudo';

interface NoPw {
  id: number;
  type: string;
  info?: {
    props?: Record<string, string | number>;
    'output-node-id'?: number;
    'input-node-id'?: number;
  };
}

function pwDump(): NoPw[] {
  return JSON.parse(execFileSync('pw-dump', { encoding: 'utf-8' })) as NoPw[];
}

function idsDoNo(nome: string): number[] {
  return pwDump()
    .filter((o) => o.type === 'PipeWire:Interface:Node' && o.info?.props?.['node.name'] === nome)
    .map((o) => o.id);
}

/** Quem está ligado em quem: pares [nó de saída, nó de entrada]. */
function ligacoes(): Array<[number, number]> {
  return pwDump()
    .filter((o) => o.type === 'PipeWire:Interface:Link')
    .map((o) => [o.info?.['output-node-id'] ?? -1, o.info?.['input-node-id'] ?? -1]);
}

function apagarRalo(): void {
  for (const id of idsDoNo(RALO)) execFileSync('pw-cli', ['destroy', String(id)]);
}

/** WAV de 60 s, 440 Hz, baixinho — para o analisador ter o que medir. */
function tomDeTeste(pasta: string): string {
  const taxa = 48000;
  const amostras = taxa * 60;
  const wav = Buffer.alloc(44 + amostras * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + amostras * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(taxa, 24);
  wav.writeUInt32LE(taxa * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(amostras * 2, 40);
  for (let i = 0; i < amostras; i += 1) {
    wav.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / taxa) * 3000), 44 + i * 2);
  }
  const arquivo = join(pasta, 'tom.wav');
  writeFileSync(arquivo, wav);
  return arquivo;
}

function temPipeWire(): boolean {
  if (process.platform !== 'linux') return false;
  try {
    execFileSync('pw-cli', ['info', '0'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

test.describe('som do PC no Linux', () => {
  test.skip(!temPipeWire(), 'só no Linux com PipeWire');

  let tocador: ChildProcess | null = null;

  test.beforeEach(() => {
    apagarRalo();
    execFileSync('pw-cli', [
      'create-node',
      'adapter',
      `{ factory.name=support.null-audio-sink node.name=${RALO} media.class=Audio/Sink ` +
        'audio.position=[FL FR] object.linger=true priority.session=0 priority.driver=0 }',
    ]);
  });

  test.afterEach(() => {
    tocador?.kill();
    tocador = null;
    apagarRalo();
  });

  test('a janela manda o som do PC junto da tela, e o som do próprio Loft fica de fora', async () => {
    test.setTimeout(120_000);
    const conta = newAccount('Som');
    accounts.push(conta);
    await signUpThroughUi(janela, conta);
    await createGroupThroughUi(janela, 'Servidor som');
    await abrirPalco();
    await entrarNaSala(janela);

    // Trava: nenhum microfone DE VERDADE ligado em nada do teste.
    await janela.waitForTimeout(1000);
    const microfonesReais = new Set(
      pwDump()
        .filter((o) => String(o.info?.props?.['node.name'] ?? '').startsWith('alsa_input'))
        .map((o) => o.id),
    );
    const pidsDaJanela = new Set(
      (await app.evaluate(({ app: eletron }) => eletron.getAppMetrics().map((p) => p.pid))).map(String),
    );
    const nosDaJanela = new Set(
      pwDump()
        .filter((o) => pidsDaJanela.has(String(o.info?.props?.['application.process.id'])))
        .map((o) => o.id),
    );
    expect(
      ligacoes().some(([saida, entrada]) => microfonesReais.has(saida) && nosDaJanela.has(entrada)),
      'o teste não pode usar o microfone de verdade',
    ).toBe(false);

    // O tom nasce DESLIGADO de tudo e é ligado à mão, só no ralo.
    tocador = spawn('pw-play', ['-P', '{ node.autoconnect=false node.name=loft-teste-tom }', tomDeTeste(dados)], {
      stdio: 'ignore',
    });
    // A saída do tom aparece um instante depois do nó.
    await expect
      .poll(() => execFileSync('pw-link', ['-o'], { encoding: 'utf-8' }).includes('loft-teste-tom:'), {
        timeout: 10_000,
      })
      .toBe(true);
    for (const lado of ['FL', 'FR']) {
      execFileSync('pw-link', ['loft-teste-tom:output_MONO', `${RALO}:playback_${lado}`]);
    }
    const [tom] = idsDoNo('loft-teste-tom');
    const [ralo] = idsDoNo(RALO);
    expect(
      ligacoes().filter(([saida]) => saida === tom).every(([, entrada]) => entrada === ralo),
      'o tom de teste só pode estar ligado ao alto-falante de mentira',
    ).toBe(true);

    /*
     * O Loft precisa ter uma saída de som DE VERDADE para provar que ela fica
     * de fora: ele toca SILÊNCIO (volume zero), e no alto-falante de mentira.
     */
    await janela.evaluate(() => {
      const contexto = new AudioContext();
      const ganho = contexto.createGain();
      ganho.gain.value = 0;
      const oscilador = contexto.createOscillator();
      oscilador.connect(ganho).connect(contexto.destination);
      oscilador.start();
      (window as unknown as { silencio: AudioContext }).silencio = contexto;
    });
    const pidAudio = await app.evaluate(
      ({ app: eletron }) => eletron.getAppMetrics().find((p) => p.name === 'Audio Service')?.pid,
    );
    expect(pidAudio).toBeDefined();
    const saidaDoLoftAgora = () =>
      pwDump().find(
        (o) =>
          o.type === 'PipeWire:Interface:Node' &&
          String(o.info?.props?.['application.process.id']) === String(pidAudio) &&
          o.info?.props?.['media.class'] === 'Stream/Output/Audio',
      )?.id;
    await expect.poll(saidaDoLoftAgora, { timeout: 10_000 }).toBeDefined();
    const saidaDoLoft = saidaDoLoftAgora()!;
    await expect
      .poll(() => ligacoes().filter(([saida]) => saida === saidaDoLoft).map(([, entrada]) => entrada), {
        timeout: 10_000,
      })
      .toEqual(expect.arrayContaining([ralo]));
    expect(
      ligacoes().filter(([saida]) => saida === saidaDoLoft).every(([, entrada]) => entrada === ralo),
      'a saída do Loft no teste só pode ir para o alto-falante de mentira',
    ).toBe(true);

    await janela.getByRole('button', { name: 'Compartilhar tela' }).click();
    const seletor = janela.getByRole('dialog');
    await seletor.locator('.screen-picker__card', { hasText: 'PalcoDeTeste' }).click();
    await seletor.getByRole('button', { name: 'Transmitir' }).click();
    await expect(janela.locator('.room__preview')).toBeVisible({ timeout: 30_000 });

    // A transmissão leva uma faixa de áudio: o microfone virtual do venmic.
    const rotulo = await janela.evaluate(() => {
      const video = document.querySelector<HTMLVideoElement>('.room__preview video');
      const stream = video?.srcObject as MediaStream | null;
      return stream?.getAudioTracks()[0]?.label ?? null;
    });
    expect(rotulo).toBe('vencord-screen-share');

    // O tom chega no microfone virtual (som de verdade, não faixa vazia).
    const nivel = await janela.evaluate(async () => {
      const video = document.querySelector<HTMLVideoElement>('.room__preview video');
      const stream = new MediaStream((video!.srcObject as MediaStream).getAudioTracks());
      const contexto = new AudioContext();
      const analisador = contexto.createAnalyser();
      contexto.createMediaStreamSource(stream).connect(analisador);
      const dados = new Float32Array(analisador.fftSize);
      let maior = 0;
      for (let i = 0; i < 30; i += 1) {
        await new Promise((pronto) => setTimeout(pronto, 100));
        analisador.getFloatTimeDomainData(dados);
        for (const v of dados) maior = Math.max(maior, Math.abs(v));
      }
      await contexto.close();
      return maior;
    });
    expect(nivel, 'o som do PC precisa chegar na transmissão').toBeGreaterThan(0.01);

    // Entrou uma cópia do tom no microfone virtual...
    const copias = (no: number) =>
      pwDump().filter(
        (o) =>
          o.type === 'PipeWire:Interface:Node' &&
          String(o.info?.props?.['node.name'] ?? '').startsWith(`venmic-loopback-capture-${no}-`),
      );
    expect(copias(tom!).length, 'o tom precisa entrar').toBeGreaterThan(0);
    // ...e nenhuma da saída de som do próprio Loft.
    expect(copias(saidaDoLoft).length, 'o som do Loft não pode entrar').toBe(0);

    // Parar desliga o microfone virtual.
    await janela.getByRole('button', { name: 'Parar de transmitir' }).click();
    await expect.poll(() => idsDoNo('vencord-screen-share').length, { timeout: 10_000 }).toBe(0);
  });
});

test('notificações no PC: fechar deixa na bandeja, avisa mensagem nova e o clique abre a conversa', async () => {
  test.setTimeout(180_000);
  const desligarCarteiro = await ligarCarteiroLocal();
  try {
    const beto = newAccount('Beto PC');
    const ana = newAccount('Ana PC');
    accounts.push(beto, ana);
    await createAccountViaRest(ana);
    await signUpThroughUi(janela, beto);
    await resolveTokens(beto);
    await createGroupThroughUi(janela, 'Turma do PC');
    const grupo = await activeGroupId(janela);
    const canais = await canaisDoGrupo(grupo);
    const geral = canais.find((c) => c.nome === 'geral')!;
    const anuncios = canais.find((c) => c.nome === 'anúncios')!;
    await comoDono(`memberships/${grupo}_${ana.uid}`, { groupId: grupo, memberId: ana.uid!, role: 'member' });
    await comoDono(`users/${ana.uid}`, { uid: ana.uid!, displayName: ana.displayName });

    // O programa se anotou como aparelho "pc" da conta.
    await expect
      .poll(async () => JSON.stringify((await lerComoDono(`aparelhos/${beto.uid}`)) ?? {}), { timeout: 20_000 })
      .toContain('"pc"');

    const mandar = async (id: string, canal: string, texto: string): Promise<void> => {
      await comoDono(`messages/${id}`, {
        groupId: grupo,
        channelId: canal,
        authorId: ana.uid!,
        kind: 'text',
        body: texto,
        sentAt: new Date().toISOString(),
      });
      expect((await avisar(ana.idToken!, { tipo: 'grupo', id })).status).toBe(202);
    };
    const avisos = (): Promise<{ titulo: string; corpo: string; rota: string }[]> =>
      app.evaluate(() => (globalThis as unknown as { avisosDeTeste: { titulo: string; corpo: string; rota: string }[] }).avisosDeTeste);

    // Olhando o #geral com a janela na frente: mensagem do #geral não avisa.
    if (await janela.evaluate(() => document.hasFocus())) {
      await mandar(`pc1${Date.now()}`, geral.id, 'aqui no geral');
      await expect.poll(async () => JSON.stringify((await lerComoDono(`avisos/${beto.uid}`)) ?? {})).toContain('aqui no geral');
      await janela.waitForTimeout(1500);
      expect(await avisos()).toHaveLength(0);
    }

    // Fechar a janela: o programa continua (na bandeja), só escondido.
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
    await expect
      .poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => w.isVisible())))
      .toEqual([false]);

    // Mensagem nova com a janela escondida: notificação com nome, onde, hora e texto.
    await mandar(`pc2${Date.now()}`, anuncios.id, 'reunião amanhã às 19h');
    await expect.poll(avisos, { timeout: 20_000 }).toHaveLength(1);
    const [aviso] = await avisos();
    expect(aviso!.titulo).toBe(ana.displayName);
    expect(aviso!.corpo).toMatch(/^Turma do PC · #anúncios · \d{2}:\d{2}\nreunião amanhã às 19h$/);
    expect(aviso!.rota).toBe(`grupo/${grupo}/${anuncios.id}`);

    // O clique na notificação: a janela volta e abre o #anúncios.
    await app.evaluate(({ BrowserWindow }, rota) => {
      const w = BrowserWindow.getAllWindows()[0]!;
      w.show();
      w.webContents.send('loft:abrir-aviso', rota);
    }, aviso!.rota);
    await expect
      .poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isVisible()))
      .toBe(true);
    await expect(janela.locator('.chat__title').first()).toContainText(
      'anúncios',
      { timeout: 15_000 },
    );
  } finally {
    desligarCarteiro();
  }
});

test('Configurações → Notificações: desligar tira o PC da lista, ligar põe de volta', async () => {
  test.setTimeout(120_000);
  const conta = newAccount('Chave avisos');
  accounts.push(conta);
  await signUpThroughUi(janela, conta);
  await resolveTokens(conta);
  const lista = async (): Promise<string> => JSON.stringify((await lerComoDono(`aparelhos/${conta.uid}`)) ?? {});
  await expect.poll(lista, { timeout: 20_000 }).toContain('"pc"');

  await janela.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  await janela.getByRole('button', { name: 'Notificações' }).click();
  const chave = janela.getByRole('switch', { name: 'Avisar quando chegar mensagem' });
  await expect(chave).toHaveAttribute('aria-checked', 'true');
  await janela.screenshot({ path: 'test-results/notificacoes/configuracoes-pc.png' });

  await chave.click();
  await expect(chave).toHaveAttribute('aria-checked', 'false');
  await expect.poll(lista, { timeout: 20_000 }).not.toContain('"pc"');

  await chave.click();
  await expect(chave).toHaveAttribute('aria-checked', 'true');
  await expect.poll(lista, { timeout: 20_000 }).toContain('"pc"');
});

test('janela própria (0.7.0): botões, maximizar, puxar a borda e Configurações → Sistema e Desempenho (1.0)', async () => {
  test.setTimeout(150_000);
  // Antes de entrar: a faixa do topo com os 3 botões; janela sem a barra do sistema.
  await expect(janela.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible({ timeout: 30_000 });
  const raiz = janela.locator('html');
  await expect(raiz).toHaveClass(/janela-propria/);
  if (process.platform === 'linux') await expect(raiz).toHaveClass(/janela-redonda/);
  await expect(janela.locator('.janela-flutuante .janela-botoes__fechar')).toBeVisible();

  // Puxar a borda da direita 120px aumenta a janela (Linux com cantos redondos).
  if (process.platform === 'linux') {
    const antes = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getBounds());
    const caixa = (await janela.locator('.janela-borda--l').boundingBox())!;
    const x = caixa.x + caixa.width / 2;
    const y = caixa.y + caixa.height / 2;
    await janela.mouse.move(x, y);
    await janela.mouse.down();
    for (let i = 1; i <= 6; i++) await janela.mouse.move(x + i * 20, y);
    await janela.mouse.up();
    await expect
      .poll(async () => (await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getBounds())).width)
      .toBeGreaterThan(antes.width + 60);
  }

  const conta = newAccount('Janela PC');
  accounts.push(conta);
  await signUpThroughUi(janela, conta);
  await createGroupThroughUi(janela, 'Servidor da janela');

  // Dentro do app: os botões no fim da barra de cima (a faixa solta some).
  const barra = janela.locator('.group-bar .janela-botoes');
  await expect(barra).toBeVisible();
  await expect(janela.locator('.janela-flutuante')).toBeHidden();
  await barra.getByRole('button', { name: 'Maximizar' }).click();
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isMaximized())).toBe(true);
  await expect(raiz).toHaveClass(/janela-maximizada/);
  await barra.getByRole('button', { name: 'Restaurar' }).click();
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isMaximized())).toBe(false);

  // Configurações → Sistema (1.0; era "Janela e bandeja"): muda na hora e guarda no arquivo do PC.
  await janela.locator('.coluna-pe').getByRole('button', { name: 'Configurações' }).click();
  const d = janela.getByRole('dialog', { name: 'Configurações' });
  await expect(d.getByRole('button', { name: 'Janela e bandeja' })).toHaveCount(0);
  await d.getByRole('button', { name: 'Sistema', exact: true }).click();
  await expect(d.getByRole('heading', { name: 'Sistema' })).toBeVisible();
  await expect(d.getByRole('radio', { name: 'Abre minimizado' })).toHaveAttribute('aria-checked', 'true');
  await d.getByRole('radio', { name: 'Maximizada' }).click();
  await expect.poll(() => JSON.parse(readFileSync(join(dados, 'janela.json'), 'utf8')).janelaAbre).toBe('maximizada');
  await d.getByRole('radio', { name: 'Colorido' }).click();
  await expect(d.getByRole('radio', { name: 'Colorido' })).toHaveAttribute('aria-checked', 'true');
  await expect.poll(() => JSON.parse(readFileSync(join(dados, 'janela.json'), 'utf8')).bandeja).toBe('cor');
  // Barra do sistema pede reiniciar.
  await expect(d.getByRole('button', { name: 'Reiniciar agora' })).toBeHidden();
  await d.getByRole('radio', { name: 'Do sistema' }).click();
  await expect(d.getByRole('button', { name: 'Reiniciar agora' })).toBeVisible();
  await d.getByRole('radio', { name: 'Do Loftchat' }).click();
  await expect(d.getByRole('button', { name: 'Reiniciar agora' })).toBeHidden();
  await janela.screenshot({ path: 'test-results/janela/configuracoes.png' });
  // Desempenho → Aceleração de vídeo também pede reiniciar.
  await d.getByRole('button', { name: 'Desempenho', exact: true }).click();
  await d.getByRole('radio', { name: 'Desligada' }).click();
  await expect.poll(() => JSON.parse(readFileSync(join(dados, 'janela.json'), 'utf8')).aceleracao).toBe('desligada');
  await expect(d.getByRole('button', { name: 'Reiniciar agora' })).toBeVisible();
  await d.getByRole('radio', { name: 'Automática' }).click();
  await expect(d.getByRole('button', { name: 'Reiniciar agora' })).toBeHidden();
  await janela.screenshot({ path: 'test-results/janela/desempenho.png' });
});

// 1.0: Configurações → Atalhos. O Xvfb não entrega tecla falsa para a escuta do
// sistema (bug do xserver #191), então a tecla entra direto na lógica (LOFT_ATALHOS_TESTE).
test('atalhos (1.0): escolher a tecla, ela chega no Loft, e Backspace tira', async () => {
  test.setTimeout(120_000);
  const conta = newAccount('Atalhos PC');
  accounts.push(conta);
  await signUpThroughUi(janela, conta);
  const CODIGOS: Record<string, number> = { K: 37, Backspace: 14 };
  const apertar = async (tecla: string): Promise<void> => {
    for (const tipo of ['aperta', 'solta'])
      await app.evaluate((_e, { tipo, k }) => (globalThis as unknown as { __loftTecla: (t: string, e: { keycode: number }) => void }).__loftTecla(tipo, { keycode: k }), { tipo, k: CODIGOS[tecla]! });
  };

  await janela.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const d = janela.getByRole('dialog', { name: 'Configurações' });
  await d.getByRole('button', { name: 'Atalhos', exact: true }).click();
  await expect(d.getByRole('heading', { name: 'Atalhos' })).toBeVisible();
  // O padrão: microfone Ctrl+Shift+M; apertar para falar sem tecla.
  await expect(d.getByRole('button', { name: /Ligar e desligar o microfone: Ctrl\+Shift\+M/ })).toBeVisible();
  await expect(d.getByRole('button', { name: /Apertar para falar: sem tecla/ })).toBeVisible();

  // Escolher a tecla da mesa de sons: K.
  await d.getByRole('button', { name: /Abrir a mesa de sons/ }).click();
  await expect(d.getByText('Aperte a tecla… Esc cancela')).toBeVisible();
  await apertar('K');
  await expect(d.getByRole('button', { name: /Abrir a mesa de sons: K\./ })).toBeVisible();
  await expect.poll(() => JSON.parse(readFileSync(join(dados, 'atalhos.json'), 'utf8')).teclas.sons?.nome).toBe('K');

  // Apertar K chega na página (aperta e solta).
  await janela.evaluate(() => {
    const w = window as unknown as { __atalhos: string[]; loftDesktop: { aoAtalho: (f: (a: string, b: string) => void) => void } };
    w.__atalhos = [];
    w.loftDesktop.aoAtalho((a, f) => w.__atalhos.push(`${a}:${f}`));
  });
  await apertar('K');
  await expect.poll(() => janela.evaluate(() => (window as unknown as { __atalhos: string[] }).__atalhos.join(' '))).toContain('sons:solta');
  expect(await janela.evaluate(() => (window as unknown as { __atalhos: string[] }).__atalhos[0])).toBe('sons:aperta');

  // "Só com o Loft na frente" grava; Backspace tira a tecla.
  await d.getByRole('radio', { name: 'Só com o Loft na frente' }).click();
  await expect.poll(() => JSON.parse(readFileSync(join(dados, 'atalhos.json'), 'utf8')).quando).toBe('loft');
  await d.getByRole('button', { name: /Abrir a mesa de sons/ }).click();
  await apertar('Backspace');
  await expect(d.getByRole('button', { name: /Abrir a mesa de sons: sem tecla/ })).toBeVisible();
  await janela.screenshot({ path: 'test-results/janela/atalhos.png' });
});

test('jogando agora (0.12.0): o PC grava o jogo aberto, e a chave de Configurações → Jogos apaga e volta', async () => {
  test.setTimeout(120_000);
  const conta = newAccount('Jogando PC');
  accounts.push(conta);
  await signUpThroughUi(janela, conta);
  await resolveTokens(conta);
  const jogando = async (): Promise<string> => JSON.stringify((await lerComoDono(`jogando/${conta.uid}`)) ?? {});
  await expect.poll(jogando, { timeout: 20_000 }).toContain('Terraria');
  expect(await jogando()).toContain('library_600x900.jpg');

  await janela.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  await janela.locator('.settings__nav-item', { hasText: 'Jogos' }).click();
  const chave = janela.getByRole('switch', { name: 'Mostrar o que estou jogando' });
  await expect(chave).toBeEnabled();
  await expect(chave).toHaveAttribute('aria-checked', 'true');
  await chave.click();
  await expect.poll(jogando, { timeout: 20_000 }).toBe('{}');
  await chave.click();
  await expect.poll(jogando, { timeout: 20_000 }).toContain('Terraria');

  // "Jogo não apareceu? Escolher o programa aberto": lista os programas abertos deste PC.
  await janela.getByRole('button', { name: /Escolher o programa aberto/ }).click();
  await expect(janela.locator('.jg-cfg__programa').first()).toBeVisible({ timeout: 20_000 });
  await janela.screenshot({ path: 'test-results/jogos-insignias/pc-configuracoes-jogos.png' });
});

test('Reportar bug: "Colar foto" lê a foto copiada no PC', async () => {
  const conta = newAccount('colar');
  accounts.push(conta);
  await signUpThroughUi(janela, conta);
  await janela.getByRole('button', { name: 'Configurações', exact: true }).first().click();
  const cfg = janela.locator('dialog.settings');
  await expect(cfg.locator('.settings__nav-label')).toHaveText(['Personalização', 'Loftchat', 'Ajuda']);
  await janela.screenshot({ path: 'test-results/colar/menu.png' });
  await cfg.locator('.settings__nav-item', { hasText: 'Reportar bug' }).click();
  await cfg.getByRole('radio', { name: 'Outro' }).click();
  await cfg.getByRole('button', { name: 'Continuar' }).first().click();
  await cfg.getByLabel('Resumo em uma frase').fill('Teste de colar');
  await cfg.getByLabel('O que aconteceu').fill('Colando uma foto.');
  await cfg.locator('.rbg-etapa:not([hidden])').getByRole('button', { name: 'Continuar' }).click();
  // A área de transferência é a do Xvfb, não a da máquina.
  await app.evaluate(({ clipboard }) => clipboard.clear());
  await cfg.getByRole('button', { name: 'Colar foto' }).click();
  await expect(cfg.locator('.settings__error:visible')).toContainText('Nenhuma foto copiada');
  await app.evaluate(async ({ clipboard, ClipboardItem, nativeImage }) => {
    const png = nativeImage.createFromBitmap(Buffer.alloc(64 * 64 * 4, 160), { width: 64, height: 64 }).toPNG();
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) })]);
  });
  await cfg.getByRole('button', { name: 'Colar foto' }).click();
  await expect(cfg.locator('.rbg-anx img')).toHaveCount(1);
  await janela.screenshot({ path: 'test-results/colar/colado.png' });
});
