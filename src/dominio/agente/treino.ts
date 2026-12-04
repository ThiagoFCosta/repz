// Treino visto pelo conector: o mesmo caminho do app (historico-repo + controlador-treino) refeito sobre as linhas
// do banco, com as mesmas funções do domínio (motor v2, prescrição, prontidão, rotação). Nada de conta nova (D44).

import { diasEntre, type ISODate } from '../datas.ts';
import { prescricao, type Prescricao } from '../periodizacao/prescricao.ts';
import { semanaDoBloco, rotuloSemana } from '../periodizacao/semana.ts';
import { canonica } from '../treino/apelidos.ts';
import { cargaEfetiva, incrementoDoModo, modoEfetivo, pesoNaData, type ModoCarga } from '../treino/carga.ts';
import type { TreinoHistorico } from '../progressao/motor.ts';
import { sugerirV2, type SugestaoV2 } from '../motor/sugerir.ts';
import { avaliarProntidao, type Checkin, type Prontidao } from '../prontidao/prontidao.ts';
import { proximaSessao, ultimaDaRotacao } from '../rotacao.ts';
import { chavesEquivalentes } from '../treino/apelidos.ts';
import type { TreinoDoExercicio } from '../historico.ts';
import {
  lerCheckin,
  lerPeso,
  mapaConfig,
  porFeitaEm,
  seriesDe,
  treinosDe,
  type Brutos,
  type ConfigA,
  type ExercicioDoPlano,
  type PlanoTreinoA,
  type SerieA,
  type SessaoDoPlano,
  type TreinoA,
} from './modelo.ts';

export const checkinsDe = (b: Brutos): Checkin[] => (b.checkins ?? []).map(lerCheckin);

export function prontidaoDoDia(checkins: readonly Checkin[], dia: ISODate): Prontidao {
  return avaliarProntidao(checkins.find((c) => c.data === dia) ?? null, checkins, dia);
}

export function semanaDoPlano(plano: PlanoTreinoA, hoje: ISODate) {
  const s = semanaDoBloco(plano, hoje);
  return { ...s, rotulo: rotuloSemana(plano, s) };
}

// Último treino concluído do plano (a rotação continua dele, 6.3)
export function ultimoConcluido(treinos: readonly TreinoA[], planoId: string): TreinoA | null {
  return treinos
    .filter((t) => t.planoId === planoId && t.status === 'concluido')
    .reduce<TreinoA | null>((a, t) => (!a || t.inicio > a.inicio ? t : a), null);
}

// A opcional (D63) fica fora: a fila continua da última sessão da rotação
export function proximaSessaoDoPlano(plano: PlanoTreinoA, treinos: readonly TreinoA[]): SessaoDoPlano | null {
  const concluidos = treinos.filter((t) => t.planoId === plano.id && t.status === 'concluido');
  return plano.sessoes[proximaSessao(plano.sessoes, ultimaDaRotacao(plano.sessoes, concluidos))] ?? null;
}

// Histórico por variante na forma do motor: chaves equivalentes, sem aquecimento, só treinos concluídos
export function historicoDaChave(
  series: readonly SerieA[],
  concluidos: ReadonlyMap<string, ISODate>,
  configs: ReadonlyMap<string, ConfigA>,
  chave: string,
): { treinos: TreinoHistorico[]; ultimaEm: string | null } {
  const chaves = new Set(chavesEquivalentes(configs, chave, []));
  const doExercicio = series
    .filter((s) => chaves.has(s.chave) && !s.aquecimento && concluidos.has(s.treinoId))
    .sort(porFeitaEm);
  const porTreino = new Map<string, TreinoHistorico>();
  for (const s of doExercicio) {
    let t = porTreino.get(s.treinoId);
    if (!t) porTreino.set(s.treinoId, (t = { data: concluidos.get(s.treinoId)!, series: [] }));
    t.series.push({ kg: s.kg, reps: s.reps, rir: s.rir });
  }
  return { treinos: [...porTreino.values()], ultimaEm: doExercicio.at(-1)?.feitaEm ?? null };
}

// Modo de carga da variante (D66): o escolhido para a chave (ou a canônica); senão, pelo nome
export const modoDaChaveA = (configs: ReadonlyMap<string, ConfigA>, chave: string, nome: string): ModoCarga =>
  modoEfetivo(configs.get(chave)?.modoCarga ?? configs.get(canonica(configs, chave))?.modoCarga, nome);

// Pesagens do usuário (assistido: carga efetiva = peso − contrapeso)
export const pesagensDe = (b: Brutos) => (b.medicoes_peso ?? []).map(lerPeso);

const focoEfetivo = (configs: ReadonlyMap<string, ConfigA>, ex: ExercicioDoPlano) =>
  ex.chaves.map((k) => configs.get(k)?.foco).find((f) => f != null) ?? ex.foco;

export interface SugestaoDoItem {
  exercicio: string;
  variante: string;
  chave: string;
  modo: ModoCarga;
  presc: Prescricao;
  sugestao: SugestaoV2;
  ultimaVez: ISODate | null;
}

