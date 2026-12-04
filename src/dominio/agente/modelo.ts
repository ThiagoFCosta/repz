// Linhas do banco (snake_case, como o PostgREST devolve) → formas do domínio, para o conector (ARCHITECTURE 11).
// Sem I/O: a Edge Function lê as tabelas com o token do usuário e passa as linhas para cá; os testes passam linhas
// falsas. Só os campos que as ferramentas usam.

import type { ISODate } from '../datas.ts';
import type { CardioPrescrito, ExercicioImportado, Fase, Mensagem, Progressao } from '../tipos.ts';
import type { EstruturaPlanoAlimentar } from '../dieta/plano.ts';
import type { Checkin } from '../prontidao/prontidao.ts';
import type { MedicaoBio, MedicaoFita, Pesagem } from '../corpo/corpo.ts';
import { ehModoCarga, type ModoCarga } from '../treino/carga.ts';

export type Linha = Record<string, unknown>;

// Tabelas que as ferramentas de leitura enxergam (todas com RLS e agente_trava)
export const TABELAS_DE_LEITURA = [
  'perfis',
  'preferencias',
  'planos_treino',
  'config_exercicio',
  'checkins',
  'treinos',
  'sugestoes',
  'series',
  'cardio',
  'medicoes_peso',
  'medicoes_bio',
  'medicoes_fita',
  'alimentos_alias',
  'planos_alimentares',
  'avisos',
  'comentarios_agente',
  'execucoes_rotina',
] as const;
export type TabelaDeLeitura = (typeof TABELAS_DE_LEITURA)[number];

// Linhas já filtradas (sem excluido_em), por tabela; a função carrega só as que cada ferramenta pede
export type Brutos = Partial<Record<TabelaDeLeitura, Linha[]>>;

const txt = (v: unknown): string | null => (v == null || v === '' ? null : String(v));
const num = (v: unknown): number | null => (v == null || v === '' ? null : Number(v));
const data = (v: unknown): ISODate => String(v ?? '').slice(0, 10);

export interface ExercicioDoPlano extends ExercicioImportado {
  id: string;
}
export interface SessaoDoPlano {
  id: string;
  nome: string;
  dia: number | null;
  itens: ExercicioDoPlano[];
  opcional?: boolean; // D63
}
export interface PlanoTreinoA {
  id: string;
  nome: string;
  autor: string;
  dataPlano: ISODate | null;
  importadoEm: string;
  ativo: boolean;
  inicioBloco: ISODate | null;
  ajusteSemana: number;
  progressao: Progressao;
  bloco: { semanas: number; fases: Fase[] } | null;
  sessoes: SessaoDoPlano[];
  cardio: CardioPrescrito[];
  avisosImportacao: Mensagem[];
  origem: string;
}
export function lerPlanoTreino(l: Linha): PlanoTreinoA {
  const e = (l.estrutura ?? {}) as Partial<PlanoTreinoA>;
  return {
    id: String(l.id),
    nome: String(l.nome ?? ''),
    autor: String(l.autor ?? ''),
    dataPlano: txt(l.data_plano),
    importadoEm: String(l.importado_em ?? l.criado_em ?? ''),
    ativo: l.ativo === true,
    inicioBloco: txt(l.inicio_bloco),
    ajusteSemana: Number(l.ajuste_semana ?? 0),
    progressao: e.progressao ?? {
      tipo: 'dupla',
      rir: { min: 1, max: 2 },
      carga: { min: 2, max: 5 },
      estagnado: 3,
    },
    bloco: e.bloco ?? null,
    sessoes: e.sessoes ?? [],
    cardio: e.cardio ?? [],
    avisosImportacao: e.avisosImportacao ?? [],
    origem: String(l.origem ?? 'app'),
  };
}

