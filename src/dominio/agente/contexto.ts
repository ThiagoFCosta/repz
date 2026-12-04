// Ferramenta `contexto` (sempre a primeira da conversa) e as instruções do servidor em pt-BR (ARCHITECTURE 11.3).
// O resumo usa as mesmas funções das telas: semana do bloco, rotação, prontidão, média e tendência do peso,
// P5, tipo de dia da dieta.

import { dataBR, inicioDaSemana, type ISODate } from '../datas.ts';
import { formatarDecimal } from '../numeros.ts';
import { alertaPerdaRapida, mediaMovel7, precisaMedir, tendencia } from '../corpo/corpo.ts';
import { kcalMedia, tipoDeDiaDeHoje, totaisDoDia } from '../dieta/plano.ts';
import {
  lerAviso,
  lerExecucao,
  lerFita,
  lerPeso,
  lerPreferencias,
  planoAlimentarAtivo,
  planoTreinoAtivo,
  seriesDe,
  treinosDe,
  type Brutos,
  type TabelaDeLeitura,
} from './modelo.ts';
import { resumoDaSemanaDeTreinos } from '../rotacao.ts';
import { checkinsDe, prontidaoDoDia, proximaSessaoDoPlano, semanaDoPlano } from './treino.ts';

export const INSTRUCOES_DO_SERVIDOR = [
  'Você é o coach do Repz, o app de treino, corpo e dieta do usuário. Responda em português do Brasil, curto e direto.',
  '1. Em cada conversa, chame `contexto` primeiro: ele traz hoje, o plano ativo, a semana do bloco, a próxima sessão, a prontidão, o peso e a dieta vigente.',
  '2. Contas só pelas ferramentas (sugestões de carga, médias, tendências, totais da dieta): não refaça conta de cabeça nem invente números.',
  '3. Nada é gravado sem o "sim" do usuário. Plano de treino, plano alimentar e registros (peso, bioimpedância, fita, cardio, sono) vão em dois passos: `preparar_*` devolve a prévia; mostre a prévia exatamente como veio, pergunte "Confirma?" e só chame `confirmar` depois do "sim" para ESTA prévia. "Não" ou mudança de ideia: `descartar`.',
  '4. Print do relógio ou da balança: leia os números, mostre o que entendeu e use `preparar_registro`. Na dúvida sobre um número, pergunte antes de preparar.',
  '5. Só texto, sem confirmação: `registrar_aviso` (avisos no Início do app), `gravar_comentario` (comentário do coach num treino, na semana ou no bloco) e `registrar_execucao` (no fim de toda rotina agendada, mesmo sem nada a avisar).',
  '6. Ao justificar uma regra, cite a referência pela chave (ex.: craven2022) com `referencias`. Convenção prática não é evidência: diga que é convenção.',
  '7. Não prescreva medicação, hormônios nem suplementação clínica. Na dieta, lembre que as trocas não substituem o nutricionista; mudanças no plano alimentar são com ele.',
  '8. O app funciona offline: o que você grava chega no celular na próxima sincronização.',
  '9. Sessão opcional (SESSAO … | opcional): fica fora da rotação e da meta da semana. Não cobre quando não for feita nem a sugira como próxima; quando for feita, analise como qualquer treino (séries, cargas, sugestões com `sugestoes` e o nome da sessão). Ela não cobre falta de sessão da rotação.',
  '10. Carga: cada exercício tem um modo (total, por lado, por halter, assistido). No assistido (graviton), menos contrapeso é progresso. Compare cargas só dentro do mesmo exercício.',
].join('\n');

// Tabelas que o contexto lê (a função carrega só estas)
export const TABELAS_DO_CONTEXTO: readonly TabelaDeLeitura[] = [
  'perfis',
  'preferencias',
  'planos_treino',
  'treinos',
  'series',
  'checkins',
  'medicoes_peso',
  'medicoes_fita',
  'planos_alimentares',
  'avisos',
  'execucoes_rotina',
];

