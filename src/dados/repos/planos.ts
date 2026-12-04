// Planos: salvar o plano importado (com ids), ativar e ajustar a semana do bloco.

import type { ISODate } from '../../dominio/datas';
import type { Mensagem, PlanoImportado } from '../../dominio/tipos';
import { planejarContinuidade, remaparNotas, type Continuidade } from '../../dominio/treino/continuidade';
import { novoId, type RepzDb } from '../db';
import type { Plano } from '../tipos';
import { canonica, lerConfigs } from './config';
import { gravarMeta, lerMeta } from './meta';

export class TreinoEmAndamentoError extends Error {
  constructor() {
    super('Há um treino em andamento. Conclua ou descarte o treino antes de trocar o plano.');
    this.name = 'TreinoEmAndamentoError';
  }
}

export interface DadosSalvarPlano {
  importado: PlanoImportado;
  inicioBloco: ISODate | null;
  textoOriginal: string;
  arquivoNome: string | null;
  avisos: Mensagem[];
  vinculos: Record<string, string>; // chave nova → chave existente
  importadoEm: string;
  // Hoje: com ele, os treinos do plano ativo desde o início do bloco passam para o plano novo (D64)
  hoje?: ISODate;
}

export function montarPlano(d: DadosSalvarPlano): Plano {
  const p = d.importado;
  return {
    id: novoId(),
    nome: p.nome,
    autor: p.autor,
    dataPlano: p.data,
    importadoEm: d.importadoEm,
    inicioBloco: p.bloco ? d.inicioBloco : null,
    ajusteSemana: 0,
    progressao: p.progressao,
    bloco: p.bloco,
    sessoes: p.sessoes.map((s) => ({
      ...s,
      id: novoId(),
      itens: s.itens.map((e) => ({ ...e, id: novoId() })),
    })),
    cardio: p.cardio,
    textoOriginal: d.textoOriginal,
    arquivoNome: d.arquivoNome,
    avisosImportacao: d.avisos,
  };
}

// Treinos do plano ativo que passariam para o plano novo (D64): a revisão mostra antes de salvar
export async function continuidadeDoPlano(
  db: RepzDb,
  plano: Plano,
  hoje: ISODate,
): Promise<Continuidade | null> {
  const anterior = await planoAtivo(db);
  if (!anterior) return null;
  const treinos = await db.treinos.where('[planoId+status]').equals([anterior.id, 'concluido']).toArray();
  return planejarContinuidade(plano, anterior, treinos, hoje);
}

// Aplica a continuidade: só o vínculo muda (plano, sessão, semana, exercício prescrito, chave das notas)
export async function aplicarContinuidade(db: RepzDb, planoId: string, c: Continuidade): Promise<void> {
  const ids = c.treinos.map((t) => t.id);
  for (const tc of c.treinos) {
    const t = await db.treinos.get(tc.id);
    if (!t || t.planoId !== c.planoAnteriorId || t.status !== 'concluido') continue;
    await db.treinos.update(tc.id, {
      planoId,
      sessaoId: tc.sessaoId,
      sessaoNome: tc.sessaoNome,
      semanaBloco: tc.semanaBloco,
      estadoUI: t.estadoUI ? { ...t.estadoUI, semana: tc.semanaBloco } : t.estadoUI,
      notas: remaparNotas(t.notas, c.exercicios),
    });
  }
  const series = await db.series.where('treinoId').anyOf(ids).toArray();
  for (const s of series) {
    const novo = c.exercicios[s.exercicioPrescritoId];
    if (novo) await db.series.update(s.id, { exercicioPrescritoId: novo });
  }
}

// Salva e ativa o plano numa transação; o anterior fica inativo e o histórico continua. Os treinos já feitos no
// bloco novo passam para ele (D64): ou entra tudo, ou nada.
export async function salvarPlano(db: RepzDb, d: DadosSalvarPlano): Promise<Plano> {
  const plano = montarPlano(d);
  const tabelas = [db.planos, db.meta, db.treinos, db.series, db.configExercicios];
  await db.transaction('rw', tabelas, async () => {
    if (await db.treinos.where('status').equals('em_andamento').count()) throw new TreinoEmAndamentoError();
    const continuidade = d.hoje ? await continuidadeDoPlano(db, plano, d.hoje) : null;
    if (continuidade) await aplicarContinuidade(db, plano.id, continuidade);
    const configs = await lerConfigs(db);
    for (const [nova, existente] of Object.entries(d.vinculos)) {
      if (canonica(configs, existente) === nova) continue; // evita ciclo
      const atual = configs.get(nova) ?? { chave: nova, incrementoKg: null, foco: null, apelidoDe: null };
      await db.configExercicios.put({ ...atual, apelidoDe: existente });
    }
    await db.planos.add(plano);
    await gravarMeta(db, 'planoAtivoId', plano.id);
  });
  return plano;
}

export async function planoAtivo(db: RepzDb): Promise<Plano | null> {
  const id = await lerMeta(db, 'planoAtivoId');
  return id ? ((await db.planos.get(id)) ?? null) : null;
}

// Do mais recente para o mais antigo
export async function listarPlanos(db: RepzDb): Promise<Plano[]> {
  return db.planos.orderBy('importadoEm').reverse().toArray();
}

export async function ajustarSemana(db: RepzDb, id: string, delta: number): Promise<void> {
  await db.planos
    .where('id')
    .equals(id)
    .modify((p) => {
      p.ajusteSemana += delta;
    });
}

export async function definirInicioBloco(db: RepzDb, id: string, inicio: ISODate): Promise<void> {
  // Mudar a data zera o ajuste manual: a semana passa a sair só da data
  await db.planos.update(id, { inicioBloco: inicio, ajusteSemana: 0 });
}
