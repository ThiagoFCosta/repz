// Validação das entradas de gravação do conector (ARCHITECTURE 11.3). A Edge Function confere a forma com zod;
// aqui ficam as regras do domínio (faixas iguais às do banco, datas, alimentos que existem), que valem também para
// a confirmação pelo app. Cada problema vira uma pendência: o Claude pergunta ao usuário antes de preparar de novo.

import { ehDataValida, type ISODate } from '../datas.ts';
import { alimentoPorId } from '../dieta/alimentos.ts';

export interface PendenciaCampo {
  campo: string;
  mensagem: string;
  opcoes?: string[];
}

export const faixa = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

// Data opcional (padrão: hoje), nunca no futuro
export function lerData(v: unknown, hoje: ISODate, campo: string, pend: PendenciaCampo[]): ISODate {
  if (v == null || v === '') return hoje;
  if (typeof v !== 'string' || !ehDataValida(v)) {
    pend.push({ campo, mensagem: 'Data inválida: use AAAA-MM-DD ("ontem" você resolve antes).' });
    return hoje;
  }
  if (v > hoje) pend.push({ campo, mensagem: `Data no futuro (${v}).` });
  return v;
}

const HORARIO = /^([01]\d|2[0-3]):[0-5]\d$/;

// ---- Registros (prints do relógio/balança ou valores ditados) ----

export interface EntradaRegistro {
  pesos?: { data?: string | null; hora?: string | null; kg: number; jejum?: boolean | null }[];
  bio?: {
    data?: string | null;
    gordura_pct?: number | null;
    massa_gorda_kg?: number | null;
    musculo_esq_kg?: number | null;
    agua_pct?: number | null;
  }[];
  fita?: { data?: string | null; local: string; cm: number }[];
  cardio?: {
    data?: string | null;
    tipo: string;
    minutos: number;
    fc_media?: number | null;
    distancia_km?: number | null;
    kcal?: number | null;
    esforco?: number | null;
    nota?: string | null;
  }[];
  sono?: { data?: string | null; horas: number; disposicao?: number | null }[];
  de_print?: boolean | null;
}

export interface RegistrosValidos {
  origem: 'print' | 'manual';
  pesos: { data: ISODate; hora: string | null; kg: number; condicao: 'jejum' | 'outra' }[];
  bio: {
    data: ISODate;
    gorduraPct: number | null;
    massaGordaKg: number | null;
    musculoEsqKg: number | null;
    aguaPct: number | null;
  }[];
  fita: { data: ISODate; local: string; cm: number }[];
  cardio: {
    data: ISODate;
    tipo: string;
    minutos: number;
    fcMedia: number | null;
    distanciaKm: number | null;
    kcal: number | null;
    esforco: number | null;
    nota: string | null;
  }[];
  sono: { data: ISODate; horas: number; disposicao: number | null }[];
}

const umaCasa = (x: number) => Math.round(x * 10) / 10;
const opcional = (v: number | null | undefined) => (v == null ? null : v);

