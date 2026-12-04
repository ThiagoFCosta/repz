// Gravações do conector com banco falso: preparar → prévia → confirmar (reserva), duas confirmações, rascunho
// vencido, descartado, falha no meio e a montagem das linhas lida de volta pelo app (doRemoto).

import { beforeEach, describe, expect, it } from 'vitest';
import {
  confirmarRascunho,
  descartarRascunho,
  ErroRascunho,
  guardarRascunho,
  reservar,
} from '../../src/dominio/agente/executar';
import {
  idCheckinDe,
  montarLinhas,
  prepararPlanoAlimentar,
  prepararPlanoTreino,
  prepararRegistro,
  TABELAS_PREPARO,
} from '../../src/dominio/agente/rascunhos';
import { doRemoto, idCheckin } from '../../src/dados/mapa';
import { BancoFalso, geradorDeIds, linhaDePlano, sessoesDe, TEXTO_RAUL, USUARIO } from './banco-falso';

const HOJE = '2026-11-28';

let banco: BancoFalso;
let gerarId: () => string;
beforeEach(() => {
  banco = new BancoFalso();
  gerarId = geradorDeIds();
});

async function prepararPlano() {
  const p = prepararPlanoTreino(
    banco.brutos(TABELAS_PREPARO.plano_treino),
    { texto: TEXTO_RAUL },
    HOJE,
    gerarId,
  );
  if (!p.ok) throw new Error(JSON.stringify(p.pendencias));
  return { p, g: await guardarRascunho(banco, p.rascunho, banco.agora) };
}

describe('preparar_plano_treino', () => {
  it('usa o parser da importação e mostra a prévia em uma linha', () => {
    const p = prepararPlanoTreino({}, { texto: TEXTO_RAUL }, HOJE, gerarId);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.rascunho.previa).toBe(
      'Plano de treino "Hipertrofia natural 5x" (Raul) · 5 sessões, 30 exercícios · bloco de 12 semanas a partir de 30/11/2026 · cardio: Bicicleta/Remo 2x, Bicicleta opcional · primeiro plano',
    );
    expect(p.rascunho.previa).not.toContain('\n');
  });

  it('texto com erro vira pendência e não guarda nada', () => {
    const p = prepararPlanoTreino({}, { texto: '#TREINO-INICIO v1\nPLANO: x\n#TREINO-FIM' }, HOJE, gerarId);
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.pendencias.length).toBeGreaterThan(0);
  });

  it('recusa com treino em andamento (como o app)', () => {
    banco.semear('treinos', [
      {
        id: 't1',
        plano_id: 'p',
        sessao_id: 's',
        sessao_nome: 'Push',
        data: HOJE,
        inicio: `${HOJE}T10:00:00Z`,
        status: 'em_andamento',
      },
    ]);
    const p = prepararPlanoTreino(banco.brutos(['treinos']), { texto: TEXTO_RAUL }, HOJE, gerarId);
    expect(p.ok).toBe(false);
  });
});

