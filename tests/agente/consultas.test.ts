// Ferramentas de leitura do conector sobre linhas falsas do banco (mesmas contas do app, D44).

import { beforeEach, describe, expect, it } from 'vitest';
import { montarContexto, textoDoContexto, TABELAS_DO_CONTEXTO } from '../../src/dominio/agente/contexto';
import {
  avisosPendentes,
  cardio,
  corpo,
  dietaVigente,
  exportarDados,
  historicoExercicio,
  Pendencia,
  prontidao,
  referencias,
  sugestoes,
  treinos,
  POR_PAGINA_EXPORTACAO,
} from '../../src/dominio/agente/consultas';
import { TABELAS_DE_LEITURA } from '../../src/dominio/agente/modelo';
import { montarLinhas, prepararPlanoAlimentar } from '../../src/dominio/agente/rascunhos';
import { BancoFalso, geradorDeIds, linhaDePlano, sessoesDe, TEXTO_RAUL, USUARIO } from './banco-falso';

const HOJE = '2026-11-28'; // sábado
let banco: BancoFalso;

// Um treino de Push concluído na terça, com supino reto barra 80 × 10, 10, 10 (RIR 2)
beforeEach(() => {
  banco = new BancoFalso();
  const plano = linhaDePlano(TEXTO_RAUL, geradorDeIds('p'), '2026-11-02');
  banco.semear('planos_treino', [plano]);
  const push = sessoesDe(plano)[0]!;
  const supino = push.itens[1]!; // Supino reto [barra / maquina]
  banco.semear('treinos', [
    {
      id: 'treino-1',
      plano_id: plano.id,
      sessao_id: push.id,
      sessao_nome: push.nome,
      data: '2026-11-24',
      inicio: '2026-11-24T19:00:00-03:00',
      fim: '2026-11-24T20:05:00-03:00',
      status: 'concluido',
    },
  ]);
  banco.semear(
    'series',
    [10, 10, 10].map((reps, i) => ({
      id: `s${i}`,
      treino_id: 'treino-1',
      exercicio_prescrito_id: supino.id,
      chave: supino.chaves[0],
      variante: supino.variantes[0],
      ordem: i,
      kg: 80,
      reps,
      rir: 2,
      aquecimento: false,
      feita_em: `2026-11-24T19:${10 + i}:00-03:00`,
    })),
  );
  banco.semear('checkins', [
    { id: 'c1', data: HOJE, sono_horas: 5, disposicao: 3, pulado: false },
    { id: 'c2', data: '2026-11-27', sono_horas: 7.5, pulado: false },
  ]);
  banco.semear(
    'medicoes_peso',
    Array.from({ length: 21 }, (_, i) => ({
      id: `peso${i}`,
      data: `2026-11-${String(8 + i).padStart(2, '0')}`,
      kg: 85 - i * 0.15,
      condicao: 'jejum',
    })),
  );
  banco.semear('cardio', [{ id: 'cd1', tipo: 'Bicicleta', data: '2026-11-25', minutos: 35, fc_media: 128 }]);
  banco.semear('preferencias', [{ id: 'pref', nome_exibicao: 'Raul', nao_come: ['feijão'] }]);
  const pa = prepararPlanoAlimentar(
    banco.brutos(['planos_treino']),
    {
      dias: [
        {
          nome: 'Perna + Bike',
          refeicoes: [{ nome: 'Almoço', horario: '12:30', itens: [{ nome: 'Arroz', gramas: 150 }] }],
        },
        {
          nome: 'Superiores + Bike',
          refeicoes: [{ nome: 'Almoço', horario: '12:30', itens: [{ nome: 'Arroz', gramas: 120 }] }],
        },
        {
          nome: 'Descanso',
          notas: ['Beber 3L de água'],
          refeicoes: [{ nome: 'Almoço', horario: '12:30', itens: [{ nome: 'Arroz', gramas: 100 }] }],
        },
      ],
    },
    HOJE,
    geradorDeIds('d'),
  );
  if (!pa.ok) throw new Error('plano alimentar');
  banco.semear('planos_alimentares', [
    { ...montarLinhas(pa.rascunho.conteudo, '2026-11-20T10:00:00Z', USUARIO).linhas[0]!.linha, ativo: true },
  ]);
  banco.semear('avisos', [
    { id: 'a1', tipo: 'corpo', texto: 'Medir cintura', lido_em: null, criado_em: '2026-11-27T10:00:00Z' },
    {
      id: 'a2',
      tipo: 'geral',
      texto: 'Antigo',
      lido_em: '2026-11-20T10:00:00Z',
      criado_em: '2026-11-19T10:00:00Z',
    },
  ]);
  banco.semear('execucoes_rotina', [
    { id: 'e1', rotina: 'revisao_semanal', executada_em: '2026-11-23T22:00:00Z', resumo: 'ok' },
  ]);
});

const todos = () => banco.brutos(TABELAS_DE_LEITURA);

