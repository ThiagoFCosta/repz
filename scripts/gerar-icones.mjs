// Gera os ícones do app a partir da marca REPZ (D62): o monograma "Z" branco sobre flame, como manda
// design-system/assets/logos/README.md ("ícone do app sobre flame"). O vetor vem do arquivo, nunca é redesenhado.
// Os PNGs são rasterizados pelo Chromium do Playwright (já é dependência de desenvolvimento).
// Uso: node scripts/gerar-icones.mjs  → public/icones/*.png e icone.svg
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const tokens = JSON.parse(
  fs.readFileSync(new URL('../design-system/tokens/tokens.json', import.meta.url), 'utf8'),
);
const cor = (nome) => tokens.color.tokens.find((t) => t.name === nome).value.dark;
const FLAME = cor('flame');

// Monograma 200×200 (viewBox "733 412 200 200"): reaproveita o <g> do arquivo, com fill branco
const mono = fs.readFileSync(
  new URL('../design-system/assets/logos/repz-monogram-z-white.svg', import.meta.url),
  'utf8',
);
const grupo = mono.slice(mono.indexOf('<g'), mono.lastIndexOf('</g>') + 4);

// escala: fração do quadro ocupada pelo Z (maskable precisa de margem de segurança); raio = cantos do svg
function svg(escala, raio) {
  const lado = 100 * escala;
  const m = (100 - lado) / 2;
  // <svg> aninhado com o viewBox do arquivo: recorta o Z como no original (o <g> contém o wordmark inteiro)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${100 * raio}" fill="${FLAME}"/><svg x="${m}" y="${m}" width="${lado}" height="${lado}" viewBox="733 412 200 200">${grupo}</svg></svg>\n`;
}

const dir = new URL('../public/icones/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(new URL('icone.svg', dir), svg(0.62, 0.22));

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
async function png(nome, tamanho, escala) {
  await pagina.setViewportSize({ width: tamanho, height: tamanho });
  await pagina.setContent(
    `<html><body style="margin:0">${svg(escala, 0).replace('<svg ', `<svg width="${tamanho}" height="${tamanho}" `)}</body></html>`,
  );
  fs.writeFileSync(new URL(nome, dir), await pagina.screenshot({ type: 'png', omitBackground: false }));
}
await png('icone-192.png', 192, 0.62);
await png('icone-512.png', 512, 0.62);
await png('icone-maskable-512.png', 512, 0.45);
await png('apple-touch-icon.png', 180, 0.55);
await navegador.close();
console.log('Ícones gerados em public/icones/');
