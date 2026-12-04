// Gravação em dois passos (ARCHITECTURE 11.3): `preparar*` monta o rascunho (conteúdo já com os ids, prévia em uma
// linha e avisos) e `montarLinhas` transforma o conteúdo nas linhas do banco. A MESMA `montarLinhas` serve ao
// `confirmar` da Edge Function e ao "Confirmar" da tela de revisão do app (que passa as linhas pelo doRemoto e grava
// no Dexie, D44). Nada aqui faz I/O; ids e relógio chegam de fora.

import { dataBR, proximaSegunda, type ISODate } from '../datas.ts';
import { formatarDecimal } from '../numeros.ts';
import { parse } from '../formato/parser.ts';
import { normalizarNome } from '../dieta/alimentos.ts';
import {
  gramasPorUnidade,
  kcalMedia,
  sugerirVinculoDias,
  type EstruturaPlanoAlimentar,
  type TipoDia,
} from '../dieta/plano.ts';
import { vincular } from '../dieta/vincular.ts';
import { uuidv5 } from '../sync/uuid.ts';
import { planejarContinuidade, type Continuidade } from '../treino/continuidade.ts';
import type { CardioPrescrito, Fase, Mensagem, Progressao } from '../tipos.ts';
import {
  aliasesDe,
  lerBio,
  lerCardio,
  lerCheckin,
  lerFita,
  lerPeso,
  planoAlimentarAtivo,
  planosTreino,
  planoTreinoAtivo,
  treinosDe,
  type Brutos,
  type Linha,
  type SessaoDoPlano,
  type TabelaDeLeitura,
} from './modelo.ts';
import {
  validarPlanoAlimentar,
  validarRegistro,
  type EntradaPlanoAlimentar,
  type EntradaRegistro,
  type PendenciaCampo,
  type RegistrosValidos,
} from './validar.ts';

export const VALIDADE_MINUTOS = 30;
export const TIPOS_RASCUNHO = ['plano_treino', 'plano_alimentar', 'registro'] as const;
export type TipoRascunho = (typeof TIPOS_RASCUNHO)[number];

export interface ConteudoPlanoTreino {
  tipo: 'plano_treino';
  plano: {
    id: string;
    nome: string;
    autor: string;
    dataPlano: ISODate | null;
    inicioBloco: ISODate | null;
    progressao: Progressao;
    bloco: { semanas: number; fases: Fase[] } | null;
    sessoes: SessaoDoPlano[];
    cardio: CardioPrescrito[];
    textoOriginal: string;
    avisosImportacao: Mensagem[];
    continuidade?: Continuidade; // D64: treinos já feitos no bloco que passam para este plano
  };
}
export interface ConteudoPlanoAlimentar {
  tipo: 'plano_alimentar';
  plano: {
    id: string;
    dataConsulta: ISODate | null;
    profissional: string | null;
    estrutura: EstruturaPlanoAlimentar;
  };
}
export interface ConteudoRegistro {
  tipo: 'registro';
  origem: 'print' | 'manual';
  pesos: (RegistrosValidos['pesos'][number] & { id: string })[];
  bio: (RegistrosValidos['bio'][number] & { id: string })[];
  fita: (RegistrosValidos['fita'][number] & { id: string })[];
  cardio: (RegistrosValidos['cardio'][number] & { id: string })[];
  sono: RegistrosValidos['sono'];
}
export type Conteudo = ConteudoPlanoTreino | ConteudoPlanoAlimentar | ConteudoRegistro;

export interface Rascunho {
  tipo: TipoRascunho;
  conteudo: Conteudo;
  previa: string; // uma linha, mostrada exatamente assim antes do "sim"
  avisos: string[];
}

export type Preparo = { ok: true; rascunho: Rascunho } | { ok: false; pendencias: PendenciaCampo[] };

// Tabelas que cada `preparar` precisa ler (avisos de duplicidade, plano ativo, treino em andamento)
export const TABELAS_PREPARO: Record<TipoRascunho, readonly TabelaDeLeitura[]> = {
  plano_treino: ['planos_treino', 'treinos'],
  plano_alimentar: ['planos_alimentares', 'planos_treino', 'alimentos_alias'],
  registro: ['medicoes_peso', 'medicoes_bio', 'medicoes_fita', 'cardio', 'checkins'],
};

const n = (x: number, um: string, varios: string) => `${x} ${x === 1 ? um : varios}`;

// ---- Plano de treino (texto TREINO v1 → o mesmo parser da importação) ----