export function validarRegistro(
  e: EntradaRegistro,
  hoje: ISODate,
): { ok: true; valor: RegistrosValidos } | { ok: false; pendencias: PendenciaCampo[] } {
  const pend: PendenciaCampo[] = [];
  const total =
    (e.pesos?.length ?? 0) +
    (e.bio?.length ?? 0) +
    (e.fita?.length ?? 0) +
    (e.cardio?.length ?? 0) +
    (e.sono?.length ?? 0);
  if (!total) return { ok: false, pendencias: [{ campo: 'registros', mensagem: 'Nada para registrar.' }] };
  if (total > 50) pend.push({ campo: 'registros', mensagem: 'No máximo 50 registros por vez.' });

  const pesos = (e.pesos ?? []).map((p, i) => {
    const c = `pesos[${i}]`;
    if (!faixa(p.kg, 20, 400)) pend.push({ campo: `${c}.kg`, mensagem: 'Peso fora de 20 a 400 kg.' });
    if (p.hora != null && p.hora !== '' && !HORARIO.test(p.hora))
      pend.push({ campo: `${c}.hora`, mensagem: 'Hora inválida: use HH:MM.' });
    return {
      data: lerData(p.data, hoje, `${c}.data`, pend),
      hora: p.hora || null,
      kg: umaCasa(p.kg),
      condicao: p.jejum ? ('jejum' as const) : ('outra' as const),
    };
  });

  const bio = (e.bio ?? []).map((b, i) => {
    const c = `bio[${i}]`;
    if ([b.gordura_pct, b.massa_gorda_kg, b.musculo_esq_kg, b.agua_pct].every((x) => x == null))
      pend.push({ campo: c, mensagem: 'Bioimpedância sem nenhum valor.' });
    if (b.gordura_pct != null && !faixa(b.gordura_pct, 1, 80))
      pend.push({ campo: `${c}.gordura_pct`, mensagem: 'Gordura fora de 1 a 80%.' });
    if (b.agua_pct != null && !faixa(b.agua_pct, 1, 99))
      pend.push({ campo: `${c}.agua_pct`, mensagem: 'Água fora de 1 a 99%.' });
    for (const k of ['massa_gorda_kg', 'musculo_esq_kg'] as const)
      if (b[k] != null && !faixa(b[k], 0, 300))
        pend.push({ campo: `${c}.${k}`, mensagem: 'Valor fora de 0 a 300 kg.' });
    const r = (x: number | null | undefined) => (x == null ? null : umaCasa(x));
    return {
      data: lerData(b.data, hoje, `${c}.data`, pend),
      gorduraPct: r(b.gordura_pct),
      massaGordaKg: r(b.massa_gorda_kg),
      musculoEsqKg: r(b.musculo_esq_kg),
      aguaPct: r(b.agua_pct),
    };
  });

  const fita = (e.fita ?? []).map((f, i) => {
    const c = `fita[${i}]`;
    if (!f.local?.trim())
      pend.push({ campo: `${c}.local`, mensagem: 'Local da medida vazio (ex.: Cintura).' });
    if (!faixa(f.cm, 5, 300)) pend.push({ campo: `${c}.cm`, mensagem: 'Medida fora de 5 a 300 cm.' });
    return {
      data: lerData(f.data, hoje, `${c}.data`, pend),
      local: f.local?.trim() ?? '',
      cm: umaCasa(f.cm),
    };
  });

  const cardio = (e.cardio ?? []).map((x, i) => {
    const c = `cardio[${i}]`;
    if (!x.tipo?.trim())
      pend.push({ campo: `${c}.tipo`, mensagem: 'Tipo de cardio vazio (ex.: Bicicleta).' });
    if (!faixa(x.minutos, 1, 600))
      pend.push({ campo: `${c}.minutos`, mensagem: 'Duração fora de 1 a 600 min.' });
    if (x.fc_media != null && !faixa(x.fc_media, 30, 240))
      pend.push({ campo: `${c}.fc_media`, mensagem: 'FC média fora de 30 a 240.' });
    if (x.distancia_km != null && !faixa(x.distancia_km, 0, 500))
      pend.push({ campo: `${c}.distancia_km`, mensagem: 'Distância fora de 0 a 500 km.' });
    if (x.kcal != null && !faixa(x.kcal, 0, 10_000))
      pend.push({ campo: `${c}.kcal`, mensagem: 'Calorias fora de 0 a 10.000.' });
    if (x.esforco != null && !faixa(x.esforco, 0, 10))
      pend.push({ campo: `${c}.esforco`, mensagem: 'Esforço fora de 0 a 10.' });
    return {
      data: lerData(x.data, hoje, `${c}.data`, pend),
      tipo: x.tipo?.trim() ?? '',
      minutos: umaCasa(x.minutos),
      fcMedia: x.fc_media == null ? null : Math.round(x.fc_media),
      distanciaKm: opcional(x.distancia_km),
      kcal: x.kcal == null ? null : Math.round(x.kcal),
      esforco: x.esforco == null ? null : Math.round(x.esforco),
      nota: x.nota?.trim() ? x.nota.trim().slice(0, 300) : null,
    };
  });

  const sono = (e.sono ?? []).map((s, i) => {
    const c = `sono[${i}]`;
    if (!faixa(s.horas, 0, 24)) pend.push({ campo: `${c}.horas`, mensagem: 'Sono fora de 0 a 24 h.' });
    if (s.disposicao != null && !(Number.isInteger(s.disposicao) && faixa(s.disposicao, 1, 5)))
      pend.push({ campo: `${c}.disposicao`, mensagem: 'Disposição de 1 a 5.' });
    // Passo de 0,5 h, como o stepper do check-in
    return {
      data: lerData(s.data, hoje, `${c}.data`, pend),
      horas: Math.round(s.horas * 2) / 2,
      disposicao: opcional(s.disposicao),
    };
  });
  const diasSono = sono.map((s) => s.data);
  if (new Set(diasSono).size !== diasSono.length)
    pend.push({ campo: 'sono', mensagem: 'Mais de um sono para o mesmo dia: o check-in é um por dia.' });

  if (pend.length) return { ok: false, pendencias: pend };
  return {
    ok: true,
    valor: { origem: e.de_print === false ? 'manual' : 'print', pesos, bio, fita, cardio, sono },
  };
}