describe('confirmar', () => {
  it('grava o plano com origem agente, ativa e desativa o anterior, e marca o aviso como lido', async () => {
    banco.semear('planos_treino', [linhaDePlano(TEXTO_RAUL, geradorDeIds('velho'))]);
    const velho = banco.linhas('planos_treino')[0]!.id;
    const { p, g } = await prepararPlano();
    expect(p.rascunho.previa).toContain('substitui "Hipertrofia natural 5x"');
    expect(g.aviso).toBe(true);
    expect(banco.linhas('avisos')).toHaveLength(1);
    expect(banco.linhas('avisos')[0]).toMatchObject({
      tipo: 'plano_para_revisar',
      link: `/coach/rascunho/${g.id}`,
      lido_em: null,
    });

    const r = await confirmarRascunho(banco, g.id, banco.agora, USUARIO);
    expect(r.gravados).toHaveLength(1);
    const novo = banco.t('planos_treino').get(r.gravados[0]!.id)!;
    expect(novo).toMatchObject({ origem: 'agente', ativo: true, inicio_bloco: '2026-11-30' });
    expect(banco.t('planos_treino').get(String(velho))!.ativo).toBe(false);
    expect(banco.linhas('avisos')[0]!.lido_em).not.toBeNull();
    expect(banco.t('rascunhos').get(g.id)!.resultado).toMatchObject({ por: 'agente' });
  });

  it('confirmar duas vezes grava uma vez', async () => {
    const { g } = await prepararPlano();
    await confirmarRascunho(banco, g.id, banco.agora, USUARIO);
    await expect(confirmarRascunho(banco, g.id, banco.agora, USUARIO)).rejects.toThrow(/já foi confirmado/);
    expect(banco.gravacoes).toBe(1);
    expect(banco.linhas('planos_treino')).toHaveLength(1);
  });

  it('dois "sim" ao mesmo tempo: a reserva deixa só um gravar', async () => {
    const { g } = await prepararPlano();
    const r = await Promise.allSettled([
      confirmarRascunho(banco, g.id, banco.agora, USUARIO),
      confirmarRascunho(banco, g.id, banco.agora, USUARIO),
    ]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect(banco.gravacoes).toBe(1);
  });

  it('rascunho expirado (30 min) é recusado e nada é gravado', async () => {
    const { g } = await prepararPlano();
    const depois = new Date(banco.agora.getTime() + 31 * 60_000);
    banco.agora = depois;
    await expect(confirmarRascunho(banco, g.id, depois, USUARIO)).rejects.toThrow(/venceu/);
    expect(banco.gravacoes).toBe(0);
  });

  it('descartado não confirma, e o aviso sai da lista de não lidos', async () => {
    const { g } = await prepararPlano();
    await descartarRascunho(banco, g.id, banco.agora);
    await expect(confirmarRascunho(banco, g.id, banco.agora, USUARIO)).rejects.toBeInstanceOf(ErroRascunho);
    await expect(descartarRascunho(banco, g.id, banco.agora)).rejects.toBeInstanceOf(ErroRascunho);
    expect(banco.linhas('avisos')[0]!.lido_em).not.toBeNull();
    expect(banco.gravacoes).toBe(0);
  });

  it('rascunho inexistente', async () => {
    await expect(reservar(banco, 'nao-existe', banco.agora)).rejects.toThrow(/não encontrado/);
  });

  it('falha no meio: desfaz o que entrou e devolve a reserva', async () => {
    const p = prepararRegistro(
      {},
      { pesos: [{ kg: 82.4, jejum: true }], cardio: [{ tipo: 'Bicicleta', minutos: 30 }] },
      HOJE,
      gerarId,
    );
    if (!p.ok) throw new Error('registro');
    const g = await guardarRascunho(banco, p.rascunho, banco.agora);
    banco.falharEm = 'cardio';
    await expect(confirmarRascunho(banco, g.id, banco.agora, USUARIO)).rejects.toThrow();
    expect(banco.linhas('medicoes_peso')[0]!.excluido_em).not.toBeNull();
    expect(banco.t('rascunhos').get(g.id)!.confirmado_em).toBeNull();
    // depois de corrigir, o mesmo rascunho ainda pode ser confirmado
    banco.falharEm = null;
    await confirmarRascunho(banco, g.id, banco.agora, USUARIO);
    expect(banco.vivas('cardio')).toHaveLength(1);
  });
});

describe('preparar_registro (print do relógio/balança)', () => {
  it('valida as faixas do banco e devolve pendências', () => {
    const p = prepararRegistro({}, { pesos: [{ kg: 8 }], sono: [{ horas: 30 }], bio: [{}] }, HOJE, gerarId);
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.pendencias.map((x) => x.campo)).toEqual(['pesos[0].kg', 'bio[0]', 'sono[0].horas']);
    expect(prepararRegistro({}, {}, HOJE, gerarId).ok).toBe(false);
    expect(prepararRegistro({}, { pesos: [{ kg: 80, data: '2026-12-01' }] }, HOJE, gerarId).ok).toBe(false);
  });

  it('avisa duplicidade e monta a prévia em uma linha; o peso só entra com o "sim"', async () => {
    banco.semear('medicoes_peso', [{ id: 'p0', data: HOJE, kg: 83, condicao: 'outra' }]);
    banco.semear('checkins', [{ id: 'c0', data: HOJE, sono_horas: 7, pulado: false }]);
    const p = prepararRegistro(
      banco.brutos(TABELAS_PREPARO.registro),
      {
        pesos: [{ kg: 82.44, jejum: true, hora: '07:10' }],
        bio: [{ gordura_pct: 18.2, musculo_esq_kg: 36.1 }],
        sono: [{ horas: 6.3, disposicao: 3 }],
      },
      HOJE,
      gerarId,
    );
    if (!p.ok) throw new Error('registro');
    expect(p.rascunho.previa).toBe(
      'Peso 82,4 kg em 28/11 07:10 (jejum) · Bioimpedância em 28/11: gordura 18,2%, músculo 36,1 kg · Sono 6,5 h em 28/11 · disposição 3/5',
    );
    expect(p.rascunho.avisos).toEqual([
      'Já existe peso em 28/11 (83 kg): fica mais um.',
      'Já existe check-in em 28/11 (7 h): será substituído.',
    ]);
    const g = await guardarRascunho(banco, p.rascunho, banco.agora);
    expect(g.aviso).toBe(false); // registro não gera "plano para revisar"
    expect(banco.vivas('medicoes_peso')).toHaveLength(1); // nada antes do sim
    await confirmarRascunho(banco, g.id, banco.agora, USUARIO);
    expect(banco.vivas('medicoes_peso')).toHaveLength(2);
    expect(banco.vivas('medicoes_peso').find((x) => x.id !== 'p0')).toMatchObject({
      kg: 82.4,
      origem: 'print',
      condicao: 'jejum',
    });
  });

  it('check-in do agente usa o mesmo id v5 do app (um por dia)', () => {
    expect(idCheckinDe(USUARIO, HOJE)).toBe(idCheckin(USUARIO, HOJE));
  });
});

