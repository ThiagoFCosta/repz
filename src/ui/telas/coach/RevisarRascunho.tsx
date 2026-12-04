// "Plano novo para revisar" (ARCHITECTURE 11.3): o app lê o rascunho preparado pelo Claude (online), mostra a mesma
// prévia e os detalhes, e no "Confirmar" reserva o rascunho e grava pelo caminho normal (Dexie + sincronização), com
// as linhas montadas pela mesma função do domínio. Um "sim" no chat e um "Confirmar" aqui não gravam duas vezes.

import { useEffect, useState } from 'react';
import { Badge, Button, Card } from '@ds';
import { abrirRascunho, confirmarNoApp, descartarNoApp, type Revisao } from '../../../app/agente';
import { mostrarAviso } from '../../../app/estado';
import { navegar } from '../../../app/roteador';
import type { Rascunho } from '../../../dominio/agente/rascunhos';
import { dataBR } from '../../../dominio/datas';
import { totaisDoDia } from '../../../dominio/dieta/plano';
import { formatarDecimal } from '../../../dominio/numeros';
import { Cabecalho, Cartao } from '../../componentes/basicos';

const faixa = (f: { min: number; max: number }) => (f.min === f.max ? `${f.min}` : `${f.min}-${f.max}`);

function Detalhes({ r }: { r: Rascunho }) {
  const c = r.conteudo;
  if (c.tipo === 'plano_treino')
    return (
      <>
        {c.plano.sessoes.map((s) => (
          <Card
            key={s.id}
            title={s.nome}
            subtitle={`${s.itens.length} exercícios${s.opcional ? ' · opcional, fora da rotação' : ''}`}
          >
            <ul className="lista-ex">
              {s.itens.map((e) => (
                <li key={e.id}>
                  {e.nome}{' '}
                  <span className="muted pequeno numero">
                    {e.series} × {faixa(e.reps)}
                    {e.porTempo ? ' s' : ''}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </>
    );
  if (c.tipo === 'plano_alimentar')
    return (
      <>
        {c.plano.estrutura.dias.map((d) => {
          const t = totaisDoDia(d);
          return (
            <Card
              key={d.id}
              title={d.nome}
              subtitle={`${t.kcal.toLocaleString('pt-BR')} kcal · P ${t.p} g · C ${t.c} g · G ${t.g} g`}
            >
              <ul className="lista-ex">
                {d.refeicoes.map((ref) => (
                  <li key={`${ref.horario}-${ref.nome}`}>
                    <strong>
                      {ref.horario} {ref.nome}
                    </strong>
                    <span className="muted pequeno">
                      {' '}
                      ·{' '}
                      {ref.itens
                        .map((i) =>
                          i.gramas != null
                            ? `${i.nome} ${formatarDecimal(i.gramas)} g${i.gramasEstimadas ? ' (estimado)' : ''}`
                            : i.nome,
                        )
                        .join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </>
    );
  return null;
}

const DESTINO: Record<Rascunho['tipo'], { caminho: string; ok: string }> = {
  plano_treino: { caminho: 'plano', ok: 'Plano salvo e ativo' },
  plano_alimentar: { caminho: 'dieta', ok: 'Plano alimentar salvo' },
  registro: { caminho: 'corpo', ok: 'Registro salvo' },
};

const TITULO: Record<Rascunho['tipo'], string> = {
  plano_treino: 'Plano de treino do Claude',
  plano_alimentar: 'Plano alimentar do Claude',
  registro: 'Registro do Claude',
};

export function RevisarRascunho({ id }: { id: string }) {
  const [rev, setRev] = useState<Revisao>({ fase: 'carregando' });
  const [ocupado, setOcupado] = useState<'confirmar' | 'descartar' | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void abrirRascunho(id).then((r) => vivo && setRev(r));
    return () => {
      vivo = false;
    };
  }, [id]);

  if (rev.fase === 'carregando')
    return (
      <section>
        <Cabecalho titulo="Revisar" voltar="/coach" />
        <p className="muted">Abrindo o rascunho…</p>
      </section>
    );
  if (rev.fase === 'erro')
    return (
      <section>
        <Cabecalho titulo="Revisar" voltar="/coach" />
        <Cartao className="cartao-aviso">
          <p role="alert">{rev.mensagem}</p>
        </Cartao>
      </section>
    );

  const r = rev.rascunho;
  const pendente = rev.estado === 'pendente';
  const confirmar = async () => {
    setOcupado('confirmar');
    setErro(null);
    const e = await confirmarNoApp(id, r);
    setOcupado(null);
    if (e) return setErro(e);
    mostrarAviso(DESTINO[r.tipo].ok);
    navegar(DESTINO[r.tipo].caminho);
  };
  const descartar = async () => {
    setOcupado('descartar');
    const e = await descartarNoApp(id);
    setOcupado(null);
    if (e) return setErro(e);
    mostrarAviso('Rascunho descartado. Nada foi gravado.');
    navegar('coach');
  };

  return (
    <section className="pilha">
      <Cabecalho titulo={TITULO[r.tipo]} voltar="/coach" />
      <Card
        title="Prévia"
        actions={
          !pendente && (
            <Badge tone={rev.estado === 'confirmado' ? 'success' : 'neutral'} size="sm">
              {rev.estado}
            </Badge>
          )
        }
      >
        <p className="coach-texto">{r.previa}</p>
        {r.tipo === 'plano_treino' && r.conteudo.tipo === 'plano_treino' && r.conteudo.plano.inicioBloco && (
          <p className="muted pequeno">Início do bloco: {dataBR(r.conteudo.plano.inicioBloco)}</p>
        )}
        {r.avisos.length > 0 && (
          <ul className="lista-erros pequeno" aria-label="Avisos do rascunho">
            {r.avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
        {pendente ? (
          <p className="muted pequeno">
            Vale até{' '}
            {new Date(rev.expiraEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.
            Confirmar aqui ou dizer "sim" no Claude grava uma vez só.
          </p>
        ) : (
          <p className="pequeno" role="status">
            {rev.estado === 'confirmado'
              ? 'Este rascunho já foi confirmado: nada a fazer.'
              : rev.estado === 'descartado'
                ? 'Este rascunho foi descartado.'
                : 'Este rascunho venceu (vale 30 minutos). Peça ao Claude para preparar de novo.'}
          </p>
        )}
      </Card>
      <Detalhes r={r} />
      {erro && (
        <p className="login-erro" role="alert">
          {erro}
        </p>
      )}
      {pendente && (
        <div className="pilha">
          <Button
            variant="primary"
            block
            loading={ocupado === 'confirmar'}
            disabled={ocupado !== null}
            onClick={() => void confirmar()}
          >
            Confirmar
          </Button>
          <Button
            variant="secondary"
            block
            loading={ocupado === 'descartar'}
            disabled={ocupado !== null}
            onClick={() => void descartar()}
          >
            Descartar
          </Button>
        </div>
      )}
    </section>
  );
}
