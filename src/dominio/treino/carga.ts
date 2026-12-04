// Modo de carga do exercício (D66): como o número de kg é lançado. O motor só exige coerência dentro do mesmo
// exercício; o modo define o salto padrão, o rótulo ao lado do kg, o volume e, no assistido, o sentido da
// progressão (menos contrapeso = mais difícil).
//   total       carga total do equipamento ou da barra (hack, leg press, polia)
//   por_lado    anilhas de um lado da barra ou da máquina (salto de 1,25 kg; ×2 no volume)
//   por_halter  peso de um halter (salto de 2 kg; ×2 no volume)
//   assistido   contrapeso do graviton (salto de 5 kg; carga efetiva = peso corporal − contrapeso)

import { incrementoPadrao } from '../progressao/incremento.ts';
import { semAcento } from '../formato/normalizar.ts';
import type { ISODate } from '../datas.ts';

export const MODOS_CARGA = ['total', 'por_lado', 'por_halter', 'assistido'] as const;
export type ModoCarga = (typeof MODOS_CARGA)[number];

export const ROTULO_MODO: Record<ModoCarga, string> = {
  total: 'Total',
  por_lado: 'Por lado',
  por_halter: 'Por halter',
  assistido: 'Contrapeso (assistido)',
};

// Unidade mostrada ao lado do número
export const UNIDADE_MODO: Record<ModoCarga, string> = {
  total: 'kg',
  por_lado: 'kg por lado',
  por_halter: 'kg por halter',
  assistido: 'kg de contrapeso',
};

// Sem peso corporal registrado, a carga efetiva do assistido usa esta referência: o sentido da progressão e a
// forma do gráfico ficam certos; os valores absolutos, aproximados (a tela avisa)
export const PESO_REFERENCIA_KG = 80;

export const ehModoCarga = (x: unknown): x is ModoCarga =>
  typeof x === 'string' && (MODOS_CARGA as readonly string[]).includes(x);

// Modo inferido pelo nome da variante quando o usuário não escolheu
export function modoPadrao(nome: string): ModoCarga {
  const n = semAcento(nome).toLowerCase();
  if (/graviton|assistid/.test(n)) return 'assistido';
  if (/halter/.test(n)) return 'por_halter';
  return 'total';
}

export const modoEfetivo = (escolhido: ModoCarga | null | undefined, nome: string): ModoCarga =>
  escolhido ?? modoPadrao(nome);

// Salto padrão quando o usuário não definiu um
export function incrementoDoModo(modo: ModoCarga, nome: string): number {
  if (modo === 'assistido') return 5;
  if (modo === 'por_lado') return 1.25;
  if (modo === 'por_halter') return 2;
  return incrementoPadrao(nome);
}

// Multiplicador do volume (kg × reps): por lado e por halter contam os dois lados; o contrapeso não é carga
export function fatorVolume(modo: ModoCarga): number {
  if (modo === 'assistido') return 0;
  return modo === 'por_lado' || modo === 'por_halter' ? 2 : 1;
}

export interface Pesagem {
  data: ISODate;
  kg: number;
}

/** Peso corporal na data: a última pesagem até ela; antes da primeira, a primeira; sem pesagens, null */
export function pesoNaData(pesagens: readonly Pesagem[], data: ISODate): number | null {
  let antes: Pesagem | null = null;
  let primeira: Pesagem | null = null;
  for (const p of pesagens) {
    if (p.data <= data && (!antes || p.data >= antes.data)) antes = p;
    if (!primeira || p.data < primeira.data) primeira = p;
  }
  return (antes ?? primeira)?.kg ?? null;
}

// Carga efetiva do assistido: o que o corpo levanta. Nos outros modos, o próprio número
export function cargaEfetiva(kg: number, modo: ModoCarga, pesoCorporal: number | null): number {
  if (modo !== 'assistido') return kg;
  return Math.max(0, (pesoCorporal ?? PESO_REFERENCIA_KG) - kg);
}

// Série do histórico na escala em que "maior é melhor" (gráficos, 1RM, recordes)
export function paraEscalaDeProgresso<S extends { kg: number }>(
  series: readonly S[],
  modo: ModoCarga,
  pesoCorporal: number | null,
): S[] {
  return modo === 'assistido'
    ? series.map((s) => ({ ...s, kg: cargaEfetiva(s.kg, modo, pesoCorporal) }))
    : [...series];
}
