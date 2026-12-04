import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ErroRede,
  ErroRemoto,
  type ClienteAgente,
  type PedidoOAuth,
  type RascunhoRemoto,
  type LinhaRemota,
  type Remoto,
  type ResultadoEnvio,
  type Usuario,
} from './tipos';

// O supabase-js só é carregado quando o app precisa falar com o servidor (D45): o Início abre do Dexie.
let cliente: Promise<SupabaseClient> | null = null;
function obter(): Promise<SupabaseClient> {
  cliente ??= import('@supabase/supabase-js').then(({ createClient }) => {
    const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (!url || !chave) throw new ErroRemoto('O app está sem a configuração do servidor.');
    // Uma chave secreta no build daria acesso total ao banco: recusa (ARCHITECTURE, seção 12)
    if (chave.startsWith('sb_secret_')) throw new ErroRemoto('Configuração insegura: chave secreta no app.');
    return createClient(url, chave, { auth: { persistSession: true, autoRefreshToken: true } });
  });
  return cliente;
}

const usuario = (u: { id: string; email?: string } | null | undefined): Usuario | null =>
  u ? { id: u.id, email: u.email ?? '' } : null;

function traduzir(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(msg)) return 'Confirme o seu e-mail pelo link que chegou e tente de novo.';
  if (/failed to fetch|network/i.test(msg))
    return 'Sem conexão com o servidor. Tente de novo quando houver internet.';
  if (/rate limit|too many/i.test(msg)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  return 'Não foi possível entrar agora. Tente de novo.';
}

export class SupabaseRemoto implements Remoto {
  // Os testes contra o projeto real passam um cliente já logado
  constructor(private readonly cliente: () => Promise<SupabaseClient> = obter) {}

