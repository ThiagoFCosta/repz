// Portão do conector `agente-mcp` (ARCHITECTURE 11.1-11.2, D41): depois de o `@supabase/server` validar a
// assinatura do token, confere que ele veio do servidor OAuth (`client_id`), que o cliente foi aprovado pelo DONO do
// token e o limite de 60 chamadas por minuto. O banco confere de novo (trava `agente_trava`); isto é a 1ª barreira.
// Diferente do Prisma, não há admin: cada usuário usa o conector para a própria conta.

export interface ClaimsDoToken {
  sub?: unknown;
  client_id?: unknown;
  [chave: string]: unknown;
}

export interface LeiturasDoPortao {
  // O cliente está na lista do próprio usuário e não foi revogado? (lido com o token dele, pelo RLS)
  clienteAprovado(clientId: string): Promise<boolean>;
}

export type ResultadoPortao =
  { ok: true; userId: string; clientId: string } | { ok: false; status: 403 | 429 };

// Até `maximo` chamadas por `janelaMs` por conta, em memória (cada instância da função conta as suas)
export class LimiteDeChamadas {
  private readonly chamadas = new Map<string, number[]>();
  constructor(
    private readonly maximo = 60,
    private readonly janelaMs = 60_000,
  ) {}

  permitir(chave: string, agora: number): boolean {
    const recentes = (this.chamadas.get(chave) ?? []).filter((t) => agora - t < this.janelaMs);
    if (recentes.length >= this.maximo) {
      this.chamadas.set(chave, recentes);
      return false;
    }
    recentes.push(agora);
    this.chamadas.set(chave, recentes);
    return true;
  }
}

const texto = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

// Recusa sempre sem dizer o motivo (erro genérico)
export async function conferirPortao(
  claims: ClaimsDoToken | null,
  leituras: LeiturasDoPortao,
  limite: LimiteDeChamadas,
  agora: number,
): Promise<ResultadoPortao> {
  const userId = texto(claims?.sub);
  const clientId = texto(claims?.client_id);
  // Token de sessão do app (sem client_id) não usa o conector: só o token emitido para o Claude
  if (!userId || !clientId) return { ok: false, status: 403 };
  if (!limite.permitir(userId, agora)) return { ok: false, status: 429 };
  try {
    if (!(await leituras.clienteAprovado(clientId))) return { ok: false, status: 403 };
  } catch {
    return { ok: false, status: 403 };
  }
  return { ok: true, userId, clientId };
}
