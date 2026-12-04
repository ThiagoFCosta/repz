// Ferramentas de leitura do conector (ARCHITECTURE 11.3). Cada uma devolve o texto para o Claude e os dados
// estruturados; nenhuma grava. As contas são as do app (D44).

import { PESO_REFERENCIA_KG, UNIDADE_MODO } from '../treino/carga.ts';
import { dataBR, inicioDaSemana, somarDias, type ISODate } from '../datas.ts';
import { formatarDecimal } from '../numeros.ts';
import { cardioPorSemana, progressoDaSemana } from '../cardio.ts';
import {
  alertaPerdaRapida,
  mediaMovel7,
  porDia,
  precisaMedir,
  resumoFita,
  tendencia,
  tendenciaBio,
} from '../corpo/corpo.ts';
import { alimentoPorId } from '../dieta/alimentos.ts';
import { kcalMedia, tipoDeDiaDeHoje, totaisDaRefeicao, totaisDoDia } from '../dieta/plano.ts';
import { AVISO_SUBSTITUICOES } from '../dieta/substituicoes.ts';
import { melhorPorSemana, melhorSerie, variacao8Semanas } from '../historico.ts';
import { chaveExercicio as normalizar } from '../formato/normalizar.ts';
import { REFERENCIAS, REFERENCIAS_DA_REGRA, ROTULO_NIVEL } from '../referencias.ts';
import { canonica } from '../treino/apelidos.ts';
import {
  lerAviso,
  lerBio,
  lerCardio,
  lerExecucao,
  lerFita,
  lerPeso,
  lerPreferencias,
  lerSugestaoLog,
  mapaConfig,
  planoAlimentarAtivo,
  planosTreino,
  planoTreinoAtivo,
  porFeitaEm,
  seriesDe,
  treinosDe,
  type Brutos,
  type Linha,
  type TabelaDeLeitura,
} from './modelo.ts';
import {
  checkinsDe,
  prontidaoDoDia,
  proximaSessaoDoPlano,
  sugestoesDaSessao,
  treinosDoExercicio,
} from './treino.ts';

export interface Resposta {
  texto: string;
  dados: Record<string, unknown>;
}

// Falta informação ou há ambiguidade: vira pergunta ao usuário, com as opções
export class Pendencia extends Error {
  constructor(
    mensagem: string,
    readonly opcoes: string[] = [],
  ) {
    super(mensagem);
    this.name = 'Pendencia';
  }
}

const kg = (x: number | null) => (x == null ? '—' : `${formatarDecimal(x)} kg`);
const serieTxt = (s: { kg: number; reps: number; rir: number | null }) =>
  `${formatarDecimal(s.kg)}×${s.reps}${s.rir != null ? ` RIR ${s.rir === 4 ? '4+' : s.rir}` : ''}`;

// ---- treinos ----

export const TABELAS_TREINOS: readonly TabelaDeLeitura[] = ['treinos', 'series', 'planos_treino'];

