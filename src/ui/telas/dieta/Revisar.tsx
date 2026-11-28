// Revisão do plano alimentar (BRIEFING-v2 10.2 e 10.4; decisões 16.5 e 16.6): cada item com o alimento vinculado
// (conferido, parecido ou sem vínculo, com troca), peso estimado editável, tipo de dia ↔ sessões do treino e notas.

import { useId, useState } from 'react';
import { Badge, Button, Card } from '@ds';
import { planoAtivo } from '../../../app/estado';
import {
  alterarGramas,
  alternarSessao,
  importacaoDieta,
  marcarDescanso,
  pendenciasDaRevisao,
  salvarImportacaoDieta,
  trocarVinculo,
} from '../../../app/importacao-dieta';
import { navegar } from '../../../app/roteador';
import { buscarAlimentos, type Alimento } from '../../../dominio/dieta/alimentos';
import { totaisDoDia, type ItemPlano } from '../../../dominio/dieta/plano';
import { dataBR } from '../../../dominio/datas';
import { formatarDecimal, lerDecimal } from '../../../dominio/numeros';
import { Cabecalho } from '../../componentes/basicos';
import { Folha } from '../../componentes/Folha';
import { alimentoDoItem, g0, kcal } from './formatos';

function SeloVinculo({ it }: { it: ItemPlano }) {
  if (!it.alimentoId)
    return (
      <Badge tone="danger" size="sm">
        sem vínculo
      </Badge>
    );
  if (it.vinculo === 'aproximado')
    return (
      <Badge tone="warning" size="sm">
        parecido: confira
      </Badge>
    );
  if (it.vinculo === 'seu')
    return (
      <Badge tone="brand" size="sm">
        seu vínculo
      </Badge>
    );
  return (
    <Badge tone="neutral" size="sm">
      conferido
    </Badge>
  );
}

