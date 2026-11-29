/**
 * Conector do Claude contra o projeto Supabase real (ARCHITECTURE 11.2 e 12; padrão do Prisma, tests/rls).
 * O token OAuth só sai do fluxo com o Claude (testado à mão, docs/v2/VALIDACAO.md): aqui, com as sessões das contas
 * de teste A e B, ficam provadas as peças em que o conector se apoia — a trava não muda nada para o app, a lista de
 * clientes e os rascunhos são de cada um (o agente de A não lê nem reserva o de B), a reserva grava uma vez só e
 * recusa rascunho vencido, e avisos não lidos não se repetem. Pulado sem .env.local.
 * Ids fixos: rodar de novo regrava as mesmas linhas, sem acumular.
 */
import { createHash } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const env = loadEnv('test', process.cwd(), '');
const url = env.VITE_SUPABASE_URL;
const chave = env.VITE_SUPABASE_ANON_KEY;
const contaA = { email: env.RLS_A_EMAIL, senha: env.RLS_A_SENHA };
const contaB = { email: env.RLS_B_EMAIL, senha: env.RLS_B_SENHA };
const configurado = Boolean(url && chave && contaA.email && contaA.senha && contaB.email && contaB.senha);

async function entrar(c: { email?: string; senha?: string }) {
  const cliente = createClient(url!, chave!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await cliente.auth.signInWithPassword({ email: c.email!, password: c.senha! });
  if (error) throw new Error(`login de teste falhou (${c.email}): ${error.message}`);
  return { cliente, id: data.user.id };
}

function idFixo(nome: string): string {
  const h = createHash('sha1').update(`repz-rls-conector:${nome}`).digest();
  h[6] = (h[6]! & 0x0f) | 0x50;
  h[8] = (h[8]! & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

const agora = () => new Date().toISOString();
const daqui = (min: number) => new Date(Date.now() + min * 60_000).toISOString();

describe.skipIf(!configurado)('RLS: conector do Claude', () => {
  let a: { cliente: SupabaseClient; id: string };
  let b: { cliente: SupabaseClient; id: string };

  // Rascunho de A, reposto como pendente a cada rodada
  const rascunho = (nome: string, expira: string) => ({
    id: idFixo(`${a.id}:${nome}`),
    tipo: 'registro',
    conteudo: { tipo: 'registro', origem: 'manual', pesos: [], bio: [], fita: [], cardio: [], sono: [] },
    previa: 'teste',
    avisos: [],
    expira_em: expira,
    confirmado_em: null,
    descartado_em: null,
    resultado: null,
    atualizado_em: agora(),
  });

  beforeAll(async () => {
    a = await entrar(contaA);
    b = await entrar(contaB);
  });
  afterAll(async () => {
    await a?.cliente.auth.signOut({ scope: 'local' });
    await b?.cliente.auth.signOut({ scope: 'local' });
  });

  it('sessão do app não é conector e passa pela trava', async () => {
    for (const c of [a.cliente, b.cliente]) {
      expect((await c.rpc('via_conector')).data).toBe(false);
      expect((await c.rpc('cliente_oauth_permitido')).data).toBe(true);
    }
  });

  it('cada conta aprova os próprios clientes; a outra não vê nem revoga', async () => {
    const id = idFixo(`${a.id}:cliente`);
    const up = await a.cliente.from('agente_clientes').upsert({
      id,
      client_id: 'teste-rls-claude',
      nome: 'Claude (teste)',
      revogado_em: null,
      atualizado_em: agora(),
    });
    expect(up.error).toBeNull();
    expect((await a.cliente.from('agente_clientes').select('id').eq('id', id)).data).toHaveLength(1);
    expect((await b.cliente.from('agente_clientes').select('id').eq('id', id)).data ?? []).toEqual([]);
    const tentativa = await b.cliente
      .from('agente_clientes')
      .update({ revogado_em: agora(), atualizado_em: agora() })
      .eq('id', id)
      .select('id');
    expect(tentativa.data ?? []).toEqual([]);
    // B não aprova cliente em nome de A
    const intruso = await b.cliente
      .from('agente_clientes')
      .insert({ user_id: a.id, client_id: 'teste-rls-intruso', nome: 'intruso' });
    expect(intruso.error).not.toBeNull();
    // Revogar (o app faz isto depois do revokeGrant no OAuth Server)
    const rev = await a.cliente
      .from('agente_clientes')
      .update({ revogado_em: agora(), atualizado_em: agora() })
      .eq('id', id)
      .select('id');
    expect(rev.data).toHaveLength(1);
  });

  it('rascunho: só o dono lê e reserva; confirmar duas vezes reserva uma vez', async () => {
    const r = rascunho('pendente', daqui(30));
    expect((await a.cliente.from('rascunhos').upsert(r)).error).toBeNull();
    expect((await b.cliente.from('rascunhos').select('id').eq('id', r.id)).data ?? []).toEqual([]);
    expect((await b.cliente.rpc('reservar_rascunho', { p_id: r.id })).data).toBe(false);
    expect((await a.cliente.rpc('reservar_rascunho', { p_id: r.id })).data).toBe(true);
    expect((await a.cliente.rpc('reservar_rascunho', { p_id: r.id })).data).toBe(false);
    const { data } = await a.cliente.from('rascunhos').select('confirmado_em').eq('id', r.id).single();
    expect(data?.confirmado_em).not.toBeNull();
  });

  it('rascunho vencido ou descartado não é reservado', async () => {
    const vencido = rascunho('vencido', daqui(-1));
    expect((await a.cliente.from('rascunhos').upsert(vencido)).error).toBeNull();
    expect((await a.cliente.rpc('reservar_rascunho', { p_id: vencido.id })).data).toBe(false);
    const descartado = { ...rascunho('descartado', daqui(30)), descartado_em: agora() };
    expect((await a.cliente.from('rascunhos').upsert(descartado)).error).toBeNull();
    expect((await a.cliente.rpc('reservar_rascunho', { p_id: descartado.id })).data).toBe(false);
  });

  it('aviso não lido não se repete (índice único), e B não grava aviso nem comentário em A', async () => {
    const base = {
      tipo: 'geral',
      texto: 'teste RLS',
      link: '/coach',
      chave_dedupe: 'teste-rls',
      criado_em: agora(),
    };
    const primeiro = await a.cliente
      .from('avisos')
      .upsert({ ...base, id: idFixo(`${a.id}:aviso-1`), lido_em: null, atualizado_em: agora() });
    expect(primeiro.error).toBeNull();
    const repetido = await a.cliente
      .from('avisos')
      .insert({ ...base, id: idFixo(`${a.id}:aviso-2`), atualizado_em: agora() });
    expect(repetido.error?.code).toBe('23505');
    expect(
      (
        await b.cliente
          .from('avisos')
          .select('id')
          .eq('id', idFixo(`${a.id}:aviso-1`))
      ).data ?? [],
    ).toEqual([]);
    const outro = await b.cliente.from('comentarios_agente').insert({
      id: idFixo(`${b.id}:intruso`),
      user_id: a.id,
      alvo: 'semana',
      alvo_id: '2026-11-23',
      texto: 'x',
    });
    expect(outro.error).not.toBeNull();
  });
});