export function treinos(
  b: Brutos,
  hoje: ISODate,
  a: { de?: string; ate?: string; limite?: number },
): Resposta {
  const ate = a.ate ?? hoje;
  const de = a.de ?? somarDias(ate, -27);
  const limite = Math.min(Math.max(a.limite ?? 20, 1), 60);
  const series = seriesDe(b);
  const lista = treinosDe(b)
    .filter((t) => t.status === 'concluido' && t.data >= de && t.data <= ate)
    .sort((x, y) => y.inicio.localeCompare(x.inicio))
    .slice(0, limite)
    .map((t) => {
      const doTreino = series.filter((s) => s.treinoId === t.id && !s.aquecimento).sort(porFeitaEm);
      const exercicios = new Map<string, typeof doTreino>();
      for (const s of doTreino) exercicios.set(s.variante, [...(exercicios.get(s.variante) ?? []), s]);
      return {
        id: t.id,
        data: t.data,
        sessao: t.sessaoNome,
        duracaoMin: t.fim ? Math.round((Date.parse(t.fim) - Date.parse(t.inicio)) / 60_000) : null,
        exercicios: [...exercicios.entries()].map(([nome, ss]) => ({
          nome,
          series: ss.map((s) => ({ kg: s.kg, reps: s.reps, rir: s.rir })),
        })),
      };
    });
  const texto = lista.length
    ? [
        `Treinos concluídos de ${dataBR(de)} a ${dataBR(ate)} (${lista.length}):`,
        ...lista.map(
          (t) =>
            `- ${dataBR(t.data)} ${t.sessao}${t.duracaoMin != null ? ` (${t.duracaoMin} min)` : ''} [id ${t.id}]: ${t.exercicios.map((e) => `${e.nome} ${e.series.map(serieTxt).join(', ')}`).join(' | ')}`,
        ),
      ].join('\n')
    : `Nenhum treino concluído de ${dataBR(de)} a ${dataBR(ate)}.`;
  return { texto, dados: { de, ate, treinos: lista } };
}

// ---- histórico de um exercício ----

export const TABELAS_HISTORICO: readonly TabelaDeLeitura[] = [
  'treinos',
  'series',
  'planos_treino',
  'config_exercicio',
  'medicoes_peso',
];

export function historicoExercicio(b: Brutos, a: { exercicio: string }): Resposta {
  const configs = mapaConfig(b);
  const series = seriesDe(b).filter((s) => !s.aquecimento);
  // Por chave canônica, com o nome da variante mais recente
  const nomes = new Map<string, string>();
  for (const s of [...series].sort(porFeitaEm)) nomes.set(canonica(configs, s.chave), s.variante);
  const alvo = normalizar(a.exercicio);
  const exatos = [...nomes.entries()].filter(([k, n]) => k === alvo || normalizar(n) === alvo);
  const parecidos = exatos.length
    ? exatos
    : [...nomes.entries()].filter(([k, n]) => k.includes(alvo) || normalizar(n).includes(alvo));
  if (!parecidos.length)
    throw new Pendencia(
      `Nenhum exercício com histórico parecido com "${a.exercicio}".`,
      [...nomes.values()].slice(0, 30),
    );
  if (parecidos.length > 1)
    throw new Pendencia(
      `Mais de um exercício combina com "${a.exercicio}".`,
      parecidos.map(([, n]) => n),
    );
  const [chave, nome] = parecidos[0]!;
  const { treinos, porTempo, assistido } = treinosDoExercicio(b, planosTreino(b), chave);
  const semanas = melhorPorSemana(treinos, porTempo);
  const melhor = melhorSerie(treinos, porTempo);
  const v = variacao8Semanas(semanas);
  const unidade = porTempo ? 's' : 'kg (1RM estimado)';
  const texto = [
    `${nome}: ${treinos.length} treino(s) concluído(s)`,
    ...(assistido && !porTempo
      ? [
          `Assistido (graviton): cargas em carga efetiva = peso corporal − contrapeso (menos contrapeso = progresso)${(b.medicoes_peso ?? []).length ? '' : `; sem pesagem, peso de referência ${PESO_REFERENCIA_KG} kg`}.`,
        ]
      : []),
    melhor
      ? `Melhor série: ${serieTxt(melhor)} em ${dataBR(melhor.data)} (${formatarDecimal(melhor.valor)} ${unidade})`
      : 'Sem séries de trabalho.',
    v
      ? `Variação em 8 semanas: ${v.pct > 0 ? '+' : ''}${formatarDecimal(v.pct)}%`
      : 'Variação em 8 semanas: dados insuficientes',
    'Melhor por semana: ' +
      (semanas
        .map((s) => `${dataBR(s.semana, true)} ${formatarDecimal(s.valor)}${s.deload ? ' (deload)' : ''}`)
        .join(' · ') || '—'),
    'Últimos treinos: ' +
      treinos
        .slice(-6)
        .map((t) => `${dataBR(t.data, true)} ${t.series.map(serieTxt).join(', ')}`)
        .join(' | '),
  ].join('\n');
  return {
    texto,
    dados: { chave, nome, porTempo, assistido, melhor, variacao8Semanas: v, semanas, treinos },
  };
}

