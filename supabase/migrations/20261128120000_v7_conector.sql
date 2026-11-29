-- Repz v2 · marco V7 (conector): a reserva do rascunho não pode perder para o last-write-wins (docs/v2/DECISOES.md, D60).
-- O trigger sync_carimbo ignora um update com atualizado_em menor que o da linha. Se o rascunho foi gravado com o
-- relógio de um aparelho adiantado, `atualizado_em = now()` ficava "mais velho", a linha não mudava e o RETURNING
-- ainda devolvia o id: a RPC dizia "reservado" sem reservar, e um "sim" repetido gravaria duas vezes.
-- Com greatest(), a reserva sempre vence e o RETURNING só devolve o que de fato mudou.
create or replace function public.reservar_rascunho(p_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  with r as (
    update public.rascunhos
    set confirmado_em = now(), atualizado_em = greatest(atualizado_em, now())
    where id = p_id and user_id = auth.uid() and confirmado_em is null and descartado_em is null and expira_em > now()
    returning id
  )
  select exists (select 1 from r);
$$;
revoke all on function public.reservar_rascunho(uuid) from public, anon;
grant execute on function public.reservar_rascunho(uuid) to authenticated;
