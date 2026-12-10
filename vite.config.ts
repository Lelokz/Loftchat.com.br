import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/*
 * A VERSÃO DO LOFTCHAT (10/12/2026):
 *  - `lancamento.json`: o que as pessoas veem — a versão (0.20.0) e o patch
 *    (8, ou null). O patch tem número próprio e nunca mexe na versão.
 *  - `desktop/package.json` (version): o NÚMERO DE MÁQUINA, a data do
 *    lançamento (2026.1210.0 = 10/12/2026, 1º do dia). Só o atualizador do
 *    PC/celular e a etiqueta do GitHub usam; nunca aparece no Loft.
 */
const lancamento = JSON.parse(readFileSync(new URL('./lancamento.json', import.meta.url), 'utf8')) as { versao: string; patch: number | null };
const maquina = (JSON.parse(readFileSync(new URL('./desktop/package.json', import.meta.url), 'utf8')) as { version: string }).version;
const naTela = lancamento.patch === null ? lancamento.versao : `${lancamento.versao} · Patch ${lancamento.patch}`;

/*
 * 0.20 TELA DE CARREGAMENTO: o mesmo pedaço de HTML (com o estilo dentro)
 * entra direto no index.html — aparece NA HORA, antes do JavaScript — e é o que
 * o `renderSplash` mostra depois (src/components/auth/splash.ts).
 */
const carregando = readFileSync(new URL('./src/components/auth/carregando.html', import.meta.url), 'utf8').replace('__VERSAO__', naTela);

export default defineConfig({
  plugins: [
    {
      name: 'loft-carregando',
      transformIndexHtml: (html) => html.replace('<!--carregando-->', carregando),
    },
  ],
  define: {
    __VERSAO__: JSON.stringify(lancamento.versao),
    __PATCH__: JSON.stringify(lancamento.patch),
    __MAQUINA__: JSON.stringify(maquina),
  },
  server: {
    port: 5173,
    open: false,
  },
});