describe('contexto', () => {
  it('resume plano, semana do bloco, rotação, prontidão, peso, dieta e avisos', () => {
    const c = montarContexto(banco.brutos(TABELAS_DO_CONTEXTO), HOJE);
    expect(c.nome).toBe('Raul');
    expect(c.plano).toMatchObject({
      nome: 'Hipertrofia natural 5x',
      semana: 'Semana 4 de 12 · Fase 1 · RIR 2-3',
      proximaSessao: 'Pull',
    });
    expect(c.ultimosTreinos).toEqual([{ id: 'treino-1', data: '2026-11-24', sessao: 'Push', series: 3 }]);
    expect(c.semana).toEqual({ treinos: 1, series: 3, daRotacao: 1, meta: 5, extras: 0 });
    expect(c.prontidaoHoje).toMatchObject({ checkin: true, baixa: true });
    expect(c.corpo.media7).not.toBeNull();
    expect(c.dieta?.hoje).toBe('Superiores + Bike'); // próxima sessão Pull → superiores
    expect(c.avisosNaoLidos).toBe(1);
    expect(c.ultimaRotina?.rotina).toBe('revisao_semanal');
    const t = textoDoContexto(c);
    expect(t).toContain('Próxima sessão pela rotação: Pull');
    expect(t).toContain('Prontidão hoje: BAIXA');
  });

  it('sem nada: pede o plano', () => {
    const t = textoDoContexto(montarContexto({}, HOJE));
    expect(t).toContain('Sem plano de treino ativo');
    expect(t).toContain('Sem plano alimentar.');
  });
});

describe('consultas', () => {
  it('treinos traz as séries e o id para comentar', () => {
    const r = treinos(todos(), HOJE, {});
    expect(r.texto).toContain(
      'Push (65 min) [id treino-1]: Supino reto barra 80×10 RIR 2, 80×10 RIR 2, 80×10 RIR 2',
    );
  });

  it('historico_exercicio resolve o nome e pede escolha quando é ambíguo', () => {
    const r = historicoExercicio(todos(), { exercicio: 'supino reto barra' });
    expect(r.dados.nome).toBe('Supino reto barra');
    expect(r.texto).toContain('1 treino(s)');
    expect(() => historicoExercicio(todos(), { exercicio: 'remada' })).toThrow(Pendencia);
  });

  it('sugestoes usa o motor v2 com a prontidão de hoje (P1: sem aumento)', () => {
    const r = sugestoes(todos(), HOJE, { sessao: 'Push' });
    const supino = (r.dados.itens as { variante: string; acao: string; regra: string }[]).find(
      (i) => i.variante === 'Supino reto barra',
    )!;
    // 80 × 10,10,10 no topo de 6-10 aumentaria; prontidão baixa (dormiu 5 h) → manter
    expect(supino).toMatchObject({ acao: 'manter', regra: 'P1' });
    banco.t('checkins').delete('c1');
    const semCheckin = sugestoes(todos(), HOJE, { sessao: 'Push' });
    expect(
      (semCheckin.dados.itens as { variante: string; acao: string }[]).find(
        (i) => i.variante === 'Supino reto barra',
      )!.acao,
    ).toBe('aumentar');
    expect(r.texto).toContain('prontidão BAIXA');
    expect(() => sugestoes(todos(), HOJE, { sessao: 'Inexistente' })).toThrow(Pendencia);
    // sem sessão: a próxima da rotação
    expect(sugestoes(todos(), HOJE, {}).dados.sessao).toBe('Pull');
  });

  it('prontidao, cardio e corpo', () => {
    expect(prontidao(todos(), HOJE, {}).texto).toContain('BAIXA');
    expect(cardio(todos(), HOJE, {}).texto).toContain('Cardio nesta semana: 1 de 2');
    const c = corpo(todos(), HOJE);
    expect(c.texto).toContain('tendência 4 semanas');
    expect(c.dados.tendencia).not.toBeNull();
  });

  it('dieta_vigente: tipo de dia de hoje, totais e o aviso das trocas', () => {
    const r = dietaVigente(todos(), HOJE, {});
    expect(r.texto).toContain('Hoje (Pull): Superiores + Bike');
    expect(r.texto).toContain('Não come: feijão');
    expect(r.texto).toContain('nutricionista');
    expect(dietaVigente(todos(), HOJE, { tipo_de_dia: 'descanso' }).texto).toContain(
      'Notas: Beber 3L de água',
    );
    expect(() => dietaVigente({}, HOJE, {})).toThrow(Pendencia);
  });

  it('referencias por chave', () => {
    expect(referencias({ chave: 'craven2022' }).texto).toContain('[craven2022] Evidência forte');
    expect(() => referencias({ chave: 'x' })).toThrow(Pendencia);
  });

  it('exportar_dados pagina em 500 e esconde colunas internas', () => {
    banco.semear(
      'series',
      Array.from({ length: 600 }, (_, i) => ({
        id: `x${i}`,
        user_id: USUARIO,
        servidor_em: 'x',
        feita_em: '2026-10-01T10:00:00Z',
        kg: 1,
      })),
    );
    const p1 = exportarDados(todos(), { conjunto: 'series' });
    expect(p1.dados).toMatchObject({ total: 603, paginas: 2, pagina: 1 });
    expect((p1.dados.linhas as unknown[]).length).toBe(POR_PAGINA_EXPORTACAO);
    expect(Object.keys((p1.dados.linhas as Record<string, unknown>[])[0]!)).not.toContain('user_id');
    expect((exportarDados(todos(), { conjunto: 'series', pagina: 2 }).dados.linhas as unknown[]).length).toBe(
      103,
    );
  });

  it('avisos_pendentes: lidos e não lidos e a última rotina', () => {
    const r = avisosPendentes(todos());
    expect(r.texto).toContain('Avisos (1 não lidos)');
    expect(r.texto).toContain('[lido] geral: Antigo');
    expect(r.texto).toContain('revisao_semanal em 2026-11-23 22:00');
  });
});
