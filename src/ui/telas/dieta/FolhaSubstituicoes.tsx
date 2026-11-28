// Substituições de um item (BRIEFING-v2 10.3): calculadas na hora pela TACO (D40), sem o que o usuário não come;
// as do nutricionista aparecem primeiro, marcadas. Aviso fixo de que não substituem o nutricionista.

import { Badge } from '@ds';
import { preferencias } from '../../../app/estado';
import { alimentoPorId, type Alimento } from '../../../dominio/dieta/alimentos';
import type { ItemPlano } from '../../../dominio/dieta/plano';
import { AVISO_SUBSTITUICOES, substituir } from '../../../dominio/dieta/substituicoes';
import { formatarDecimal } from '../../../dominio/numeros';
import { Folha } from '../../componentes/Folha';
import { quantidadeDoItem } from './formatos';

const macros = (x: { p: number; c: number; g: number }) =>
  `P ${formatarDecimal(x.p)} · C ${formatarDecimal(x.c)} · G ${formatarDecimal(x.g)}`;

export function FolhaSubstituicoes({ item, aoFechar }: { item: ItemPlano; aoFechar: () => void }) {
  const a = item.alimentoId ? alimentoPorId(item.alimentoId) : null;
  const doNutri = (item.doNutricionista ?? [])
    .map((x) => ({ alimento: alimentoPorId(x.alimentoId), gramas: x.gramas }))
    .filter((x): x is { alimento: Alimento; gramas: number } => x.alimento != null);
  const r =
    a && item.gramas != null
      ? substituir(a, item.gramas, { naoCome: preferencias.value.naoCome ?? [], doNutricionista: doNutri })
      : null;
  return (
    <Folha titulo={item.nome} aoFechar={aoFechar}>
      <p className="muted pequeno">{quantidadeDoItem(item)}</p>
      {!r ? (
        <p>Este item está sem alimento ou sem gramas: as substituições aparecem depois de revisar o plano.</p>
      ) : (
        <>
          <p className="dieta-original">
            <strong>{a!.nome}</strong>
            <br />
            <span className="muted pequeno numero">
              {item.gramas} g · {r.original.kcal} kcal · {macros(r.original)}
            </span>
          </p>
          <p className="pequeno">
            Grupo: <strong>{r.grupo}</strong>
            {r.referencia && ` · troca pela mesma quantidade de ${NOME_MACRO[r.referencia]}`}
          </p>
          {r.opcoes.length ? (
            <ul className="dieta-opcoes" aria-label="Substituições">
              {r.opcoes.map((o) => (
                <li key={o.alimento.id + o.gramas}>
                  <div>
                    <strong>{o.alimento.nome}</strong>{' '}
                    {o.doNutricionista && (
                      <Badge tone="brand" size="sm">
                        do nutricionista
                      </Badge>
                    )}
                    <br />
                    <span className="muted pequeno numero">{macros(o)}</span>
                  </div>
                  <div className="dieta-opcao-num numero">
                    <strong>{o.gramas} g</strong>
                    <span className="muted pequeno">
                      {o.kcal} kcal ({o.difKcal > 0 ? '+' : ''}
                      {o.difKcal}%)
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Sem troca automática para este alimento.</p>
          )}
        </>
      )}
      <p className="muted pequeno dieta-aviso">{AVISO_SUBSTITUICOES}</p>
    </Folha>
  );
}

const NOME_MACRO = { p: 'proteína', c: 'carboidrato', kcal: 'calorias' } as const;
