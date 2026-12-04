// Controlador do treino (ARCHITECTURE 4.8 e 7.4): evento da UI → reducer → uma transação Dexie
// (série + Treino.estadoUI) → efeitos (descanso, som, vibração, wake lock).
// A UI nunca escreve no banco durante o treino sem passar por aqui.

import { computed, signal } from './sinal';
import { agoraISO, hojeLocal } from '../dominio/datas';
import { prescricao, type Prescricao } from '../dominio/periodizacao/prescricao';
import { incrementoDoModo, paraEscalaDeProgresso, pesoNaData, type ModoCarga } from '../dominio/treino/carga';
import type { TreinoHistorico } from '../dominio/progressao/motor';
import { sugerirV2, type SugestaoV2 } from '../dominio/motor/sugerir';
import { criarRegistro, fecharRegistro } from '../dominio/motor/snapshot';
import { avaliarProntidao } from '../dominio/prontidao/prontidao';
import { diasEntre } from '../dominio/datas';
import { salvarSugestoes, sugestoesDoTreino } from '../dados/repos/sugestoes';
import { proximaSessao } from '../dominio/rotacao';
import { duracaoEstimada } from '../dominio/treino/estimativa';
import {
  ESTADO_OCIOSO,
  reduzir,
  retomar,
  type Efeito,
  type EstadoTreino,
  type Evento,
} from '../dominio/treino/maquina';
import { preencher, type Preenchimento } from '../dominio/treino/preenchimento';
import { comTreinoAtual, recorde, type Recorde } from '../dominio/treino/resumo';
import { novoId } from '../dados/db';
import { historicoDaChave, treinosConcluidos, type HistoricoVariante } from '../dados/historico-repo';
import { modoDaChave } from '../dados/repos/config';
import { criarTreino, persistirTransicao, seriesDoTreino, type Transicao } from '../dados/repos/treinos';
import type { ExercicioPrescrito, Plano, SerieRealizada, SessaoTemplate, Treino } from '../dados/tipos';
import { agendarDescanso, cancelarDescanso, prepararAudio } from './descanso';
import {
  checkins,
  configs,
  db,
  hoje,
  pesos,
  planoAtivo,
  preferencias,
  recarregar,
  semanaAtual,
  treinoAberto,
  ultimaSessaoConcluida,
} from './estado';
import { navegar } from './roteador';
import { prontidaoHoje } from './prontidao';
import { manterTelaLigada } from './wake-lock';

export interface ItemContexto {
  ex: ExercicioPrescrito;
  presc: Prescricao;
  incremento: number[]; // por variante
  modo: ModoCarga[]; // por variante (D66)
  historico: HistoricoVariante[]; // por variante
}

export interface TreinoAtivo {
  treino: Treino;
  estado: EstadoTreino;
  series: SerieRealizada[]; // deste treino, em ordem
  sessao: SessaoTemplate;
  itens: ItemContexto[];
}

export const treinoAtivo = signal<TreinoAtivo | null>(null);
export const erroTreino = signal<string | null>(null);

// Sessão escolhida em "Trocar sessão"; sem escolha, vale a rotação
export const sessaoEscolhida = signal<string | null>(null);
export const sessaoSugerida = computed(() => {
  const p = planoAtivo.value;
  if (!p) return null;
  return p.sessoes[proximaSessao(p.sessoes, ultimaSessaoConcluida.value)] ?? null;
});
export const proximaSessaoTreino = computed(
  () => planoAtivo.value?.sessoes.find((s) => s.id === sessaoEscolhida.value) ?? sessaoSugerida.value,
);

// Foco efetivo: a configuração do usuário tem prioridade sobre o plano (6.2)
export function focoEfetivo(ex: ExercicioPrescrito): boolean {
  return ex.chaves.map((k) => configs.value.get(k)?.foco).find((f) => f != null) ?? ex.foco;
}

export function prescricaoDaSemana(plano: Plano, ex: ExercicioPrescrito, semana: number | null): Prescricao {
  return prescricao(plano, ex, semana, focoEfetivo(ex));
}

