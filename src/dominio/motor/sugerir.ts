// Motor de carga v2 (BRIEFING-v2 8.1): o motor da v1 inteiro e, por cima, a prontidão como MODULADOR (não como
// fator na carga). Sem check-in e sem prontidão baixa no histórico, a saída é a da v1.
//   P1 prontidão baixa hoje → nada de aumento (usa a carga anterior); reduções continuam
//   P2 queda em treinos com prontidão baixa não conta para a regra 3 (no núcleo)
//   P3 abaixo da faixa num treino com prontidão baixa → manter (no núcleo)
//   P4 menos de 48 h desde a última vez no exercício → só aviso
//   P5 perda de peso rápida → alerta do coach (dominio/corpo), não muda a carga

import { diasEntre, type ISODate } from '../datas.ts';
import { formatarKg } from '../numeros.ts';
import {
  sugerirDetalhado,
  type AlertaMotor,
  type OpcoesMotor,
  type PrescricaoMotor,
  type RegraMotor,
  type Sugestao,
  type TreinoHistorico,
} from '../progressao/motor.ts';
import type { Prontidao } from '../prontidao/prontidao.ts';
import { PARAMETROS_V1, VERSAO_MOTOR, type ParametrosMotor } from './parametros.ts';
import { PESO_REFERENCIA_KG, type ModoCarga } from '../treino/carga.ts';

export interface EntradaMotorV2 {
  historico: TreinoHistorico[]; // com prontidaoBaixa por treino
  presc: PrescricaoMotor;
  hoje: ISODate;
  incremento?: number;
  nome?: string;
  estagnadoSemanas?: number; // do plano (PROGRESSAO.estagnado)
  prontidaoHoje?: Prontidao | null; // null/ausente: sem check-in (P1 não se aplica)
  parametros?: ParametrosMotor;
  versaoParametros?: number;
  // P4 só faz sentido para o treino de hoje (o cartão "Para o próximo" passa false)
  avisoDescanso?: boolean;
  // D66: no assistido, a carga é o contrapeso; o motor usa a carga efetiva (peso corporal − contrapeso)
  modo?: ModoCarga;
  pesoCorporal?: number | null;
}

export interface SugestaoV2 extends Sugestao {
  regra: RegraMotor;
  alertasRegras: AlertaMotor[];
  versaoMotor: string;
  versaoParametros: number;
}

// Mesma carga: as reps da última vez na carga de trabalho, dentro da faixa (como a v1 faz ao manter, 7.6)
function repsDaUltima(historico: TreinoHistorico[], presc: PrescricaoMotor): number[] | null {
  const u = historico.filter((t) => t.series.length).at(-1);
  if (!u) return null;
  const carga = Math.max(...u.series.map((x) => x.kg));
  return u.series
    .filter((x) => x.kg === carga)
    .map((x) => Math.min(Math.max(x.reps, presc.reps.min), presc.reps.max));
}

// ---- Assistido (graviton, D66): o motor roda na carga efetiva (peso corporal − contrapeso) e a saída volta para
// contrapeso. Mais carga efetiva = menos contrapeso. O núcleo da v1 não muda. ----

const fmt = (kg: number) => formatarKg(kg);
function motivoAssistido(s: SugestaoV2, a: number, aAnt: number, presc: PrescricaoMotor): string {
  const rir = `RIR ${presc.rir.min}-${presc.rir.max}`;
  if (s.acao === 'aumentar')
    return `No topo da faixa: tire contrapeso, use ${fmt(a)} (era ${fmt(aAnt)}), e volte a ${presc.reps.min}+ reps.`;
  if (s.acao === 'reduzir') {
    const razao: Partial<Record<RegraMotor, string>> = {
      '1': 'Muito tempo sem este exercício',
      '3': 'Desempenho abaixo do seu melhor recente em 2 treinos',
      '4': `Reps abaixo da faixa (${presc.reps.min}-${presc.reps.max})`,
      '6': `2 treinos seguidos mais perto da falha que o alvo (${rir})`,
    };
    return `${razao[s.regra] ?? 'Treino pesado demais'}: use mais contrapeso, ${fmt(a)} (era ${fmt(aAnt)}).`;
  }
  const manter: Partial<Record<RegraMotor, string>> = {
    '2': `Semana de deload: mantenha o contrapeso em ${fmt(a)} com metade das séries.`,
    '6': `Mantenha o contrapeso em ${fmt(a)}, mas pare mais longe da falha (${rir}).`,
    P1: `Prontidão baixa hoje: mantenha o contrapeso em ${fmt(a)}. Tirar contrapeso fica para um dia de sono normal.`,
    P3: `Abaixo da faixa num dia de prontidão baixa: mantenha o contrapeso em ${fmt(a)}. Se repetir num dia normal, o app sugere mais contrapeso.`,
  };
  return (
    manter[s.regra] ??
    `Mantenha o contrapeso em ${fmt(a)} e busque +1 rep por série (meta ${presc.reps.max}).`
  );
}

