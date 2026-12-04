// Treinos e séries. Toda mudança do treino em andamento passa por persistirTransicao (ARCHITECTURE 7.4).

import { porFeitaEm } from '../ordem';
import type { RepzDb } from '../db';
import type { SerieRealizada, Treino } from '../tipos';

export async function treinoEmAndamento(db: RepzDb): Promise<Treino | null> {
  return (await db.treinos.where('status').equals('em_andamento').first()) ?? null;
}

// Chaves de variante que já têm séries registradas (exceto de treinos descartados) → nome da variante
export async function chavesComHistorico(db: RepzDb): Promise<Map<string, string>> {
  const descartados = new Set(await db.treinos.where('status').equals('descartado').primaryKeys());
  const chaves = new Map<string, string>();
  await db.series.each((s) => {
    if (!s.aquecimento && !descartados.has(s.treinoId)) chaves.set(s.chave, s.variante);
  });
  return chaves;
}

// Treinos concluídos do plano (a rotação usa o último da rotação: dominio/rotacao.ts, ultimaDaRotacao)
export async function concluidosDoPlano(db: RepzDb, planoId: string): Promise<Treino[]> {
  return db.treinos.where('[planoId+status]').equals([planoId, 'concluido']).toArray();
}

// Último treino concluído do plano, de qualquer sessão
export async function ultimoConcluido(db: RepzDb, planoId: string): Promise<Treino | null> {
  const ts = await concluidosDoPlano(db, planoId);
  return ts.reduce<Treino | null>((a, t) => (!a || t.inicio > a.inicio ? t : a), null);
}

export async function seriesDoTreino(db: RepzDb, treinoId: string): Promise<SerieRealizada[]> {
  const s = await db.series.where('treinoId').equals(treinoId).toArray();
  return s.sort(porFeitaEm);
}

export async function criarTreino(db: RepzDb, treino: Treino): Promise<void> {
  await db.transaction('rw', db.treinos, async () => {
    if (await db.treinos.where('status').equals('em_andamento').count())
      throw new Error('Já existe um treino em andamento.');
    await db.treinos.add(treino);
  });
}

export type DadosEdicao = Pick<SerieRealizada, 'kg' | 'reps' | 'rir'>;

export interface Transicao {
  novas: SerieRealizada[];
  edicoes: { id: string; dados: DadosEdicao }[];
  treino: Partial<Pick<Treino, 'estadoUI' | 'atualizadoEm' | 'status' | 'fim' | 'notas'>>;
}

// Grava as séries e o estado do treino numa transação: ou entra tudo, ou nada.
export async function persistirTransicao(db: RepzDb, treinoId: string, t: Transicao): Promise<void> {
  await db.transaction('rw', [db.treinos, db.series], async () => {
    for (const s of t.novas) await db.series.add(s);
    for (const e of t.edicoes)
      if (!(await db.series.update(e.id, e.dados))) throw new Error(`Série ${e.id} não encontrada.`);
    if (!(await db.treinos.update(treinoId, t.treino))) throw new Error(`Treino ${treinoId} não encontrado.`);
  });
}

// ---- Visão Treinos: edição e exclusão (9.8) ----

// Treinos concluídos, do mais recente ao mais antigo
export async function listarTreinosConcluidos(db: RepzDb): Promise<Treino[]> {
  const ts = await db.treinos.where('status').equals('concluido').toArray();
  return ts.sort((a, b) => b.inicio.localeCompare(a.inicio));
}

export async function editarSerieSalva(
  db: RepzDb,
  id: string,
  dados: Pick<SerieRealizada, 'kg' | 'reps' | 'rir'>,
): Promise<void> {
  if (!(await db.series.update(id, dados))) throw new Error(`Série ${id} não encontrada.`);
}

export async function excluirSerie(db: RepzDb, id: string): Promise<void> {
  await db.series.delete(id);
}

// Apaga o treino e as séries dele; o treino em andamento só sai pelo próprio treino
export async function excluirTreino(db: RepzDb, id: string): Promise<void> {
  await db.transaction('rw', [db.treinos, db.series], async () => {
    const t = await db.treinos.get(id);
    if (t?.status === 'em_andamento') throw new Error('Encerre o treino em andamento antes de excluí-lo.');
    await db.series.where('treinoId').equals(id).delete();
    await db.treinos.delete(id);
  });
}
