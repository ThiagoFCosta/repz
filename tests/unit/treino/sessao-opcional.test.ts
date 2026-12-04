// D63 a D66: sessão opcional, continuidade da semana ao trocar de plano e modo de carga (graviton)
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from '../../../src/dominio/formato/parser';
import { proximaSessao, resumoDaSemanaDeTreinos, ultimaDaRotacao } from '../../../src/dominio/rotacao';
import {
  planejarContinuidade,
  remaparNotas,
  type PlanoParaContinuidade,
  type TreinoParaContinuidade,
} from '../../../src/dominio/treino/continuidade';
import {
  cargaEfetiva,
  fatorVolume,
  incrementoDoModo,
  modoPadrao,
  paraEscalaDeProgresso,
  pesoNaData,
  PESO_REFERENCIA_KG,
} from '../../../src/dominio/treino/carga';
import { volume } from '../../../src/dominio/treino/resumo';
import { sugerirV2 } from '../../../src/dominio/motor/sugerir';
import type { PrescricaoMotor, TreinoHistorico } from '../../../src/dominio/progressao/motor';

const RAUL = fs.readFileSync(new URL('../../fixtures/raul.treino.txt', import.meta.url), 'utf8');

const PLANO_NOVO = `#TREINO-INICIO v1
PLANO: Hipertrofia 5x | Thiago | 2026-11-30
PROGRESSAO: dupla | rir 1-3 | carga +2-5% | estagnado 3
BLOCO: 10
FASE: 1-3 | rir 2-3
FASE: 4-6 | rir 1-2
FASE: 7-9 | rir 1-2 | rir_iso 0-1
FASE: 10 | rir 2-3 | deload | volume 50%
SESSAO: Peito e Triceps | seg
EX: Supino inclinado barra guiada | 3 | 6-10 | 120s
SESSAO: Costas e Biceps | ter
EX: Barra fixa graviton | 3 | 8-12 | 90s
SESSAO: Pernas | qua
EX: Agachamento hack | 3 | 8-12 | 120s
SESSAO: Ombros e Abdomen | qui
EX: Desenvolvimento com halteres | 3 | 8-12 | 90s
SESSAO: Bracos e Acessorios | sex | opcional
EX: Rosca scott barra W | 3 | 10-12 | 60s | rir 2 | iso
EX: Panturrilha em pe | 3 | 10-15 | 60s | iso
TOTAL: 5 sessoes | 6 exercicios
#TREINO-FIM`;

describe('parser: SESSAO ... | opcional (D63)', () => {
  it('lê opcional com dia', () => {
    const r = parse(PLANO_NOVO);
    expect(r.erros).toEqual([]);
    const p = r.plano!;
    expect(p.sessoes.map((s) => [s.nome, s.dia ?? null, s.opcional ?? false])).toEqual([
      ['Peito e Triceps', 1, false],
      ['Costas e Biceps', 2, false],
      ['Pernas', 3, false],
      ['Ombros e Abdomen', 4, false],
      ['Bracos e Acessorios', 5, true],
    ]);
  });

  it('lê opcional sem dia', () => {
    const r = parse(
      PLANO_NOVO.replace('SESSAO: Bracos e Acessorios | sex | opcional', 'SESSAO: Bracos | opcional'),
    );
    expect(r.erros).toEqual([]);
    const e = r.plano!.sessoes.at(-1)!;
    expect(e.opcional).toBe(true);
    expect(e.dia ?? null).toBeNull();
  });

  it('recusa plano só com sessões opcionais', () => {
    const r = parse(
      [
        '#TREINO-INICIO v1',
        'PLANO: Teste | Ana | 2026-11-01',
        'PROGRESSAO: dupla | rir 1-3 | carga +2-5% | estagnado 3',
        'SESSAO: A | opcional',
        'EX: Supino reto barra | 3 | 8-12 | 90s',
        'TOTAL: 1 sessoes | 1 exercicios',
        '#TREINO-FIM',
      ].join('\n'),
    );
    expect(r.erros.map((e) => e.msg).join(' ')).toMatch(/opcional/);
  });

  it('plano antigo (sem opcional) continua igual: nenhuma sessão opcional', () => {
    const r = parse(RAUL);
    expect(r.erros).toEqual([]);
    expect(r.plano!.sessoes.every((s) => !s.opcional)).toBe(true);
  });
});