export function prepararPlanoTreino(
  b: Brutos,
  a: { texto: string; inicio_bloco?: string | null },
  hoje: ISODate,
  gerarId: () => string,
): Preparo {
  const r = parse(a.texto);
  if (!r.plano)
    return {
      ok: false,
      pendencias: r.erros.map((e) => ({
        campo: e.linha ? `linha ${e.linha}` : 'texto',
        mensagem: e.texto ? `${e.msg} ("${e.texto}")` : e.msg,
      })),
    };
  if (treinosDe(b).some((t) => t.status === 'em_andamento'))
    return {
      ok: false,
      pendencias: [
        {
          campo: 'treino',
          mensagem: 'Há um treino em andamento no app. Conclua ou descarte antes de trocar o plano.',
        },
      ],
    };
  const p = r.plano;
  let inicio: ISODate | null = null;
  const pend: PendenciaCampo[] = [];
  if (p.bloco) {
    inicio = a.inicio_bloco || proximaSegunda(hoje);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio))
      pend.push({ campo: 'inicio_bloco', mensagem: 'Use AAAA-MM-DD.' });
  }
  if (pend.length) return { ok: false, pendencias: pend };
  const treinos = treinosDe(b);
  // Plano que estava em uso: o ativo; sem ativo no servidor (D65: ativação perdida pelo last-write-wins), o do
  // treino concluído mais recente
  const ativo =
    planoTreinoAtivo(b) ??
    (() => {
      const ultimo = treinos
        .filter((t) => t.status === 'concluido')
        .sort((x, y) => y.inicio.localeCompare(x.inicio))[0];
      return ultimo ? (planosTreino(b).find((x) => x.id === ultimo.planoId) ?? null) : null;
    })();
  const exercicios = p.sessoes.reduce((s, x) => s + x.itens.length, 0);
  const plano: ConteudoPlanoTreino['plano'] = {
    id: gerarId(),
    nome: p.nome,
    autor: p.autor,
    dataPlano: p.data,
    inicioBloco: inicio,
    progressao: p.progressao,
    bloco: p.bloco,
    sessoes: p.sessoes.map((s) => ({
      ...s,
      id: gerarId(),
      itens: s.itens.map((e) => ({ ...e, id: gerarId() })),
    })),
    cardio: p.cardio,
    textoOriginal: r.textoBloco,
    avisosImportacao: r.avisos,
  };
  // D64: os treinos já feitos no bloco novo passam para ele
  const continuidade = planejarContinuidade({ ...plano, ajusteSemana: 0 }, ativo, treinos, hoje);
  if (continuidade) plano.continuidade = continuidade;
  const opcionais = p.sessoes.filter((s) => s.opcional).map((s) => s.nome);
  const semanas = [...new Set(continuidade?.treinos.map((t) => t.semanaBloco).filter((x) => x != null))];
  const previa = [
    `Plano de treino "${p.nome}"${p.autor ? ` (${p.autor})` : ''}`,
    `${n(p.sessoes.length, 'sessão', 'sessões')}, ${n(exercicios, 'exercício', 'exercícios')}`,
    opcionais.length ? `opcional fora da rotação: ${opcionais.join(', ')}` : null,
    p.bloco ? `bloco de ${p.bloco.semanas} semanas a partir de ${dataBR(inicio!)}` : 'sem bloco',
    p.cardio.length
      ? `cardio: ${p.cardio.map((c) => `${c.tipos.join('/')} ${c.frequencia}`).join(', ')}`
      : null,
    ativo ? `substitui "${ativo.nome}" (o histórico continua)` : 'primeiro plano',
    continuidade
      ? `traz ${n(continuidade.treinos.length, 'treino', 'treinos')} já feito${continuidade.treinos.length > 1 ? 's' : ''} desde ${dataBR(continuidade.desde, true)} (${continuidade.treinos.map((t) => `${dataBR(t.data, true)} ${t.sessaoNome}`).join(', ')})${semanas.length ? ` para a semana ${semanas.join(', ')}` : ''}, com séries e anotações`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    ok: true,
    rascunho: {
      tipo: 'plano_treino',
      previa,
      avisos: r.avisos.map((m) => (m.linha ? `Linha ${m.linha}: ${m.msg}` : m.msg)),
      conteudo: { tipo: 'plano_treino', plano },
    },
  };
}

// ---- Plano alimentar (JSON validado pela função com zod + regras do domínio) ----

