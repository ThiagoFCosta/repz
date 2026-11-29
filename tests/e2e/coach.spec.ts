// PLAN V7: o que o Claude grava chega ao app (aviso "Plano novo para revisar", revisão semanal, comentário, rotina),
// a confirmação pelo app (mesma montagem do conector), o consentimento OAuth e "Revogar". Remoto em memória.
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expiraEm, chaveAvisoDoRascunho, prepararPlanoTreino } from '../../src/dominio/agente/rascunhos';

const texto = fs.readFileSync(new URL('../fixtures/raul.treino.txt', import.meta.url), 'utf8');

const servidor = (page: Page, tabela: string) =>
  page.evaluate(
    (t) => Object.values(JSON.parse(localStorage.getItem('repz.memoria.banco') ?? '{}')[t] ?? {}),
    tabela,
  ) as Promise<Record<string, unknown>[]>;

// Escreve linhas direto no "servidor" em memória, como o conector faria, e recarrega (o app sincroniza ao abrir)
async function gravarNoServidor(page: Page, linhas: Record<string, Record<string, unknown>[]>) {
  await page.evaluate((novas) => {
    const banco = JSON.parse(localStorage.getItem('repz.memoria.banco') ?? '{}');
    let relogio = Date.now();
    for (const [t, ls] of Object.entries(novas)) {
      banco[t] ??= {};
      for (const l of ls) banco[t][l.id as string] = { ...l, servidor_em: new Date(++relogio).toISOString() };
    }
    localStorage.setItem('repz.memoria.banco', JSON.stringify(banco));
  }, linhas);
  await page.reload();
}

// Mesma verificação de tests/e2e/acessibilidade.spec.ts: axe AA e alvos de toque ≥ 44 px
async function verificar(page: Page, tela: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(
    r.violations.map((v) => `${tela}: ${v.id} em ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
  const pequenos = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        'button, a[href], input, select, textarea, summary, [role="button"]',
      ),
    ]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
      })
      .filter((el) => {
        const r = (el.closest('label') ?? el).getBoundingClientRect();
        return r.height < 44 || r.width < 44;
      })
      .map(
        (el) =>
          `${el.tagName} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}"`,
      ),
  );
  expect(pequenos, `${tela}: alvos menores que 44 px`).toEqual([]);
}