const SESSOES = [
  { id: 'A', nome: 'Peito e Triceps' },
  { id: 'B', nome: 'Costas e Biceps' },
  { id: 'C', nome: 'Pernas' },
  { id: 'D', nome: 'Ombros e Abdomen' },
  { id: 'E', nome: 'Bracos', opcional: true },
];

describe('rotação com sessão opcional (D63)', () => {
  it('nunca sugere a opcional e volta para A depois de D', () => {
    expect(proximaSessao(SESSOES, null)).toBe(0);
    expect(proximaSessao(SESSOES, 'C')).toBe(3);
    expect(proximaSessao(SESSOES, 'D')).toBe(0);
  });

  it('fazer a opcional não move a fila', () => {
    const concluidos = [
      { sessaoId: 'A', inicio: '2026-11-30T10:00' },
      { sessaoId: 'B', inicio: '2026-12-01T10:00' },
      { sessaoId: 'E', inicio: '2026-12-02T10:00' },
    ];
    const ultima = ultimaDaRotacao(SESSOES, concluidos);
    expect(ultima).toBe('B');
    expect(SESSOES[proximaSessao(SESSOES, ultima)]!.id).toBe('C');
  });

  it('plano antigo, sem opcional: rotação de sempre', () => {
    const antigas = SESSOES.slice(0, 4);
    expect(antigas.map((_, i) => proximaSessao(antigas, antigas[i]!.id))).toEqual([1, 2, 3, 0]);
    expect(ultimaDaRotacao(antigas, [{ sessaoId: 'D', inicio: '2026-12-03T10:00' }])).toBe('D');
  });

  it('só opcionais (não deveria passar no parser): sugere a primeira sem quebrar', () => {
    expect(proximaSessao([{ id: 'X', opcional: true }], null)).toBe(0);
    expect(proximaSessao([], null)).toBe(-1);
  });
});

describe('semana com e sem a opcional (D63)', () => {
  const semana = [
    { sessaoId: 'A', data: '2026-11-30' },
    { sessaoId: 'B', data: '2026-12-01' },
    { sessaoId: 'C', data: '2026-12-02' },
    { sessaoId: 'D', data: '2026-12-03' },
  ];

  it('sem E: 4/4, nada piora e E não é prevista', () => {
    const r = resumoDaSemanaDeTreinos(SESSOES, semana);
    expect([r.daRotacao, r.meta, r.extras]).toEqual([4, 4, 0]);
    expect(r.feitas.get('E')).toBeUndefined();
  });

  it('com E: 4/4 + 1 extra, marcada como feita', () => {
    const r = resumoDaSemanaDeTreinos(SESSOES, [...semana, { sessaoId: 'E', data: '2026-12-04' }]);
    expect([r.daRotacao, r.meta, r.extras]).toEqual([4, 4, 1]);
    expect(r.feitas.get('E')).toBe('2026-12-04');
  });

  it('E não cobre sessão da rotação que faltou', () => {
    const r = resumoDaSemanaDeTreinos(SESSOES, [
      ...semana.slice(0, 3),
      { sessaoId: 'E', data: '2026-12-04' },
    ]);
    expect([r.daRotacao, r.meta, r.extras]).toEqual([3, 4, 1]);
  });
});