// ---- sugestões do motor ----

export const TABELAS_SUGESTOES: readonly TabelaDeLeitura[] = [
  'planos_treino',
  'treinos',
  'series',
  'checkins',
  'config_exercicio',
  'sugestoes',
  'medicoes_peso', // assistido (D66): carga efetiva = peso corporal − contrapeso
];

const SETA = { aumentar: '↑', manter: '=', reduzir: '↓', calibrar: '!' } as const;

export function sugestoes(b: Brutos, hoje: ISODate, a: { sessao?: string }): Resposta {
  const plano = planoTreinoAtivo(b);
  if (!plano) throw new Pendencia('Não há plano de treino ativo.');
  const sessao = a.sessao
    ? plano.sessoes.find((s) => normalizar(s.nome) === normalizar(a.sessao!))
    : proximaSessaoDoPlano(plano, treinosDe(b));
  if (!sessao)
    throw new Pendencia(
      `Sessão "${a.sessao}" não encontrada no plano.`,
      plano.sessoes.map((s) => s.nome),
    );
  const r = sugestoesDaSessao(b, plano, sessao, hoje);
  const log = (b.sugestoes ?? [])
    .map(lerSugestaoLog)
    .filter((x) => x.desfecho)
    .sort((x, y) => y.criadoEm.localeCompare(x.criadoEm))
    .slice(0, 15);
  const texto = [
    `Sugestões para ${sessao.nome}${sessao.opcional ? ' (sessão opcional, fora da rotação)' : ''} hoje (${dataBR(hoje)})${r.semana.rotulo ? ` · ${r.semana.rotulo}` : ''}${r.prontidao.baixa ? ` · prontidão BAIXA: ${r.prontidao.motivos.join('; ')}` : ''}:`,
    ...r.itens.map(
      (i) =>
        `- ${SETA[i.sugestao.acao]} ${i.variante}: ${i.sugestao.carga == null ? kg(null) : `${formatarDecimal(i.sugestao.carga)} ${UNIDADE_MODO[i.modo]}`} · ${i.presc.series}×${i.presc.reps.min}-${i.presc.reps.max}${i.presc.porTempo ? ' s' : ''} RIR ${i.presc.rir.min}-${i.presc.rir.max} · ${i.sugestao.motivo} [regra ${i.sugestao.regra}${REFERENCIAS_DA_REGRA[i.sugestao.regra] ? `; ref. ${REFERENCIAS_DA_REGRA[i.sugestao.regra]!.join(', ')}` : ''}]${i.sugestao.alertas.length ? ` ! ${i.sugestao.alertas.join(' ')}` : ''}`,
    ),
    log.length
      ? `Desfecho das últimas sugestões: ${log.map((x) => `${x.variante} ${x.acao} ${kg(x.carga)} → ${x.desfecho}${x.cargaUsada != null ? ` (${kg(x.cargaUsada)})` : ''}`).join(' · ')}`
      : 'Sem desfechos registrados ainda.',
  ].join('\n');
  return {
    texto,
    dados: {
      sessao: sessao.nome,
      opcional: !!sessao.opcional,
      semana: r.semana.rotulo,
      prontidao: r.prontidao,
      itens: r.itens.map((i) => ({
        exercicio: i.exercicio,
        variante: i.variante,
        modoCarga: i.modo,
        acao: i.sugestao.acao,
        carga: i.sugestao.carga,
        repsSugeridas: i.sugestao.repsSugeridas,
        motivo: i.sugestao.motivo,
        regra: i.sugestao.regra,
        alertas: i.sugestao.alertas,
        referencias: REFERENCIAS_DA_REGRA[i.sugestao.regra] ?? [],
        prescricao: {
          series: i.presc.series,
          reps: i.presc.reps,
          rir: i.presc.rir,
          porTempo: i.presc.porTempo,
        },
        ultimaVez: i.ultimaVez,
      })),
      ultimosDesfechos: log,
    },
  };
}

