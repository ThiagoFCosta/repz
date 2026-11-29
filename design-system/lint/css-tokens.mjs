// Aderência ao design system no CSS do app (o ESLint só vê literais em TS/TSX). Roda no `npm run lint`.
// Acusa em src/**/*.css: cor literal (hex, rgb/rgba/hsl) e font-family fora das famílias do REPZ.
// Tokens e componentes do design-system/ ficam de fora: é lá que os valores literais moram (DESIGN.md).
// Uso: node design-system/lint/css-tokens.mjs [pasta…]   (padrão: src)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const FAMILIAS = /font-family\s*:\s*(?!\s*(var\(|inherit|['"]?(Archivo Expanded|Archivo|Geist Mono|Geist)\b))/i;
const COR = /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(\s*\d/;

function arquivos(dir) {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return caminho.endsWith('.css') ? [caminho] : [];
  });
}

const alvos = process.argv.slice(2);
const problemas = [];
for (const arquivo of (alvos.length ? alvos : ['src']).flatMap(arquivos)) {
  const linhas = readFileSync(arquivo, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).split('\n');
  linhas.forEach((linha, i) => {
    if (COR.test(linha)) problemas.push(`${relative('.', arquivo)}:${i + 1}  cor literal — use um token de cor do REPZ`);
    if (FAMILIAS.test(linha)) problemas.push(`${relative('.', arquivo)}:${i + 1}  fonte fora do sistema — use var(--font-*)`);
  });
}
if (problemas.length) {
  console.error(problemas.join('\n'));
  console.error(`\n${problemas.length} problema(s) de aderência ao design system (DESIGN.md).`);
  process.exit(1);
}
console.log('CSS do app sem cor ou fonte fora do design system.');