  async sessao() {
    const sb = await this.cliente();
    // getSession lê o que está salvo no aparelho; não depende de rede
    const { data } = await sb.auth.getSession();
    return usuario(data.session?.user);
  }
  async entrar(email: string, senha: string) {
    const sb = await this.cliente();
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) throw new ErroRemoto(traduzir(error.message));
    return usuario(data.user)!;
  }
  async sair() {
    const sb = await this.cliente();
    await sb.auth.signOut({ scope: 'local' });
  }
  async esqueciSenha(email: string) {
    const sb = await this.cliente();
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin });
    if (error) throw new ErroRemoto(traduzir(error.message));
  }
  async definirSenha(senha: string) {
    const sb = await this.cliente();
    const { error } = await sb.auth.updateUser({ password: senha });
    if (!error) return;
    if (/different from the old/i.test(error.message))
      throw new ErroRemoto('Use uma senha diferente da anterior.');
    if (/at least|weak|short/i.test(error.message)) throw new ErroRemoto('Use pelo menos 8 caracteres.');
    throw new ErroRemoto(traduzir(error.message));
  }

  // ---- Sincronização (ARCHITECTURE, seção 8) ----

  async enviar(tabela: string, linhas: LinhaRemota[]): Promise<ResultadoEnvio> {
    if (!linhas.length) return { recusadas: [] };
    const sb = await this.cliente();
    const { error } = await sb.from(tabela).upsert(linhas, { onConflict: 'id' });
    if (!error) return { recusadas: [] };
    if (ehRede(error)) throw new ErroRede();
    // Recusa no lote: reenvia uma a uma para isolar a(s) ruim(ns) e deixar as boas subirem
    const recusadas: ResultadoEnvio['recusadas'] = [];
    for (const l of linhas) {
      const r = await sb.from(tabela).upsert([l], { onConflict: 'id' });
      if (r.error && ehRede(r.error)) throw new ErroRede();
      if (r.error) recusadas.push({ id: l.id, motivo: r.error.message });
    }
    return { recusadas };
  }

  async excluir(tabela: string, itens: { id: string; em: string }[]): Promise<void> {
    const sb = await this.cliente();
    for (const { id, em } of itens) {
      const { error } = await sb.from(tabela).update({ excluido_em: em, atualizado_em: em }).eq('id', id);
      if (error && ehRede(error)) throw new ErroRede();
    }
  }

  async receber(tabela: string, desde: string | null, limite: number): Promise<LinhaRemota[]> {
    const sb = await this.cliente();
    let q = sb.from(tabela).select('*');
    if (desde) q = q.gt('servidor_em', desde);
    const { data, error } = await q.order('servidor_em').limit(limite);
    if (error) throw ehRede(error) ? new ErroRede() : new ErroRemoto(error.message);
    return (data ?? []) as LinhaRemota[];
  }

  async ativarPlano(id: string | null, em: string, tabela = 'planos_treino'): Promise<void> {
    const sb = await this.cliente();
    if (id) {
      // D65: pela RPC a ativação vence o last-write-wins (antes, um update com `em` mais velho que a linha era
      // ignorado sem erro e o servidor ficava sem plano ativo)
      const r = await sb.rpc('ativar_plano', { p_tabela: tabela, p_id: id, p_continuidade: null });
      if (r.error) throw ehRede(r.error) ? new ErroRede() : new ErroRemoto(r.error.message);
      return;
    }
    const a = await sb.from(tabela).update({ ativo: false, atualizado_em: em }).eq('ativo', true);
    if (a.error) throw ehRede(a.error) ? new ErroRede() : new ErroRemoto(a.error.message);
  }

  // ---- Conector do Claude (ARCHITECTURE 11) ----

  async rascunho(id: string): Promise<RascunhoRemoto | null> {
    const sb = await this.cliente();
    const { data, error } = await sb
      .from('rascunhos')
      .select('id, tipo, conteudo, previa, avisos, expira_em, confirmado_em, descartado_em')
      .eq('id', id)
      .maybeSingle();
    if (error) throw ehRede(error) ? new ErroRede() : new ErroRemoto('Não foi possível abrir o rascunho.');
    return (data as RascunhoRemoto | null) ?? null;
  }
  async reservarRascunho(id: string): Promise<boolean> {
    const sb = await this.cliente();
    const { data, error } = await sb.rpc('reservar_rascunho', { p_id: id });
    if (error) throw ehRede(error) ? new ErroRede() : new ErroRemoto('Não foi possível reservar o rascunho.');
    return data === true;
  }
  async concluirRascunho(id: string, resultado: Record<string, unknown> | null): Promise<void> {
    const sb = await this.cliente();
    // Sem atualizado_em: a reserva foi carimbada pelo relógio do banco (last-write-wins)
    const { error } = await sb
      .from('rascunhos')
      .update(resultado ? { resultado } : { confirmado_em: null })
      .eq('id', id);
    if (error) throw ehRede(error) ? new ErroRede() : new ErroRemoto(error.message);
  }
  async descartarRascunho(id: string, em: string): Promise<boolean> {
    const sb = await this.cliente();
    const { data, error } = await sb
      .from('rascunhos')
      .update({ descartado_em: em })
      .eq('id', id)
      .is('confirmado_em', null)
      .is('descartado_em', null)
      .select('id');
    if (error) throw ehRede(error) ? new ErroRede() : new ErroRemoto(error.message);
    return (data ?? []).length === 1;
  }
  async clientesAgente(): Promise<ClienteAgente[]> {
    const sb = await this.cliente();
    const { data, error } = await sb
      .from('agente_clientes')
      .select('id, client_id, nome, autorizado_em')
      .is('revogado_em', null)
      .is('excluido_em', null)
      .order('autorizado_em', { ascending: false });
    if (error) throw ehRede(error) ? new ErroRede() : new ErroRemoto(error.message);
    return (data ?? []).map((c) => ({
      id: String(c.id),
      clientId: String(c.client_id),
      nome: String(c.nome),
      autorizadoEm: String(c.autorizado_em),
    }));
  }
  async revogarClienteAgente(c: ClienteAgente): Promise<void> {
    const sb = await this.cliente();
    const g = await sb.auth.oauth.revokeGrant({ clientId: c.clientId });
    // Sem consentimento guardado no Supabase (já revogado) não é erro: segue para tirar da lista
    if (g.error && !/not.?found/i.test(g.error.message))
      throw new ErroRemoto('Não foi possível revogar no Supabase. Tente de novo.');
    const agora = new Date().toISOString();
    const r = await sb
      .from('agente_clientes')
      .update({ revogado_em: agora, atualizado_em: agora })
      .eq('id', c.id);
    if (r.error) throw ehRede(r.error) ? new ErroRede() : new ErroRemoto(r.error.message);
  }
  async pedidoOAuth(autorizacaoId: string): Promise<PedidoOAuth> {
    const sb = await this.cliente();
    const { data, error } = await sb.auth.oauth.getAuthorizationDetails(autorizacaoId);
    if (error || !data)
      throw new ErroRemoto('Pedido não encontrado ou vencido. Volte ao Claude e tente conectar de novo.');
    if ('authorization_id' in data)
      return {
        tipo: 'pedido',
        clienteId: data.client.id,
        clienteNome: data.client.name,
        redirectUri: data.redirect_uri,
      };
    return { tipo: 'pronto', redirectUrl: data.redirect_url };
  }
  async aprovarOAuth(autorizacaoId: string, cliente: { clienteId: string; nome: string }): Promise<string> {
    const sb = await this.cliente();
    // "Já está na lista" (índice único do cliente ativo) não é erro
    const lista = await sb
      .from('agente_clientes')
      .insert({ client_id: cliente.clienteId, nome: cliente.nome.slice(0, 80) });
    if (lista.error && lista.error.code !== '23505')
      throw new ErroRemoto('Não foi possível registrar o cliente. Tente de novo.');
    const { data, error } = await sb.auth.oauth.approveAuthorization(autorizacaoId, {
      skipBrowserRedirect: true,
    });
    if (error || !data)
      throw new ErroRemoto('Não foi possível concluir a autorização. Volte ao Claude e tente de novo.');
    return data.redirect_url;
  }
  async negarOAuth(autorizacaoId: string): Promise<string | null> {
    const sb = await this.cliente();
    const { data } = await sb.auth.oauth.denyAuthorization(autorizacaoId, { skipBrowserRedirect: true });
    return data?.redirect_url ?? null;
  }
}

// Falha de rede (fetch rejeitado), não recusa do servidor
function ehRede(e: { message?: string; code?: string }): boolean {
  return !e.code && /fetch|network|load failed|timeout/i.test(e.message ?? '');
}