export interface Contexto {
  hoje: ISODate;
  nome: string | null;
  plano: null | {
    id: string;
    nome: string;
    autor: string;
    semana: string | null;
    deload: boolean;
    blocoConcluido: boolean;
    sessoes: { nome: string; exercicios: number; opcional: boolean }[];
    proximaSessao: string | null;
  };
  treinoEmAndamento: { sessao: string; desde: string } | null;
  ultimosTreinos: { id: string; data: ISODate; sessao: string; series: number }[];
  // D63: meta = sessões da rotação; treino de sessão opcional é extra (não cobre falta, não é cobrado)
  semana: { treinos: number; series: number; daRotacao: number; meta: number | null; extras: number };
  prontidaoHoje: { checkin: boolean; baixa: boolean; motivos: string[]; mediaSono: number | null };
  corpo: {
    ultimaPesagem: { data: ISODate; kg: number } | null;
    media7: number | null;
    kgSemana: number | null;
    alertaP5: string | null;
    medirFita: boolean;
  };
  dieta: null | {
    id: string;
    tiposDeDia: string[];
    hoje: string | null;
    kcalHoje: number | null;
    kcalMedia: number | null;
  };
  avisosNaoLidos: number;
  ultimaRotina: { rotina: string; em: string } | null;
}

export function montarContexto(b: Brutos, hoje: ISODate): Contexto {
  const plano = planoTreinoAtivo(b);
  const treinos = treinosDe(b);
  const series = seriesDe(b);
  const concluidos = treinos
    .filter((t) => t.status === 'concluido')
    .sort((a, c) => c.inicio.localeCompare(a.inicio));
  const trabalhoPorTreino = new Map<string, number>();
  for (const s of series)
    if (!s.aquecimento) trabalhoPorTreino.set(s.treinoId, (trabalhoPorTreino.get(s.treinoId) ?? 0) + 1);
  const daSemana = concluidos.filter((t) => t.data >= inicioDaSemana(hoje));
  const aberto = treinos.find((t) => t.status === 'em_andamento') ?? null;

  const checkins = checkinsDe(b);
  const pr = prontidaoDoDia(checkins, hoje);
  const pesos = (b.medicoes_peso ?? []).map(lerPeso);
  const ultimaPesagem = [...pesos].sort((a, c) => c.data.localeCompare(a.data))[0] ?? null;

  const pa = planoAlimentarAtivo(b);
  const sessaoHoje =
    treinos
      .filter((t) => t.data === hoje && t.status !== 'descartado')
      .sort((a, c) => c.inicio.localeCompare(a.inicio))[0]?.sessaoNome ??
    (plano ? (proximaSessaoDoPlano(plano, treinos)?.nome ?? null) : null);
  const diaHoje = pa ? tipoDeDiaDeHoje(pa.estrutura, sessaoHoje) : null;

  const execucoes = (b.execucoes_rotina ?? [])
    .map(lerExecucao)
    .sort((a, c) => c.executadaEm.localeCompare(a.executadaEm));
  const sem = plano ? semanaDoPlano(plano, hoje) : null;
  const resumoSemana = resumoDaSemanaDeTreinos(plano?.sessoes ?? [], daSemana);

  return {
    hoje,
    nome: lerPreferencias(b).nome,
    plano: plano && {
      id: plano.id,
      nome: plano.nome,
      autor: plano.autor,
      semana: sem?.rotulo ?? null,
      deload: sem?.fase?.deload ?? false,
      blocoConcluido: sem?.concluido ?? false,
      sessoes: plano.sessoes.map((s) => ({
        nome: s.nome,
        exercicios: s.itens.length,
        opcional: !!s.opcional,
      })),
      proximaSessao: proximaSessaoDoPlano(plano, treinos)?.nome ?? null,
    },
    treinoEmAndamento: aberto && { sessao: aberto.sessaoNome, desde: aberto.inicio },
    ultimosTreinos: concluidos.slice(0, 5).map((t) => ({
      id: t.id,
      data: t.data,
      sessao: t.sessaoNome,
      series: trabalhoPorTreino.get(t.id) ?? 0,
    })),
    semana: {
      treinos: daSemana.length,
      series: daSemana.reduce((s, t) => s + (trabalhoPorTreino.get(t.id) ?? 0), 0),
      daRotacao: resumoSemana.daRotacao,
      meta: plano ? resumoSemana.meta : null,
      extras: resumoSemana.extras,
    },
    prontidaoHoje: {
      checkin: checkins.some((c) => c.data === hoje && !c.pulado),
      baixa: pr.baixa,
      motivos: pr.motivos,
      mediaSono: pr.mediaSono,
    },
    corpo: {
      ultimaPesagem: ultimaPesagem && { data: ultimaPesagem.data, kg: ultimaPesagem.kg },
      media7: mediaMovel7(pesos, hoje),
      kgSemana: tendencia(pesos, hoje)?.kgSemana ?? null,
      alertaP5: alertaPerdaRapida(pesos, hoje),
      medirFita: precisaMedir((b.medicoes_fita ?? []).map(lerFita), hoje),
    },
    dieta: pa && {
      id: pa.id,
      tiposDeDia: pa.estrutura.dias.map((d) => d.nome),
      hoje: diaHoje?.nome ?? null,
      kcalHoje: diaHoje ? totaisDoDia(diaHoje).kcal : null,
      kcalMedia: kcalMedia(pa.estrutura),
    },
    avisosNaoLidos: (b.avisos ?? []).map(lerAviso).filter((a) => !a.lidoEm).length,
    ultimaRotina: execucoes[0] ? { rotina: execucoes[0].rotina, em: execucoes[0].executadaEm } : null,
  };
}

