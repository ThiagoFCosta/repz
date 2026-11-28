// Só texto, sem confirmação (ARCHITECTURE 11.3): avisos no Início (sem repetir um igual ainda não lido),
// comentários do coach com versões e a marca de execução das rotinas agendadas. Nunca mexem em treino, corpo ou
// dieta. O banco chega como interface, como em executar.ts.

import { ehDataValida, inicioDaSemana } from '../datas.ts';
import { chaveExercicio } from '../formato/normalizar.ts';
import { lerComentario, type Linha } from './modelo.ts';

export const TIPOS_AVISO = [
  'revisao_semanal',
  'treino',
  'prontidao',
  'corpo',
  'medidas',
  'dieta',
  'plano_para_revisar',
  'geral',
] as const;
export type TipoAviso = (typeof TIPOS_AVISO)[number];

export const ROTINAS = ['revisao_semanal', 'lembrete_medidas', 'auditoria_motor', 'outra'] as const;
export type Rotina = (typeof ROTINAS)[number];
export const NOMES_ROTINAS: Record<Rotina, string> = {
  revisao_semanal: 'Revisão semanal',
  lembrete_medidas: 'Lembrete de medidas',
  auditoria_motor: 'Auditoria do motor',
  outra: 'Outra rotina',
};

export const ALVOS_COMENTARIO = ['treino', 'semana', 'bloco'] as const;
export type AlvoComentario = (typeof ALVOS_COMENTARIO)[number];

export interface BancoTextos {
  // insert; 'duplicado' quando bate no índice único de avisos não lidos
  inserir(
    tabela: 'avisos' | 'comentarios_agente' | 'execucoes_rotina',
    linha: Linha,
  ): Promise<'ok' | 'duplicado'>;
  // comentários existentes do mesmo alvo (para a versão)
  comentariosDoAlvo(alvo: AlvoComentario, alvoId: string): Promise<Linha[]>;
  // o treino existe e é do usuário? (o RLS já garante o dono)
  treinoExiste(id: string): Promise<boolean>;
  planoExiste(id: string): Promise<boolean>;
}

export class ErroTexto extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroTexto';
  }
}

// Caminho do app (nada de endereço de fora): /, /corpo, /dieta, /coach, /historico/treino/<id>…
export function linkValido(link: string | null | undefined): string | null {
  if (!link) return null;
  if (!/^\/[a-z0-9\-/]*$/i.test(link) || link.startsWith('//'))
    throw new ErroTexto('Link precisa ser um caminho do app, como /corpo.');
  return link;
}

export async function registrarAviso(
  banco: BancoTextos,
  a: { tipo: TipoAviso; texto: string; link?: string | null; chave?: string | null },
  agora: string,
  gerarId: () => string,
): Promise<{ criado: boolean }> {
  const texto = a.texto.trim();
  if (!texto) throw new ErroTexto('Aviso vazio.');
  if (texto.length > 300) throw new ErroTexto('Aviso longo demais (até 300 caracteres).');
  const chave = a.chave?.trim() || `${a.tipo}:${chaveExercicio(texto)}`.slice(0, 200);
  const r = await banco.inserir('avisos', {
    id: gerarId(),
    tipo: a.tipo,
    texto,
    link: linkValido(a.link),
    lido_em: null,
    chave_dedupe: chave,
    criado_em: agora,
    atualizado_em: agora,
  });
  return { criado: r === 'ok' };
}

// Semana = a segunda-feira (AAAA-MM-DD); treino = id do treino; bloco = id do plano de treino
export async function normalizarAlvo(
  banco: BancoTextos,
  alvo: AlvoComentario,
  alvoId: string,
): Promise<string> {
  const id = alvoId.trim();
  if (alvo === 'semana') {
    if (!ehDataValida(id)) throw new ErroTexto('Semana: use a data de qualquer dia dela (AAAA-MM-DD).');
    return inicioDaSemana(id);
  }
  if (alvo === 'treino' && !(await banco.treinoExiste(id)))
    throw new ErroTexto('Treino não encontrado (use o id de `treinos`).');
  if (alvo === 'bloco' && !(await banco.planoExiste(id)))
    throw new ErroTexto('Plano não encontrado (use o id do `contexto`).');
  return id;
}

export async function gravarComentario(
  banco: BancoTextos,
  a: { alvo: AlvoComentario; alvo_id: string; texto: string },
  agora: string,
  gerarId: () => string,
): Promise<{ id: string; versao: number; alvoId: string; link: string }> {
  const texto = a.texto.trim();
  if (!texto) throw new ErroTexto('Comentário vazio.');
  if (texto.length > 4000) throw new ErroTexto('Comentário longo demais (até 4.000 caracteres).');
  const alvoId = await normalizarAlvo(banco, a.alvo, a.alvo_id);
  const anteriores = (await banco.comentariosDoAlvo(a.alvo, alvoId)).map(lerComentario);
  const ultimo = anteriores.sort((x, y) => y.versao - x.versao)[0];
  const id = gerarId();
  const versao = (ultimo?.versao ?? 0) + 1;
  await banco.inserir('comentarios_agente', {
    id,
    alvo: a.alvo,
    alvo_id: alvoId,
    texto,
    versao,
    substitui_id: ultimo?.id ?? null,
    criado_em: agora,
    atualizado_em: agora,
  });
  const link = a.alvo === 'treino' ? `/historico/treino/${alvoId}` : '/coach';
  return { id, versao, alvoId, link };
}

export async function registrarExecucao(
  banco: BancoTextos,
  a: { rotina: Rotina; resumo?: string | null },
  agora: string,
  gerarId: () => string,
): Promise<void> {
  await banco.inserir('execucoes_rotina', {
    id: gerarId(),
    rotina: a.rotina,
    executada_em: agora,
    resumo: (a.resumo ?? '').trim().slice(0, 500),
    criado_em: agora,
    atualizado_em: agora,
  });
}

// Versão mais recente de cada alvo (o que o app mostra)
export function comentariosVigentes<T extends { alvo: string; alvoId: string; versao: number }>(
  cs: readonly T[],
): T[] {
  const m = new Map<string, T>();
  for (const c of cs) {
    const k = `${c.alvo}|${c.alvoId}`;
    const atual = m.get(k);
    if (!atual || c.versao > atual.versao) m.set(k, c);
  }
  return [...m.values()];
}