describe('montarLinhas é a mesma para o agente e para o app', () => {
  it('as linhas voltam pelo doRemoto como registros locais válidos', () => {
    const pt = prepararPlanoTreino({}, { texto: TEXTO_RAUL }, HOJE, gerarId);
    const pr = prepararRegistro(
      {},
      {
        pesos: [{ kg: 80 }],
        bio: [{ gordura_pct: 20 }],
        fita: [{ local: 'Cintura', cm: 84 }],
        cardio: [{ tipo: 'Bicicleta', minutos: 30, fc_media: 125 }],
        sono: [{ horas: 7 }],
        de_print: false,
      },
      HOJE,
      gerarId,
    );
    const pa = prepararPlanoAlimentar(
      {},
      {
        dias: [
          {
            nome: 'Dia',
            refeicoes: [{ nome: 'Almoço', horario: '12:00', itens: [{ nome: 'Arroz', gramas: 100 }] }],
          },
        ],
      },
      HOJE,
      gerarId,
    );
    if (!pt.ok || !pr.ok || !pa.ok) throw new Error('preparo');
    const agora = '2026-11-28T15:00:00.000Z';
    for (const r of [pt, pr, pa]) {
      const m = montarLinhas(r.rascunho.conteudo, agora, USUARIO);
      for (const { tabela, linha } of m.linhas) {
        const local = doRemoto(tabela, { ...linha, atualizado_em: agora });
        expect(local, tabela).not.toBeNull();
      }
    }
    const plano = doRemoto(
      'planos_treino',
      montarLinhas(pt.rascunho.conteudo, agora, USUARIO).linhas[0]!.linha as never,
    );
    expect((plano!.registro as { sessoes: unknown[] }).sessoes).toHaveLength(5);
    const ck = montarLinhas(pr.rascunho.conteudo, agora, USUARIO).linhas.find(
      (l) => l.tabela === 'checkins',
    )!;
    expect(doRemoto('checkins', ck.linha as never)!.registro).toMatchObject({
      sonoHoras: 7,
      origem: 'manual',
    });
  });
});

