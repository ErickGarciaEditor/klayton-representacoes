-- Klayton Representações
-- Migration 005: histórico de atendimento dos pedidos

begin;

create table if not exists public.order_history (
  id uuid primary key default gen_random_uuid(),

  order_id uuid not null
    references public.orders(id)
    on delete cascade,

  event_type text not null
    check (
      event_type in (
        'order_created',
        'status_changed',
        'note'
      )
    ),

  previous_status public.order_status,
  new_status public.order_status,

  message text,

  created_by uuid
    references auth.users(id)
    on delete set null,

  created_at timestamptz not null default now(),

  constraint order_history_message_length
    check (
      message is null
      or char_length(message) <= 2000
    )
);

create index if not exists
  order_history_order_created_at_idx
on public.order_history (
  order_id,
  created_at desc
);

create index if not exists
  order_history_created_by_idx
on public.order_history (
  created_by
);

alter table public.order_history
enable row level security;

revoke all
on table public.order_history
from anon;

grant select, insert
on table public.order_history
to authenticated;

drop policy if exists
  "Admins can view order history"
on public.order_history;

create policy
  "Admins can view order history"
on public.order_history
for select
to authenticated
using (
  exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

drop policy if exists
  "Admins can add order notes"
on public.order_history;

create policy
  "Admins can add order notes"
on public.order_history
for insert
to authenticated
with check (
  event_type = 'note'
  and created_by = (
    select auth.uid()
  )
  and previous_status is null
  and new_status is null
  and exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

create or replace function public.record_order_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_history (
      order_id,
      event_type,
      previous_status,
      new_status,
      message,
      created_by
    )
    values (
      new.id,
      'order_created',
      null,
      new.status,
      'Pedido criado pelo site.',
      auth.uid()
    );

    return new;
  end if;

  if tg_op = 'UPDATE'
     and old.status is distinct from new.status then
    insert into public.order_history (
      order_id,
      event_type,
      previous_status,
      new_status,
      message,
      created_by
    )
    values (
      new.id,
      'status_changed',
      old.status,
      new.status,
      null,
      auth.uid()
    );
  end if;

  return new;
end;
$$;

revoke all
on function public.record_order_history()
from public;

drop trigger if exists
  orders_record_history
on public.orders;

create trigger orders_record_history
after insert or update of status
on public.orders
for each row
execute function public.record_order_history();

-- Registra os pedidos que já existiam antes desta migration.
insert into public.order_history (
  order_id,
  event_type,
  previous_status,
  new_status,
  message,
  created_by,
  created_at
)
select
  orders.id,
  'order_created',
  null,
  orders.status,
  'Pedido registrado antes da ativação do histórico.',
  null,
  orders.created_at
from public.orders
where not exists (
  select 1
  from public.order_history
  where order_history.order_id = orders.id
    and order_history.event_type = 'order_created'
);

commit;