// ---- prontidão ----

export function prontidao(b: Brutos, hoje: ISODate, a: { dias?: number }): Resposta {
  const dias = Math.min(Math.max(a.dias ?? 14, 1), 90);
  const checkins = checkinsDe(b);
  const de = somarDias(hoje, -(dias - 1));
  const lista = checkins
    .filter((c) => c.data >= de && c.data <= hoje)
    .sort((x, y) => y.data.localeCompare(x.data))
    .map((c) => ({ ...c, avaliacao: prontidaoDoDia(checkins, c.data) }));
  const hojeAval = prontidaoDoDia(checkins, hoje);
  const texto = [
    `Prontidão hoje: ${hojeAval.baixa ? `BAIXA (${hojeAval.motivos.join('; ')})` : checkins.some((c) => c.data === hoje) ? 'normal' : 'sem check-in'}${hojeAval.mediaSono != null ? ` · média de sono 14 dias ${formatarDecimal(hojeAval.mediaSono)} h` : ''}`,
    `Check-ins dos últimos ${dias} dias (${lista.length}):`,
    ...lista.map(
      (c) =>
        `- ${dataBR(c.data, true)}: ${c.pulado ? 'pulado' : `sono ${c.sonoHoras != null ? formatarDecimal(c.sonoHoras) + ' h' : '—'}${c.disposicao != null ? `, disposição ${c.disposicao}/5` : ''}`}${c.avaliacao.baixa ? ' → baixa' : ''}`,
    ),
    'Regra: prontidão baixa com sono < 6 h, abaixo da média de 14 dias − 1,5 h ou disposição ≤ 2 (craven2022). Ela só modula o motor (P1-P3).',
  ].join('\n');
  return { texto, dados: { hoje: hojeAval, checkins: lista } };
}

// ---- cardio ----

export function cardio(b: Brutos, hoje: ISODate, a: { semanas?: number }): Resposta {
  const semanas = Math.min(Math.max(a.semanas ?? 4, 1), 26);
  const plano = planoTreinoAtivo(b);
  const registros = (b.cardio ?? []).map(lerCardio);
  const prog = progressoDaSemana(plano?.cardio ?? [], registros, hoje);
  const porSemana = cardioPorSemana(registros, hoje, semanas);
  const desde = somarDias(inicioDaSemana(hoje), -7 * (semanas - 1));
  const recentes = registros.filter((r) => r.data >= desde).sort((x, y) => y.data.localeCompare(x.data));
  const texto = [
    `Cardio nesta semana: ${prog.meta == null ? `${prog.total} sessão(ões), sem meta no plano` : `${prog.feitos} de ${prog.meta}`}`,
    plano?.cardio.length
      ? `Prescrito: ${plano.cardio.map((c) => `${c.tipos.join('/')} ${c.frequencia} ${c.minutos.min}-${c.minutos.max} min${c.fc ? ` FC ${c.fc.min}-${c.fc.max}` : ''}`).join(' · ')}`
      : 'Sem cardio no plano.',
    `Por semana: ${porSemana.map((s) => `${dataBR(s.inicio, true)} ${s.sessoes} sessão(ões)/${s.minutos} min`).join(' · ')}`,
    ...recentes
      .slice(0, 20)
      .map(
        (r) =>
          `- ${dataBR(r.data, true)} ${r.tipo} ${formatarDecimal(r.minutos)} min${r.fcMedia ? ` · FC ${r.fcMedia}` : ''}${r.distanciaKm ? ` · ${formatarDecimal(r.distanciaKm)} km` : ''}${r.kcalRelogio ? ` · ${r.kcalRelogio} kcal` : ''}`,
      ),
  ].join('\n');
  return { texto, dados: { progresso: prog, porSemana, registros: recentes } };
}