export function prepararPlanoAlimentar(
  b: Brutos,
  e: EntradaPlanoAlimentar,
  hoje: ISODate,
  gerarId: () => string,
): Preparo {
  const pend = validarPlanoAlimentar(e, hoje);
  if (pend.length) return { ok: false, pendencias: pend };
  const aliases = aliasesDe(b);
  const sessoes = planoTreinoAtivo(b)?.sessoes.map((s) => s.nome) ?? [];
  const sugeridos = sugerirVinculoDias(e.dias, sessoes);
  let semVinculo = 0;
  let estimados = 0;
  const dias: TipoDia[] = e.dias.map((d, i) => ({
    id: gerarId(),
    nome: d.nome.trim(),
    notas: (d.notas ?? []).map((x) => x.trim()).filter(Boolean),
    sessoes: d.sessoes ?? sugeridos[i]!.sessoes,
    descanso: d.descanso ?? sugeridos[i]!.descanso,
    refeicoes: d.refeicoes.map((r) => ({
      nome: r.nome.trim(),
      horario: r.horario,
      itens: r.itens.map((it) => {
        const v = it.alimento_id ? null : vincular(it.nome, aliases);
        const alimentoId = it.alimento_id ?? v?.alimento?.id ?? null;
        const porUnidade = it.gramas == null ? gramasPorUnidade(it.nome) : null;
        const gramas = it.gramas ?? (porUnidade != null ? porUnidade * (it.quantidade ?? 1) : null);
        if (!alimentoId || gramas == null) semVinculo++;
        if (it.gramas == null && porUnidade != null) estimados++;
        const texto = [
          it.quantidade != null ? formatarDecimal(it.quantidade) : null,
          it.medida?.trim() || null,
          it.gramas != null ? `(${formatarDecimal(it.gramas)}g)` : null,
        ]
          .filter(Boolean)
          .join(' ');
        return {
          nome: it.nome.trim(),
          quantidade: it.quantidade ?? null,
          medida: it.medida?.trim() || null,
          textoOriginal: texto || it.nome.trim(),
          gramas,
          gramasEstimadas: it.gramas == null && porUnidade != null,
          alimentoId,
          vinculo: it.alimento_id ? ('seu' as const) : (v?.origem ?? null),
        };
      }),
    })),
  }));
  const estrutura: EstruturaPlanoAlimentar = { dias, cabecalho: {} };
  const refeicoes = dias.reduce((s, d) => s + d.refeicoes.length, 0);
  const itens = dias.reduce((s, d) => s + d.refeicoes.reduce((t, r) => t + r.itens.length, 0), 0);
  const ativo = planoAlimentarAtivo(b);
  const kcal = kcalMedia(estrutura);
  const previa = [
    `Plano alimentar${e.profissional ? ` de ${e.profissional.trim()}` : ''}${e.data_consulta ? ` (${dataBR(e.data_consulta)})` : ''}`,
    `${n(dias.length, 'tipo de dia', 'tipos de dia')} (${dias.map((d) => d.nome).join(', ')})`,
    `${n(refeicoes, 'refeição', 'refeições')}, ${n(itens, 'item', 'itens')}`,
    kcal != null ? `~${kcal.toLocaleString('pt-BR')} kcal/dia em média` : null,
    ativo ? 'substitui o plano vigente' : 'primeiro plano alimentar',
  ]
    .filter(Boolean)
    .join(' · ');
  const avisos = [
    semVinculo
      ? `${n(semVinculo, 'item fica', 'itens ficam')} fora dos totais (sem alimento ou sem gramas): revise no app.`
      : null,
    estimados
      ? `${n(estimados, 'item com peso estimado', 'itens com peso estimado')} pela medida caseira.`
      : null,
    'O plano alimentar é do nutricionista: as trocas do app não o substituem.',
  ].filter((x): x is string => x != null);
  return {
    ok: true,
    rascunho: {
      tipo: 'plano_alimentar',
      previa,
      avisos,
      conteudo: {
        tipo: 'plano_alimentar',
        plano: {
          id: gerarId(),
          dataConsulta: e.data_consulta || null,
          profissional: e.profissional?.trim() || null,
          estrutura,
        },
      },
    },
  };
}

// ---- Registros: peso, bioimpedância, fita, cardio e sono (prints do relógio e da balança) ----

