import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/*
 * A VERSÃO DO LOFTCHAT mora num lugar só: `desktop/package.json`. Dela saem a
 * versão do programa (electron-builder), a do app Android (build.gradle) e a
 * que o chat mostra em Configurações → Sobre o Loftchat (`__VERSAO__`).
 */
const versao = (JSON.parse(readFileSync(new URL('./desktop/package.json', import.meta.url), 'utf8')) as { version: string }).version;

/*
 * 0.20 TELA DE CARREGAMENTO: o mesmo pedaço de HTML (com o estilo dentro)
 * entra direto no index.html — aparece NA HORA, antes do JavaScript — e é o que
 * o `renderSplash` mostra depois (src/components/auth/splash.ts).
 */
// Na tela só a versão grande: o patch (0.20.1) aparece como 0.20.0 (src/lib/versao.ts).
const naTela = versao.replace(/^(\d+)\.(\d+)\.(\d+)$/, (_, x: string, y: string, z: string) => `${x}.${y}.${Number(z) - (Number(z) % 5)}`);
const carregando = readFileSync(new URL('./src/components/auth/carregando.html', import.meta.url), 'utf8').replace('__VERSAO__', naTela);

export default defineConfig({
  plugins: [
    {
      name: 'loft-carregando',
      transformIndexHtml: (html) => html.replace('<!--carregando-->', carregando),
    },
  ],
  define: {
    __VERSAO__: JSON.stringify(versao),
  },
  server: {
    port: 5173,
    open: false,
  },
});
