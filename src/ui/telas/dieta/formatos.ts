import { alimentoPorId, nutrientes, type Alimento } from '../../../dominio/dieta/alimentos';
import type { ItemPlano, Totais } from '../../../dominio/dieta/plano';

export const g0 = (x: number) => `${Math.round(x)} g`;
export const kcal = (x: number) => `${Math.round(x).toLocaleString('pt-BR')} kcal`;

// Quantidade como o nutricionista escreveu, com as gramas quando o texto não as tem (peso estimado)
export function quantidadeDoItem(it: ItemPlano): string {
  if (it.gramasEstimadas && it.gramas != null) return `${it.textoOriginal} · ~${it.gramas} g`;
  return it.textoOriginal;
}

export function alimentoDoItem(it: ItemPlano): Alimento | null {
  return it.alimentoId ? alimentoPorId(it.alimentoId) : null;
}

export function kcalDoItem(it: ItemPlano): number | null {
  const a = alimentoDoItem(it);
  return a && it.gramas != null ? nutrientes(a, it.gramas).kcal : null;
}

// Parte de cada macro nas calorias (proteína e carboidrato 4 kcal/g, gordura 9 kcal/g)
export function partes(t: Totais): { p: number; c: number; g: number } {
  const total = t.p * 4 + t.c * 4 + t.g * 9 || 1;
  return {
    p: Math.round(((t.p * 4) / total) * 100),
    c: Math.round(((t.c * 4) / total) * 100),
    g: Math.round(((t.g * 9) / total) * 100),
  };
}
