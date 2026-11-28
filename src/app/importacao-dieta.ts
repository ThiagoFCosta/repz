// Importação do plano alimentar (BRIEFING-v2 10.1-10.4): PDF do NutriDiet → linhas com colunas → parser → documento
// com vínculos sugeridos → revisão (vínculos, gramas estimadas, tipo de dia ↔ sessões) → salvar e ativar.
// Fica no pedaço da Dieta (carregado sob demanda, D45): importa a base de alimentos.

import { signal } from './sinal';
import { agoraISO } from '../dominio/datas';
import { normalizarNome } from '../dominio/dieta/alimentos';
import { parseNutriDiet, type ResultadoNutriDiet } from '../dominio/dieta/parser';
import { montarDoNutriDiet, type EstruturaPlanoAlimentar, type ItemPlano } from '../dominio/dieta/plano';
import { novoId } from '../dados/db';
import { lerAliases, salvarPlanoAlimentar } from '../dados/repos/dieta';
import type { AliasAlimentoLocal } from '../dados/tipos';
import { carregarPdfJs } from '../pdf/extrair';
import { linhasDoPdf } from '../pdf/extrairLinhas';
import { db, mostrarAviso, planoAtivo, recarregar } from './estado';

export interface ImportacaoDieta {
  etapa: 'lendo' | 'pronto';
  arquivoNome: string;
  erroLeitura: string | null;
  resultado: ResultadoNutriDiet | null;
  estrutura: EstruturaPlanoAlimentar | null; // rascunho editado na revisão
  trocados: Set<string>; // textos (normalizados) cujo vínculo o usuário escolheu na revisão
}

export const importacaoDieta = signal<ImportacaoDieta | null>(null);

// DD/MM/AAAA → AAAA-MM-DD
const dataIso = (d?: string) => (d ? d.split('/').reverse().join('-') : null);

export async function importarPdfDieta(arquivo: File): Promise<void> {
  importacaoDieta.value = {
    etapa: 'lendo',
    arquivoNome: arquivo.name,
    erroLeitura: null,
    resultado: null,
    estrutura: null,
    trocados: new Set(),
  };
  try {
    const linhas = await linhasDoPdf(await carregarPdfJs(), new Uint8Array(await arquivo.arrayBuffer()));
    const r = parseNutriDiet(linhas);
    const aliases = await lerAliases(db);
    const estrutura = montarDoNutriDiet(r, {
      gerarId: novoId,
      sessoes: planoAtivo.value?.sessoes.map((s) => s.nome) ?? [],
      aliases,
    });
    importacaoDieta.value = { ...importacaoDieta.value, etapa: 'pronto', resultado: r, estrutura };
  } catch (e) {
    console.error(e);
    importacaoDieta.value = {
      ...importacaoDieta.value,
      etapa: 'pronto',
      erroLeitura: e instanceof Error ? e.message : 'Não foi possível ler o PDF.',
    };
  }
}

export function limparImportacaoDieta(): void {
  importacaoDieta.value = null;
}

// Altera o rascunho (cópia rasa por nível, para o React redesenhar)
function editar(muda: (e: EstruturaPlanoAlimentar, trocados: Set<string>) => void): void {
  const imp = importacaoDieta.value;
  if (!imp?.estrutura) return;
  const e: EstruturaPlanoAlimentar = structuredClone(imp.estrutura);
  const trocados = new Set(imp.trocados);
  muda(e, trocados);
  importacaoDieta.value = { ...imp, estrutura: e, trocados };
}

const itens = (e: EstruturaPlanoAlimentar): ItemPlano[] =>
  e.dias.flatMap((d) => d.refeicoes.flatMap((r) => r.itens));

// O vínculo escolhido vale para todos os itens com o mesmo texto do nutricionista
export function trocarVinculo(nomeItem: string, alimentoId: string): void {
  const chave = normalizarNome(nomeItem);
  editar((e, trocados) => {
    for (const it of itens(e))
      if (normalizarNome(it.nome) === chave) Object.assign(it, { alimentoId, vinculo: 'seu' });
    trocados.add(chave);
  });
}

export function alterarGramas(dia: number, ref: number, item: number, gramas: number): void {
  editar((e) => {
    const it = e.dias[dia]?.refeicoes[ref]?.itens[item];
    if (it) Object.assign(it, { gramas, gramasEstimadas: false });
  });
}

export function alternarSessao(dia: number, sessao: string): void {
  editar((e) => {
    const d = e.dias[dia];
    if (!d) return;
    // uma sessão pertence a um tipo de dia só
    const tinha = d.sessoes.includes(sessao);
    for (const x of e.dias) x.sessoes = x.sessoes.filter((s) => s !== sessao);
    if (!tinha) d.sessoes.push(sessao);
  });
}

export function marcarDescanso(dia: number): void {
  editar((e) => e.dias.forEach((d, i) => (d.descanso = i === dia ? !d.descanso : false)));
}

// Itens que impedem salvar: sem alimento ou sem gramas
export function pendenciasDaRevisao(e: EstruturaPlanoAlimentar): number {
  return itens(e).filter((i) => !i.alimentoId || i.gramas == null).length;
}

// Salva o plano revisado como vigente. Confirma como alias o que o usuário trocou e o que veio da busca aproximada.
export async function salvarImportacaoDieta(): Promise<string | null> {
  const imp = importacaoDieta.value;
  if (!imp?.estrutura || !imp.resultado) return 'Nada para salvar: importe o plano de novo.';
  if (pendenciasDaRevisao(imp.estrutura)) return 'Ainda há itens sem alimento ou sem gramas.';
  const aliases = new Map<string, AliasAlimentoLocal>();
  for (const it of itens(imp.estrutura)) {
    const texto = normalizarNome(it.nome);
    if (it.alimentoId && (it.vinculo === 'aproximado' || imp.trocados.has(texto)))
      aliases.set(texto, { texto, alimentoId: it.alimentoId });
  }
  const estrutura = structuredClone(imp.estrutura);
  for (const it of itens(estrutura))
    if (it.alimentoId && (it.vinculo === 'aproximado' || aliases.has(normalizarNome(it.nome))))
      it.vinculo = 'seu';
  try {
    await salvarPlanoAlimentar(
      db,
      {
        id: novoId(),
        origem: 'nutridiet',
        dataConsulta: dataIso(imp.resultado.cabecalho.dataConsulta),
        profissional: null,
        arquivoNome: imp.arquivoNome,
        importadoEm: agoraISO(new Date()),
        estrutura,
      },
      [...aliases.values()],
    );
  } catch (e) {
    console.error(e);
    return 'Não foi possível salvar o plano alimentar. Tente de novo.';
  }
  await recarregar();
  limparImportacaoDieta();
  mostrarAviso('Plano alimentar salvo e vigente');
  return null;
}
