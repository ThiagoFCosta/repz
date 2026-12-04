// Configuração por exercício: salto de carga, foco e vínculo entre chaves (apelidos).

import type { RepzDb } from '../db';
import type { ConfigExercicio } from '../tipos';
import { canonica } from '../../dominio/treino/apelidos';
import { fatorVolume, modoEfetivo, type ModoCarga } from '../../dominio/treino/carga';

// Modo de carga da variante (D66): o escolhido para a chave ou para a chave canônica; senão, pelo nome
export function modoDaChave(configs: MapaConfig, chave: string, nome: string): ModoCarga {
  return modoEfetivo(configs.get(chave)?.modoCarga ?? configs.get(canonica(configs, chave))?.modoCarga, nome);
}

// Multiplicador do volume da série pelo modo da variante (D66)
export const fatorDaSerie = (configs: MapaConfig, s: { chave: string; variante: string }): number =>
  fatorVolume(modoDaChave(configs, s.chave, s.variante));

export { canonica, chavesEquivalentes } from '../../dominio/treino/apelidos';

export type MapaConfig = Map<string, ConfigExercicio>;

const vazia = (chave: string): ConfigExercicio => ({
  chave,
  incrementoKg: null,
  foco: null,
  apelidoDe: null,
});

export async function lerConfigs(db: RepzDb): Promise<MapaConfig> {
  return new Map((await db.configExercicios.toArray()).map((c) => [c.chave, c]));
}

async function alterar(db: RepzDb, chave: string, mudanca: Partial<ConfigExercicio>): Promise<void> {
  await db.transaction('rw', db.configExercicios, async () => {
    const atual = (await db.configExercicios.get(chave)) ?? vazia(chave);
    await db.configExercicios.put({ ...atual, ...mudanca, chave });
  });
}

export const definirIncremento = (db: RepzDb, chave: string, kg: number | null) =>
  alterar(db, chave, { incrementoKg: kg });

export const definirModoCarga = (db: RepzDb, chave: string, modo: ModoCarga | null) =>
  alterar(db, chave, { modoCarga: modo });

export const definirFoco = (db: RepzDb, chave: string, foco: boolean | null) => alterar(db, chave, { foco });

// "Supino reto c barra" (nova) é o mesmo que "supino reto barra" (com histórico)
export async function vincular(db: RepzDb, nova: string, existente: string): Promise<void> {
  const configs = await lerConfigs(db);
  if (canonica(configs, existente) === nova) throw new Error('Esse vínculo criaria um ciclo.');
  await alterar(db, nova, { apelidoDe: existente });
}

export const desvincular = (db: RepzDb, chave: string) => alterar(db, chave, { apelidoDe: null });
