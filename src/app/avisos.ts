// Avisos do coach no Início (V7): marcar como lido. Módulo leve, fora do pedaço do Coach (D45).

import { agoraISO } from '../dominio/datas';
import { listarAvisos, marcarAvisoLido } from '../dados/repos/agente';
import type { AvisoLocal } from '../dados/tipos';
import { avisos, db } from './estado';

export async function lerAviso(a: AvisoLocal): Promise<void> {
  if (a.lidoEm) return;
  await marcarAvisoLido(db, a.id, agoraISO(new Date()));
  avisos.value = await listarAvisos(db);
}
