// Dieta (BRIEFING-v2 10): planos alimentares (um ativo, como o plano de treino) e vínculos confirmados de alimentos.

import type { RepzDb } from '../db';
import type { AliasAlimentoLocal, PlanoAlimentarLocal } from '../tipos';
import { gravarMeta, lerMeta } from './meta';

export const listarPlanosAlimentares = (db: RepzDb) =>
  db.planosAlimentares.orderBy('importadoEm').reverse().toArray();

export async function lerPlanoAlimentarAtivo(db: RepzDb): Promise<PlanoAlimentarLocal | null> {
  const id = await lerMeta(db, 'planoAlimentarAtivoId');
  return id ? ((await db.planosAlimentares.get(id)) ?? null) : null;
}

// Grava o plano revisado, os vínculos confirmados e o torna o plano vigente, tudo ou nada
export async function salvarPlanoAlimentar(
  db: RepzDb,
  plano: PlanoAlimentarLocal,
  aliases: readonly AliasAlimentoLocal[],
): Promise<void> {
  await db.transaction('rw', [db.planosAlimentares, db.aliasesAlimento, db.meta], async () => {
    await db.planosAlimentares.put(plano);
    if (aliases.length) await db.aliasesAlimento.bulkPut([...aliases]);
    await gravarMeta(db, 'planoAlimentarAtivoId', plano.id);
  });
}

export async function ativarPlanoAlimentar(db: RepzDb, id: string): Promise<void> {
  await gravarMeta(db, 'planoAlimentarAtivoId', id);
}

export async function lerAliases(db: RepzDb): Promise<Map<string, string>> {
  return new Map((await db.aliasesAlimento.toArray()).map((a) => [a.texto, a.alimentoId]));
}
