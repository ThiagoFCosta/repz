-- Repz v2 · sessão opcional, continuidade da semana e modo de carga (docs/v2/DECISOES.md, D63 a D66).
-- Só acrescenta: uma coluna que aceita nulo e uma função. Nada existente muda de valor.

-- D66: como a carga do exercício é lançada. null = inferido pelo nome (graviton → assistido, halter → por_halter,
-- o resto → total)
alter table public.config_exercicio
  add column modo_carga text null check (modo_carga in ('total', 'por_lado', 'por_halter', 'assistido'));

-- D65: ativar um plano (um por usuário) sem perder para o last-write-wins. O trigger sync_carimbo ignora um update
-- com atualizado_em menor que o da linha; a ativação que o app mandava com o horário da escolha perdia quando o
-- plano tinha sido editado depois (ajuste de semana) e o servidor ficava sem plano ativo. Com greatest(), vence.
-- D64: com p_continuidade, os treinos já feitos no bloco passam para o plano novo NA MESMA transação. Muda só o
-- vínculo (plano, sessão, semana, exercício prescrito, chave das notas) e só de treino concluído que ainda é do
-- plano anterior; kg, reps, RIR, horários e textos não mudam. Ou entra tudo, ou nada.
create or replace function public.ativar_plano(p_tabela text, p_id uuid, p_continuidade jsonb default null)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n integer;
  mapa jsonb;
  anterior uuid;
  t jsonb;
  ids uuid[] := '{}';
  movidos integer := 0;
begin
  if auth.uid() is null then
    raise exception 'sem usuário';
  end if;
  if p_tabela not in ('planos_treino', 'planos_alimentares') then
    raise exception 'tabela inválida: %', p_tabela;
  end if;

  execute format(
    'update public.%I set ativo = false, atualizado_em = greatest(atualizado_em, now())
     where user_id = $1 and ativo and id <> $2', p_tabela)
    using auth.uid(), p_id;
  execute format(
    'update public.%I set ativo = true, atualizado_em = greatest(atualizado_em, now())
     where user_id = $1 and id = $2 and excluido_em is null', p_tabela)
    using auth.uid(), p_id;
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'plano % não encontrado', p_id;
  end if;

  if p_continuidade is null or p_tabela <> 'planos_treino' then
    return 0;
  end if;

  mapa := coalesce(p_continuidade -> 'exercicios', '{}'::jsonb);
  anterior := (p_continuidade ->> 'planoAnteriorId')::uuid;
  for t in select * from jsonb_array_elements(coalesce(p_continuidade -> 'treinos', '[]'::jsonb)) loop
    update public.treinos tr
    set plano_id = p_id,
        sessao_id = t ->> 'sessaoId',
        sessao_nome = t ->> 'sessaoNome',
        semana_bloco = (t ->> 'semanaBloco')::integer,
        estado_ui = case
          when tr.estado_ui is null then null
          else jsonb_set(tr.estado_ui, '{semana}', coalesce(t -> 'semanaBloco', 'null'::jsonb))
        end,
        notas = (
          select coalesce(jsonb_object_agg(coalesce(mapa ->> e.key, e.key), e.value), '{}'::jsonb)
          from jsonb_each(tr.notas) e
        ),
        atualizado_em = greatest(tr.atualizado_em, now())
    where tr.id = (t ->> 'id')::uuid
      and tr.user_id = auth.uid()
      and tr.plano_id = anterior
      and tr.status = 'concluido'
      and tr.excluido_em is null;
    if found then
      ids := ids || (t ->> 'id')::uuid;
      movidos := movidos + 1;
    end if;
  end loop;

  update public.series s
  set exercicio_prescrito_id = mapa ->> s.exercicio_prescrito_id,
      atualizado_em = greatest(s.atualizado_em, now())
  where s.user_id = auth.uid()
    and s.treino_id = any (ids)
    and mapa ? s.exercicio_prescrito_id;

  return movidos;
end;
$$;
revoke all on function public.ativar_plano(text, uuid, jsonb) from public, anon;
grant execute on function public.ativar_plano(text, uuid, jsonb) to authenticated;
