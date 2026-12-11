// O texto e o título de um lançamento no GitHub (Releases).
//
//     node scripts/notas-da-versao.mjs > notas.md
//     node scripts/notas-da-versao.mjs --titulo     → "Loftchat 0.20.0 · Patch 8"
//
// 10/12/2026: o que é o lançamento vem do lancamento.json (a versão e o
// patch). As notas de um patch vêm do patches.json; as de uma versão, do
// novidades.json. A etiqueta (vAAAA.MMDD.N) é só o número de máquina.
import { readFileSync } from 'node:fs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8'));
const { versao, patch } = ler('lancamento.json');
const essa = patch === null ? ler('novidades.json').find((v) => v.versao === versao) : ler('patches.json').find((p) => p.patch === patch);
if (essa === undefined) {
  console.error(patch === null ? `A versão ${versao} não está no novidades.json.` : `O Patch ${patch} não está no patches.json.`);
  process.exit(1);
}
if (process.argv.includes('--titulo')) {
  console.log(patch === null ? `Loftchat ${versao}` : `Loftchat ${versao} · Patch ${patch}`);
  process.exit(0);
}
console.log(patch === null ? `## Novidades da versão ${versao}\n` : `## Patch ${patch}\n`);
for (const item of essa.itens) console.log(`- ${item}`);
console.log('\n**Baixar:** Windows → `Loftchat-Setup.exe` · Linux → `Loftchat.AppImage` · Android → `Loftchat-Android.apk`');