// ---- corpo ----

export function corpo(b: Brutos, hoje: ISODate): Resposta {
  const pesos = (b.medicoes_peso ?? []).map(lerPeso);
  const bio = (b.medicoes_bio ?? []).map(lerBio);
  const fita = (b.medicoes_fita ?? []).map(lerFita);
  const t = tendencia(pesos, hoje);
  const p5 = alertaPerdaRapida(pesos, hoje);
  const ultimas = porDia(pesos).slice(-14).reverse();
  const bioT = {
    gorduraPct: tendenciaBio(bio, 'gorduraPct'),
    massaGordaKg: tendenciaBio(bio, 'massaGordaKg'),
    musculoEsqKg: tendenciaBio(bio, 'musculoEsqKg'),
    aguaPct: tendenciaBio(bio, 'aguaPct'),
  };
  const fitaR = resumoFita(fita);
  const medir = precisaMedir(fita, hoje);
  const v = (x: { atual: number; variacao: number | null } | null, un: string) =>
    x
      ? `${formatarDecimal(x.atual)}${un}${x.variacao != null ? ` (${x.variacao > 0 ? '+' : ''}${formatarDecimal(x.variacao)})` : ''}`
      : '—';
  const texto = [
    `Peso: média 7 dias ${kg(mediaMovel7(pesos, hoje))}${t ? ` · tendência 4 semanas ${t.kgSemana > 0 ? '+' : ''}${formatarDecimal(t.kgSemana)} kg/semana (${formatarDecimal(t.pctSemana)}%/semana, ${t.pesagens} pesagens)` : ' · tendência: dados insuficientes (6 pesagens em 7 dias ou mais)'}`,
    p5 ? `Alerta P5: ${p5}` : 'Sem alerta de perda rápida (P5).',
    `Pesagens (uma por dia, jejum primeiro): ${ultimas.map((p) => `${dataBR(p.data, true)} ${formatarDecimal(p.kg)}`).join(' · ') || '—'}`,
    bio.length
      ? `Bioimpedância (relógio; é tendência, não valor exato — galaxybia2025): gordura ${v(bioT.gorduraPct, '%')} · massa gorda ${v(bioT.massaGordaKg, ' kg')} · músculo esquelético ${v(bioT.musculoEsqKg, ' kg')} (pouco preciso) · água ${v(bioT.aguaPct, '%')}`
      : 'Sem bioimpedância (sem relógio ou sem registro).',
    fitaR.length
      ? `Fita: ${fitaR.map((f) => `${f.local} ${formatarDecimal(f.cm)} cm em ${dataBR(f.data, true)}${f.variacao != null ? ` (${f.variacao > 0 ? '+' : ''}${formatarDecimal(f.variacao)})` : ''}`).join(' · ')}`
      : 'Sem medidas com fita.',
    medir ? 'Lembrete: medir com fita (21 dias ou mais desde a última).' : '',
  ]
    .filter(Boolean)
    .join('\n');
  return {
    texto,
    dados: {
      media7: mediaMovel7(pesos, hoje),
      tendencia: t,
      alertaP5: p5,
      pesagens: ultimas,
      bio: bioT,
      fita: fitaR,
      medirFita: medir,
    },
  };
}

// ---- dieta vigente ----

export const TABELAS_DIETA: readonly TabelaDeLeitura[] = [
  'planos_alimentares',
  'preferencias',
  'treinos',
  'planos_treino',
];