describe('preparar_plano_alimentar', () => {
  it('vincula à base TACO, estima gramas pela unidade e sugere o tipo de dia ↔ sessões', () => {
    banco.semear('planos_treino', [linhaDePlano(TEXTO_RAUL, geradorDeIds('p'))]);
    const p = prepararPlanoAlimentar(
      banco.brutos(TABELAS_PREPARO.plano_alimentar),
      {
        profissional: 'Nutri Teste',
        data_consulta: '2026-11-20',
        dias: [
          {
            nome: 'Perna + Bike',
            refeicoes: [
              {
                nome: 'Café da manhã',
                horario: '07:00',
                itens: [
                  { nome: 'Ovo', quantidade: 2, medida: 'unidade' },
                  { nome: 'Banana', quantidade: 1, medida: 'unidade média' },
                ],
              },
              {
                nome: 'Almoço',
                horario: '12:30',
                itens: [
                  { nome: 'Arroz', gramas: 120 },
                  { nome: 'Coisa inventada xyz', gramas: 50 },
                ],
              },
            ],
          },
          {
            nome: 'Descanso',
            refeicoes: [{ nome: 'Almoço', horario: '12:30', itens: [{ nome: 'Arroz', gramas: 100 }] }],
          },
        ],
      },
      HOJE,
      gerarId,
    );
    if (!p.ok) throw new Error(JSON.stringify(p.pendencias));
    const e = p.rascunho.conteudo.tipo === 'plano_alimentar' ? p.rascunho.conteudo.plano.estrutura : null;
    expect(e!.dias[0]!.sessoes).toEqual(['Pernas quadriceps', 'Lower posterior']);
    expect(e!.dias[1]!.descanso).toBe(true);
    const ovo = e!.dias[0]!.refeicoes[0]!.itens[0]!;
    expect(ovo).toMatchObject({ gramas: 100, gramasEstimadas: true });
    expect(e!.dias[0]!.refeicoes[0]!.itens[1]!.alimentoId).not.toBeNull(); // banana pela busca aproximada
    expect(p.rascunho.previa).toMatch(
      /^Plano alimentar de Nutri Teste \(20\/11\/2026\) · 2 tipos de dia \(Perna \+ Bike, Descanso\) · 3 refeições, 5 itens · ~\S+ kcal\/dia em média · primeiro plano alimentar$/,
    );
    expect(p.rascunho.avisos[0]).toMatch(/2 itens ficam fora dos totais/);
  });

  it('pendências: horário, gramas, alimento inexistente e dias repetidos', () => {
    const p = prepararPlanoAlimentar(
      {},
      {
        dias: [
          {
            nome: 'A',
            refeicoes: [
              { nome: 'R', horario: '25:00', itens: [{ nome: 'X', gramas: -1, alimento_id: 'nao-existe' }] },
            ],
          },
          { nome: 'a', refeicoes: [] },
        ],
      },
      HOJE,
      gerarId,
    );
    expect(p.ok).toBe(false);
    if (!p.ok)
      expect(p.pendencias.map((x) => x.campo)).toEqual([
        'dias',
        'dias[0].refeicoes[0].horario',
        'dias[0].refeicoes[0].itens[0].gramas',
        'dias[0].refeicoes[0].itens[0].alimento_id',
        'dias[1].refeicoes',
      ]);
  });
});

// D64: plano novo pelo conector traz os treinos já feitos no bloco (sem rollback que apague treino)
describe('continuidade pelo conector', () => {
  function semear(ativo: boolean) {
    banco.semear('planos_treino', [linhaDePlano(TEXTO_RAUL, geradorDeIds('velho'), '2026-11-02', ativo)]);
    const velho = banco.linhas('planos_treino')[0]!;
    const s = sessoesDe(velho)[0]!;
    const ex = s.itens[0]!;
    banco.semear('treinos', [
      {
        id: 'feito',
        plano_id: velho.id,
        sessao_id: s.id,
        sessao_nome: s.nome,
        data: '2026-11-24',
        inicio: '2026-11-24T10:00:00Z',
        semana_bloco: 4,
        status: 'concluido',
        notas: { [ex.id]: 'banco na 3' },
      },
    ]);
    banco.semear('series', [
      { id: 's1', treino_id: 'feito', exercicio_prescrito_id: ex.id, kg: 80, reps: 10 },
      { id: 's2', treino_id: 'feito', exercicio_prescrito_id: ex.id, kg: 82.5, reps: 8 },
    ]);
    return velho;
  }

  for (const ativo of [true, false])
    it(`passa o treino para a semana 1 do plano novo (plano anterior ${ativo ? 'ativo' : 'sem ativo no servidor'})`, async () => {
      const velho = semear(ativo);
      const p = prepararPlanoTreino(
        banco.brutos(TABELAS_PREPARO.plano_treino),
        { texto: TEXTO_RAUL, inicio_bloco: '2026-11-23' },
        HOJE,
        gerarId,
      );
      if (!p.ok) throw new Error('preparo');
      expect(p.rascunho.previa).toContain('traz 1 treino já feito desde 23/11 (24/11 Push) para a semana 1');
      const g = await guardarRascunho(banco, p.rascunho, banco.agora);
      await confirmarRascunho(banco, g.id, banco.agora, USUARIO);
      const novo = banco.vivas('planos_treino').find((l) => l.ativo)!;
      expect(novo.id).not.toBe(velho.id);
      const s = sessoesDe(novo)[0]!;
      const ex = s.itens[0]!;
      expect(banco.t('treinos').get('feito')).toMatchObject({
        plano_id: novo.id,
        sessao_id: s.id,
        semana_bloco: 1,
        notas: { [ex.id]: 'banco na 3' },
      });
      expect(banco.vivas('series').map((x) => [x.exercicio_prescrito_id, x.kg])).toEqual([
        [ex.id, 80],
        [ex.id, 82.5],
      ]);
      expect(banco.vivas('treinos')).toHaveLength(1);
    });
});
