// Trocar a sessão antes de iniciar (BRIEFING 6.3). A rotação só sugere; o dia é informativo.
// D63: a sessão opcional vem por último, marcada "opcional · fora da rotação"; a feita nesta semana ganha ✓.

import { dataBR, NOMES_DIAS } from '../../../dominio/datas';
import { naRotacao } from '../../../dominio/rotacao';
import { planoAtivo, semanaResumo } from '../../../app/estado';
import {
  duracaoDaSessao,
  proximaSessaoTreino,
  sessaoEscolhida,
  sessaoSugerida,
} from '../../../app/controlador-treino';
import { navegar } from '../../../app/roteador';
import { Cabecalho, Etiqueta } from '../../componentes/basicos';

export function TrocarSessao() {
  const plano = planoAtivo.value;
  if (!plano) return null;
  const escolher = (id: string) => {
    sessaoEscolhida.value = id === sessaoSugerida.value?.id ? null : id;
    navegar('');
  };
  const sessoes = [...plano.sessoes.filter(naRotacao), ...plano.sessoes.filter((s) => !naRotacao(s))];
  return (
    <section>
      <Cabecalho titulo="Trocar sessão" voltar="/" />
      <ul className="lista-sessoes">
        {sessoes.map((s) => {
          const feita = semanaResumo.value.feitas.get(s.id);
          return (
            <li key={s.id}>
              <button
                type="button"
                className="cartao sessao-opcao"
                aria-current={s.id === proximaSessaoTreino.value?.id ? 'true' : undefined}
                onClick={() => escolher(s.id)}
              >
                <span className="sessao-opcao-nome">
                  {s.nome}{' '}
                  {s.id === sessaoSugerida.value?.id && <Etiqueta tipo="historico">sugerida</Etiqueta>}
                  {s.opcional && <Etiqueta tipo="opcional">opcional · fora da rotação</Etiqueta>}
                  {feita && <Etiqueta tipo="feita">✓ feita em {dataBR(feita, true)}</Etiqueta>}
                </span>
                <span className="muted pequeno">
                  {s.itens.length} exercícios · ~{duracaoDaSessao(plano, s)} min
                  {s.dia != null && <> · planejado para {NOMES_DIAS[s.dia]}</>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
