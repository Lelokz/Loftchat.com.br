import { expect, test } from '@playwright/test';

/**
 * RUMO À VILA JUSTO (30/11): todo obstáculo do caminho tem um pulo possível.
 *
 * Um robô joga o caminho inteiro (o normal, até a Vila, e o modo sem fim com
 * várias sementes) sem perder nenhum gorro. Antes de cada obstáculo ele
 * experimenta, numa cópia do jogo, esperar N quadros e pular segurando H
 * segundos; escolhe o meio da janela que funciona (não o último quadro
 * possível). Carvão, bola e bengala só valem com TOQUE (sem segurar). Se algum obstáculo não tivesse pulo possível — ou viesse colado
 * demais no anterior —, o robô perderia um gorro e o teste falha.
 */
test('Rumo à Vila: todo obstáculo tem pulo possível (normal e sem fim)', async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto('/');
  const resultado = await page.evaluate(async () => {
    const m = await import('/src/components/natal/jogo-salto.ts');
    type Jogo = InstanceType<typeof m.RumoAVila>;
    const dt = 1 / 60;
    const SEGURAR = [0, 0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.4];

    /** Na cópia: espera `espera` quadros, pula segurando `h` s e anda até pousar (+ um respiro). Perdeu gorro? */
    function tenta(j: Jogo, espera: number, h: number, alvo: number): 'ok' | 'bateu-esperando' | 'bateu' | 'curto' {
      const k = j.clonar();
      const vidas = k.vidas;
      for (let i = 0; i < espera; i++) {
        k.passo(dt);
        if (k.vidas < vidas) return 'bateu-esperando';
      }
      k.apertar();
      let t = 0;
      let soltou = false;
      do {
        if (!soltou && t >= h) {
          k.soltar();
          soltou = true;
        }
        k.passo(dt);
        t += dt;
        if (k.vidas < vidas) return 'bateu';
      } while (!k.noChao && t < 3);
      k.soltar();
      // Pousou antes do obstáculo: não serviu.
      const o = k.caminho[alvo]!;
      if (k.posicao + 6 < o.x + o.l) return 'curto';
      // Um respiro depois de pousar: não pode pousar dentro do lago nem na cara do próximo.
      for (let i = 0; i < 4; i++) {
        k.passo(dt);
        if (k.vidas < vidas) return 'bateu';
      }
      return 'ok';
    }

    /** Joga até `ate` metros (ou até a Vila); devolve onde perdeu gorro (se perdeu). */
    function jogar(j: Jogo, ate: number): { metros: number; perdas: number[]; pulos: number; folgas: Record<string, number[]> } {
      const perdas: number[] = [];
      let pulos = 0;
      let vidas = j.vidas;
      let quadros = 0;
      const OLHA = 50;
      const folgas: Record<string, number[]> = {};
      const anda = (): void => {
        j.passo(dt);
        quadros++;
        if (j.vidas < vidas) {
          perdas.push(j.metros);
          vidas = j.vidas;
        }
      };
      while (j.acabou === null && j.metros < ate && quadros < 60 * 900) {
        if (!j.noChao) {
          anda();
          continue;
        }
        // Sem pular, bate nos próximos OLHA quadros? Se não, só anda.
        const k = j.clonar();
        let bate = false;
        for (let i = 0; i < OLHA && !bate; i++) {
          k.passo(dt);
          bate = k.vidas < j.vidas;
        }
        // Qual obstáculo seria (as cópias do mesmo instante têm a mesma lista).
        const alvo = k.caminho.findIndex((c) => c.tipo !== 'presente' && c.pego === true);
        if (!bate) {
          anda();
          continue;
        }
        // O plano: a janela de quadros em que dá para pular (com o menor segurar que passa).
        const boas: Array<{ espera: number; h: number }> = [];
        // Carvão e bola são "pulo de toque": o robô só pode tocar (sem segurar).
        const tipoAlvo = k.caminho[alvo]?.tipo;
        const deToque = tipoAlvo === 'carvao' || tipoAlvo === 'bola' || tipoAlvo === 'bengala';
        for (let espera = 0; espera <= OLHA; espera++) {
          let morreuEsperando = false;
          for (const h of deToque ? [0] : SEGURAR) {
            const r = tenta(j, espera, h, alvo);
            if (r === 'bateu-esperando') {
              morreuEsperando = true;
              break;
            }
            if (r === 'ok') {
              boas.push({ espera, h });
              break;
            }
          }
          if (morreuEsperando) break;
          if (boas.length > 0 && boas[boas.length - 1]!.espera !== espera) break; // a janela acabou
        }
        if (boas.length === 0) {
          anda();
          continue;
        }
        const tipo = k.caminho[alvo]?.tipo ?? '?';
        (folgas[tipo] ??= []).push(boas.length);
        // O meio da janela: nem o primeiro quadro possível, nem o último.
        const plano = boas[Math.floor((boas.length - 1) / 2)]!;
        for (let i = 0; i < plano.espera; i++) anda();
        pulos++;
        j.apertar();
        let t = 0;
        do {
          if (t >= plano.h) j.soltar();
          anda();
          t += dt;
        } while (!j.noChao && j.acabou === null);
        j.soltar();
      }
      return { metros: j.metros, perdas, pulos, folgas };
    }

    const saida: Array<{ modo: string; metros: number; perdas: number[]; pulos: number; folgas: Record<string, number[]>; chegou: boolean; segundos: number }> = [];
    const normal = new m.RumoAVila();
    const r = jogar(normal, m.META);
    // Deixa a chegada terminar (a entrega e os fogos).
    for (let i = 0; i < 60 * 8 && normal.acabou === null; i++) normal.passo(dt);
    saida.push({ modo: 'normal', ...r, chegou: normal.acabou?.chegou === true, segundos: normal.acabou?.segundos ?? -1 });
    for (let semente = 1; semente <= 8; semente++) {
      const j = new m.RumoAVila(() => undefined, { semFim: true, semente: semente * 7919 });
      const r2 = jogar(j, 9000);
      saida.push({ modo: `sem fim ${semente}`, ...r2, chegou: false, segundos: 0 });
    }
    return saida;
  });
  for (const r of resultado) {
    const f = Object.entries(r.folgas).map(([t, l]) => `${t} min ${Math.min(...l)} méd ${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1)}`).join('; ');
    console.log(`${r.modo}: ${r.metros} m, ${r.pulos} pulos, perdas ${JSON.stringify(r.perdas)}${r.modo === 'normal' ? `, chegou=${r.chegou} em ${r.segundos} s` : ''} | folga (quadros): ${f}`);
  }
  for (const r of resultado) expect(r.perdas, r.modo).toEqual([]);
  // E com folga de gente: todo pulo tem pelo menos 8 quadros (0,13 s) em que dá certo.
  for (const r of resultado) for (const [tipo, l] of Object.entries(r.folgas)) expect(Math.min(...l), `${r.modo} ${tipo}`).toBeGreaterThanOrEqual(8);
  expect(resultado[0]!.chegou).toBe(true);
  for (const r of resultado.slice(1)) expect(r.metros).toBeGreaterThanOrEqual(9000);
});