export function dietaVigente(b: Brutos, hoje: ISODate, a: { tipo_de_dia?: string }): Resposta {
  const pa = planoAlimentarAtivo(b);
  if (!pa)
    throw new Pendencia(
      'Não há plano alimentar vigente. O usuário importa o PDF do NutriDiet em Dieta → Importar.',
    );
  const e = pa.estrutura;
  const plano = planoTreinoAtivo(b);
  const treinos = treinosDe(b);
  const sessaoHoje =
    treinos
      .filter((t) => t.data === hoje && t.status !== 'descartado')
      .sort((x, y) => y.inicio.localeCompare(x.inicio))[0]?.sessaoNome ??
    (plano ? (proximaSessaoDoPlano(plano, treinos)?.nome ?? null) : null);
  const dia = a.tipo_de_dia
    ? e.dias.find((d) => normalizar(d.nome) === normalizar(a.tipo_de_dia!))
    : tipoDeDiaDeHoje(e, sessaoHoje);
  if (!dia)
    throw new Pendencia(
      `Tipo de dia "${a.tipo_de_dia}" não existe no plano.`,
      e.dias.map((d) => d.nome),
    );
  const tot = totaisDoDia(dia);
  const { naoCome } = lerPreferencias(b);
  const refeicoes = dia.refeicoes.map((r) => ({
    nome: r.nome,
    horario: r.horario,
    kcal: Math.round(totaisDaRefeicao(r).kcal),
    itens: r.itens.map((i) => ({
      nome: i.nome,
      gramas: i.gramas,
      estimado: i.gramasEstimadas,
      medida: i.textoOriginal,
      alimento: i.alimentoId ? (alimentoPorId(i.alimentoId)?.nome ?? null) : null,
    })),
  }));
  const texto = [
    `Plano alimentar vigente${pa.profissional ? ` (${pa.profissional}` : ''}${pa.dataConsulta ? `${pa.profissional ? ', ' : ' ('}${dataBR(pa.dataConsulta)})` : pa.profissional ? ')' : ''}: ${e.dias.map((d) => `${d.nome} ${totaisDoDia(d).kcal} kcal`).join(' · ')} · média ${kcalMedia(e) ?? '—'} kcal`,
    `${a.tipo_de_dia ? 'Tipo de dia' : `Hoje (${sessaoHoje ?? 'sem treino'})`}: ${dia.nome} · ${tot.kcal} kcal · P ${tot.p} g · C ${tot.c} g · G ${tot.g} g${tot.semVinculo ? ` · ${tot.semVinculo} item(ns) fora da conta` : ''}`,
    ...(dia.notas.length ? [`Notas: ${dia.notas.join(' · ')}`] : []),
    ...refeicoes.map(
      (r) =>
        `- ${r.horario} ${r.nome} (${r.kcal} kcal): ${r.itens.map((i) => `${i.nome} ${i.gramas != null ? `${formatarDecimal(i.gramas)} g${i.estimado ? ' (estimado)' : ''}` : i.medida}`).join(', ')}`,
    ),
    naoCome.length ? `Não come: ${naoCome.join(', ')}` : '',
    AVISO_SUBSTITUICOES,
  ]
    .filter(Boolean)
    .join('\n');
  return {
    texto,
    dados: {
      planoId: pa.id,
      tiposDeDia: e.dias.map((d) => ({
        nome: d.nome,
        sessoes: d.sessoes,
        descanso: d.descanso,
        ...totaisDoDia(d),
      })),
      dia: { nome: dia.nome, totais: tot, notas: dia.notas, refeicoes },
      naoCome,
    },
  };
}

// ---- referências ----

export function referencias(a: { chave?: string }): Resposta {
  const lista = a.chave ? REFERENCIAS.filter((r) => r.chave === a.chave) : REFERENCIAS;
  if (!lista.length)
    throw new Pendencia(
      `Referência "${a.chave}" não existe.`,
      REFERENCIAS.map((r) => r.chave),
    );
  const texto = lista
    .map(
      (r) =>
        `[${r.chave}] ${ROTULO_NIVEL[r.nivel]} · ${r.citacao}${r.doiUrl ? ` ${r.doiUrl}` : ''}\n  ${r.resumo}\n  Sustenta: ${r.sustenta.join('; ')}`,
    )
    .join('\n');
  return { texto, dados: { referencias: lista, regras: REFERENCIAS_DA_REGRA } };
}