// Caso real do Thiago (04/12/2026): 4 treinos de 30/11 a 03/12 no plano antigo, plano novo com bloco em 30/11
describe('continuidade da semana ao trocar de plano (D64)', () => {
  const anterior = {
    id: 'velho',
    sessoes: [
      {
        id: 'a1',
        nome: 'Peito e Tríceps',
        itens: [{ id: 'ex-supino', chaves: ['supino inclinado barra guiada'] }],
      },
      { id: 'b1', nome: 'Costas e Bíceps', itens: [{ id: 'ex-barra', chaves: ['barra fixa graviton'] }] },
      { id: 'c1', nome: 'Pernas', itens: [{ id: 'ex-hack', chaves: ['agachamento hack'] }] },
      {
        id: 'd1',
        nome: 'Ombros e Abdomen',
        itens: [{ id: 'ex-desenv', chaves: ['desenvolvimento com halteres'] }],
      },
    ],
  };
  const novo: PlanoParaContinuidade = {
    id: 'novo',
    bloco: { semanas: 10, fases: [] },
    progressao: { tipo: 'dupla', rir: { min: 1, max: 3 }, carga: { min: 2, max: 5 }, estagnado: 3 },
    inicioBloco: '2026-11-30',
    ajusteSemana: 0,
    sessoes: [
      {
        id: 'A',
        nome: 'Peito e Triceps',
        itens: [{ id: 'n-supino', chaves: ['supino inclinado barra guiada'] }],
      },
      { id: 'B', nome: 'Costas e Biceps', itens: [{ id: 'n-barra', chaves: ['barra fixa graviton'] }] },
      { id: 'C', nome: 'Pernas', itens: [{ id: 'n-hack', chaves: ['agachamento hack'] }] },
      {
        id: 'D',
        nome: 'Ombros e Abdomen',
        itens: [{ id: 'n-desenv', chaves: ['desenvolvimento com halteres'] }],
      },
      { id: 'E', nome: 'Bracos e Acessorios', opcional: true, itens: [] },
    ],
  } as unknown as PlanoParaContinuidade;
  const t = (
    id: string,
    data: string,
    sessaoId: string,
    sessaoNome: string,
    extra = {},
  ): TreinoParaContinuidade => ({
    id,
    planoId: 'velho',
    sessaoId,
    sessaoNome,
    data,
    status: 'concluido',
    ...extra,
  });
  const treinos = [
    t('t1', '2026-11-30', 'a1', 'Peito e Tríceps'),
    t('t2', '2026-12-01', 'b1', 'Costas e Bíceps'),
    t('t3', '2026-12-02', 'c1', 'Pernas'),
    t('t4', '2026-12-03', 'd1', 'Ombros e Abdomen'),
    t('antigo', '2026-11-27', 'd1', 'Ombros e Abdomen'),
    t('aberto', '2026-12-04', 'a1', 'Peito e Tríceps', { status: 'em_andamento' }),
    t('outro', '2026-12-01', 'x', 'Pernas', { planoId: 'mais-velho' }),
  ];

  it('traz os 4 treinos para A-D da semana 1, sem os de antes do bloco, abertos ou de outro plano', () => {
    const c = planejarContinuidade(novo, anterior, treinos, '2026-12-04')!;
    expect(c.planoAnteriorId).toBe('velho');
    expect(c.desde).toBe('2026-11-30');
    expect(c.treinos.map((x) => [x.id, x.sessaoId, x.semanaBloco])).toEqual([
      ['t1', 'A', 1],
      ['t2', 'B', 1],
      ['t3', 'C', 1],
      ['t4', 'D', 1],
    ]);
    expect(c.exercicios).toEqual({
      'ex-supino': 'n-supino',
      'ex-barra': 'n-barra',
      'ex-hack': 'n-hack',
      'ex-desenv': 'n-desenv',
    });
    // Depois da troca, a próxima da rotação é A (D foi a última) e a semana fica 4/4
    const depois = c.treinos.map((x) => ({ sessaoId: x.sessaoId, inicio: `${x.data}T10:00` }));
    expect(
      novo.sessoes[proximaSessao(novo.sessoes as never, ultimaDaRotacao(novo.sessoes as never, depois))]!.id,
    ).toBe('A');
  });

  it('sem plano anterior, mesmo plano ou bloco no futuro: nada', () => {
    expect(planejarContinuidade(novo, null, treinos, '2026-12-04')).toBeNull();
    expect(planejarContinuidade(novo, { ...anterior, id: 'novo' }, treinos, '2026-12-04')).toBeNull();
    expect(
      planejarContinuidade({ ...novo, inicioBloco: '2026-12-07' }, anterior, treinos, '2026-12-04'),
    ).toBeNull();
  });

  it('sem BLOCO: vale a semana de hoje', () => {
    const c = planejarContinuidade(
      { ...novo, bloco: null, inicioBloco: null },
      anterior,
      treinos,
      '2026-12-04',
    )!;
    expect(c.desde).toBe('2026-11-30');
    expect(c.treinos).toHaveLength(4);
    expect(c.treinos.every((x) => x.semanaBloco == null)).toBe(true);
  });

  it('remapeia as chaves das notas sem mudar o texto', () => {
    expect(remaparNotas({ 'ex-supino': 'banco 3', solto: 'x' }, { 'ex-supino': 'n-supino' })).toEqual({
      'n-supino': 'banco 3',
      solto: 'x',
    });
    expect(remaparNotas({ a: '1', b: '2' }, { a: 'n', b: 'n' })).toEqual({ n: '1\n2' });
  });
});

