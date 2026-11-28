// O que o agente grava chega ao aparelho (avisos, comentários, execuções, plano confirmado) e "Confirmar" pelo app
// usa o mesmo confirmarRascunho do conector: reserva no servidor, linhas do domínio no Dexie, sobe na sincronização.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { RepzDb } from '../../src/dados/db';
import {
  bancoLocal,
  comentarioDoTreino,
  listarAvisos,
  listarComentarios,
  marcarAvisoLido,
} from '../../src/dados/repos/agente';
import { lerMeta } from '../../src/dados/repos/meta';
import { planoAtivo } from '../../src/dados/repos/planos';
import { sincronizar } from '../../src/dados/sincronizar';
import { confirmarRascunho, type BancoRascunhos } from '../../src/dominio/agente/executar';
import {
  chaveAvisoDoRascunho,
  expiraEm,
  prepararPlanoTreino,
  prepararRegistro,
} from '../../src/dominio/agente/rascunhos';
import { MemoriaRemoto } from '../../src/remoto/memoria';
import { TEXTO_RAUL } from '../agente/banco-falso';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const abertos: RepzDb[] = [];
let n = 0;
async function aparelho(): Promise<RepzDb> {
  const db = new RepzDb(`agente-${++n}`);
  await db.open();
  abertos.push(db);
  return db;
}
afterEach(async () => {
  for (const db of abertos.splice(0)) {
    db.close();
    await db.delete();
  }
});

