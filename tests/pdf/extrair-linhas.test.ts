import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as pdfjsNode from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PdfJs } from '../../src/pdf/extrair';
import { linhasDoPdf } from '../../src/pdf/extrairLinhas';
import { parseNutriDiet } from '../../src/dominio/dieta/parser';

const pdfjs = pdfjsNode as unknown as PdfJs;

// PLAN V6, tarefa 2: o PDF sintético (scripts/gerar-nutridiet-sintetico.mjs) refaz o layout do NutriDiet a partir
// da fixture anonimizada; extraído com colunas, o parser tem de chegar ao mesmo resultado da fixture.
describe('extração com colunas (PDF sintético do NutriDiet)', () => {
  it('mesmo resultado do parser que a fixture: 4 dias, 26 refeições, 91 itens, 4 notas, 2 avisos', async () => {
    const dados = new Uint8Array(readFileSync('tests/fixtures/nutridiet-sintetico.pdf'));
    const doPdf = parseNutriDiet(await linhasDoPdf(pdfjs, dados));
    const daFixture = parseNutriDiet(
      JSON.parse(readFileSync('tests/fixtures/nutridiet-anonimizado.linhas.json', 'utf8')) as {
        texto: string;
      }[],
    );
    expect(doPdf.dias).toEqual(daFixture.dias);
    expect(doPdf.avisos).toEqual(daFixture.avisos);
    expect(doPdf.cabecalho).toEqual(daFixture.cabecalho);
    expect(doPdf.dias.flatMap((d) => d.refeicoes.flatMap((r) => r.itens))).toHaveLength(91);
  });
});