async function montarContexto(
  plano: Plano,
  sessao: SessaoTemplate,
  semana: number | null,
): Promise<ItemContexto[]> {
  const concluidos = await treinosConcluidos(db);
  return Promise.all(
    sessao.itens.map(async (ex) => ({
      ex,
      presc: prescricaoDaSemana(plano, ex, semana),
      ...incrementosEModos(ex),
      historico: await Promise.all(ex.chaves.map((k) => historicoDaChave(db, configs.value, k, concluidos))),
    })),
  );
}

// Salto e modo de carga por variante (D66): o salto do usuário, senão o padrão do modo
export function incrementosEModos(ex: ExercicioPrescrito): { incremento: number[]; modo: ModoCarga[] } {
  const modo = ex.chaves.map((k, v) => modoDaChave(configs.value, k, ex.variantes[v]!));
  return {
    modo,
    incremento: ex.chaves.map(
      (k, v) => configs.value.get(k)?.incrementoKg ?? incrementoDoModo(modo[v]!, ex.variantes[v]!),
    ),
  };
}

// Peso corporal de hoje para o assistido (null sem pesagem: o motor usa a referência)
export const pesoCorporalHoje = () => pesoNaData(pesos.value, hoje.value);

// Variante padrão (D3): a última usada; com uma só, ela; sem histórico em nenhuma, o usuário escolhe
function varianteInicial(ctx: ItemContexto): number | null {
  if (ctx.ex.variantes.length === 1) return 0;
  let melhor: number | null = null;
  ctx.historico.forEach((h, v) => {
    if (h.ultimaEm && (melhor == null || h.ultimaEm > ctx.historico[melhor]!.ultimaEm!)) melhor = v;
  });
  return melhor;
}

// ---- Sugestão e pré-preenchimento ----

// Cada treino do histórico com a prontidão do dia em que foi feito (regras P2 e P3 do motor v2)
export function comProntidao(historico: TreinoHistorico[]): TreinoHistorico[] {
  return historico.map((t) => {
    const c = checkins.value.find((x) => x.data === t.data) ?? null;
    return avaliarProntidao(c, checkins.value, t.data).baixa ? { ...t, prontidaoBaixa: true } : t;
  });
}

// Motor v2 (BRIEFING-v2 8.1). `paraHoje`: a sugestão do treino de hoje usa a prontidão de hoje (P1); o cartão
// "Para o próximo" do fim não, porque a próxima vez terá o check-in dela.
export function sugestaoDoItem(
  a: TreinoAtivo,
  item: number,
  variante = a.estado.variante[item] ?? 0,
  historico = a.itens[item]!.historico[variante]?.treinos ?? [],
  paraHoje = true,
): SugestaoV2 {
  const ctx = a.itens[item]!;
  return sugerirV2({
    historico: comProntidao(historico),
    presc: ctx.presc,
    hoje: hoje.value,
    incremento: ctx.incremento[variante],
    nome: ctx.ex.variantes[variante],
    estagnadoSemanas: planoAtivo.value?.progressao.estagnado ?? 3,
    prontidaoHoje: paraHoje ? prontidaoHoje.value : null,
    avisoDescanso: paraHoje,
    modo: ctx.modo[variante],
    pesoCorporal: pesoCorporalHoje(),
  });
}

// Log: uma sugestão por exercício, ao montar o treino (D39)
async function registrarSugestoes(a: TreinoAtivo): Promise<void> {
  const prontidao = prontidaoHoje.value;
  const regs = a.itens.flatMap((ctx, item) => {
    const v = a.estado.variante[item];
    if (v == null) return [];
    const historico = ctx.historico[v]?.treinos ?? [];
    const ultimo = historico.at(-1);
    return [
      criarRegistro({
        id: novoId(),
        treinoId: a.treino.id,
        exercicioPrescritoId: ctx.ex.id,
        chave: ctx.ex.chaves[v]!,
        variante: ctx.ex.variantes[v]!,
        sugestao: sugerirV2({
          historico: comProntidao(historico),
          presc: ctx.presc,
          hoje: hoje.value,
          incremento: ctx.incremento[v],
          nome: ctx.ex.variantes[v],
          estagnadoSemanas: planoAtivo.value?.progressao.estagnado ?? 3,
          prontidaoHoje: prontidao,
          modo: ctx.modo[v],
          pesoCorporal: pesoCorporalHoje(),
        }),
        historico: comProntidao(historico),
        presc: ctx.presc,
        incremento: ctx.incremento[v] ?? null,
        horasDesdeUltima: ultimo ? diasEntre(ultimo.data, hoje.value) * 24 : null,
        prontidao: prontidao.sono == null && !prontidao.baixa ? null : prontidao,
        criadoEm: agoraISO(new Date()),
      }),
    ];
  });
  await salvarSugestoes(db, regs);
}