export function prepararRegistro(
  b: Brutos,
  e: EntradaRegistro,
  hoje: ISODate,
  gerarId: () => string,
): Preparo {
  const v = validarRegistro(e, hoje);
  if (!v.ok) return v;
  const r = v.valor;
  const avisos: string[] = [];
  const pesos = (b.medicoes_peso ?? []).map(lerPeso);
  for (const p of r.pesos) {
    const ja = pesos.filter((x) => x.data === p.data);
    if (ja.length)
      avisos.push(
        `Já existe peso em ${dataBR(p.data, true)} (${ja.map((x) => `${formatarDecimal(x.kg)} kg`).join(', ')}): fica mais um.`,
      );
  }
  const bios = (b.medicoes_bio ?? []).map(lerBio);
  for (const x of r.bio)
    if (bios.some((y) => y.data === x.data))
      avisos.push(`Já existe bioimpedância em ${dataBR(x.data, true)}: fica mais uma.`);
  const fitas = (b.medicoes_fita ?? []).map(lerFita);
  for (const x of r.fita)
    if (fitas.some((y) => y.data === x.data && normalizarNome(y.local) === normalizarNome(x.local)))
      avisos.push(`Já existe ${x.local} em ${dataBR(x.data, true)}: fica mais uma.`);
  const cardios = (b.cardio ?? []).map(lerCardio);
  for (const x of r.cardio)
    if (cardios.some((y) => y.data === x.data && normalizarNome(y.tipo) === normalizarNome(x.tipo)))
      avisos.push(`Já existe ${x.tipo} em ${dataBR(x.data, true)}: confira se não é o mesmo.`);
  const checkins = (b.checkins ?? []).map(lerCheckin);
  for (const x of r.sono) {
    const c = checkins.find((y) => y.data === x.data);
    if (c && !c.pulado)
      avisos.push(
        `Já existe check-in em ${dataBR(x.data, true)} (${c.sonoHoras != null ? `${formatarDecimal(c.sonoHoras)} h` : 'sem sono'}): será substituído.`,
      );
  }
  const f = formatarDecimal;
  const partes = [
    ...r.pesos.map(
      (p) =>
        `Peso ${f(p.kg)} kg em ${dataBR(p.data, true)}${p.hora ? ` ${p.hora}` : ''}${p.condicao === 'jejum' ? ' (jejum)' : ''}`,
    ),
    ...r.bio.map(
      (x) =>
        `Bioimpedância em ${dataBR(x.data, true)}: ${[
          x.gorduraPct != null ? `gordura ${f(x.gorduraPct)}%` : null,
          x.massaGordaKg != null ? `massa gorda ${f(x.massaGordaKg)} kg` : null,
          x.musculoEsqKg != null ? `músculo ${f(x.musculoEsqKg)} kg` : null,
          x.aguaPct != null ? `água ${f(x.aguaPct)}%` : null,
        ]
          .filter(Boolean)
          .join(', ')}`,
    ),
    ...(r.fita.length
      ? [`Fita: ${r.fita.map((x) => `${x.local} ${f(x.cm)} cm em ${dataBR(x.data, true)}`).join(', ')}`]
      : []),
    ...r.cardio.map(
      (x) =>
        `${x.tipo} ${f(x.minutos)} min em ${dataBR(x.data, true)}${x.fcMedia ? ` · FC ${x.fcMedia}` : ''}${x.distanciaKm ? ` · ${f(x.distanciaKm)} km` : ''}${x.kcal ? ` · ${x.kcal} kcal` : ''}`,
    ),
    ...r.sono.map(
      (x) =>
        `Sono ${f(x.horas)} h em ${dataBR(x.data, true)}${x.disposicao ? ` · disposição ${x.disposicao}/5` : ''}`,
    ),
  ];
  return {
    ok: true,
    rascunho: {
      tipo: 'registro',
      previa: partes.join(' · '),
      avisos,
      conteudo: {
        tipo: 'registro',
        origem: r.origem,
        pesos: r.pesos.map((x) => ({ ...x, id: gerarId() })),
        bio: r.bio.map((x) => ({ ...x, id: gerarId() })),
        fita: r.fita.map((x) => ({ ...x, id: gerarId() })),
        cardio: r.cardio.map((x) => ({ ...x, id: gerarId() })),
        sono: r.sono,
      },
    },
  };
}

// ---- Montagem das linhas (agente e app) ----

export interface LinhaParaGravar {
  tabela: string;
  linha: Linha & { id: string };
}
export interface Montagem {
  linhas: LinhaParaGravar[];
  // Plano que passa a ser o ativo (índice único parcial: um por usuário). No plano de treino, a continuidade (D64)
  // vai junto, na mesma transação da ativação: ou entra tudo, ou nada
  ativar: {
    tabela: 'planos_treino' | 'planos_alimentares';
    id: string;
    continuidade?: Continuidade | null;
  } | null;
}