describe('modo de carga (D66)', () => {
  it('padrões pelo nome e saltos', () => {
    expect(modoPadrao('Barra fixa graviton')).toBe('assistido');
    expect(modoPadrao('Paralelas assistidas')).toBe('assistido');
    expect(modoPadrao('Supino inclinado com halteres')).toBe('por_halter');
    expect(modoPadrao('Leg press 45')).toBe('total');
    expect(incrementoDoModo('por_lado', 'x')).toBe(1.25);
    expect(incrementoDoModo('por_halter', 'x')).toBe(2);
    expect(incrementoDoModo('assistido', 'x')).toBe(5);
  });

  it('volume: por lado e por halter contam os dois lados; assistido não conta', () => {
    expect([
      fatorVolume('total'),
      fatorVolume('por_lado'),
      fatorVolume('por_halter'),
      fatorVolume('assistido'),
    ]).toEqual([1, 2, 2, 0]);
    const s = { kg: 20, reps: 10, porTempo: false };
    expect(volume([s])).toBe(200);
    expect(
      volume([
        { ...s, fator: 2 },
        { ...s, fator: 0 },
        { ...s, porTempo: true, fator: 2 },
      ]),
    ).toBe(400);
  });

  it('peso na data e carga efetiva do assistido', () => {
    const pesagens = [
      { data: '2026-11-01', kg: 90 },
      { data: '2026-11-20', kg: 88 },
    ];
    expect(pesoNaData(pesagens, '2026-11-25')).toBe(88);
    expect(pesoNaData(pesagens, '2026-11-10')).toBe(90);
    expect(pesoNaData(pesagens, '2026-10-01')).toBe(90);
    expect(pesoNaData([], '2026-10-01')).toBeNull();
    expect(cargaEfetiva(35, 'assistido', 88)).toBe(53);
    expect(cargaEfetiva(35, 'assistido', null)).toBe(PESO_REFERENCIA_KG - 35);
    expect(cargaEfetiva(35, 'total', 88)).toBe(35);
    expect(paraEscalaDeProgresso([{ kg: 35 }, { kg: 30 }], 'assistido', 80).map((x) => x.kg)).toEqual([
      45, 50,
    ]);
  });
});

describe('motor no assistido (graviton, D66)', () => {
  const presc: PrescricaoMotor = { reps: { min: 8, max: 12 }, rir: { min: 1, max: 2 } };
  const H = (kg: number, reps: number[]): TreinoHistorico[] => [
    { data: '2026-12-01', series: reps.map((r) => ({ kg, reps: r, rir: 1 })) },
  ];
  const motor = (historico: TreinoHistorico[], pesoCorporal: number | null = null) =>
    sugerirV2({
      historico,
      presc,
      hoje: '2026-12-08',
      nome: 'Barra fixa graviton',
      incremento: 5,
      modo: 'assistido',
      pesoCorporal,
    });

  it('no topo da faixa: tira contrapeso', () => {
    const s = motor(H(35, [12, 12, 12]));
    expect(s.acao).toBe('aumentar');
    expect(s.carga).toBeLessThan(35);
    expect(s.carga! % 5).toBe(0);
    expect(s.anterior).toBe(35);
    expect(s.motivo).toMatch(/contrapeso/);
  });

  it('abaixo da faixa: põe contrapeso', () => {
    const s = motor(H(35, [6, 5, 5]), 85);
    expect(s.acao).toBe('reduzir');
    expect(s.carga).toBeGreaterThan(35);
    expect(s.motivo).toMatch(/mais contrapeso/);
  });

  it('dentro da faixa: mantém o contrapeso', () => {
    const s = motor(H(35, [10, 9, 9]));
    expect(s.acao).toBe('manter');
    expect(s.carga).toBe(35);
  });

  it('já sem contrapeso e no topo: mantém 0 e pede variação mais difícil', () => {
    const s = motor(H(0, [12, 12, 12]));
    expect(s.acao).toBe('manter');
    expect(s.carga).toBe(0);
    expect(s.motivo).toMatch(/sem contrapeso/);
  });

  it('modo total segue o motor de sempre (mais carga ao subir)', () => {
    const s = sugerirV2({
      historico: H(35, [12, 12, 12]),
      presc,
      hoje: '2026-12-08',
      nome: 'Puxada',
      incremento: 5,
    });
    expect(s.acao).toBe('aumentar');
    expect(s.carga).toBeGreaterThan(35);
  });
});
