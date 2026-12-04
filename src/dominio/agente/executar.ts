// Rascunhos do conector (ARCHITECTURE 11.3, padrão do Prisma): guardar (30 min), confirmar com RESERVA antes de
// gravar (um "sim" repetido não grava duas vezes) e descartar. Se uma linha falhar no meio, as já gravadas viram
// excluídas (soft delete, como o app) e a reserva volta. O banco chega como interface: a Edge Function passa o
// cliente com o token do usuário; os testes, um banco falso.

import {
  avisoDoRascunho,
  chaveAvisoDoRascunho,
  expiraEm,
  montarLinhas,
  TIPOS_RASCUNHO,
  VALIDADE_MINUTOS,
  type Conteudo,
  type Rascunho,
  type TipoRascunho,
} from './rascunhos.ts';
import type { Continuidade } from '../treino/continuidade.ts';

export interface LinhaRascunho {
  id: string;
  tipo: string;
  conteudo: unknown;
  previa: string;
  avisos: unknown;
  expira_em: string;
  confirmado_em: string | null;
  descartado_em: string | null;
  resultado?: unknown;
  origem?: string;
}

export interface BancoRascunhos {
  inserirRascunho(r: {
    tipo: string;
    conteudo: unknown;
    previa: string;
    avisos: string[];
    expira_em: string;
    origem: 'agente' | 'app';
  }): Promise<string>;
  lerRascunho(id: string): Promise<LinhaRascunho | null>;
  // RPC reservar_rascunho: marca confirmado_em só se pendente e no prazo; true se pegou
  reservarRascunho(id: string): Promise<boolean>;
  // Guarda o resultado, ou devolve a reserva (confirmado_em = null) se a gravação falhou
  concluirRascunho(id: string, resultado: Record<string, unknown> | null): Promise<void>;
  descartarRascunho(id: string, agora: string): Promise<boolean>;
  // upsert por id (o trigger do banco faz o last-write-wins)
  gravar(tabela: string, linha: Record<string, unknown>): Promise<void>;
  excluir(tabela: string, id: string, agora: string): Promise<void>;
  // Um plano ativo por usuário: desativa os outros e ativa este. Com continuidade (D64), os treinos passam para o
  // plano novo na MESMA transação (RPC ativar_plano no servidor; transação do Dexie no app). Nunca pelo desfazer
  // do confirmar: ele marca como excluído o que foi gravado, e treino existente não pode ir por esse caminho.
  ativar(tabela: string, id: string, agora: string, continuidade?: Continuidade | null): Promise<void>;
  // Aviso "Plano novo para revisar" (registrar_aviso) e marcar como lido depois do sim/não
  registrarAviso?(aviso: { tipo: string; texto: string; link: string; chave: string }): Promise<void>;
  marcarAvisoLido?(chave: string, agora: string): Promise<void>;
}

// Erro de uso (rascunho inexistente, vencido, já usado): a mensagem pode ir para o usuário
export class ErroRascunho extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroRascunho';
  }
}

export async function guardarRascunho(
  banco: BancoRascunhos,
  r: Rascunho,
  agora: Date,
): Promise<{ id: string; expira_em: string; aviso: boolean }> {
  const expira_em = expiraEm(agora);
  const id = await banco.inserirRascunho({
    tipo: r.tipo,
    conteudo: r.conteudo,
    previa: r.previa,
    avisos: r.avisos,
    expira_em,
    origem: 'agente',
  });
  // Planos: também dá para revisar e confirmar no app, pelo aviso do Início
  const aviso = avisoDoRascunho(r, id);
  if (aviso && banco.registrarAviso) await banco.registrarAviso(aviso).catch(() => undefined);
  return { id, expira_em, aviso: aviso != null };
}

export type EstadoRascunho = 'pendente' | 'confirmado' | 'descartado' | 'vencido';

