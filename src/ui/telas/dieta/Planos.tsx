// Planos alimentares anteriores (um vigente por vez) e a lista "não como" das substituições (BRIEFING-v2 10.3).

import { useState } from 'react';
import { Badge, Button, Card } from '@ds';
import {
  db,
  mostrarAviso,
  planoAlimentarAtivo,
  planosAlimentares,
  preferencias,
  recarregar,
} from '../../../app/estado';
import { ativarPlanoAlimentar } from '../../../dados/repos/dieta';
import { alterarPreferencias } from '../../../dados/repos/meta';
import { dataBR } from '../../../dominio/datas';
import { totaisDoDia } from '../../../dominio/dieta/plano';
import { Cabecalho } from '../../componentes/basicos';

function NaoCome() {
  const lista = preferencias.value.naoCome ?? [];
  const [novo, setNovo] = useState('');
  const gravar = async (naoCome: string[]) => {
    await alterarPreferencias(db, { naoCome });
    await recarregar();
  };
  const incluir = () => {
    const t = novo.trim().toLowerCase();
    if (!t || lista.includes(t)) return;
    setNovo('');
    void gravar([...lista, t]);
  };
  return (
    <Card title="Não como" subtitle="Fica fora das substituições">
      {lista.length ? (
        <ul className="chips" aria-label="Alimentos que você não come">
          {lista.map((x) => (
            <li key={x}>
              <button
                type="button"
                className="chip"
                aria-label={`Tirar ${x}`}
                onClick={() => void gravar(lista.filter((y) => y !== x))}
              >
                {x} ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted pequeno">Nada na lista.</p>
      )}
      <form
        className="dieta-nao-come"
        onSubmit={(e) => {
          e.preventDefault();
          incluir();
        }}
      >
        <label className="rotulo" htmlFor="nao-come">
          Incluir alimento
        </label>
        <input
          id="nao-come"
          className="campo"
          placeholder="ex.: peixe"
          value={novo}
          onChange={(e) => setNovo(e.currentTarget.value)}
        />
        <Button size="lg" type="submit" variant="secondary" disabled={!novo.trim()}>
          Incluir
        </Button>
      </form>
    </Card>
  );
}

export function PlanosDieta() {
  const ativo = planoAlimentarAtivo.value?.id;
  const usar = async (id: string) => {
    await ativarPlanoAlimentar(db, id);
    await recarregar();
    mostrarAviso('Plano alimentar vigente trocado');
  };
  return (
    <section className="dieta">
      <Cabecalho titulo="Planos alimentares" voltar="dieta" />
      <Card title="Planos">
        {planosAlimentares.value.length ? (
          <ul className="dieta-planos">
            {planosAlimentares.value.map((p) => {
              const kcal = p.estrutura.dias.map((d) => totaisDoDia(d).kcal);
              return (
                <li key={p.id}>
                  <div>
                    <strong>{p.arquivoNome ?? 'Plano alimentar'}</strong>{' '}
                    {p.id === ativo && (
                      <Badge tone="tint" size="sm">
                        vigente
                      </Badge>
                    )}
                    <br />
                    <span className="muted pequeno">
                      Importado em {dataBR(p.importadoEm.slice(0, 10))}
                      {p.dataConsulta ? ` · consulta de ${dataBR(p.dataConsulta)}` : ''} ·{' '}
                      {kcal.length > 1 ? `${Math.min(...kcal)}-${Math.max(...kcal)}` : kcal[0]} kcal
                    </span>
                  </div>
                  {p.id !== ativo && (
                    <Button size="lg" variant="secondary" onClick={() => void usar(p.id)}>
                      Usar este
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">Nenhum plano importado.</p>
        )}
      </Card>
      <NaoCome />
    </section>
  );
}