// Ao concluir: carga usada, aceita/editada/ignorada e o resultado (BRIEFING-v2 8.2)
async function fecharSugestoes(treinoId: string): Promise<void> {
  const [regs, series] = await Promise.all([sugestoesDoTreino(db, treinoId), seriesDoTreino(db, treinoId)]);
  const tol = 1;
  await salvarSugestoes(
    db,
    regs
      .filter((r) => r.desfecho == null)
      .map((r) => ({
        ...r,
        ...fecharRegistro(
          r,
          series.filter(
            (s) => !s.aquecimento && s.exercicioPrescritoId === r.exercicioPrescritoId && s.chave === r.chave,
          ),
          tol,
        ),
      })),
  );
}

// Séries de trabalho deste treino no item (na variante, se informada)
export function seriesDoItem(a: TreinoAtivo, item: number, variante?: number): SerieRealizada[] {
  const ex = a.itens[item]!.ex;
  const chave = variante == null ? null : ex.chaves[variante];
  return a.series.filter(
    (s) => s.exercicioPrescritoId === ex.id && !s.aquecimento && (chave == null || s.chave === chave),
  );
}

export function preenchimentoDoItem(a: TreinoAtivo, item: number): Preenchimento & { sugestao: SugestaoV2 } {
  const v = a.estado.variante[item] ?? 0;
  const ctx = a.itens[item]!;
  const sugestao = sugestaoDoItem(a, item, v);
  const p = preencher(sugestao, seriesDoItem(a, item, v), ctx.presc, ctx.historico[v]?.treinos.at(-1));
  return { ...p, sugestao };
}

// ---- Fim do treino (9.6) ----

export interface CartaoProximo {
  item: number;
  variante: number;
  series: SerieRealizada[]; // de trabalho, neste treino
  sugestao: SugestaoV2; // com este treino no histórico: o que vale para o próximo
  recorde: Recorde | null;
  assistido: boolean; // o recorde vem em carga efetiva
}

// Um cartão por exercício feito (por variante, se o usuário trocou no meio), na ordem da sessão
export function cartoesDoFim(a: TreinoAtivo): CartaoProximo[] {
  return a.itens.flatMap((ctx, item) =>
    ctx.ex.chaves.flatMap((_, variante) => {
      const series = seriesDoItem(a, item, variante);
      if (!series.length) return [];
      const antes = ctx.historico[variante]?.treinos ?? [];
      const hojeSeries = series.map((s) => ({ kg: s.kg, reps: s.reps, rir: s.rir }));
      // Assistido (D66): recorde na carga efetiva (menos contrapeso = mais forte)
      const modo = ctx.modo[variante] ?? 'total';
      const peso = pesoCorporalHoje();
      const ef = <S extends { kg: number }>(xs: readonly S[]) => paraEscalaDeProgresso(xs, modo, peso);
      return [
        {
          item,
          variante,
          series,
          sugestao: sugestaoDoItem(
            a,
            item,
            variante,
            comTreinoAtual(antes, a.treino.data, hojeSeries),
            false,
          ),
          recorde: recorde(
            ef(hojeSeries),
            antes.map((t) => ({ ...t, series: ef(t.series) })),
            ctx.presc,
          ),
          assistido: modo === 'assistido',
        },
      ];
    }),
  );
}

// ---- Eventos ----

function serieDoEfeito(
  a: TreinoAtivo,
  ef: Extract<Efeito, { tipo: 'gravarSerie' }>,
  agora: Date,
): SerieRealizada {
  const ex = a.itens[ef.item]!.ex;
  const sugestaoKg = ef.aquecimento ? null : sugestaoDoItem(a, ef.item, ef.variante).carga;
  return {
    id: novoId(),
    treinoId: a.treino.id,
    exercicioPrescritoId: ex.id,
    chave: ex.chaves[ef.variante]!,
    variante: ex.variantes[ef.variante]!,
    ordem: ef.ordem,
    kg: ef.dados.kg,
    reps: ef.dados.reps,
    rir: ef.dados.rir,
    aquecimento: ef.aquecimento,
    feitaEm: agoraISO(agora),
    sugestaoKg,
    sugestaoAceita: sugestaoKg == null ? null : ef.dados.kg === sugestaoKg,
  };
}