function sugerirAssistido(e: EntradaMotorV2): SugestaoV2 {
  const inc = e.incremento ?? 5;
  const maiorContrapeso = Math.max(0, ...e.historico.flatMap((t) => t.series.map((x) => x.kg)));
  // Referência múltipla do salto e acima de todo contrapeso usado: o arredondamento do motor cai no salto
  const ref = Math.max(e.pesoCorporal ?? PESO_REFERENCIA_KG, maiorContrapeso + inc);
  const P = Math.ceil(ref / inc - 1e-9) * inc;
  const s = sugerirV2({
    ...e,
    modo: 'total',
    historico: e.historico.map((t) => ({ ...t, series: t.series.map((x) => ({ ...x, kg: P - x.kg })) })),
  });
  if (s.carga == null)
    return {
      ...s,
      motivo:
        s.acao === 'calibrar' ? s.motivo.replace('escolha uma carga', 'escolha um contrapeso') : s.motivo,
    };
  const aAnt = s.anterior != null ? Math.max(0, P - s.anterior) : 0;
  const a = Math.max(0, P - s.carga);
  if (s.acao === 'aumentar' && aAnt === 0) {
    // Já sem contrapeso: não há o que tirar
    return {
      ...s,
      acao: 'manter',
      carga: 0,
      anterior: 0,
      motivo:
        'Já sem contrapeso e no topo da faixa: busque mais reps com controle ou passe a uma variação mais difícil.',
    };
  }
  const r: SugestaoV2 = { ...s, carga: a, anterior: aAnt };
  return { ...r, motivo: motivoAssistido(r, a, aAnt, e.presc) };
}

export function sugerirV2(e: EntradaMotorV2): SugestaoV2 {
  if (e.modo === 'assistido' && !e.presc.porTempo) return sugerirAssistido(e);
  const p = e.parametros ?? PARAMETROS_V1;
  const opts: OpcoesMotor = {
    hoje: e.hoje,
    incremento: e.incremento,
    nome: e.nome,
    config: { ...p, estagnadoSemanas: e.estagnadoSemanas ?? p.estagnadoSemanas },
  };
  const { sugestao, regra, alertasRegras } = sugerirDetalhado(e.historico, e.presc, opts);
  let s: Sugestao = { ...sugestao, alertas: [...sugestao.alertas] };
  let r = regra;
  const extras = [...alertasRegras];

  // P1: prontidão baixa hoje → mantém a carga anterior no lugar de aumentar
  if (e.prontidaoHoje?.baixa && s.acao === 'aumentar' && s.anterior != null) {
    s = {
      ...s,
      acao: 'manter',
      carga: s.anterior,
      variacao: 0,
      motivo: `Prontidão baixa hoje: mantenha ${formatarKg(s.anterior)}. O aumento fica para um dia de sono normal.`,
      repsSugeridas: repsDaUltima(e.historico, e.presc),
    };
    r = 'P1';
  }

  // P4: pouco descanso desde a última vez neste exercício (a data do treino dá a precisão de dia)
  const ultimo = e.historico.filter((t) => t.series.length).at(-1);
  if (e.avisoDescanso !== false && ultimo && diasEntre(ultimo.data, e.hoje) * 24 < p.descansoMinimoH) {
    s.alertas.push('Pouco descanso desde a última vez neste exercício.');
    extras.push('P4');
  }

  return {
    ...s,
    regra: r,
    alertasRegras: extras,
    versaoMotor: VERSAO_MOTOR,
    versaoParametros: e.versaoParametros ?? 1,
  };
}
