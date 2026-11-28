// Dieta → Hoje (BRIEFING-v2 10.4; mockup, tela 5): o tipo de dia sai do treino feito ou planejado hoje, com troca
// manual; donut de macros, notas no topo, refeições com horário e substituições ao tocar no item.
// Só consulta: não é diário alimentar.

import { useState } from 'react';
import { Link } from 'react-router';
import { Badge, Button, Card, DonutChart, Icon } from '@ds';
import { hoje, pesos, planoAlimentarAtivo, sessaoTreinadaHoje } from '../../../app/estado';
import { proximaSessaoTreino } from '../../../app/controlador-treino';
import { navegar } from '../../../app/roteador';
import { mediaMovel7 } from '../../../dominio/corpo/corpo';
import { dataBR } from '../../../dominio/datas';
import { formatarDecimal } from '../../../dominio/numeros';
import {
  tipoDeDiaDeHoje,
  totaisDaRefeicao,
  totaisDoDia,
  type ItemPlano,
  type RefeicaoPlano,
} from '../../../dominio/dieta/plano';
import { Cabecalho } from '../../componentes/basicos';
import { FolhaSubstituicoes } from './FolhaSubstituicoes';
import { g0, kcal, partes, quantidadeDoItem } from './formatos';

function Refeicao({
  r,
  aberta,
  alternar,
  tocar,
}: {
  r: RefeicaoPlano;
  aberta: boolean;
  alternar: () => void;
  tocar: (it: ItemPlano) => void;
}) {
  const t = totaisDaRefeicao(r);
  return (
    <li className="dieta-refeicao">
      <button type="button" className="dieta-refeicao-topo" aria-expanded={aberta} onClick={alternar}>
        <span className="dieta-horario numero">{r.horario}</span>
        <strong className="dieta-refeicao-nome">{r.nome}</strong>
        <span className="muted pequeno numero">{kcal(t.kcal)}</span>
        <Icon name={aberta ? 'chevron-up' : 'chevron-down'} size={16} />
      </button>
      {aberta && (
        <ul className="dieta-itens">
          {r.itens.map((it, i) => (
            <li key={i}>
              <button type="button" className="dieta-item" onClick={() => tocar(it)}>
                <span>{it.nome}</span>
                <span className="muted pequeno numero">{quantidadeDoItem(it)}</span>
                <span className="oculto-visual"> · ver substituições</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function HojeDieta() {
  const plano = planoAlimentarAtivo.value;
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [abertas, setAbertas] = useState<Set<number>>(new Set([0]));
  const [item, setItem] = useState<ItemPlano | null>(null);

  if (!plano)
    return (
      <section className="dieta">
        <Cabecalho titulo="Dieta" />
        <Card title="Plano alimentar">
          <p className="muted">
            Importe o PDF do NutriDiet para consultar as refeições do dia e as substituições. Tudo é lido no
            celular.
          </p>
          <Button size="lg" block onClick={() => navegar('dieta/importar')}>
            Importar plano alimentar
          </Button>
        </Card>
      </section>
    );

  const e = plano.estrutura;
  const sessao = sessaoTreinadaHoje.value ?? proximaSessaoTreino.value?.nome ?? null;
  const automatico = tipoDeDiaDeHoje(e, sessao);
  const dia = e.dias.find((d) => d.id === escolhido) ?? automatico;
  if (!dia) return null;
  const t = totaisDoDia(dia);
  const pc = partes(t);
  const peso = mediaMovel7(pesos.value, hoje.value) ?? e.cabecalho.pesoKg ?? null;
  const alternar = (i: number) =>
    setAbertas((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  return (
    <section className="dieta">
      <Cabecalho titulo="Dieta" />

      {e.dias.length > 1 && (
        <div className="chips dieta-dias" role="group" aria-label="Tipo de dia">
          {e.dias.map((d) => (
            <button
              key={d.id}
              type="button"
              className="chip"
              aria-pressed={d.id === dia.id}
              onClick={() => setEscolhido(d.id)}
            >
              {d.nome}
            </button>
          ))}
        </div>
      )}
      {e.dias.length > 1 && !escolhido && sessao && (
        <p className="muted pequeno dieta-motivo">Pelo treino de hoje: {sessao}</p>
      )}

      <Card
        title="Plano alimentar"
        actions={
          <Badge tone="tint" size="sm">
            vigente desde {dataBR(plano.importadoEm.slice(0, 10), true)}
          </Badge>
        }
      >
        <div className="dieta-resumo">
          <DonutChart
            size={132}
            thickness={18}
            label="kcal/dia"
            value={t.kcal.toLocaleString('pt-BR')}
            segments={[
              { label: 'Proteína', value: t.p * 4, color: 'var(--chart-1)' },
              { label: 'Carboidrato', value: t.c * 4, color: 'var(--chart-2)' },
              { label: 'Gordura', value: t.g * 9, color: 'var(--chart-3)' },
            ]}
          />
          <dl className="dieta-macros">
            <div>
              <dt>
                <span className="ponto" style={{ background: 'var(--chart-1)' }} /> Proteína
              </dt>
              <dd className="numero">{g0(t.p)}</dd>
              <dd className="muted pequeno">
                {peso ? `${formatarDecimal(Math.round((t.p / peso) * 10) / 10)} g/kg` : `${pc.p}%`}
              </dd>
            </div>
            <div>
              <dt>
                <span className="ponto" style={{ background: 'var(--chart-2)' }} /> Carboidrato
              </dt>
              <dd className="numero">{g0(t.c)}</dd>
              <dd className="muted pequeno">{pc.c}%</dd>
            </div>
            <div>
              <dt>
                <span className="ponto" style={{ background: 'var(--chart-3)' }} /> Gordura
              </dt>
              <dd className="numero">{g0(t.g)}</dd>
              <dd className="muted pequeno">{pc.g}%</dd>
            </div>
          </dl>
        </div>
        <p className="muted pequeno dieta-origem">
          <Icon name="file-text" size={14} /> Importado do NutriDiet
          {plano.dataConsulta ? ` · consulta de ${dataBR(plano.dataConsulta)}` : ''}
          {t.semVinculo ? ` · ${t.semVinculo} item(ns) fora da conta` : ''}
        </p>
      </Card>

      {dia.notas.length > 0 && (
        <Card title="Notas do dia" className="dieta-notas">
          <ul>
            {dia.notas.slice(0, 4).map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
          {dia.notas.length > 4 && (
            <details>
              <summary className="pequeno">Mais {dia.notas.length - 4} notas</summary>
              <ul>
                {dia.notas.slice(4).map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </details>
          )}
        </Card>
      )}

      <Card
        title="Refeições"
        actions={<span className="muted pequeno">{dia.refeicoes.length} refeições</span>}
      >
        <ul className="dieta-refeicoes">
          {dia.refeicoes.map((r, i) => (
            <Refeicao key={i} r={r} aberta={abertas.has(i)} alternar={() => alternar(i)} tocar={setItem} />
          ))}
        </ul>
        <p className="muted pequeno">Toque num alimento para ver as substituições.</p>
      </Card>

      <div className="acoes-lado">
        <Link className="link-botao" to="/dieta/planos">
          Planos e preferências
        </Link>
        <Link className="link-botao" to="/dieta/importar">
          Importar novo plano
        </Link>
      </div>

      {item && <FolhaSubstituicoes item={item} aoFechar={() => setItem(null)} />}
    </section>
  );
}
