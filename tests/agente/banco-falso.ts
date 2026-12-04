// Banco falso do conector (como tests/agente do Prisma): imita o que importa do Postgres do Repz para as
// ferramentas — rascunhos com reserva atômica e validade, upsert por id, soft delete, um plano ativo por usuário e o
// índice único de avisos não lidos. Relógio controlado pelo teste.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BancoRascunhos, LinhaRascunho } from '../../src/dominio/agente/executar';
import type { Brutos, Linha, TabelaDeLeitura } from '../../src/dominio/agente/modelo';
import type { BancoTextos } from '../../src/dominio/agente/textos';
import {
  montarLinhas,
  prepararPlanoTreino,
  type ConteudoPlanoTreino,
} from '../../src/dominio/agente/rascunhos';
import { remaparNotas, type Continuidade } from '../../src/dominio/treino/continuidade';

export const USUARIO = '11111111-1111-4111-8111-111111111111';

export function geradorDeIds(prefixo = 'id') {
  let n = 0;
  return () => {
    n++;
    const hex = n.toString(16).padStart(12, '0');
    return `${prefixo === 'id' ? '00000000' : prefixo.padEnd(8, '0').slice(0, 8)}-0000-4000-8000-${hex}`;
  };
}

export class BancoFalso implements BancoRascunhos, BancoTextos {
  tabelas = new Map<string, Map<string, Linha>>();
  agora = new Date('2026-11-28T12:00:00Z');
  gravacoes = 0;
  falharEm: string | null = null; // tabela que recusa a gravação (simula erro no meio)
  private ids = geradorDeIds('ra');

  t(nome: string) {
    let t = this.tabelas.get(nome);
    if (!t) this.tabelas.set(nome, (t = new Map()));
    return t;
  }
  linhas(nome: string): Linha[] {
    return [...this.t(nome).values()];
  }
  vivas(nome: string): Linha[] {
    return this.linhas(nome).filter((l) => !l.excluido_em);
  }
  brutos(tabelas: readonly TabelaDeLeitura[]): Brutos {
    return Object.fromEntries(tabelas.map((t) => [t, this.vivas(t)]));
  }
  semear(nome: string, linhas: Linha[]) {
    for (const l of linhas) this.t(nome).set(String(l.id), structuredClone(l));
  }

  // ---- BancoRascunhos ----
  async inserirRascunho(r: Parameters<BancoRascunhos['inserirRascunho']>[0]) {
    const id = this.ids();
    this.t('rascunhos').set(id, {
      ...structuredClone(r),
      id,
      confirmado_em: null,
      descartado_em: null,
      resultado: null,
    });
    return id;
  }
  async lerRascunho(id: string) {
    return (this.t('rascunhos').get(id) as LinhaRascunho | undefined) ?? null;
  }
  async reservarRascunho(id: string) {
    const r = this.t('rascunhos').get(id);
    if (!r || r.confirmado_em || r.descartado_em || String(r.expira_em) <= this.agora.toISOString())
      return false;
    r.confirmado_em = this.agora.toISOString();
    return true;
  }
  async concluirRascunho(id: string, resultado: Record<string, unknown> | null) {
    const r = this.t('rascunhos').get(id)!;
    if (resultado) r.resultado = resultado;
    else r.confirmado_em = null;
  }
  async descartarRascunho(id: string, agora: string) {
    const r = this.t('rascunhos').get(id);
    if (!r || r.confirmado_em || r.descartado_em) return false;
    r.descartado_em = agora;
    return true;
  }
  async gravar(tabela: string, linha: Record<string, unknown>) {
    if (this.falharEm === tabela) throw new Error('recusado');
    this.gravacoes++;
    const atual = this.t(tabela).get(String(linha.id));
    this.t(tabela).set(String(linha.id), {
      ativo: atual?.ativo ?? false,
      ...atual,
      ...structuredClone(linha),
    });
  }
  async excluir(tabela: string, id: string, agora: string) {
    const l = this.t(tabela).get(id);
    if (l) Object.assign(l, { excluido_em: agora, atualizado_em: agora });
  }
  // Como a RPC ativar_plano (D64/D65): ativa e, com continuidade, passa os treinos e as séries para o plano novo
  async ativar(tabela: string, id: string, agora: string, c?: Continuidade | null) {
    for (const l of this.t(tabela).values()) {
      const deve = l.id === id;
      if (Boolean(l.ativo) !== deve) Object.assign(l, { ativo: deve, atualizado_em: agora });
    }
    if (!c || tabela !== 'planos_treino') return;
    const movidos: string[] = [];
    for (const tc of c.treinos) {
      const t = this.t('treinos').get(tc.id);
      if (!t || t.plano_id !== c.planoAnteriorId || t.status !== 'concluido' || t.excluido_em) continue;
      Object.assign(t, {
        plano_id: id,
        sessao_id: tc.sessaoId,
        sessao_nome: tc.sessaoNome,
        semana_bloco: tc.semanaBloco,
        notas: remaparNotas((t.notas ?? {}) as Record<string, string>, c.exercicios),
        atualizado_em: agora,
      });
      movidos.push(tc.id);
    }
    for (const sr of this.t('series').values()) {
      const novo = c.exercicios[String(sr.exercicio_prescrito_id)];
      if (movidos.includes(String(sr.treino_id)) && novo)
        Object.assign(sr, { exercicio_prescrito_id: novo, atualizado_em: agora });
    }
  }
  async registrarAviso(a: { tipo: string; texto: string; link: string; chave: string }) {
    await this.inserir('avisos', {
      id: this.ids(),
      tipo: a.tipo,
      texto: a.texto,
      link: a.link,
      chave_dedupe: a.chave,
      lido_em: null,
      criado_em: this.agora.toISOString(),
    });
  }
  async marcarAvisoLido(chave: string, agora: string) {
    for (const l of this.t('avisos').values()) if (l.chave_dedupe === chave && !l.lido_em) l.lido_em = agora;
  }

  // ---- BancoTextos ----
  async inserir(tabela: string, linha: Linha): Promise<'ok' | 'duplicado'> {
    if (
      tabela === 'avisos' &&
      linha.chave_dedupe &&
      this.vivas('avisos').some((a) => !a.lido_em && a.chave_dedupe === linha.chave_dedupe)
    )
      return 'duplicado';
    this.t(tabela).set(String(linha.id), structuredClone(linha));
    return 'ok';
  }
  async comentariosDoAlvo(alvo: string, alvoId: string) {
    return this.vivas('comentarios_agente').filter((c) => c.alvo === alvo && c.alvo_id === alvoId);
  }
  async treinoExiste(id: string) {
    return this.t('treinos').has(id);
  }
  async planoExiste(id: string) {
    return this.t('planos_treino').has(id);
  }
}

export const TEXTO_RAUL = readFileSync(resolve(__dirname, '../fixtures/raul.treino.txt'), 'utf8');

// Linha de planos_treino a partir de um texto TREINO v1 (o mesmo caminho do conector)
export function linhaDePlano(texto: string, gerarId: () => string, hoje = '2026-11-02', ativo = true): Linha {
  const p = prepararPlanoTreino({}, { texto, inicio_bloco: hoje }, hoje, gerarId);
  if (!p.ok) throw new Error('plano de teste inválido');
  const { linhas } = montarLinhas(p.rascunho.conteudo, `${hoje}T10:00:00.000Z`, USUARIO);
  return { ...linhas[0]!.linha, ativo, origem: 'app' };
}

export function sessoesDe(l: Linha) {
  return (l.estrutura as { sessoes: ConteudoPlanoTreino['plano']['sessoes'] }).sessoes;
}