const kg = (x: number) => `${formatarDecimal(x)} kg`;

export function textoDoContexto(c: Contexto): string {
  const l: string[] = [`Hoje: ${dataBR(c.hoje)}${c.nome ? ` · usuário: ${c.nome}` : ''}`];
  if (c.plano) {
    l.push(
      `Plano de treino ativo: "${c.plano.nome}"${c.plano.autor ? ` (${c.plano.autor})` : ''} · ${c.plano.semana ?? 'sem bloco'}${c.plano.blocoConcluido ? ' · bloco concluído: hora de um plano novo' : ''}`,
      `Sessões da rotação: ${c.plano.sessoes
        .filter((s) => !s.opcional)
        .map((s) => `${s.nome} (${s.exercicios})`)
        .join(' · ')}`,
      ...(c.plano.sessoes.some((s) => s.opcional)
        ? [
            `Sessão opcional (fora da rotação, não é prevista nem cobrada; quando feita, soma e é analisada): ${c.plano.sessoes
              .filter((s) => s.opcional)
              .map((s) => `${s.nome} (${s.exercicios})`)
              .join(' · ')}`,
          ]
        : []),
      `Próxima sessão pela rotação: ${c.plano.proximaSessao ?? '—'}`,
    );
  } else l.push('Sem plano de treino ativo: ofereça preparar_plano_treino com o texto TREINO v1.');
  if (c.treinoEmAndamento)
    l.push(
      `Treino em andamento: ${c.treinoEmAndamento.sessao} (desde ${c.treinoEmAndamento.desde.slice(11, 16)})`,
    );
  l.push(
    c.semana.meta != null
      ? `Esta semana: ${c.semana.daRotacao} de ${c.semana.meta} sessões da rotação${c.semana.extras ? ` + ${c.semana.extras} opcional(is)` : ''}, ${c.semana.series} séries de trabalho (todas)`
      : `Esta semana: ${c.semana.treinos} treino(s), ${c.semana.series} séries de trabalho`,
    `Últimos treinos: ${c.ultimosTreinos.length ? c.ultimosTreinos.map((t) => `${dataBR(t.data, true)} ${t.sessao} (${t.series} séries)`).join(' · ') : 'nenhum'}`,
    `Prontidão hoje: ${!c.prontidaoHoje.checkin ? 'sem check-in' : c.prontidaoHoje.baixa ? `BAIXA (${c.prontidaoHoje.motivos.join('; ')})` : 'normal'}${c.prontidaoHoje.mediaSono != null ? ` · média de sono 14 dias: ${formatarDecimal(c.prontidaoHoje.mediaSono)} h` : ''}`,
  );
  const p = c.corpo;
  l.push(
    `Peso: ${p.ultimaPesagem ? `última ${kg(p.ultimaPesagem.kg)} em ${dataBR(p.ultimaPesagem.data, true)}` : 'sem pesagens'}${p.media7 != null ? ` · média 7 dias ${kg(p.media7)}` : ''}${p.kgSemana != null ? ` · tendência ${p.kgSemana > 0 ? '+' : ''}${formatarDecimal(p.kgSemana)} kg/semana` : ''}`,
  );
  if (p.alertaP5) l.push(`Alerta P5: ${p.alertaP5}`);
  if (p.medirFita) l.push('Medidas com fita: hora de medir (21 dias ou mais desde a última).');
  l.push(
    c.dieta
      ? `Dieta vigente: ${c.dieta.tiposDeDia.join(' · ')} · hoje: ${c.dieta.hoje ?? '—'}${c.dieta.kcalHoje != null ? ` (${c.dieta.kcalHoje} kcal)` : ''}`
      : 'Sem plano alimentar.',
    `Avisos não lidos no app: ${c.avisosNaoLidos}`,
    `Última rotina: ${c.ultimaRotina ? `${c.ultimaRotina.rotina} em ${c.ultimaRotina.em.slice(0, 16).replace('T', ' ')}` : 'nenhuma'}`,
  );
  return l.join('\n');
}