// Mesmo id do app para o check-in do dia (dados/mapa.ts, idCheckin): um por usuário e data (8.5)
export const idCheckinDe = (usuarioId: string, data: ISODate) => uuidv5(`${usuarioId}|checkins|${data}`);

export function montarLinhas(c: Conteudo, agora: string, usuarioId: string): Montagem {
  const base = { criado_em: agora, atualizado_em: agora, excluido_em: null };
  switch (c.tipo) {
    case 'plano_treino': {
      const p = c.plano;
      return {
        linhas: [
          {
            tabela: 'planos_treino',
            linha: {
              ...base,
              id: p.id,
              nome: p.nome,
              autor: p.autor,
              data_plano: p.dataPlano,
              importado_em: agora,
              inicio_bloco: p.inicioBloco,
              ajuste_semana: 0,
              texto_original: p.textoOriginal,
              arquivo_nome: null,
              origem: 'agente',
              estrutura: {
                progressao: p.progressao,
                bloco: p.bloco,
                sessoes: p.sessoes,
                cardio: p.cardio,
                avisosImportacao: p.avisosImportacao,
              },
            },
          },
        ],
        ativar: { tabela: 'planos_treino', id: p.id, continuidade: p.continuidade ?? null },
      };
    }
    case 'plano_alimentar': {
      const p = c.plano;
      return {
        linhas: [
          {
            tabela: 'planos_alimentares',
            linha: {
              ...base,
              id: p.id,
              origem: 'agente',
              data_consulta: p.dataConsulta,
              profissional: p.profissional,
              arquivo_nome: null,
              estrutura: p.estrutura,
            },
          },
        ],
        ativar: { tabela: 'planos_alimentares', id: p.id },
      };
    }
    case 'registro': {
      const linhas: LinhaParaGravar[] = [
        ...c.pesos.map((x) => ({
          tabela: 'medicoes_peso',
          linha: {
            ...base,
            id: x.id,
            data: x.data,
            hora: x.hora,
            kg: x.kg,
            condicao: x.condicao,
            origem: c.origem,
          },
        })),
        ...c.bio.map((x) => ({
          tabela: 'medicoes_bio',
          linha: {
            ...base,
            id: x.id,
            data: x.data,
            gordura_pct: x.gorduraPct,
            massa_gorda_kg: x.massaGordaKg,
            musculo_esq_kg: x.musculoEsqKg,
            agua_pct: x.aguaPct,
            origem: c.origem === 'print' ? 'print' : 'manual',
          },
        })),
        ...c.fita.map((x) => ({
          tabela: 'medicoes_fita',
          linha: { ...base, id: x.id, data: x.data, local: x.local, cm: x.cm },
        })),
        ...c.cardio.map((x) => ({
          tabela: 'cardio',
          linha: {
            ...base,
            id: x.id,
            tipo: x.tipo,
            data: x.data,
            minutos: x.minutos,
            fc_media: x.fcMedia,
            distancia_km: x.distanciaKm,
            kcal_relogio: x.kcal,
            esforco: x.esforco,
            nota: x.nota,
            feito_em: agora,
            origem: c.origem,
          },
        })),
        // O check-in por último: é o único que pode substituir uma linha que já existia (id v5 do dia)
        ...c.sono.map((x) => ({
          tabela: 'checkins',
          linha: {
            ...base,
            id: idCheckinDe(usuarioId, x.data),
            data: x.data,
            sono_horas: x.horas,
            disposicao: x.disposicao,
            pulado: false,
            origem: c.origem,
          },
        })),
      ];
      return { linhas, ativar: null };
    }
  }
}

// Validade do rascunho a partir de agora (30 min)
export const expiraEm = (agora: Date) => new Date(agora.getTime() + VALIDADE_MINUTOS * 60_000).toISOString();

// Aviso "Plano novo para revisar" no Início: plano é grande demais para conferir só pela prévia no chat
export const chaveAvisoDoRascunho = (id: string) => `rascunho:${id}`;
export function avisoDoRascunho(
  r: Rascunho,
  id: string,
): { tipo: string; texto: string; link: string; chave: string } | null {
  if (r.tipo === 'registro') return null;
  return {
    tipo: 'plano_para_revisar',
    texto:
      `${r.tipo === 'plano_treino' ? 'Plano de treino' : 'Plano alimentar'} novo para revisar: ${r.previa}`.slice(
        0,
        300,
      ),
    link: `/coach/rascunho/${id}`,
    chave: chaveAvisoDoRascunho(id),
  };
}
