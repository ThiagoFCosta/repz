// Continuidade da semana ao trocar de plano (D64). Os treinos concluídos do plano que estava ativo, do início do
// bloco novo até hoje, passam para o plano novo: a sessão é achada pelo nome e o exercício pelas chaves. Muda só o
// vínculo (plano, sessão, semana do bloco, exercício prescrito, chave das notas). Kg, reps, RIR, horários e textos
// não mudam. Treino sem sessão correspondente fica no plano anterior, como antes.

import { inicioDaSemana, type ISODate } from '../datas.ts';
import { chaveExercicio } from '../formato/normalizar.ts';
import { semanaDoBloco, type PlanoComBloco } from '../periodizacao/semana.ts';

interface ExercicioComId {
  id: string;
  chaves: string[];
}
interface SessaoComId {
  id: string;
  nome: string;
  itens: ExercicioComId[];
}
export interface PlanoParaContinuidade extends PlanoComBloco {
  id: string;
  sessoes: SessaoComId[];
}
export interface TreinoParaContinuidade {
  id: string;
  planoId: string;
  sessaoId: string;
  sessaoNome: string;
  data: ISODate;
  status: string;
}

export interface TreinoContinuado {
  id: string;
  data: ISODate;
  sessaoNomeAnterior: string;
  sessaoId: string; // no plano novo
  sessaoNome: string;
  semanaBloco: number | null;
}

export interface Continuidade {
  planoAnteriorId: string;
  desde: ISODate;
  treinos: TreinoContinuado[];
  exercicios: Record<string, string>; // id do exercício no plano anterior → id no plano novo
}

const nomeSessao = (s: string) => chaveExercicio(s);

// Exercício correspondente na sessão nova: mesmas chaves; senão, o primeiro que divide alguma chave
function correspondente(ex: ExercicioComId, novos: readonly ExercicioComId[]): ExercicioComId | null {
  const igual = (a: string[], b: string[]) => a.length === b.length && a.every((k) => b.includes(k));
  return (
    novos.find((n) => igual(n.chaves, ex.chaves)) ??
    novos.find((n) => n.chaves.some((k) => ex.chaves.includes(k))) ??
    null
  );
}

/**
 * @param novo      plano novo, já com ids e com o início do bloco escolhido
 * @param anterior  plano ativo antes da importação (null: primeiro plano)
 * @param treinos   treinos do usuário (qualquer plano)
 * @returns null quando não há nada para trazer
 */
export function planejarContinuidade(
  novo: PlanoParaContinuidade,
  anterior: Pick<PlanoParaContinuidade, 'id' | 'sessoes'> | null,
  treinos: readonly TreinoParaContinuidade[],
  hoje: ISODate,
): Continuidade | null {
  if (!anterior || anterior.id === novo.id) return null;
  // Sem BLOCO não há início: valem os treinos desta semana (a rotação continua deles)
  const desde = novo.inicioBloco ?? inicioDaSemana(hoje);
  if (desde > hoje) return null;
  const sessaoNova = new Map(novo.sessoes.map((s) => [nomeSessao(s.nome), s]));
  const sessaoAntiga = new Map(anterior.sessoes.map((s) => [s.id, s]));
  const exercicios: Record<string, string> = {};
  const lista: TreinoContinuado[] = [];
  for (const t of [...treinos].sort((a, b) => a.data.localeCompare(b.data))) {
    if (t.planoId !== anterior.id || t.status !== 'concluido' || t.data < desde || t.data > hoje) continue;
    const velha = sessaoAntiga.get(t.sessaoId);
    const nova = sessaoNova.get(nomeSessao(velha?.nome ?? t.sessaoNome));
    if (!nova) continue;
    for (const ex of velha?.itens ?? []) {
      const n = correspondente(ex, nova.itens);
      if (n) exercicios[ex.id] = n.id;
    }
    lista.push({
      id: t.id,
      data: t.data,
      sessaoNomeAnterior: t.sessaoNome,
      sessaoId: nova.id,
      sessaoNome: nova.nome,
      semanaBloco: semanaDoBloco(novo, t.data).semana,
    });
  }
  return lista.length ? { planoAnteriorId: anterior.id, desde, treinos: lista, exercicios } : null;
}

// Notas do treino são por id do exercício prescrito: a chave acompanha a troca (o texto não muda)
export function remaparNotas(
  notas: Readonly<Record<string, string>>,
  exercicios: Readonly<Record<string, string>>,
): Record<string, string> {
  const r: Record<string, string> = {};
  for (const [k, v] of Object.entries(notas)) {
    const nova = exercicios[k] ?? k;
    r[nova] = r[nova] ? `${r[nova]}\n${v}` : v;
  }
  return r;
}
