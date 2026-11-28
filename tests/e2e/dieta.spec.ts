import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const fixture = (nome: string) => fileURLToPath(new URL(`../fixtures/${nome}`, import.meta.url));
const servidor = (page: Page, tabela: string) =>
  page.evaluate(
    (t) => Object.values(JSON.parse(localStorage.getItem('repz.memoria.banco') ?? '{}')[t] ?? {}),
    tabela,
  ) as Promise<Record<string, unknown>[]>;

// PLAN V6, tarefa 8: importar NutriDiet → revisar → ver substituições (PDF sintético, sem dados reais)
test('Dieta: importa o NutriDiet, revisa, mostra o dia pelo treino e as substituições', async ({ page }) => {
  // Plano de treino primeiro: os tipos de dia se vinculam às sessões (16.5)
  await page.goto('./plano');
  await page.getByLabel('Arquivo PDF do plano').setInputFiles(fixture('raul-com-anexo-ok.pdf'));
  await page.getByRole('button', { name: 'Revisar plano' }).click();
  await page.getByRole('button', { name: 'Salvar e ativar plano' }).click();
  await expect(page.getByText('Plano salvo e ativo')).toBeVisible();

  await page.goto('./dieta');
  await page.getByRole('button', { name: 'Importar plano alimentar' }).click();
  await page.getByLabel('Arquivo PDF do plano alimentar').setInputFiles(fixture('nutridiet-sintetico.pdf'));
  await expect(page.getByText('4 tipos de dia · 26 refeições · 91 itens')).toBeVisible();
  await expect(page.getByText('com peso estimado', { exact: false })).toBeVisible();

  await page.getByRole('button', { name: 'Revisar plano alimentar' }).click();
  await expect(page.getByRole('heading', { name: 'Revisar plano alimentar' })).toBeVisible();
  await expect(
    page
      .getByRole('group', { name: 'Sessões de Perna + Bike' })
      .getByRole('button', { name: 'Lower posterior' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Peso estimado (g)').first()).toBeVisible();
  await page.getByRole('button', { name: 'Salvar plano alimentar' }).click();

  // Hoje: tipo de dia pela próxima sessão do treino (Push → Superiores + Bike)
  await expect(page.getByText('Plano alimentar salvo e vigente')).toBeVisible();
  await expect(page.getByText('Pelo treino de hoje: Push')).toBeVisible();
  await expect(
    page.getByRole('group', { name: 'Tipo de dia' }).getByRole('button', { name: 'Superiores + Bike' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('img', { name: /kcal\/dia/ })).toBeVisible();

  // Troca manual e substituições ao tocar no item
  await page.getByRole('group', { name: 'Tipo de dia' }).getByRole('button', { name: 'Descanso' }).click();
  await page
    .getByRole('button', { name: /^Pão de forma.*ver substituições$/ })
    .first()
    .click();
  const folha = page.getByRole('dialog');
  await expect(folha.getByRole('list', { name: 'Substituições' })).toBeVisible();
  await expect(folha.getByText('Substituições calculadas pela TACO', { exact: false })).toBeVisible();
  await folha.getByRole('button', { name: 'Fechar' }).click();

  // "Não como" nas preferências
  await page.getByRole('link', { name: 'Planos e preferências' }).click();
  await expect(page.getByText('vigente', { exact: true })).toBeVisible();
  await page.getByLabel('Incluir alimento').fill('Peixe');
  await page.getByRole('button', { name: 'Incluir' }).click();
  await expect(page.getByRole('button', { name: 'Tirar peixe' })).toBeVisible();

  // Continua depois de recarregar e sobe para o servidor
  await page.goto('./dieta');
  await expect(page.getByRole('heading', { name: 'Refeições' })).toBeVisible();
  await expect
    .poll(async () => (await servidor(page, 'planos_alimentares')).length, { timeout: 15_000 })
    .toBe(1);
  await expect
    .poll(async () => (await servidor(page, 'planos_alimentares'))[0]?.ativo, { timeout: 15_000 })
    .toBe(true);
  await expect
    .poll(async () => (await servidor(page, 'preferencias'))[0]?.nao_come, { timeout: 15_000 })
    .toEqual(['peixe']);
});
