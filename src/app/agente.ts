// Coach e conector no app (V7): avisos (lidos/não lidos), comentários do coach, execuções das rotinas e a revisão de
// um rascunho do agente ("Plano novo para revisar"). Confirmar pelo app usa o MESMO confirmarRascunho do conector
// (reserva no servidor + montarLinhas do domínio), só que grava no Dexie e a sincronização sobe (ARCHITECTURE 11.3).

import {
  confirmarRascunho,
  descartarRascunho,
  ErroRascunho,
  estadoDoRascunho,
  rascunhoDaLinha,
  type BancoRascunhos,
  type EstadoRascunho,
} from '../dominio/agente/executar';
import type { Rascunho } from '../dominio/agente/rascunhos';
import { agoraISO } from '../dominio/datas';
import { bancoLocal, comentarioDoTreino, listarAvisos, marcarAvisoLido } from '../dados/repos/agente';
import type { AvisoLocal } from '../dados/tipos';
import { ErroRemoto, remoto } from '../remoto';
import { avisos, db, recarregar, treinoAberto } from './estado';
import { usuarioAtual } from './sessao';
import { sincronizarAgora } from './sincronizador';

export async function lerAviso(a: AvisoLocal): Promise<void> {
  if (a.lidoEm) return;
  await marcarAvisoLido(db, a.id, agoraISO(new Date()));
  avisos.value = await listarAvisos(db);
}

export const comentarioDe = (treinoId: string) => comentarioDoTreino(db, treinoId);

// ---- Revisão de um rascunho preparado pelo agente ----

function banco(): BancoRascunhos {
  return {
    ...bancoLocal(db),
    inserirRascunho: () => Promise.reject(new Error('o app não cria rascunhos')),
    lerRascunho: (id) => remoto.rascunho(id),
    reservarRascunho: (id) => remoto.reservarRascunho(id),
    concluirRascunho: (id, r) => remoto.concluirRascunho(id, r),
    descartarRascunho: (id, em) => remoto.descartarRascunho(id, em),
  };
}

export type Revisao =
  | { fase: 'carregando' }
  | { fase: 'erro'; mensagem: string }
  | { fase: 'pronto'; id: string; rascunho: Rascunho; estado: EstadoRascunho; expiraEm: string };

export async function abrirRascunho(id: string): Promise<Revisao> {
  try {
    const l = await remoto.rascunho(id);
    if (!l)
      return { fase: 'erro', mensagem: 'Rascunho não encontrado. Peça ao Claude para preparar de novo.' };
    return {
      fase: 'pronto',
      id,
      rascunho: rascunhoDaLinha(l),
      estado: estadoDoRascunho(l, new Date().toISOString()),
      expiraEm: l.expira_em,
    };
  } catch (e) {
    return {
      fase: 'erro',
      mensagem:
        e instanceof ErroRemoto || e instanceof ErroRascunho
          ? `${e.message} A revisão do rascunho precisa de internet.`
          : 'Não foi possível abrir o rascunho.',
    };
  }
}

// Devolve a mensagem de erro, se houver
export async function confirmarNoApp(id: string, r: Rascunho): Promise<string | null> {
  const u = usuarioAtual.value;
  if (!u) return 'Entre na sua conta.';
  if (r.tipo === 'plano_treino' && treinoAberto.value)
    return 'Há um treino em andamento. Conclua ou descarte o treino antes de trocar o plano.';
  try {
    await confirmarRascunho(banco(), id, new Date(), u.id, 'app');
  } catch (e) {
    if (e instanceof ErroRascunho || e instanceof ErroRemoto) return e.message;
    console.error(e);
    return 'Não foi possível gravar. Nada mudou; tente de novo.';
  }
  await recarregar();
  void sincronizarAgora();
  return null;
}

export async function descartarNoApp(id: string): Promise<string | null> {
  try {
    await descartarRascunho(banco(), id, new Date());
  } catch (e) {
    return e instanceof ErroRascunho || e instanceof ErroRemoto ? e.message : 'Não foi possível descartar.';
  }
  avisos.value = await listarAvisos(db);
  void sincronizarAgora();
  return null;
}
