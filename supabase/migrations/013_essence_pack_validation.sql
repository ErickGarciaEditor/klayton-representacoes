-- Klayton Representações
-- Migration 013: validação de packs de dez para Essências de Narguilé

begin;

create or replace function public.submit_public_order(
  p_customer_name text,
  p_customer_phone text,
  p_establishment_name text,
  p_city text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_public_code text;
  v_phone_digits text;
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_total_essencias integer := 0;
  v_seen_product_ids uuid[] := '{}';
  v_product record;
begin
  p_customer_name := btrim(coalesce(p_customer_name, ''));
  p_establishment_name := btrim(coalesce(p_establishment_name, ''));
  p_city := btrim(coalesce(p_city, ''));
  p_notes := nullif(btrim(coalesce(p_notes, '')), '');

  v_phone_digits := regexp_replace(
    coalesce(p_customer_phone, ''),
    '[^0-9]',
    '',
    'g'
  );

  if char_length(p_customer_name) < 2
     or char_length(p_customer_name) > 120 then
    raise exception 'Informe um nome válido.';
  end if;

  if char_length(v_phone_digits) < 10
     or char_length(v_phone_digits) > 13 then
    raise exception 'Informe um telefone válido com DDD.';
  end if;

  if char_length(p_establishment_name) < 2
     or char_length(p_establishment_name) > 160 then
    raise exception 'Informe o nome do estabelecimento.';
  end if;

  if char_length(p_city) < 2
     or char_length(p_city) > 120 then
    raise exception 'Informe uma cidade válida.';
  end if;

  if p_notes is not null
     and char_length(p_notes) > 1000 then
    raise exception 'As observações devem ter no máximo 1000 caracteres.';
  end if;

  if jsonb_typeof(p_items) <> 'array' then
    raise exception 'A lista de produtos é inválida.';
  end if;

  if jsonb_array_length(p_items) < 1 then
    raise exception 'Adicione pelo menos um produto à sacola.';
  end if;

  if jsonb_array_length(p_items) > 60 then
    raise exception 'A solicitação pode ter no máximo 60 produtos diferentes.';
  end if;

  if exists (
    select 1
    from public.orders
    where customer_phone = v_phone_digits
      and created_at > now() - interval '2 minutes'
  ) then
    raise exception
      'Aguarde alguns minutos antes de enviar outra solicitação.';
  end if;

  if (
    select count(*)
    from public.orders
    where customer_phone = v_phone_digits
      and created_at > now() - interval '24 hours'
  ) >= 5 then
    raise exception
      'O limite diário de solicitações para este telefone foi atingido.';
  end if;

  insert into public.orders (
    customer_name,
    customer_phone,
    establishment_name,
    city,
    notes,
    status
  )
  values (
    p_customer_name,
    v_phone_digits,
    p_establishment_name,
    p_city,
    p_notes,
    'new'
  )
  returning id, public_code
  into v_order_id, v_public_code;

  for v_item in
    select value
    from jsonb_array_elements(p_items)
  loop
    begin
      v_product_id := (v_item ->> 'product_id')::uuid;
    exception
      when invalid_text_representation then
        raise exception 'Um dos produtos possui identificador inválido.';
    end;

    begin
      v_quantity := (v_item ->> 'quantity')::integer;
    exception
      when invalid_text_representation then
        raise exception 'Uma das quantidades é inválida.';
    end;

    if v_quantity is null
       or v_quantity < 1
       or v_quantity > 999 then
      raise exception 'A quantidade deve estar entre 1 e 999.';
    end if;

    if v_product_id = any(v_seen_product_ids) then
      raise exception 'A solicitação contém um produto repetido.';
    end if;

    v_seen_product_ids :=
      array_append(v_seen_product_ids, v_product_id);

    select
      product.id,
      product.name,
      product.sku,
      product.sale_unit,
      product.custom_sale_unit,
      product.price_mode,
      product.price_in_cents,
      product.minimum_quantity,
      category.slug as category_slug
    into v_product
    from public.products as product
    left join public.categories as category
      on category.id = product.category_id
    where product.id = v_product_id
      and product.published = true
      and product.available = true
      and product.archived_at is null;

    if not found then
      raise exception
        'Um produto da sacola não está mais disponível.';
    end if;

    if v_quantity < v_product.minimum_quantity then
      raise exception
        'A quantidade de % deve ser no mínimo %.',
        v_product.name,
        v_product.minimum_quantity;
    end if;

    if v_product.category_slug = 'essencias-de-narguile' then
      if v_quantity < 5 or mod(v_quantity, 5) <> 0 then
        raise exception
          'Essências são vendidas em múltiplos de 5 unidades.';
      end if;

      v_total_essencias := v_total_essencias + v_quantity;
    end if;

    insert into public.order_items (
      order_id,
      product_id,
      product_name,
      product_sku,
      sale_unit,
      custom_sale_unit,
      unit_price_in_cents,
      quantity
    )
    values (
      v_order_id,
      v_product.id,
      v_product.name,
      v_product.sku,
      v_product.sale_unit,
      v_product.custom_sale_unit,
      case
        when v_product.price_mode = 'visible'
          then v_product.price_in_cents
        else null
      end,
      v_quantity
    );
  end loop;

  if v_total_essencias > 0
     and mod(v_total_essencias, 10) <> 0 then
    raise exception
      'As essências são vendidas em packs de 10 unidades. Complete o pack usando quantidades de 5 por sabor.';
  end if;

  return jsonb_build_object(
    'order_id', v_order_id,
    'public_code', v_public_code
  );
end;
$$;

revoke all
on function public.submit_public_order(
  text,
  text,
  text,
  text,
  text,
  jsonb
)
from public;

grant execute
on function public.submit_public_order(
  text,
  text,
  text,
  text,
  text,
  jsonb
)
to anon, authenticated;

commit;
