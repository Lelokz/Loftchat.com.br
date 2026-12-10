// O texto de uma versão no GitHub (Releases), tirado do novidades.json, ou do
// patches.json quando é um patch (10/12/2026: patch não entra nas novidades).
//
//     node scripts/notas-da-versao.mjs 0.2.0 > notas.md
//     node scripts/notas-da-versao.mjs 0.20.1 --titulo     → "Loftchat 0.20 · Patch 8"
import { readFileSync } from 'node:fs';

const versao = process.argv[2]?.replace(/^v/, '');
const soTitulo = process.argv.includes('--titulo');
const ler = (nome) => JSON.parse(readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8'));
const essa = ler('novidades.json').find((v) => v.versao === versao);
const patch = ler('patches.json').find((p) => p.versao === versao);
if (essa === undefined && patch === undefined) {
  console.error(`A versão ${versao} não está no novidades.json nem no patches.json — escreva antes de publicar.`);
  process.exit(1);
}
if (soTitulo) {
  if (essa !== undefined) console.log(`Loftchat ${versao}`);
  else console.log(`Loftchat ${versao.split('.').slice(0, 2).join('.')} · Patch ${patch.patch}`);
  process.exit(0);
}
console.log(essa !== undefined ? `## Novidades da versão ${essa.versao}\n` : `## Patch ${patch.patch}: correções\n`);
for (const item of (essa ?? patch).itens) console.log(`- ${item}`);
console.log('\n**Baixar:** Windows → `Loftchat-Setup.exe` · Linux → `Loftchat.AppImage` · Android → `Loftchat-Android.apk`');
