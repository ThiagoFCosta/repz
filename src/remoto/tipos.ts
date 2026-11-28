// Porta do app para o servidor (docs/v2/ARCHITECTURE.md, seção 3): SupabaseRemoto em produção e MemoriaRemoto
// nos E2E e testes (VITE_REMOTO=memoria).

export interface Usuario {
  id: string;
  email: string;
}

// Linha como está no Postgres (snake_case)
export interface LinhaRemota {
  id: string;
  atualizado_em: string;
  excluido_em?: string | null;
  servidor_em?: string;
  [coluna: string]: unknown;
}

export interface ResultadoEnvio {
  // Recusadas pelo servidor (validação, RLS): não adianta reenviar igual
  recusadas: { id: string; motivo: string }[];
}

// Conector do Claude (ARCHITECTURE 11): rascunho preparado pelo agente, lido online pela tela de revisão
export interface RascunhoRemoto {
  id: string;
  tipo: string;
  conteudo: unknown;
  previa: string;
  avisos: unknown;
  expira_em: string;
  confirmado_em: string | null;
  descartado_em: string | null;
}

// Cliente OAuth autorizado pelo usuário (agente_clientes)
export interface ClienteAgente {
  id: string;
  clientId: string;
  nome: string;
  autorizadoEm: string;
}

// Pedido de autorização do OAuth Server do Supabase (tela /oauth/consentir)
export type PedidoOAuth =
  | { tipo: 'pedido'; clienteId: string; clienteNome: string; redirectUri: string }
  | { tipo: 'pronto'; redirectUrl: string }; // já autorizado antes: volta direto

export interface Remoto {
  // Sessão salva neste aparelho (sem rede: vale a última conhecida)
  sessao(): Promise<Usuario | null>;
  entrar(email: string, senha: string): Promise<Usuario>;
  sair(): Promise<void>;
  esqueciSenha(email: string): Promise<void>;
  // Depois do link do convite ou de "esqueci a senha": a sessão já está aberta, falta a senha
  definirSenha(senha: string): Promise<void>;

  // Sincronização (ARCHITECTURE, seção 8). Sem rede: ErroRede.
  enviar(tabela: string, linhas: LinhaRemota[]): Promise<ResultadoEnvio>;
  excluir(tabela: string, itens: { id: string; em: string }[]): Promise<void>;
  receber(tabela: string, desde: string | null, limite: number): Promise<LinhaRemota[]>;
  // Um plano ativo por usuário (índice único): desativa os outros e ativa este
  ativarPlano(id: string | null, em: string, tabela?: 'planos_treino' | 'planos_alimentares'): Promise<void>;

  // Conector (V7), só online. Rascunho: ler, reservar (RPC: um "sim" grava uma vez), concluir e descartar.
  rascunho(id: string): Promise<RascunhoRemoto | null>;
  reservarRascunho(id: string): Promise<boolean>;
  concluirRascunho(id: string, resultado: Record<string, unknown> | null): Promise<void>;
  descartarRascunho(id: string, em: string): Promise<boolean>;
  clientesAgente(): Promise<ClienteAgente[]>;
  // Revoga no OAuth Server (sessões e refresh tokens do Claude caem) e marca revogado_em na lista
  revogarClienteAgente(c: ClienteAgente): Promise<void>;
  pedidoOAuth(autorizacaoId: string): Promise<PedidoOAuth>;
  // Grava o cliente na lista do usuário ANTES de aprovar (sem ela, o token não lê nada) e devolve o endereço de volta
  aprovarOAuth(autorizacaoId: string, cliente: { clienteId: string; nome: string }): Promise<string>;
  negarOAuth(autorizacaoId: string): Promise<string | null>;
}

// Mensagens de erro já em pt-BR, prontas para a tela
export class ErroRemoto extends Error {}
export class ErroRede extends ErroRemoto {
  constructor() {
    super('Sem conexão com o servidor.');
  }
}
