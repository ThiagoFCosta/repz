// Rotação de sessões (BRIEFING 6.3): a próxima é a seguinte, na ordem do plano, à última concluída.
// D63: sessões opcionais ficam fora da rotação. Nunca são sugeridas e fazer uma delas não mexe na fila.

interface SessaoDaRotacao {
  id: string;
  opcional?: boolean;
}

export const naRotacao = (s: { opcional?: boolean }): boolean => !s.opcional;

/**
 * @param sessoes          sessões do plano, em ordem
 * @param ultimaConcluida  sessaoId da última sessão DA ROTAÇÃO concluída neste plano (null sem histórico);
 *                         use ultimaDaRotacao para tirar as opcionais do histórico
 * @returns índice (em `sessoes`) da sessão sugerida, circular entre as da rotação; sem histórico, a primeira
 *          da rotação; -1 sem sessões
 */
export function proximaSessao(sessoes: readonly SessaoDaRotacao[], ultimaConcluida: string | null): number {
  const rotacao = sessoes.map((s, i) => ({ s, i })).filter((x) => naRotacao(x.s));
  if (rotacao.length === 0) return sessoes.length ? 0 : -1;
  const k = ultimaConcluida == null ? -1 : rotacao.findIndex((x) => x.s.id === ultimaConcluida);
  return rotacao[(k + 1) % rotacao.length]!.i;
}

export interface ResumoSemanaTreinos {
  meta: number; // sessões da rotação (a opcional não é "prevista")
  daRotacao: number; // treinos concluídos na semana que não são de sessão opcional do plano
  extras: number; // treinos de sessão opcional
  feitas: Map<string, string>; // sessaoId → data (AAAA-MM-DD) do treino mais recente da semana
}

/**
 * Contagem da semana (D63): a meta é o número de sessões da rotação; treino de sessão opcional é extra, não cobre
 * falta da rotação e não conta na meta. Treino de outro plano (ou de sessão que saiu do plano) conta na rotação,
 * como antes.
 * @param concluidosDaSemana  treinos concluídos de segunda a domingo da semana
 */
export function resumoDaSemanaDeTreinos(
  sessoes: readonly SessaoDaRotacao[],
  concluidosDaSemana: readonly { sessaoId: string; data: string }[],
): ResumoSemanaTreinos {
  const opcionais = new Set(sessoes.filter((s) => !naRotacao(s)).map((s) => s.id));
  const feitas = new Map<string, string>();
  let extras = 0;
  for (const t of concluidosDaSemana) {
    if (opcionais.has(t.sessaoId)) extras++;
    if ((feitas.get(t.sessaoId) ?? '') < t.data) feitas.set(t.sessaoId, t.data);
  }
  return {
    meta: sessoes.filter(naRotacao).length,
    daRotacao: concluidosDaSemana.length - extras,
    extras,
    feitas,
  };
}

/** sessaoId do treino concluído mais recente que é de uma sessão da rotação deste plano */
export function ultimaDaRotacao(
  sessoes: readonly SessaoDaRotacao[],
  concluidos: readonly { sessaoId: string; inicio: string }[],
): string | null {
  const ids = new Set(sessoes.filter(naRotacao).map((s) => s.id));
  let ultimo: { sessaoId: string; inicio: string } | null = null;
  for (const t of concluidos) if (ids.has(t.sessaoId) && (!ultimo || t.inicio > ultimo.inicio)) ultimo = t;
  return ultimo?.sessaoId ?? null;
}