const AGORA = new Date();
const iso = (d = AGORA) => d.toISOString();
let ids = 0;
const gerarId = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`;

// O servidor em memória com um rascunho "do agente" e o aviso dele
async function servidorComRascunho(conteudo: Parameters<typeof prepararPlanoTreino>[1] | 'registro') {
  const remoto = new MemoriaRemoto({});
  const p =
    conteudo === 'registro'
      ? prepararRegistro(
          {},
          { pesos: [{ kg: 82.4, jejum: true }], sono: [{ horas: 6.5 }] },
          iso().slice(0, 10),
          gerarId,
        )
      : prepararPlanoTreino({}, conteudo, iso().slice(0, 10), gerarId);
  if (!p.ok) throw new Error('preparo');
  const id = gerarId();
  const banco = (remoto as unknown as { banco: Record<string, Record<string, unknown>> }).banco;
  banco.rascunhos = {
    [id]: {
      id,
      tipo: p.rascunho.tipo,
      conteudo: p.rascunho.conteudo,
      previa: p.rascunho.previa,
      avisos: p.rascunho.avisos,
      expira_em: expiraEm(AGORA),
      confirmado_em: null,
      descartado_em: null,
    },
  };
  await remoto.enviar('avisos', [
    {
      id: 'aviso-1',
      tipo: 'plano_para_revisar',
      texto: `Plano novo para revisar: ${p.rascunho.previa}`,
      link: `/coach/rascunho/${id}`,
      lido_em: null,
      chave_dedupe: chaveAvisoDoRascunho(id),
      criado_em: iso(),
      atualizado_em: iso(),
    },
  ]);
  return { remoto, id };
}

// O mesmo banco que src/app/agente.ts monta: metade remota (rascunho) e metade local (Dexie)
const bancoDoApp = (db: RepzDb, remoto: MemoriaRemoto): BancoRascunhos => ({
  ...bancoLocal(db),
  inserirRascunho: () => Promise.reject(new Error('não')),
  lerRascunho: (id) => remoto.rascunho(id),
  reservarRascunho: (id) => remoto.reservarRascunho(id),
  concluirRascunho: (id, r) => remoto.concluirRascunho(id, r),
  descartarRascunho: (id, em) => remoto.descartarRascunho(id, em),
});

describe('o que o agente grava chega ao aparelho', () => {
  it('avisos, comentários com versões e execuções descem; o "lido" sobe', async () => {
    const remoto = new MemoriaRemoto({});
    await remoto.enviar('avisos', [
      {
        id: 'a1',
        tipo: 'medidas',
        texto: 'Medir',
        link: '/corpo',
        lido_em: null,
        chave_dedupe: 'k',
        criado_em: iso(),
        atualizado_em: iso(),
      },
    ]);
    await remoto.enviar('comentarios_agente', [
      {
        id: 'c1',
        alvo: 'treino',
        alvo_id: 't1',
        texto: 'v1',
        versao: 1,
        criado_em: '2026-11-27T10:00:00Z',
        atualizado_em: iso(),
      },
      {
        id: 'c2',
        alvo: 'treino',
        alvo_id: 't1',
        texto: 'v2',
        versao: 2,
        criado_em: '2026-11-27T11:00:00Z',
        atualizado_em: iso(),
      },
    ]);
    await remoto.enviar('execucoes_rotina', [
      { id: 'e1', rotina: 'revisao_semanal', executada_em: iso(), resumo: 'ok', atualizado_em: iso() },
    ]);
    const db = await aparelho();
    await sincronizar(db, remoto, USUARIO);
    expect((await listarAvisos(db)).map((a) => a.id)).toEqual(['a1']);
    expect((await comentarioDoTreino(db, 't1'))?.texto).toBe('v2');
    expect(await listarComentarios(db)).toHaveLength(1);
    expect(await db.execucoes.count()).toBe(1);

    await marcarAvisoLido(db, 'a1', '2026-11-28T10:00:00-03:00');
    await sincronizar(db, remoto, USUARIO);
    expect(remoto.linhas('avisos')[0]!.lido_em).toBe('2026-11-28T10:00:00-03:00');
  });
});

describe('Confirmar pelo app (aviso "Plano novo para revisar")', () => {
  it('reserva, grava o plano no Dexie como ativo, marca o aviso e sobe com origem do domínio', async () => {
    const { remoto, id } = await servidorComRascunho({ texto: TEXTO_RAUL });
    const db = await aparelho();
    await sincronizar(db, remoto, USUARIO);
    expect((await listarAvisos(db))[0]!.lidoEm).toBeNull();

    const r = await confirmarRascunho(bancoDoApp(db, remoto), id, AGORA, USUARIO, 'app');
    expect(r.ativado?.tabela).toBe('planos_treino');
    const plano = await planoAtivo(db);
    expect(plano?.nome).toBe('Hipertrofia natural 5x');
    expect(plano?.sessoes).toHaveLength(5);
    expect((await listarAvisos(db))[0]!.lidoEm).not.toBeNull();
    expect((await remoto.rascunho(id))!.confirmado_em).not.toBeNull();

    await sincronizar(db, remoto, USUARIO);
    const noServidor = remoto.linhas('planos_treino');
    expect(noServidor).toHaveLength(1);
    expect(noServidor[0]).toMatchObject({ id: plano!.id, ativo: true });
    expect(remoto.linhas('avisos')[0]!.lido_em).not.toBeNull();

    // O "sim" repetido (aqui ou no chat) não grava de novo
    await expect(confirmarRascunho(bancoDoApp(db, remoto), id, AGORA, USUARIO, 'app')).rejects.toThrow(
      /já foi confirmado/,
    );
    expect(await db.planos.count()).toBe(1);
  });

  it('registro de print: peso e check-in entram só depois do Confirmar, com o id v5 do dia', async () => {
    const { remoto, id } = await servidorComRascunho('registro');
    const db = await aparelho();
    expect(await db.pesos.count()).toBe(0);
    await confirmarRascunho(bancoDoApp(db, remoto), id, AGORA, USUARIO, 'app');
    expect((await db.pesos.toArray())[0]).toMatchObject({ kg: 82.4, condicao: 'jejum', origem: 'print' });
    expect((await db.checkins.toArray())[0]).toMatchObject({ sonoHoras: 6.5, origem: 'print' });
    await sincronizar(db, remoto, USUARIO);
    expect(remoto.linhas('medicoes_peso')).toHaveLength(1);
    expect(remoto.linhas('checkins')).toHaveLength(1);
    expect(await lerMeta(db, 'planoAtivoId')).toBeNull();
  });

  it('rascunho vencido não grava nada no aparelho', async () => {
    const { remoto, id } = await servidorComRascunho({ texto: TEXTO_RAUL });
    const db = await aparelho();
    const depois = new Date(AGORA.getTime() + 31 * 60_000);
    await expect(confirmarRascunho(bancoDoApp(db, remoto), id, depois, USUARIO, 'app')).rejects.toThrow(
      /venceu/,
    );
    expect(await db.planos.count()).toBe(0);
  });
});
