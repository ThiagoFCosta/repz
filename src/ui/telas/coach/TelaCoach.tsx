// Coach (BRIEFING-v2 13; mockup, tela 6). Carregada sob demanda (D45).
//   /coach                  revisão da semana, avisos, comentários do coach e execuções das rotinas; auditoria e
//                           propostas de ajuste "em breve" (V8)
//   /coach/rascunho/<id>    revisar e confirmar no app um plano preparado pelo Claude ("Plano novo para revisar")

import { Badge, Button, Card } from '@ds';
import { comentarios, execucoes, hoje, planos } from '../../../app/estado';
import { navegar, rota } from '../../../app/roteador';
import { dataBR, diasEntre } from '../../../dominio/datas';
import { NOMES_ROTINAS, type Rotina } from '../../../dominio/agente/textos';
import type { ComentarioLocal, ExecucaoLocal } from '../../../dados/tipos';
import { ListaAvisos } from '../../componentes/Avisos';
import { Cabecalho } from '../../componentes/basicos';
import { RevisarRascunho } from './RevisarRascunho';

const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

function RevisaoSemanal() {
  const semanais = comentarios.value
    .filter((c) => c.alvo === 'semana')
    .sort((a, b) => b.alvoId.localeCompare(a.alvoId));
  const atual = semanais[0];
  return (
    <Card title="Revisão da semana" subtitle={atual ? `Semana de ${dataBR(atual.alvoId)}` : undefined}>
      {atual ? (
        <>
          <p className="coach-texto">{atual.texto}</p>
          <p className="muted pequeno">
            Gravada em {quando(atual.criadoEm)}
            {atual.versao > 1 ? ` · versão ${atual.versao}` : ''}
          </p>
        </>
      ) : (
        <p className="muted">
          A revisão semanal chega aqui quando a rotina do Claude rodar (domingo à noite). Veja como criar a
          rotina em Perfil → Agente do Claude.
        </p>
      )}
    </Card>
  );
}

function rotuloComentario(c: ComentarioLocal): string {
  if (c.alvo === 'bloco') return `Bloco · ${planos.value.find((p) => p.id === c.alvoId)?.nome ?? 'plano'}`;
  return `Treino · ${quando(c.criadoEm)}`;
}

function Comentarios() {
  const lista = comentarios.value.filter((c) => c.alvo !== 'semana').slice(0, 10);
  return (
    <Card title="Comentários do coach">
      {lista.length ? (
        <ul className="aviso-lista" aria-label="Comentários do coach">
          {lista.map((c) => (
            <li key={c.id} className="aviso-item">
              <p className="muted pequeno">{rotuloComentario(c)}</p>
              <p className="coach-texto">{c.texto}</p>
              {c.alvo === 'treino' && (
                <div className="aviso-acoes">
                  <Button
                    size="lg"
                    variant="secondary"
                    onClick={() => navegar(`historico/treino/${c.alvoId}`)}
                  >
                    Ver treino
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted pequeno">
          Sem comentários ainda. Depois de um treino, o Claude pode comentar (chega com internet).
        </p>
      )}
    </Card>
  );
}

function Rotinas() {
  const ultima = new Map<string, ExecucaoLocal>();
  for (const e of execucoes.value) if (!ultima.has(e.rotina)) ultima.set(e.rotina, e);
  const revisao = ultima.get('revisao_semanal');
  const parada = revisao && diasEntre(revisao.executadaEm.slice(0, 10), hoje.value) > 8;
  return (
    <Card title="Rotinas do Claude" subtitle="Última execução de cada rotina agendada">
      {ultima.size ? (
        <ul className="aviso-lista" aria-label="Execuções das rotinas">
          {[...ultima.values()].map((e) => (
            <li key={e.id} className="aviso-item">
              <p className="aviso-texto">
                <strong>{NOMES_ROTINAS[e.rotina as Rotina] ?? e.rotina}</strong> · {quando(e.executadaEm)}
              </p>
              {e.resumo && <p className="muted pequeno">{e.resumo}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted pequeno">Nenhuma rotina rodou ainda.</p>
      )}
      {parada && (
        <p className="pequeno coach-alerta" role="status">
          A revisão semanal não roda há mais de 8 dias: confira a tarefa agendada no Claude.
        </p>
      )}
    </Card>
  );
}

function EmBreveV8() {
  return (
    <Card
      title="Auditoria do motor"
      actions={
        <Badge tone="neutral" size="sm">
          em breve
        </Badge>
      }
    >
      <p className="muted pequeno">
        Métricas do motor de carga, propostas de ajuste com teste retroativo e "Aprovar" chegam no próximo
        marco (V8), depois de algumas semanas de sugestões registradas.
      </p>
    </Card>
  );
}

function VisaoCoach() {
  return (
    <section className="pilha">
      <Cabecalho titulo="Coach" />
      <RevisaoSemanal />
      <Card title="Avisos">
        <ListaAvisos limite={10} />
      </Card>
      <Comentarios />
      <Rotinas />
      <EmBreveV8 />
    </section>
  );
}

export default function TelaCoach() {
  const [sub, id] = rota.value.caminho;
  if (sub === 'rascunho' && id) return <RevisarRascunho id={id} />;
  return <VisaoCoach />;
}
