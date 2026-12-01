-- Fuerza cantidades enteras para productos vendidos por unidad.
-- No modifica ventas anteriores; si existen cantidades fraccionarias, detiene la migración.
begin;

do $$
begin
  if exists (
    select 1 from public.order_items
    where quantity <> trunc(quantity)
  ) then
    raise exception 'Hay pedidos con cantidades fraccionarias. Revísalos antes de aplicar esta restricción.';
  end if;

  alter table public.order_items
    drop constraint if exists order_items_quantity_check;

  alter table public.order_items
    add constraint order_items_quantity_check
    check (quantity > 0 and quantity = trunc(quantity));
end $$;

commit;
