// Coach (V7): avisos, comentários do coach e execuções das rotinas que o agente grava (chegam pela sincronização),
// e a parte local da confirmação de um rascunho pelo app: as linhas montadas por dominio/agente (as mesmas que o
// conector grava) passam pelo doRemoto e entram no Dexie, marcadas para subir (ARCHITECTURE 11.3).

import type { BancoRascunhos } from '../../dominio/agente/executar';
import { comentariosVigentes } from '../../dominio/agente/textos';
import type { RepzDb } from '../db';
import { doRemoto } from '../mapa';
import type { AvisoLocal, ComentarioLocal } from '../tipos';
import { gravarMeta } from './meta';
import { aplicarContinuidade } from './planos';

// Não lidos primeiro; dentro de cada grupo, do mais recente ao mais antigo
export async function listarAvisos(db: RepzDb): Promise<AvisoLocal[]> {
  const todos = await db.avisos.orderBy('criadoEm').reverse().toArray();
  return [...todos.filter((a) => !a.lidoEm), ...todos.filter((a) => a.lidoEm)];
}

export async function marcarAvisoLido(db: RepzDb, id: string, em: string): Promise<void> {
  await db.avisos.update(id, { lidoEm: em });
}

export async function marcarAvisoLidoPorChave(db: RepzDb, chave: string, em: string): Promise<void> {
  await db.avisos
    .filter((a) => a.chaveDedupe === chave && !a.lidoEm)
    .modify((a) => {
      a.lidoEm = em;
    });
}

// Versão mais recente de cada alvo, do mais novo ao mais antigo
export async function listarComentarios(db: RepzDb): Promise<ComentarioLocal[]> {
  const vigentes = comentariosVigentes(await db.comentarios.toArray());
  return vigentes.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

export async function comentarioDoTreino(db: RepzDb, treinoId: string): Promise<ComentarioLocal | null> {
  const cs = (await db.comentarios.where('alvoId').equals(treinoId).toArray()).filter(
    (c) => c.alvo === 'treino',
  );
  return comentariosVigentes(cs)[0] ?? null;
}

export const listarExecucoes = (db: RepzDb) => db.execucoes.orderBy('executadaEm').reverse().toArray();

const META_ATIVO = { planos_treino: 'planoAtivoId', planos_alimentares: 'planoAlimentarAtivoId' } as const;

// Metade "local" do banco da confirmação: gravar, desfazer e ativar no Dexie
export function bancoLocal(
  db: RepzDb,
): Pick<BancoRascunhos, 'gravar' | 'excluir' | 'ativar' | 'marcarAvisoLido'> {
  const gravados = new Map<string, { store: string; id: string }>();
  return {
    async gravar(tabela, linha) {
      const r = doRemoto(tabela, {
        atualizado_em: String(linha.atualizado_em),
        ...linha,
        id: String(linha.id),
      });
      if (!r) throw new Error(`tabela sem registro local: ${tabela}`);
      await db.table(r.store).put(r.registro);
      gravados.set(`${tabela}|${String(linha.id)}`, { store: r.store, id: r.id });
    },
    async excluir(tabela, id) {
      const g = gravados.get(`${tabela}|${id}`);
      if (g) await db.table(g.store).delete(g.id);
    },
    async ativar(tabela, id, _agora, continuidade) {
      const chave = META_ATIVO[tabela as keyof typeof META_ATIVO];
      if (!chave) return;
      // D64: os treinos passam para o plano novo na mesma transação da ativação
      await db.transaction('rw', [db.meta, db.treinos, db.series], async () => {
        if (continuidade) await aplicarContinuidade(db, id, continuidade);
        await gravarMeta(db, chave, id);
      });
    },
    async marcarAvisoLido(chave, em) {
      await marcarAvisoLidoPorChave(db, chave, em);
    },
  };
}