// Sugestões do motor v2 para uma sessão, como o app pré-carrega a 1ª série (variante: a última usada, D3)
export function sugestoesDaSessao(
  b: Brutos,
  plano: PlanoTreinoA,
  sessao: SessaoDoPlano,
  hoje: ISODate,
): { semana: ReturnType<typeof semanaDoPlano>; prontidao: Prontidao; itens: SugestaoDoItem[] } {
  const configs = mapaConfig(b);
  const treinos = treinosDe(b);
  const series = seriesDe(b);
  const concluidos = new Map(treinos.filter((t) => t.status === 'concluido').map((t) => [t.id, t.data]));
  const checkins = checkinsDe(b);
  const pesagens = pesagensDe(b);
  const prontidao = prontidaoDoDia(checkins, hoje);
  const semana = semanaDoPlano(plano, hoje);
  const comProntidao = (h: TreinoHistorico[]) =>
    h.map((t) => (prontidaoDoDia(checkins, t.data).baixa ? { ...t, prontidaoBaixa: true } : t));

  const itens = sessao.itens.map((ex) => {
    const hist = ex.chaves.map((k) => historicoDaChave(series, concluidos, configs, k));
    let v = 0;
    hist.forEach((h, i) => {
      if (h.ultimaEm && (!hist[v]!.ultimaEm || h.ultimaEm > hist[v]!.ultimaEm!)) v = i;
    });
    const presc = prescricao(plano, ex, semana.semanaPrescricao, focoEfetivo(configs, ex));
    const variante = ex.variantes[v]!;
    const historico = comProntidao(hist[v]!.treinos);
    const modo = modoDaChaveA(configs, ex.chaves[v]!, variante);
    const sugestao = sugerirV2({
      historico,
      presc,
      hoje,
      incremento: configs.get(ex.chaves[v]!)?.incrementoKg ?? incrementoDoModo(modo, variante),
      modo,
      pesoCorporal: pesoNaData(pesagens, hoje),
      nome: variante,
      estagnadoSemanas: plano.progressao.estagnado ?? 3,
      prontidaoHoje: prontidao,
    });
    return {
      exercicio: ex.nome,
      variante,
      modo,
      chave: ex.chaves[v]!,
      presc,
      sugestao,
      ultimaVez: historico.at(-1)?.data ?? null,
    };
  });
  return { semana, prontidao, itens };
}

// Histórico de um exercício para os gráficos (o historicoDoExercicio do app): deload e RIR padrão pela prescrição
export function treinosDoExercicio(
  b: Brutos,
  planos: readonly PlanoTreinoA[],
  chave: string,
): { treinos: (TreinoDoExercicio & { sessaoNome: string })[]; porTempo: boolean; assistido: boolean } {
  const configs = mapaConfig(b);
  const pesagens = pesagensDe(b);
  let assistido = false;
  const chaves = new Set(chavesEquivalentes(configs, chave, []));
  const treinos = new Map(
    treinosDe(b)
      .filter((t) => t.status === 'concluido')
      .map((t) => [t.id, t]),
  );
  const indice = new Map<string, { plano: PlanoTreinoA; ex: ExercicioDoPlano }>();
  for (const plano of planos)
    for (const s of plano.sessoes) for (const ex of s.itens) indice.set(ex.id, { plano, ex });
  let porTempo = false;
  const porTreino = new Map<string, TreinoDoExercicio & { sessaoNome: string }>();
  for (const s of seriesDe(b)
    .filter((x) => chaves.has(x.chave) && !x.aquecimento)
    .sort(porFeitaEm)) {
    const t = treinos.get(s.treinoId);
    if (!t) continue;
    let h = porTreino.get(t.id);
    if (!h) {
      const onde = indice.get(s.exercicioPrescritoId);
      const p = onde ? prescricao(onde.plano, onde.ex, t.semanaUI ?? t.semanaBloco) : null;
      const rir = p?.rir ?? planos.find((x) => x.id === t.planoId)?.progressao.rir ?? { min: 1, max: 2 };
      porTempo = p?.porTempo ?? porTempo;
      h = {
        treinoId: t.id,
        data: t.data,
        sessaoNome: t.sessaoNome,
        deload: p?.fase?.deload ?? false,
        rirPadrao: (rir.min + rir.max) / 2,
        series: [],
      };
      porTreino.set(t.id, h);
    }
    // D66: assistido em carga efetiva (peso corporal na data − contrapeso), maior = melhor
    const modo = modoDaChaveA(configs, s.chave, s.variante);
    assistido ||= modo === 'assistido';
    h.series.push({ kg: cargaEfetiva(s.kg, modo, pesoNaData(pesagens, t.data)), reps: s.reps, rir: s.rir });
  }
  return { treinos: [...porTreino.values()], porTempo, assistido };
}

// Dias desde a última vez (para o contexto: "último treino há 2 dias")
export const diasDesde = (d: ISODate | null, hoje: ISODate) => (d ? diasEntre(d, hoje) : null);