export function estadoDoRascunho(l: LinhaRascunho, agora: string): EstadoRascunho {
  if (l.descartado_em) return 'descartado';
  if (l.confirmado_em) return 'confirmado';
  return l.expira_em <= agora ? 'vencido' : 'pendente';
}

// Lê e confere o rascunho para a tela de revisão do app ou para o confirmar
export function rascunhoDaLinha(l: LinhaRascunho): Rascunho {
  if (!(TIPOS_RASCUNHO as readonly string[]).includes(l.tipo))
    throw new ErroRascunho('Rascunho de tipo desconhecido.');
  return {
    tipo: l.tipo as TipoRascunho,
    conteudo: l.conteudo as Conteudo,
    previa: l.previa,
    avisos: Array.isArray(l.avisos) ? (l.avisos as string[]) : [],
  };
}

const MENSAGEM: Record<Exclude<EstadoRascunho, 'pendente'>, string> = {
  confirmado: 'Este rascunho já foi confirmado: nada foi gravado de novo.',
  descartado: 'Este rascunho foi descartado. Prepare de novo.',
  vencido: `O rascunho venceu (vale ${VALIDADE_MINUTOS} minutos). Prepare de novo.`,
};

export interface ResultadoConfirmacao {
  tipo: TipoRascunho;
  previa: string;
  gravados: { tabela: string; id: string }[];
  ativado: { tabela: string; id: string } | null;
}

// Reserva e lê o rascunho (compartilhado pelo agente e pelo app)
export async function reservar(banco: BancoRascunhos, id: string, agora: Date): Promise<Rascunho> {
  const linha = await banco.lerRascunho(id);
  if (!linha) throw new ErroRascunho('Rascunho não encontrado. Prepare de novo.');
  const estado = estadoDoRascunho(linha, agora.toISOString());
  if (estado !== 'pendente') throw new ErroRascunho(MENSAGEM[estado]);
  const r = rascunhoDaLinha(linha);
  if (!(await banco.reservarRascunho(id)))
    throw new ErroRascunho('Este rascunho já foi usado ou venceu. Prepare de novo.');
  return r;
}

export async function confirmarRascunho(
  banco: BancoRascunhos,
  id: string,
  agora: Date,
  usuarioId: string,
  por: 'agente' | 'app' = 'agente', // quem confirmou: o "sim" no chat ou o botão Confirmar do app
): Promise<ResultadoConfirmacao> {
  const r = await reservar(banco, id, agora);
  const instante = agora.toISOString();
  const { linhas, ativar } = montarLinhas(r.conteudo, instante, usuarioId);
  const gravados: { tabela: string; id: string }[] = [];
  try {
    for (const l of linhas) {
      await banco.gravar(l.tabela, l.linha);
      gravados.push({ tabela: l.tabela, id: l.linha.id });
    }
    if (ativar) await banco.ativar(ativar.tabela, ativar.id, instante, ativar.continuidade ?? null);
  } catch (e) {
    for (const g of [...gravados].reverse())
      await banco.excluir(g.tabela, g.id, instante).catch(() => undefined);
    await banco.concluirRascunho(id, null).catch(() => undefined);
    throw e;
  }
  const ativado = ativar && { tabela: ativar.tabela, id: ativar.id };
  const continuados = ativar?.continuidade?.treinos.map((t) => t.id) ?? [];
  await banco.concluirRascunho(id, { gravados, ativado, continuados, por }).catch(() => undefined);
  await banco.marcarAvisoLido?.(chaveAvisoDoRascunho(id), instante).catch(() => undefined);
  return { tipo: r.tipo, previa: r.previa, gravados, ativado };
}

export async function descartarRascunho(banco: BancoRascunhos, id: string, agora: Date): Promise<void> {
  if (!(await banco.descartarRascunho(id, agora.toISOString())))
    throw new ErroRascunho('Rascunho não encontrado ou já usado.');
  await banco.marcarAvisoLido?.(chaveAvisoDoRascunho(id), agora.toISOString()).catch(() => undefined);
}
