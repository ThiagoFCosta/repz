// PDF sintético no layout do NutriDiet (PLAN V6, tarefa 2), gerado com jsPDF a partir da fixture anonimizada:
// cada linha volta para a mesma página, com o alimento numa coluna e a quantidade em outra (o TAB da extração).
// Serve para testar a extração com colunas e a importação de ponta a ponta sem o PDF real (que fica em dados-reais/).
// Rodar: node scripts/gerar-nutridiet-sintetico.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';

const ENTRADA = 'tests/fixtures/nutridiet-anonimizado.linhas.json';
const SAIDA = 'tests/fixtures/nutridiet-sintetico.pdf';
const linhas = JSON.parse(readFileSync(ENTRADA, 'utf8'));

const doc = new jsPDF({ unit: 'pt', format: 'a4' });
doc.setFont('helvetica', 'normal');
doc.setFontSize(9);
const ALTURA = doc.internal.pageSize.getHeight();
const COLUNAS = [40, 260, 400]; // a quantidade fica sempre na última coluna

let pagina = 1;
let y = 50;
for (const l of linhas) {
  if (l.pagina !== pagina || y > ALTURA - 40) {
    doc.addPage();
    pagina = l.pagina;
    y = 50;
  }
  const partes = l.texto.split('\t');
  partes.forEach((p, i) => {
    const x = i === 0 ? Math.max(38, l.x) : COLUNAS[i === partes.length - 1 ? 2 : 1];
    doc.text(p, x, y);
  });
  y += 14;
}
writeFileSync(SAIDA, Buffer.from(doc.output('arraybuffer')));
console.log(`${SAIDA}: ${doc.getNumberOfPages()} páginas, ${linhas.length} linhas`);