export interface TreinoA {
  id: string;
  planoId: string;
  sessaoId: string;
  sessaoNome: string;
  data: ISODate;
  inicio: string;
  fim: string | null;
  status: 'em_andamento' | 'concluido' | 'descartado';
  semanaBloco: number | null;
  semanaUI: number | null; // semana usada na prescrição (estado salvo, D1)
}
export function lerTreino(l: Linha): TreinoA {
  const ui = l.estado_ui as { semana?: number | null } | null | undefined;
  return {
    id: String(l.id),
    planoId: String(l.plano_id),
    sessaoId: String(l.sessao_id),
    sessaoNome: String(l.sessao_nome ?? ''),
    data: data(l.data),
    inicio: String(l.inicio ?? ''),
    fim: txt(l.fim),
    status: l.status as TreinoA['status'],
    semanaBloco: num(l.semana_bloco),
    semanaUI: ui?.semana ?? null,
  };
}

export interface SerieA {
  id: string;
  treinoId: string;
  exercicioPrescritoId: string;
  chave: string;
  variante: string;
  ordem: number;
  kg: number;
  reps: number;
  rir: number | null;
  aquecimento: boolean;
  feitaEm: string;
}
export function lerSerie(l: Linha): SerieA {
  return {
    id: String(l.id),
    treinoId: String(l.treino_id),
    exercicioPrescritoId: String(l.exercicio_prescrito_id),
    chave: String(l.chave),
    variante: String(l.variante ?? ''),
    ordem: Number(l.ordem ?? 0),
    kg: Number(l.kg),
    reps: Number(l.reps),
    rir: num(l.rir),
    aquecimento: l.aquecimento === true,
    feitaEm: String(l.feita_em ?? ''),
  };
}
// Mesma ordem do app (D50): feitaEm, depois a ordem da série
export const porFeitaEm = (a: SerieA, b: SerieA) => a.feitaEm.localeCompare(b.feitaEm) || a.ordem - b.ordem;

export interface CardioA {
  id: string;
  tipo: string;
  data: ISODate;
  minutos: number;
  fcMedia: number | null;
  distanciaKm: number | null;
  esforco: number | null;
  kcalRelogio: number | null;
  origem: string;
}
export function lerCardio(l: Linha): CardioA {
  return {
    id: String(l.id),
    tipo: String(l.tipo),
    data: data(l.data),
    minutos: Number(l.minutos),
    fcMedia: num(l.fc_media),
    distanciaKm: num(l.distancia_km),
    esforco: num(l.esforco),
    kcalRelogio: num(l.kcal_relogio),
    origem: String(l.origem ?? 'manual'),
  };
}

export const lerCheckin = (l: Linha): Checkin => ({
  data: data(l.data),
  sonoHoras: num(l.sono_horas),
  disposicao: num(l.disposicao),
  pulado: l.pulado === true,
});

export interface PesoA extends Pesagem {
  id: string;
}
export const lerPeso = (l: Linha): PesoA => ({
  id: String(l.id),
  data: data(l.data),
  hora: l.hora ? String(l.hora).slice(0, 5) : null,
  kg: Number(l.kg),
  condicao: l.condicao === 'jejum' ? 'jejum' : 'outra',
});
export const lerBio = (l: Linha): MedicaoBio & { id: string } => ({
  id: String(l.id),
  data: data(l.data),
  gorduraPct: num(l.gordura_pct),
  massaGordaKg: num(l.massa_gorda_kg),
  musculoEsqKg: num(l.musculo_esq_kg),
  aguaPct: num(l.agua_pct),
});
export const lerFita = (l: Linha): MedicaoFita & { id: string } => ({
  id: String(l.id),
  data: data(l.data),
  local: String(l.local),
  cm: Number(l.cm),
});

export interface PlanoAlimentarA {
  id: string;
  ativo: boolean;
  origem: string;
  dataConsulta: ISODate | null;
  profissional: string | null;
  criadoEm: string;
  estrutura: EstruturaPlanoAlimentar;
}
export const lerPlanoAlimentar = (l: Linha): PlanoAlimentarA => ({
  id: String(l.id),
  ativo: l.ativo === true,
  origem: String(l.origem ?? 'nutridiet'),
  dataConsulta: txt(l.data_consulta),
  profissional: txt(l.profissional),
  criadoEm: String(l.criado_em ?? ''),
  estrutura: (l.estrutura as EstruturaPlanoAlimentar | null) ?? { dias: [], cabecalho: {} },
});

