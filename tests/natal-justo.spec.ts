import { expect, test } from '@playwright/test';

/**
 * PEGA-PRESENTE JUSTO (29/11): um robô joga centenas de partidas e o jogo
 * nunca pode montar uma situação sem saída (presente que não dá para pegar
 * sem encostar numa pedra, ou longe demais para chegar a tempo).
 *
 * O robô enxerga o que está no ar e, a cada quadro, escolhe ir para a
 * esquerda, ficar ou ir para a direita, sempre mantendo um caminho possível
 * (a mesma conta `temCaminho`, mas sem a folga de gente). Se o jogo fosse
 * injusto em algum momento, o robô perderia. Ele joga até a fase 8.
 */
test('Pega-presente: nenhuma partida tem situação sem saída', async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto('/');
  const resultado = await page.evaluate(async () => {
    const m = await import('/src/components/natal/jogo-pega-presente.ts');
    const partidas: Array<{ semente: number; pegos: number; fase: number; segundos: number; motivo: string | null; recusas: number }> = [];
    for (let semente = 1; semente <= 160; semente++) {
      const j = new m.PegaPresente(() => undefined, semente * 7919);
      const dt = 1 / 60;
      let quadros = 0;
      while (quadros < 60 * 150) {
        const e = j.estado;
        if (e.acabou !== null || e.coisas.length > 60) break;
        if (j.placar.nivel >= 8) break;
        // Próximo presente a chegar: o robô prefere ir na direção dele.
        const alvo = e.coisas.filter((c) => c.bom && c.chega > e.t).sort((a, b) => a.chega - b.chega)[0];
        const opcoes = [-1, 0, 1].map((d) => {
          const x = Math.max(m.MARGEM_X, Math.min(m.LARGURA - m.MARGEM_X, e.x + d * e.velocidade * dt));
          return { d, x, ok: m.temCaminho(x, e.t + dt, e.velocidade, e.coisas, 1) };
        });
        const boas = opcoes.filter((o) => o.ok);
        const escolha = (boas.length > 0 ? boas : opcoes).sort((a, b) => (alvo === undefined ? Math.abs(a.d) - Math.abs(b.d) : Math.abs(a.x - alvo.x) - Math.abs(b.x - alvo.x)))[0]!;
        j.esquerda = escolha.d < 0;
        j.direita = escolha.d > 0;
        j.passo(dt);
        quadros++;
      }
      const e = j.estado;
      partidas.push({ semente, pegos: j.placar.pegos, fase: j.placar.nivel + 1, segundos: Math.round(e.t), motivo: e.acabou?.motivo ?? null, recusas: j.recusas });
    }
    return partidas;
  });
  const perdidas = resultado.filter((p) => p.motivo !== null);
  console.log(`partidas: ${resultado.length}; fase média ${(resultado.reduce((s, p) => s + p.fase, 0) / resultado.length).toFixed(1)}; pegos médios ${(resultado.reduce((s, p) => s + p.pegos, 0) / resultado.length).toFixed(0)}`);
  if (perdidas.length > 0) console.log('perdeu:', JSON.stringify(perdidas.slice(0, 10)));
  expect(perdidas).toEqual([]);
  // E o jogo não "trava" de tanto recusar: continua soltando presentes.
  for (const p of resultado) expect(p.pegos).toBeGreaterThan(20);
});