function aplicarAgendamento(estado: EstadoTreino): void {
  if (estado.etapa.tipo !== 'descanso') return;
  agendarDescanso(
    estado.etapa.fimEm,
    { som: preferencias.value.somDescanso, vibrar: preferencias.value.vibrar },
    () => void despachar({ tipo: 'FIM_DESCANSO' }),
  );
}

async function processar(ev: Evento): Promise<void> {
  const a = treinoAtivo.value;
  if (!a) return;
  const agora = new Date();
  const { estado, efeitos } = reduzir(a.estado, ev, agora.getTime());
  if (estado === a.estado && efeitos.length === 0) return;

  const t: Transicao = {
    novas: [],
    edicoes: [],
    treino: { estadoUI: estado, atualizadoEm: agoraISO(agora) },
  };
  for (const ef of efeitos) {
    if (ef.tipo === 'gravarSerie') t.novas.push(serieDoEfeito(a, ef, agora));
    else if (ef.tipo === 'editarSerie') t.edicoes.push({ id: ef.id, dados: ef.dados });
    else if (ef.tipo === 'concluirTreino')
      Object.assign(t.treino, { status: 'concluido', fim: agoraISO(agora) });
    else if (ef.tipo === 'descartarTreino')
      Object.assign(t.treino, { status: 'descartado', fim: agoraISO(agora) });
  }

  try {
    await persistirTransicao(db, a.treino.id, t);
  } catch (e) {
    console.error(e);
    erroTreino.value = 'Não foi possível gravar. Nada foi perdido: tente de novo.';
    return;
  }
  erroTreino.value = null;

  // Depois de gravado: atualiza a tela e executa os efeitos
  const editadas = new Map(t.edicoes.map((e) => [e.id, e.dados]));
  const series = [
    ...a.series.map((s) => (editadas.has(s.id) ? { ...s, ...editadas.get(s.id) } : s)),
    ...t.novas,
  ];
  treinoAtivo.value = { ...a, estado, series, treino: { ...a.treino, ...t.treino } };

  for (const ef of efeitos) {
    if (ef.tipo === 'iniciarDescanso') aplicarAgendamento(estado);
    else if (ef.tipo === 'cancelarDescanso') cancelarDescanso();
  }
  if (efeitos.some((ef) => ef.tipo === 'concluirTreino')) await fecharSugestoes(a.treino.id);
  if (efeitos.some((ef) => ef.tipo === 'concluirTreino' || ef.tipo === 'descartarTreino'))
    await encerrarSessao();
  else if (estado.etapa.tipo === 'resumo') manterTelaLigada(false);
  else if (a.estado.etapa.tipo === 'resumo') manterTelaLigada(preferencias.value.manterTelaLigada);
}

// Fila: dois toques rápidos não processam eventos em paralelo
let fila: Promise<void> = Promise.resolve();
export function despachar(ev: Evento): Promise<void> {
  // gesto do usuário: libera o áudio para o bipe do descanso (exigência do navegador)
  if (ev.tipo === 'CONCLUIR_SERIE') prepararAudio();
  fila = fila.then(() => processar(ev)).catch((e) => console.error(e));
  return fila;
}

async function encerrarSessao(): Promise<void> {
  cancelarDescanso();
  manterTelaLigada(false);
  treinoAtivo.value = null;
  sessaoEscolhida.value = null;
  await recarregar();
  navegar('');
}

// ---- Início, retomada e encerramento ----