test('Coach: plano do Claude revisado e confirmado no app, revisão semanal, comentário e rotina', async ({
  page,
}) => {
  test.setTimeout(90_000);
  let n = 0;
  const gerarId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  const hoje = new Date().toISOString().slice(0, 10);
  const p = prepararPlanoTreino({}, { texto }, hoje, gerarId);
  if (!p.ok) throw new Error('plano de teste');
  const id = 'aaaaaaaa-0000-4000-8000-000000000001';
  const agora = new Date().toISOString();

  await page.goto('./');
  await expect(page.getByText('Comece pelo seu plano')).toBeVisible();
  await gravarNoServidor(page, {
    rascunhos: [
      {
        id,
        tipo: 'plano_treino',
        conteudo: p.rascunho.conteudo,
        previa: p.rascunho.previa,
        avisos: p.rascunho.avisos,
        expira_em: expiraEm(new Date()),
        confirmado_em: null,
        descartado_em: null,
        atualizado_em: agora,
      },
    ],
    avisos: [
      {
        id: 'aviso-plano',
        tipo: 'plano_para_revisar',
        texto: `Plano de treino novo para revisar: ${p.rascunho.previa}`,
        link: `/coach/rascunho/${id}`,
        lido_em: null,
        chave_dedupe: chaveAvisoDoRascunho(id),
        criado_em: agora,
        atualizado_em: agora,
      },
    ],
    comentarios_agente: [
      {
        id: 'sem-1',
        alvo: 'semana',
        alvo_id: '2026-11-23',
        texto: 'Semana sólida: 4 treinos.',
        versao: 1,
        criado_em: agora,
        atualizado_em: agora,
      },
    ],
    execucoes_rotina: [
      {
        id: 'ex-1',
        rotina: 'revisao_semanal',
        executada_em: agora,
        resumo: 'Revisão gravada',
        atualizado_em: agora,
      },
    ],
  });

  // Início: o aviso chega pela sincronização
  const cartao = page.getByRole('region', { name: 'Avisos do coach' });
  await expect(cartao.getByText('Plano novo para revisar.')).toBeVisible();
  await expect(cartao.getByText('1 não lido')).toBeVisible();
  await verificar(page, 'Início com aviso');
  await cartao.getByRole('button', { name: 'Revisar' }).click();

  // Revisão: a mesma prévia do chat, as sessões e Confirmar
  await expect(page.getByRole('heading', { level: 1, name: 'Plano de treino do Claude' })).toBeVisible();
  await expect(page.getByText(p.rascunho.previa)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lower posterior' })).toBeVisible();
  await verificar(page, 'Revisar rascunho');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByText('Plano salvo e ativo')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Plano e dados' })).toBeVisible();

  // Reservado no servidor (um "sim" no chat agora seria recusado) e o plano sobe na sincronização
  await expect.poll(async () => (await servidor(page, 'rascunhos'))[0]?.confirmado_em ?? null).not.toBeNull();
  await expect.poll(async () => (await servidor(page, 'planos_treino')).length).toBe(1);
  await expect.poll(async () => (await servidor(page, 'avisos'))[0]?.lido_em ?? null).not.toBeNull();

  // Coach: revisão semanal, avisos (lidos), rotina e o V8 "em breve"
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('button', { name: 'Coach' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Coach' })).toBeVisible();
  await expect(page.getByText('Semana sólida: 4 treinos.')).toBeVisible();
  await expect(page.getByText('Revisão gravada')).toBeVisible();
  await expect(page.getByText('em breve')).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar lidos (1)' }).click();
  await expect(page.getByRole('list', { name: 'Avisos lidos' })).toBeVisible();
  await verificar(page, 'Coach');

  // Rascunho já confirmado: a tela não oferece confirmar de novo
  await page.goto(`./coach/rascunho/${id}`);
  await expect(page.getByText('Este rascunho já foi confirmado: nada a fazer.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirmar' })).toHaveCount(0);

  // Comentário do coach no treino (chega depois, com internet) aparece no Histórico
  const plano = (await servidor(page, 'planos_treino'))[0]!;
  await gravarNoServidor(page, {
    treinos: [
      {
        id: 'treino-coach',
        plano_id: plano.id,
        sessao_id: 's',
        sessao_nome: 'Push',
        data: hoje,
        inicio: agora,
        fim: agora,
        status: 'concluido',
        notas: {},
        atualizado_em: agora,
      },
    ],
    comentarios_agente: [
      {
        id: 'tr-1',
        alvo: 'treino',
        alvo_id: 'treino-coach',
        texto: 'Boa: supino subiu 2,5 kg.',
        versao: 1,
        criado_em: agora,
        atualizado_em: agora,
      },
    ],
  });
  await page.goto('./historico/treino/treino-coach');
  await expect(page.getByRole('region', { name: 'Comentário do coach' })).toContainText(
    'Boa: supino subiu 2,5 kg.',
  );
});

test('Conector: consentimento só para o Claude, cliente autorizado no Perfil e Revogar', async ({ page }) => {
  await page.goto('./oauth/consentir?authorization_id=teste-outro');
  await expect(page.getByText('Este pedido não volta para o app do Claude')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Permitir' })).toHaveCount(0);

  await page.goto('./oauth/consentir?authorization_id=teste-claude');
  await expect(page.getByRole('heading', { name: 'Conectar Claude ao Repz' })).toBeVisible();
  await expect(page.getByText('nada é gravado sem você dizer "sim"', { exact: false })).toBeVisible();
  await verificar(page, 'Consentimento');
  await page.getByRole('button', { name: 'Permitir' }).click();
  await expect(page).toHaveURL(/oauth=aprovado/);

  await page.goto('./perfil');
  const agente = page.getByRole('region', { name: 'Agente do Claude' });
  await expect(agente.getByRole('list', { name: 'Clientes autorizados' }).getByText('Claude')).toBeVisible();
  await expect(agente.getByLabel('Endereço do conector')).toContainText('/functions/v1/agente-mcp');
  await verificar(page, 'Perfil com agente');
  await agente.getByRole('button', { name: 'Revogar' }).click();
  await expect(agente.getByText('Nenhum cliente autorizado.')).toBeVisible();
});

test('pedido sem authorization_id: explica e não oferece Permitir', async ({ page }) => {
  await page.goto('./oauth/consentir');
  await expect(page.getByText('Este link não tem um pedido de autorização', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Permitir' })).toHaveCount(0);
});
