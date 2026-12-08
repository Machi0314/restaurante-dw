-- Clientes autenticados: ejecutar una vez sobre supabase/schema.sql.
begin;

-- Los registros nuevos siempre son clientes. El rol nunca se acepta desde metadata.
alter table public.roles drop constraint if exists roles_name_check;
alter table public.roles
  add constraint roles_name_check check (name in ('admin', 'cashier', 'waiter', 'cook', 'customer'));
insert into public.roles(name) values ('customer') on conflict (name) do nothing;

alter table public.profiles alter column role_id drop default;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_role smallint;
  v_full_name text;
begin
  select id into v_customer_role from public.roles where name = 'customer';
  if v_customer_role is null then
    raise exception 'No existe el rol customer';
  end if;
  v_full_name := nullif(btrim(coalesce(new.raw_user_meta_data->>'full_name', '')), '');
  if v_full_name is null then
    v_full_name := split_part(coalesce(new.email, 'cliente'), '@', 1);
  end if;
  insert into public.profiles(id, full_name, role_id)
    values (new.id, v_full_name, v_customer_role);
  return new;
end;
$$;

drop policy if exists "profiles insert self" on public.profiles;
revoke insert on public.profiles from public, authenticated, anon;
grant select, update on public.profiles to authenticated;

drop policy if exists "authenticated read roles" on public.roles;
create policy "authenticated read own role and staff roles" on public.roles for select to authenticated
  using (
    public.has_role(array['admin', 'cashier', 'waiter', 'cook'])
    or id = (select p.role_id from public.profiles p where p.id = auth.uid())
  );

-- Reemplaza la lectura amplia basada en cualquier rol activo por roles de personal.
drop policy if exists "categories read staff" on public.categories;
create policy "categories read staff" on public.categories for select to authenticated
  using (public.has_role(array['admin', 'cashier', 'waiter', 'cook']));
drop policy if exists "products read staff" on public.products;
create policy "products read staff" on public.products for select to authenticated
  using (public.has_role(array['admin', 'cashier', 'waiter', 'cook']));
drop policy if exists "tables read staff" on public.tables;
create policy "tables read staff" on public.tables for select to authenticated
  using (public.has_role(array['admin', 'cashier', 'waiter', 'cook']));

drop policy if exists "categories read customers" on public.categories;
create policy "categories read customers" on public.categories for select to authenticated
  using (public.has_role(array['customer']));
drop policy if exists "products read customers" on public.products;
create policy "products read customers" on public.products for select to authenticated
  using (public.has_role(array['customer']) and is_active);

drop policy if exists "orders customer own read" on public.orders;
create policy "orders customer own read" on public.orders for select to authenticated
  using (public.has_role(array['customer']) and created_by = auth.uid());
drop policy if exists "order items customer own read" on public.order_items;
create policy "order items customer own read" on public.order_items for select to authenticated
  using (public.has_role(array['customer']) and exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and o.created_by = auth.uid()
  ));

-- Retira la API anónima anterior, si se había aplicado la migración previa.
drop function if exists public.create_customer_order(integer, text, text, jsonb);
drop function if exists public.get_order_status(uuid);
drop policy if exists "cliente anon categories with available products" on public.categories;
drop policy if exists "cliente anon categories active product limit" on public.categories;
drop policy if exists "cliente anon active products only" on public.products;
drop policy if exists "cliente anon products active limit" on public.products;

revoke all on table public.categories, public.products, public.tables, public.customers,
  public.orders, public.order_items, public.payments, public.ingredients, public.recipes,
  public.inventory_movements, public.cash_registers, public.cash_movements,
  public.profiles, public.roles from public, anon;

alter table public.orders add column if not exists origin text not null default 'personal';
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_origin_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_origin_check check (origin in ('personal', 'cliente'));
  end if;
end $$;