export interface ConfigA {
  chave: string;
  incrementoKg: number | null;
  foco: boolean | null;
  apelidoDe: string | null;
  modoCarga: ModoCarga | null; // D66
}
export const lerConfig = (l: Linha): ConfigA => ({
  chave: String(l.chave),
  incrementoKg: num(l.incremento_kg),
  foco: (l.foco as boolean | null) ?? null,
  apelidoDe: txt(l.apelido_de),
  modoCarga: ehModoCarga(l.modo_carga) ? l.modo_carga : null,
});

export interface SugestaoLogA {
  treinoId: string;
  chave: string;
  variante: string;
  regra: string;
  acao: string;
  carga: number | null;
  motivo: string;
  cargaUsada: number | null;
  desfecho: string | null;
  criadoEm: string;
}
export const lerSugestaoLog = (l: Linha): SugestaoLogA => ({
  treinoId: String(l.treino_id),
  chave: String(l.chave),
  variante: String(l.variante ?? ''),
  regra: String(l.regra ?? ''),
  acao: String(l.acao ?? ''),
  carga: num(l.carga),
  motivo: String(l.motivo ?? ''),
  cargaUsada: num(l.carga_usada),
  desfecho: txt(l.desfecho),
  criadoEm: String(l.criado_em ?? ''),
});

export interface AvisoA {
  id: string;
  tipo: string;
  texto: string;
  link: string | null;
  lidoEm: string | null;
  chaveDedupe: string | null;
  criadoEm: string;
}
export const lerAviso = (l: Linha): AvisoA => ({
  id: String(l.id),
  tipo: String(l.tipo),
  texto: String(l.texto),
  link: txt(l.link),
  lidoEm: txt(l.lido_em),
  chaveDedupe: txt(l.chave_dedupe),
  criadoEm: String(l.criado_em ?? ''),
});

export interface ComentarioA {
  id: string;
  alvo: 'treino' | 'semana' | 'bloco';
  alvoId: string;
  texto: string;
  versao: number;
  substituiId: string | null;
  criadoEm: string;
}
export const lerComentario = (l: Linha): ComentarioA => ({
  id: String(l.id),
  alvo: l.alvo as ComentarioA['alvo'],
  alvoId: String(l.alvo_id),
  texto: String(l.texto),
  versao: Number(l.versao ?? 1),
  substituiId: txt(l.substitui_id),
  criadoEm: String(l.criado_em ?? ''),
});

export interface ExecucaoA {
  id: string;
  rotina: string;
  executadaEm: string;
  resumo: string;
}
export const lerExecucao = (l: Linha): ExecucaoA => ({
  id: String(l.id),
  rotina: String(l.rotina),
  executadaEm: String(l.executada_em ?? ''),
  resumo: String(l.resumo ?? ''),
});

export interface PreferenciasA {
  nome: string | null;
  naoCome: string[];
}
export function lerPreferencias(b: Brutos): PreferenciasA {
  const p = b.preferencias?.[0];
  const perfil = b.perfis?.[0];
  return {
    nome: txt(p?.nome_exibicao) ?? txt(perfil?.nome),
    naoCome: Array.isArray(p?.nao_come) ? (p!.nao_come as string[]) : [],
  };
}

// ---- Atalhos sobre os brutos ----

export const planosTreino = (b: Brutos) => (b.planos_treino ?? []).map(lerPlanoTreino);
export const planoTreinoAtivo = (b: Brutos) => planosTreino(b).find((p) => p.ativo) ?? null;
export const treinosDe = (b: Brutos) => (b.treinos ?? []).map(lerTreino);
export const seriesDe = (b: Brutos) => (b.series ?? []).map(lerSerie);
export const planosAlimentares = (b: Brutos) => (b.planos_alimentares ?? []).map(lerPlanoAlimentar);
export const planoAlimentarAtivo = (b: Brutos) => planosAlimentares(b).find((p) => p.ativo) ?? null;
export const mapaConfig = (b: Brutos) =>
  new Map((b.config_exercicio ?? []).map(lerConfig).map((c) => [c.chave, c]));
export const aliasesDe = (b: Brutos) =>
  new Map((b.alimentos_alias ?? []).map((l) => [String(l.texto_normalizado), String(l.alimento_id)]));
