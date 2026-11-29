// Só texto (avisos, comentários com versões, execuções), portão do conector e tela de consentimento.

import { describe, expect, it } from 'vitest';
import {
  comentariosVigentes,
  ErroTexto,
  gravarComentario,
  linkValido,
  registrarAviso,
  registrarExecucao,
} from '../../src/dominio/agente/textos';
import { conferirPortao, LimiteDeChamadas } from '../../src/dominio/agente/portao';
import { decidirConsentimento, ehCallbackDoClaude } from '../../src/dominio/agente/consentimento';
import { lerComentario } from '../../src/dominio/agente/modelo';
import { BancoFalso, geradorDeIds } from './banco-falso';

const AGORA = '2026-11-28T12:00:00.000Z';

describe('registrar_aviso', () => {
  it('não repete um aviso igual ainda não lido; depois de lido, pode de novo', async () => {
    const b = new BancoFalso();
    const id = geradorDeIds();
    expect(
      await registrarAviso(
        b,
        { tipo: 'medidas', texto: 'Hora de medir a cintura', link: '/corpo' },
        AGORA,
        id,
      ),
    ).toEqual({ criado: true });
    expect(await registrarAviso(b, { tipo: 'medidas', texto: 'Hora de medir a cintura' }, AGORA, id)).toEqual(
      { criado: false },
    );
    b.linhas('avisos')[0]!.lido_em = AGORA;
    expect(
      (await registrarAviso(b, { tipo: 'medidas', texto: 'Hora de medir a cintura' }, AGORA, id)).criado,
    ).toBe(true);
  });

  it('link só para caminhos do app', () => {
    expect(linkValido('/historico/treino/abc-1')).toBe('/historico/treino/abc-1');
    expect(linkValido(null)).toBeNull();
    for (const ruim of ['https://exemplo.com', '//exemplo.com', 'javascript:alert(1)', '/x?y=1'])
      expect(() => linkValido(ruim), ruim).toThrow(ErroTexto);
  });

  it('texto vazio ou longo demais', async () => {
    const b = new BancoFalso();
    await expect(registrarAviso(b, { tipo: 'geral', texto: '  ' }, AGORA, geradorDeIds())).rejects.toThrow(
      ErroTexto,
    );
    await expect(
      registrarAviso(b, { tipo: 'geral', texto: 'x'.repeat(301) }, AGORA, geradorDeIds()),
    ).rejects.toThrow(ErroTexto);
  });
});

describe('gravar_comentario', () => {
  it('guarda as versões e o app mostra a mais recente', async () => {
    const b = new BancoFalso();
    b.semear('treinos', [{ id: 't1' }]);
    const id = geradorDeIds();
    const v1 = await gravarComentario(b, { alvo: 'treino', alvo_id: 't1', texto: 'Bom treino.' }, AGORA, id);
    const v2 = await gravarComentario(
      b,
      { alvo: 'treino', alvo_id: 't1', texto: 'Ótimo treino.' },
      AGORA,
      id,
    );
    expect(v1.versao).toBe(1);
    expect(v2).toMatchObject({ versao: 2, link: '/historico/treino/t1' });
    const todos = b.linhas('comentarios_agente').map(lerComentario);
    expect(todos).toHaveLength(2);
    expect(todos.find((c) => c.versao === 2)!.substituiId).toBe(v1.id);
    expect(comentariosVigentes(todos).map((c) => c.texto)).toEqual(['Ótimo treino.']);
  });

  it('semana vira a segunda-feira; treino e bloco precisam existir', async () => {
    const b = new BancoFalso();
    const r = await gravarComentario(
      b,
      { alvo: 'semana', alvo_id: '2026-11-28', texto: 'Semana boa.' },
      AGORA,
      geradorDeIds(),
    );
    expect(r).toMatchObject({ alvoId: '2026-11-23', link: '/coach' });
    await expect(
      gravarComentario(b, { alvo: 'semana', alvo_id: 'ontem', texto: 'x' }, AGORA, geradorDeIds()),
    ).rejects.toThrow(ErroTexto);
    await expect(
      gravarComentario(b, { alvo: 'treino', alvo_id: 'nao', texto: 'x' }, AGORA, geradorDeIds()),
    ).rejects.toThrow(/Treino não encontrado/);
    await expect(
      gravarComentario(b, { alvo: 'bloco', alvo_id: 'nao', texto: 'x' }, AGORA, geradorDeIds()),
    ).rejects.toThrow(/Plano não encontrado/);
  });
});