function FolhaBusca({ item, aoFechar }: { item: ItemPlano; aoFechar: () => void }) {
  const [texto, setTexto] = useState(item.nome.split(/[,(-]/)[0]!.trim());
  const achados = buscarAlimentos(texto);
  const escolher = (a: Alimento) => {
    trocarVinculo(item.nome, a.id);
    aoFechar();
  };
  return (
    <Folha titulo="Trocar alimento" aoFechar={aoFechar}>
      <p className="muted pequeno">
        “{item.nome}” · vale para todos os itens com esse nome e para as próximas importações.
      </p>
      <label className="rotulo" htmlFor="busca-alimento">
        Buscar na TACO
      </label>
      <input
        id="busca-alimento"
        className="campo"
        type="search"
        autoComplete="off"
        value={texto}
        onChange={(e) => setTexto(e.currentTarget.value)}
      />
      <ul className="dieta-busca" aria-label="Alimentos encontrados">
        {achados.map((a) => (
          <li key={a.id}>
            <button type="button" className="dieta-item" onClick={() => escolher(a)}>
              <span>
                {a.nome}
                {a.fonte === 'rotulo' && (
                  <span className="muted pequeno"> · rótulo genérico, confira o seu</span>
                )}
              </span>
              <span className="muted pequeno numero">
                {a.kcal != null ? `${Math.round(a.kcal)} kcal/100 g` : ''}
              </span>
            </button>
          </li>
        ))}
        {!achados.length && <li className="muted pequeno">Nada encontrado. Tente outra palavra.</li>}
      </ul>
    </Folha>
  );
}

function CampoGramas({ it, onSalvar }: { it: ItemPlano; onSalvar: (g: number) => void }) {
  const [txt, setTxt] = useState(it.gramas != null ? String(it.gramas) : '');
  const id = useId();
  return (
    <span className="dieta-gramas">
      <label className="pequeno" htmlFor={id}>
        {it.gramasEstimadas ? 'Peso estimado (g)' : 'Gramas'}
      </label>
      <input
        id={id}
        className="campo numero"
        inputMode="decimal"
        value={txt}
        aria-invalid={it.gramas == null || undefined}
        onChange={(e) => setTxt(e.currentTarget.value)}
        onBlur={() => {
          const v = lerDecimal(txt);
          if (v != null && v > 0 && v <= 2000) onSalvar(Math.round(v));
        }}
      />
    </span>
  );
}

export function RevisarDieta() {
  const imp = importacaoDieta.value;
  const [busca, setBusca] = useState<ItemPlano | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const e = imp?.estrutura;
  if (!imp || !e)
    return (
      <section className="dieta">
        <Cabecalho titulo="Revisar plano alimentar" voltar="dieta" />
        <p>Nada para revisar. Importe o PDF do NutriDiet primeiro.</p>
        <Button size="lg" onClick={() => navegar('dieta/importar')}>
          Importar plano alimentar
        </Button>
      </section>
    );
  const sessoes = planoAtivo.value?.sessoes.map((s) => s.nome) ?? [];
  const pend = pendenciasDaRevisao(e);
  const cab = imp.resultado?.cabecalho;
  const salvar = async () => {
    setSalvando(true);
    const msg = await salvarImportacaoDieta();
    setSalvando(false);
    if (msg) setErro(msg);
    else navegar('dieta');
  };

  return (
    <section className="dieta">
      <Cabecalho titulo="Revisar plano alimentar" voltar="dieta/importar" />
      <Card>
        <p className="arquivo-nome">{imp.arquivoNome}</p>
        <p className="muted pequeno">
          {[
            cab?.dataConsulta && `Consulta de ${dataBR(cab.dataConsulta.split('/').reverse().join('-'))}`,
            cab?.pesoKg && `${formatarDecimal(cab.pesoKg)} kg`,
            cab?.alturaCm && `${cab.alturaCm} cm`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="pequeno">
          Confira os alimentos marcados como <strong>parecido</strong> ou <strong>sem vínculo</strong>: as
          calorias e as substituições saem deles.
        </p>
      </Card>

      {e.dias.map((d, di) => {
        const t = totaisDoDia(d);
        return (
          <Card
            key={d.id}
            title={d.nome}
            subtitle={`${kcal(t.kcal)} · P ${g0(t.p)} · C ${g0(t.c)} · G ${g0(t.g)}`}
          >
            {e.dias.length > 1 && (
              <div className="dieta-vinculo-dia">
                <p className="rotulo">Vale para</p>
                {sessoes.length ? (
                  <div className="chips" role="group" aria-label={`Sessões de ${d.nome}`}>
                    {sessoes.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="chip"
                        aria-pressed={d.sessoes.includes(s)}
                        onClick={() => alternarSessao(di, s)}
                      >
                        {s}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="chip"
                      aria-pressed={d.descanso}
                      onClick={() => marcarDescanso(di)}
                    >
                      Dia sem treino
                    </button>
                  </div>
                ) : (
                  <p className="muted pequeno">Sem plano de treino: escolha o tipo de dia na tela Dieta.</p>
                )}
              </div>
            )}
            {d.notas.length > 0 && (
              <details className="dieta-notas-revisao">
                <summary className="pequeno">
                  {d.notas.length} {d.notas.length === 1 ? 'nota' : 'notas'} do nutricionista
                </summary>
                <ul>
                  {d.notas.map((n, i) => (
                    <li key={i} className="pequeno">
                      {n}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {d.refeicoes.map((r, ri) => (
              <div key={ri} className="dieta-revisao-refeicao">
                <h3>
                  <span className="numero">{r.horario}</span> {r.nome}
                </h3>
                <ul>
                  {r.itens.map((it, ii) => {
                    const a = alimentoDoItem(it);
                    return (
                      <li key={ii} className="dieta-revisao-item">
                        <div>
                          <strong>{it.nome}</strong> <span className="muted pequeno">{it.textoOriginal}</span>
                          <br />
                          <span className="pequeno">→ {a?.nome ?? 'escolha o alimento'}</span>{' '}
                          <SeloVinculo it={it} />
                        </div>
                        <div className="dieta-revisao-acoes">
                          {(it.gramasEstimadas || it.gramas == null) && (
                            <CampoGramas it={it} onSalvar={(g) => alterarGramas(di, ri, ii, g)} />
                          )}
                          <Button size="lg" variant="secondary" onClick={() => setBusca(it)}>
                            Trocar
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </Card>
        );
      })}

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <div className="rodape-acao">
        {pend > 0 && (
          <p className="muted pequeno" role="status">
            Falta{pend > 1 ? 'm' : ''} {pend} {pend > 1 ? 'itens' : 'item'} sem alimento ou sem gramas.
          </p>
        )}
        <Button size="lg" block disabled={pend > 0 || salvando} onClick={() => void salvar()}>
          Salvar plano alimentar
        </Button>
      </div>

      {busca && <FolhaBusca item={busca} aoFechar={() => setBusca(null)} />}
    </section>
  );
}