// ---- exportar dados (linha a linha, 500 por página) ----

export const CONJUNTOS_EXPORTACAO = {
  treinos: 'treinos',
  series: 'series',
  cardio: 'cardio',
  checkins: 'checkins',
  sugestoes: 'sugestoes',
  pesos: 'medicoes_peso',
  bio: 'medicoes_bio',
  fita: 'medicoes_fita',
} as const satisfies Record<string, TabelaDeLeitura>;
export type ConjuntoExportacao = keyof typeof CONJUNTOS_EXPORTACAO;
export const NOMES_CONJUNTOS = Object.keys(CONJUNTOS_EXPORTACAO) as [
  ConjuntoExportacao,
  ...ConjuntoExportacao[],
];
export const POR_PAGINA_EXPORTACAO = 500;

// Colunas internas (dono, carimbos da sync, estado de tela) ficam de fora
const OCULTAS = new Set(['user_id', 'servidor_em', 'excluido_em', 'estado_ui', 'entradas']);

export function exportarDados(
  b: Brutos,
  a: { conjunto: ConjuntoExportacao; de?: string; ate?: string; pagina?: number },
): Resposta {
  const tabela = CONJUNTOS_EXPORTACAO[a.conjunto];
  const dataDe = (l: Linha) => String(l.data ?? l.feita_em ?? l.criado_em ?? '').slice(0, 10);
  const todas = (b[tabela] ?? [])
    .filter((l) => (!a.de || dataDe(l) >= a.de) && (!a.ate || dataDe(l) <= a.ate))
    .sort((x, y) => dataDe(x).localeCompare(dataDe(y)) || String(x.id).localeCompare(String(y.id)))
    .map((l) => Object.fromEntries(Object.entries(l).filter(([k]) => !OCULTAS.has(k))));
  const pagina = Math.max(a.pagina ?? 1, 1);
  const linhas = todas.slice((pagina - 1) * POR_PAGINA_EXPORTACAO, pagina * POR_PAGINA_EXPORTACAO);
  const paginas = Math.max(1, Math.ceil(todas.length / POR_PAGINA_EXPORTACAO));
  const texto = `${a.conjunto}: ${todas.length} linha(s), página ${pagina} de ${paginas}${pagina < paginas ? ` (peça pagina ${pagina + 1} para continuar)` : ''}. Some e compare em código.\n${JSON.stringify(linhas)}`;
  return { texto, dados: { conjunto: a.conjunto, total: todas.length, pagina, paginas, linhas } };
}

// ---- avisos já registrados ----

export function avisosPendentes(b: Brutos): Resposta {
  const avisos = (b.avisos ?? []).map(lerAviso).sort((x, y) => y.criadoEm.localeCompare(x.criadoEm));
  const execucoes = (b.execucoes_rotina ?? [])
    .map(lerExecucao)
    .sort((x, y) => y.executadaEm.localeCompare(x.executadaEm));
  const ultimaPorRotina = new Map<string, (typeof execucoes)[number]>();
  for (const e of execucoes) if (!ultimaPorRotina.has(e.rotina)) ultimaPorRotina.set(e.rotina, e);
  const texto = [
    `Última execução de cada rotina: ${[...ultimaPorRotina.values()].map((e) => `${e.rotina} em ${e.executadaEm.slice(0, 16).replace('T', ' ')}`).join(' · ') || 'nenhuma'}`,
    `Avisos (${avisos.filter((x) => !x.lidoEm).length} não lidos):`,
    ...avisos
      .slice(0, 30)
      .map((x) => `- [${x.lidoEm ? 'lido' : 'não lido'}] ${x.tipo}: ${x.texto} (${x.criadoEm.slice(0, 10)})`),
  ].join('\n');
  return { texto, dados: { avisos: avisos.slice(0, 100), rotinas: [...ultimaPorRotina.values()] } };
}