// ---- Plano alimentar em JSON (quando o PDF não serve; ARCHITECTURE 11.3 e R9) ----

export interface EntradaPlanoAlimentar {
  profissional?: string | null;
  data_consulta?: string | null;
  dias: {
    nome: string;
    descanso?: boolean | null;
    sessoes?: string[] | null;
    notas?: string[] | null;
    refeicoes: {
      nome: string;
      horario: string;
      itens: {
        nome: string;
        gramas?: number | null;
        quantidade?: number | null;
        medida?: string | null;
        alimento_id?: string | null;
      }[];
    }[];
  }[];
}

export function validarPlanoAlimentar(e: EntradaPlanoAlimentar, hoje: ISODate): PendenciaCampo[] {
  const pend: PendenciaCampo[] = [];
  if (!e.dias?.length) return [{ campo: 'dias', mensagem: 'O plano precisa de pelo menos um tipo de dia.' }];
  if (e.dias.length > 10) pend.push({ campo: 'dias', mensagem: 'No máximo 10 tipos de dia.' });
  if (e.data_consulta != null && e.data_consulta !== '')
    lerData(e.data_consulta, hoje, 'data_consulta', pend);
  const nomes = e.dias.map((d) => d.nome?.trim().toLowerCase());
  if (new Set(nomes).size !== nomes.length)
    pend.push({ campo: 'dias', mensagem: 'Dois tipos de dia com o mesmo nome.' });
  e.dias.forEach((d, i) => {
    const c = `dias[${i}]`;
    if (!d.nome?.trim())
      pend.push({ campo: `${c}.nome`, mensagem: 'Tipo de dia sem nome (ex.: "Perna + Bike").' });
    if (!d.refeicoes?.length) pend.push({ campo: `${c}.refeicoes`, mensagem: `"${d.nome}" sem refeições.` });
    if ((d.refeicoes?.length ?? 0) > 12)
      pend.push({ campo: `${c}.refeicoes`, mensagem: 'No máximo 12 refeições por dia.' });
    d.refeicoes?.forEach((r, j) => {
      const cr = `${c}.refeicoes[${j}]`;
      if (!r.nome?.trim()) pend.push({ campo: `${cr}.nome`, mensagem: 'Refeição sem nome.' });
      if (!HORARIO.test(r.horario ?? ''))
        pend.push({ campo: `${cr}.horario`, mensagem: `Horário inválido em "${r.nome}": use HH:MM.` });
      if (!r.itens?.length) pend.push({ campo: `${cr}.itens`, mensagem: `"${r.nome}" sem itens.` });
      r.itens?.forEach((it, k) => {
        const ci = `${cr}.itens[${k}]`;
        if (!it.nome?.trim()) pend.push({ campo: `${ci}.nome`, mensagem: 'Item sem nome.' });
        if (it.gramas != null && !faixa(it.gramas, 0.1, 3000))
          pend.push({ campo: `${ci}.gramas`, mensagem: `Gramas de "${it.nome}" fora de 0,1 a 3.000.` });
        if (it.quantidade != null && !faixa(it.quantidade, 0.1, 100))
          pend.push({ campo: `${ci}.quantidade`, mensagem: `Quantidade de "${it.nome}" fora de 0,1 a 100.` });
        if (it.alimento_id && !alimentoPorId(it.alimento_id))
          pend.push({
            campo: `${ci}.alimento_id`,
            mensagem: `Alimento "${it.alimento_id}" não existe na base (deixe vazio para o app vincular).`,
          });
      });
    });
  });
  return pend;
}
