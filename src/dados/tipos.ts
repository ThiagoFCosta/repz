// Tipos persistidos no IndexedDB (docs/ARCHITECTURE.md, seção 5.1).

import type { ISODate, ISODateTime } from '../dominio/datas';
import type { CardioPrescrito, ExercicioImportado, Fase, Mensagem, Progressao } from '../dominio/tipos';
import type { EstadoTreino } from '../dominio/treino/maquina';
import type { ModoCarga } from '../dominio/treino/carga';
import type { MedicaoBio, MedicaoFita, Pesagem } from '../dominio/corpo/corpo';
import type { EstruturaPlanoAlimentar } from '../dominio/dieta/plano';
export type { RegistroSugestao } from '../dominio/motor/snapshot';

export interface ExercicioPrescrito extends ExercicioImportado {
  id: string;
}

export interface SessaoTemplate {
  id: string;
  nome: string;
  dia: number | null;
  itens: ExercicioPrescrito[];
  opcional?: boolean; // D63: fora da rotação e da meta da semana
}

export interface Plano {
  id: string;
  nome: string;
  autor: string;
  dataPlano: ISODate | null;
  importadoEm: ISODateTime;
  inicioBloco: ISODate | null;
  ajusteSemana: number;
  progressao: Progressao;
  bloco: { semanas: number; fases: Fase[] } | null;
  sessoes: SessaoTemplate[]; // em ordem (rotação)
  cardio: CardioPrescrito[];
  textoOriginal: string;
  arquivoNome: string | null;
  avisosImportacao: Mensagem[];
}

export type StatusTreino = 'em_andamento' | 'concluido' | 'descartado';

export interface Treino {
  id: string;
  planoId: string;
  sessaoId: string;
  sessaoNome: string;
  data: ISODate;
  inicio: ISODateTime;
  fim: ISODateTime | null;
  semanaBloco: number | null;
  status: StatusTreino;
  estadoUI: EstadoTreino | null; // para retomar o treino depois de fechar o app
  notas: Record<string, string>;
  atualizadoEm: ISODateTime;
}

export interface SerieRealizada {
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
  feitaEm: ISODateTime;
  sugestaoKg: number | null;
  sugestaoAceita: boolean | null;
}

export interface CardioRealizado {
  id: string;
  data: ISODate;
  tipo: string;
  minutos: number;
  fcMedia: number | null;
  distanciaKm: number | null;
  esforco: number | null;
  feitoEm: ISODateTime;
  // v2 (V3): opcionais, para os backups da v1 continuarem válidos
  kcalRelogio?: number | null;
  nota?: string | null;
  origem?: 'manual' | 'print';
}

// Corpo (BRIEFING-v2 9)
export interface PesoLocal extends Pesagem {
  id: string;
  origem: 'manual' | 'print';
}
export interface BioLocal extends MedicaoBio {
  id: string;
  origem: 'relogio' | 'print' | 'manual';
}
export interface FitaLocal extends MedicaoFita {
  id: string;
}

// Plano alimentar (BRIEFING-v2 10, D38): documento com tipos de dia → refeições → itens; um ativo por vez
// (meta `planoAlimentarAtivoId`, como o plano de treino)
export interface PlanoAlimentarLocal {
  id: string;
  origem: 'nutridiet' | 'agente' | 'manual';
  dataConsulta: ISODate | null;
  profissional: string | null;
  arquivoNome: string | null;
  importadoEm: ISODateTime;
  estrutura: EstruturaPlanoAlimentar;
}

// Vínculo confirmado na revisão: texto do nutricionista (normalizado) → alimento. Reaproveitado nas importações.
export interface AliasAlimentoLocal {
  texto: string;
  alimentoId: string;
}

// Coach (V7): o que o agente grava chega pela sincronização (ARCHITECTURE 8.4). O app só marca aviso como lido.
export interface AvisoLocal {
  id: string;
  tipo: string;
  texto: string;
  link: string | null;
  lidoEm: ISODateTime | null;
  chaveDedupe: string | null;
  criadoEm: ISODateTime;
}
export interface ComentarioLocal {
  id: string;
  alvo: 'treino' | 'semana' | 'bloco';
  alvoId: string;
  texto: string;
  versao: number;
  criadoEm: ISODateTime;
}
export interface ExecucaoLocal {
  id: string;
  rotina: string;
  executadaEm: ISODateTime;
  resumo: string;
}

// Check-in de prontidão (BRIEFING-v2 7.3): um por dia
export interface CheckinLocal {
  data: ISODate;
  sonoHoras: number | null;
  disposicao: number | null;
  pulado: boolean;
  origem: 'manual' | 'print';
}

export interface ConfigExercicio {
  chave: string;
  incrementoKg: number | null; // null = padrão (halter 2 kg, senão 2,5 kg)
  foco: boolean | null; // null = o que veio do plano
  apelidoDe: string | null; // esta chave é a mesma que outra
  // D66: como a carga é lançada; ausente/null = pelo nome (graviton → assistido, halter → por halter, resto total).
  // Opcional para os backups da v1 continuarem válidos.
  modoCarga?: ModoCarga | null;
}

export interface Preferencias {
  somDescanso: boolean;
  vibrar: boolean;
  manterTelaLigada: boolean;
  ultimoBackup: ISODateTime | null;
  nomeExibicao: string | null;
  // alimentos que o usuário não come: ficam fora das substituições (BRIEFING-v2 10.3). Opcional para o backup da
  // v1 continuar idêntico; ausente = lista vazia.
  naoCome?: string[];
}

export const PREFERENCIAS_PADRAO: Preferencias = {
  somDescanso: true,
  vibrar: true,
  manterTelaLigada: true,
  ultimoBackup: null,
  nomeExibicao: null,
};

export type Persistencia = 'concedida' | 'negada' | 'indisponivel';

// Store chave-valor
export interface MetaValores {
  planoAtivoId: string | null;
  planoAlimentarAtivoId: string | null;
  preferencias: Preferencias;
  persistencia: Persistencia;
}
export interface Meta<K extends keyof MetaValores = keyof MetaValores> {
  chave: K;
  valor: MetaValores[K];
}