-- Núcleo compartido, no ejecutable por roles de API: mantiene precios e inventario en el servidor.
create or replace function public.create_order_internal(
  p_table_id uuid,
  p_customer_id uuid,
  p_created_by uuid,
  p_notes text,
  p_items jsonb,
  p_origin text
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_order uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_subtotal numeric := 0;
  v_ingredient record;
  v_notes text;
begin
  if coalesce(jsonb_typeof(p_items), '') <> 'array' then
    raise exception 'La lista de productos no es válida';
  end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'El pedido requiere al menos un producto'; end if;
  if p_table_id is not null then
    perform 1 from public.tables where id = p_table_id and status in ('available', 'occupied') for update;
    if not found then raise exception 'La mesa no está disponible'; end if;
  end if;

  insert into public.orders(table_id, customer_id, created_by, notes, origin)
    values (p_table_id, p_customer_id, p_created_by, nullif(btrim(p_notes), ''), p_origin)
    returning id into v_order;

  for v_item in select value from jsonb_array_elements(p_items) as entries(value) loop
    if jsonb_typeof(v_item) <> 'object'
       or nullif(v_item->>'product_id', '') is null
       or nullif(v_item->>'quantity', '') is null
       or (v_item ? 'notes' and jsonb_typeof(v_item->'notes') not in ('string', 'null')) then
      raise exception 'Hay una línea de pedido inválida';
    end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or (p_origin = 'cliente' and v_qty > 20) then
      raise exception 'La cantidad de un pedido de cliente debe estar entre 1 y 20';
    end if;
    v_notes := nullif(btrim(coalesce(v_item->>'notes', '')), '');
    if p_origin = 'cliente' and length(coalesce(v_notes, '')) > 200 then
      raise exception 'La nota de un producto no puede superar 200 caracteres';
    end if;

    select * into v_product from public.products
      where id = (v_item->>'product_id')::uuid and is_active for share;
    if not found then raise exception 'Producto inexistente o inactivo'; end if;

    insert into public.order_items(order_id, product_id, product_name, quantity, unit_price, notes)
      values (v_order, v_product.id, v_product.name, v_qty, v_product.price, v_notes);
    v_subtotal := v_subtotal + round(v_qty * v_product.price, 2);

    -- La receta se multiplica por las unidades pedidas, no por el stock disponible.
    for v_ingredient in
      select r.ingredient_id, r.quantity * v_qty as needed
      from public.recipes r where r.product_id = v_product.id
    loop
      update public.ingredients
        set quantity = quantity - v_ingredient.needed
        where id = v_ingredient.ingredient_id and quantity >= v_ingredient.needed;
      if not found then
        raise exception 'Inventario insuficiente para el producto %', v_product.name;
      end if;
      insert into public.inventory_movements(ingredient_id, movement_type, quantity, note, order_id, created_by)
        values (v_ingredient.ingredient_id, 'sale', v_ingredient.needed,
          'Consumo por pedido', v_order, p_created_by);
    end loop;
  end loop;

  update public.orders set subtotal = v_subtotal, total = v_subtotal where id = v_order;
  if p_table_id is not null then
    update public.tables set status = 'occupied' where id = p_table_id;
  end if;
  return v_order;
end;
$$;

-- API de creación que conserva la validación de roles para el personal.
create or replace function public.create_order(p_table_id uuid, p_customer_id uuid, p_notes text, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(array['admin', 'cashier', 'waiter']) then
    raise exception 'No autorizado para crear pedidos';
  end if;
  return public.create_order_internal(p_table_id, p_customer_id, auth.uid(), p_notes, p_items, 'personal');
end;
$$;

create or replace function public.validate_customer_table(p_table_number integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(array['customer']) then raise exception 'No autorizado'; end if;
  return exists (
    select 1 from public.tables
    where table_number = p_table_number and status in ('available', 'occupied')
  );
end;
$$;

create or replace function public.create_customer_order(
  p_table_number integer,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_table public.tables%rowtype;
  v_customer_id uuid;
  v_email text;
  v_order_id uuid;
begin
  if not public.has_role(array['customer']) or not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.is_active
  ) then
    raise exception 'Solo una cuenta de cliente activa puede crear pedidos';
  end if;
  select * into v_profile from public.profiles where id = auth.uid() for update;
  if length(btrim(coalesce(v_profile.full_name, ''))) = 0 or length(btrim(v_profile.full_name)) > 100 then
    raise exception 'Completa tu nombre en tu perfil antes de pedir';
  end if;
  if length(coalesce(p_notes, '')) > 500 then
    raise exception 'Las observaciones no pueden superar 500 caracteres';
  end if;
  if coalesce(jsonb_typeof(p_items), '') <> 'array' then
    raise exception 'La lista de productos no es válida';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'El pedido debe tener entre 1 y 30 líneas';
  end if;
  if p_table_number is null or p_table_number < 1 then raise exception 'Número de mesa inválido'; end if;

  -- Bloquear el perfil serializa los pedidos concurrentes del mismo cliente.
  if (select count(*) from public.orders
      where created_by = auth.uid() and status in ('pending', 'preparing')) >= 3 then
    raise exception 'Ya tienes tres pedidos pendientes o en preparación';
  end if;

  select * into v_table from public.tables
    where table_number = p_table_number and status in ('available', 'occupied')
    for update;
  if not found then raise exception 'La mesa no existe o no está disponible'; end if;

  v_email := lower(auth.jwt()->>'email');
  insert into public.customers(first_name, email)
    values (btrim(v_profile.full_name), v_email)
    on conflict (email) do update
      set first_name = excluded.first_name, updated_at = now()
    returning id into v_customer_id;

  v_order_id := public.create_order_internal(
    v_table.id, v_customer_id, auth.uid(), p_notes, p_items, 'cliente'
  );
  return v_order_id;
end;
$$;

create or replace function public.cancel_my_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_movement record;
begin
  if not public.has_role(array['customer']) or not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.is_active
  ) then raise exception 'No autorizado'; end if;

  select * into v_order from public.orders
    where id = p_order_id and created_by = auth.uid() for update;
  if not found then raise exception 'Pedido no encontrado'; end if;
  if v_order.status <> 'pending' then
    raise exception 'Solo puedes cancelar pedidos que siguen pendientes';
  end if;

  update public.orders set status = 'cancelled' where id = v_order.id;
  for v_movement in
    select ingredient_id, sum(quantity) as quantity
    from public.inventory_movements
    where order_id = v_order.id and movement_type = 'sale'
    group by ingredient_id
  loop
    update public.ingredients set quantity = quantity + v_movement.quantity
      where id = v_movement.ingredient_id;
    insert into public.inventory_movements(ingredient_id, movement_type, quantity, note, order_id, created_by)
      values (v_movement.ingredient_id, 'in', v_movement.quantity,
        'Reversión por cancelación del cliente', v_order.id, auth.uid());
  end loop;

  if v_order.table_id is not null then
    update public.tables set status = 'available'
      where id = v_order.table_id
        and not exists (
          select 1 from public.orders
          where table_id = v_order.table_id and id <> v_order.id
            and status not in ('delivered', 'cancelled')
        );
  end if;
end;
$$;

-- Mantiene los RPCs del personal autenticados y reserva los nuevos RPCs para clientes.
revoke execute on function public.create_order(uuid, uuid, text, jsonb) from public, anon;
revoke execute on function public.process_payment(uuid, numeric, text) from public, anon;
revoke execute on function public.open_cash_register(numeric) from public, anon;
revoke execute on function public.close_cash_register(uuid, numeric) from public, anon;
revoke execute on function public.record_inventory_movement(uuid, text, numeric, text) from public, anon;
revoke execute on function public.set_order_status(uuid, text) from public, anon;
revoke execute on function public.current_role() from public, anon;
revoke execute on function public.has_role(text[]) from public, anon;
revoke execute on function public.create_order_internal(uuid, uuid, uuid, text, jsonb, text) from public, anon, authenticated;
revoke execute on function public.validate_customer_table(integer) from public, anon, authenticated;
revoke execute on function public.create_customer_order(integer, text, jsonb) from public, anon, authenticated;
revoke execute on function public.cancel_my_order(uuid) from public, anon, authenticated;

grant execute on function public.create_order(uuid, uuid, text, jsonb) to authenticated;
grant execute on function public.process_payment(uuid, numeric, text) to authenticated;
grant execute on function public.open_cash_register(numeric) to authenticated;
grant execute on function public.close_cash_register(uuid, numeric) to authenticated;
grant execute on function public.record_inventory_movement(uuid, text, numeric, text) to authenticated;
grant execute on function public.set_order_status(uuid, text) to authenticated;
grant execute on function public.current_role() to authenticated;
grant execute on function public.has_role(text[]) to authenticated;
grant execute on function public.validate_customer_table(integer) to authenticated;
grant execute on function public.create_customer_order(integer, text, jsonb) to authenticated;
grant execute on function public.cancel_my_order(uuid) to authenticated;

-- Pedidos del cliente solo serán visibles para el propio JWT por sus políticas RLS.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
     ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;

commit;