export async function iniciarTreino(sessaoId: string): Promise<void> {
  const plano = planoAtivo.value;
  const sessao = plano?.sessoes.find((s) => s.id === sessaoId);
  if (!plano || !sessao || treinoAtivo.value) return;
  const semana = semanaAtual.value?.semanaPrescricao ?? null;
  const itens = await montarContexto(plano, sessao, semana);
  const agora = new Date();
  const { estado } = reduzir(
    ESTADO_OCIOSO,
    {
      tipo: 'INICIAR',
      itens: itens.map((c) => ({ grupo: c.ex.grupo, descanso: c.presc.descanso?.max ?? 0 })),
      alvo: itens.map((c) => c.presc.series),
      variante: itens.map(varianteInicial),
      semana,
    },
    agora.getTime(),
  );
  const treino: Treino = {
    id: novoId(),
    planoId: plano.id,
    sessaoId: sessao.id,
    sessaoNome: sessao.nome,
    data: hojeLocal(agora),
    inicio: agoraISO(agora),
    fim: null,
    semanaBloco: semanaAtual.value?.semana ?? null,
    status: 'em_andamento',
    estadoUI: estado,
    notas: {},
    atualizadoEm: agoraISO(agora),
  };
  await criarTreino(db, treino);
  treinoAberto.value = treino;
  treinoAtivo.value = { treino, estado, series: [], sessao, itens };
  await registrarSugestoes(treinoAtivo.value);
  manterTelaLigada(preferencias.value.manterTelaLigada);
  navegar('treino');
}

// Ao abrir o app: carrega o treino em andamento; descanso vencido vai direto à próxima série
export async function restaurarTreino(): Promise<void> {
  const t = treinoAberto.value;
  if (!t?.estadoUI) return;
  const plano = planoAtivo.value?.id === t.planoId ? planoAtivo.value : null;
  const sessao = plano?.sessoes.find((s) => s.id === t.sessaoId);
  if (!plano || !sessao || sessao.itens.length !== t.estadoUI.itens.length) {
    erroTreino.value = 'O treino aberto não corresponde ao plano ativo. Encerre-o no Início.';
    return;
  }
  const agora = Date.now();
  const estado = retomar(t.estadoUI, agora);
  if (estado !== t.estadoUI)
    await persistirTransicao(db, t.id, { novas: [], edicoes: [], treino: { estadoUI: estado } });
  const [series, itens] = await Promise.all([
    seriesDoTreino(db, t.id),
    montarContexto(plano, sessao, estado.semana),
  ]);
  treinoAtivo.value = { treino: { ...t, estadoUI: estado }, estado, series, sessao, itens };
  aplicarAgendamento(estado);
  if (estado.etapa.tipo !== 'resumo') manterTelaLigada(preferencias.value.manterTelaLigada);
}

// Treino esquecido aberto (> 4 h): conclui com o fim na última atividade; sem séries, descarta
export async function encerrarTreinoAberto(): Promise<void> {
  const t = treinoAberto.value;
  if (!t) return;
  const temSeries = (await seriesDoTreino(db, t.id)).some((s) => !s.aquecimento);
  await persistirTransicao(db, t.id, {
    novas: [],
    edicoes: [],
    treino: {
      status: temSeries ? 'concluido' : 'descartado',
      fim: t.atualizadoEm,
      estadoUI: t.estadoUI ? { ...t.estadoUI, etapa: { tipo: 'ocioso' } } : null,
    },
  });
  erroTreino.value = null;
  if (temSeries) await fecharSugestoes(t.id);
  await encerrarSessao();
}

export async function salvarNota(item: number, texto: string): Promise<void> {
  const a = treinoAtivo.value;
  if (!a) return;
  const notas = { ...a.treino.notas, [a.itens[item]!.ex.id]: texto.trim() };
  if (!texto.trim()) delete notas[a.itens[item]!.ex.id];
  await persistirTransicao(db, a.treino.id, { novas: [], edicoes: [], treino: { notas } });
  treinoAtivo.value = { ...a, treino: { ...a.treino, notas } };
}

export const HORAS_TREINO_ESQUECIDO = 4;
export function treinoEsquecido(t: Treino, agora: number): boolean {
  return agora - Date.parse(t.atualizadoEm) > HORAS_TREINO_ESQUECIDO * 3_600_000;
}

// Duração estimada de uma sessão na semana atual (cartão Próximo treino)
export function duracaoDaSessao(plano: Plano, sessao: SessaoTemplate): number {
  const semana = semanaAtual.value?.semanaPrescricao ?? null;
  return duracaoEstimada(
    sessao.itens.map((ex) => ({ ...ex, series: prescricaoDaSemana(plano, ex, semana).series })),
  );
}