describe('registrar_execucao', () => {
  it('grava a rotina com o resumo curto', async () => {
    const b = new BancoFalso();
    await registrarExecucao(b, { rotina: 'revisao_semanal', resumo: 'x'.repeat(600) }, AGORA, geradorDeIds());
    expect(b.linhas('execucoes_rotina')[0]).toMatchObject({ rotina: 'revisao_semanal', executada_em: AGORA });
    expect(String(b.linhas('execucoes_rotina')[0]!.resumo)).toHaveLength(500);
  });
});

describe('portão do conector', () => {
  const aprovado = { clienteAprovado: async (c: string) => c === 'claude' };

  it('token do app (sem client_id) não usa o conector', async () => {
    expect(await conferirPortao({ sub: 'u1' }, aprovado, new LimiteDeChamadas(), 0)).toEqual({
      ok: false,
      status: 403,
    });
    expect(await conferirPortao(null, aprovado, new LimiteDeChamadas(), 0)).toEqual({
      ok: false,
      status: 403,
    });
  });

  it('cliente aprovado pelo dono passa; outro cliente ou erro na leitura, não', async () => {
    expect(
      await conferirPortao({ sub: 'u1', client_id: 'claude' }, aprovado, new LimiteDeChamadas(), 0),
    ).toEqual({
      ok: true,
      userId: 'u1',
      clientId: 'claude',
    });
    expect(
      (await conferirPortao({ sub: 'u1', client_id: 'outro' }, aprovado, new LimiteDeChamadas(), 0)).ok,
    ).toBe(false);
    const quebrado = { clienteAprovado: async () => Promise.reject(new Error('x')) };
    expect(
      (await conferirPortao({ sub: 'u1', client_id: 'claude' }, quebrado, new LimiteDeChamadas(), 0)).ok,
    ).toBe(false);
  });

  it('60 chamadas por minuto por conta', async () => {
    const l = new LimiteDeChamadas(60, 60_000);
    for (let i = 0; i < 60; i++)
      expect((await conferirPortao({ sub: 'u1', client_id: 'claude' }, aprovado, l, 1000 + i)).ok).toBe(true);
    expect(await conferirPortao({ sub: 'u1', client_id: 'claude' }, aprovado, l, 2000)).toEqual({
      ok: false,
      status: 429,
    });
    // outra conta tem a sua cota; depois de 1 minuto libera
    expect((await conferirPortao({ sub: 'u2', client_id: 'claude' }, aprovado, l, 2000)).ok).toBe(true);
    expect((await conferirPortao({ sub: 'u1', client_id: 'claude' }, aprovado, l, 62_000)).ok).toBe(true);
  });
});

describe('consentimento', () => {
  it('só aceita o retorno dos apps do Claude', () => {
    expect(ehCallbackDoClaude('https://claude.ai/api/mcp/auth_callback')).toBe(true);
    expect(ehCallbackDoClaude('https://CLAUDE.com/api/mcp/auth_callback/')).toBe(true);
    expect(decidirConsentimento('https://claude.ai/api/mcp/auth_callback')).toBe('pode_aprovar');
    for (const r of [
      'https://claude.ai.evil.com/api/mcp/auth_callback',
      'http://claude.ai/api/mcp/auth_callback',
      'https://claude.ai/outro',
      'lixo',
    ])
      expect(decidirConsentimento(r), r).toBe('cliente_desconhecido');
  });
});
