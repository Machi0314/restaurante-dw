-- Menú inicial de ejemplo en S/. Ajusta nombres, descripciones y precios
-- antes de ejecutarlo si no coinciden con la carta real.
-- Es idempotente: conserva categorías y productos ya existentes con el mismo nombre.
begin;

insert into public.categories(name, description, sort_order)
values
  ('Entradas', 'Para comenzar', 1),
  ('Platos principales', 'Platos de fondo', 2),
  ('Bebidas', 'Bebidas frías', 3),
  ('Postres', 'Postres de la casa', 4)
on conflict (name) do nothing;

with menu(category_name, name, description, price) as (
  values
    ('Entradas', 'Causa limeña', 'Causa de papa amarilla con relleno de pollo.', 18.00::numeric),
    ('Entradas', 'Papas a la huancaína', 'Papas sancochadas con salsa huancaína.', 16.00::numeric),
    ('Entradas', 'Tequeños de queso', 'Tequeños dorados acompañados de salsa de palta.', 15.00::numeric),
    ('Platos principales', 'Lomo saltado', 'Lomo salteado con cebolla, tomate, papas y arroz.', 32.00::numeric),
    ('Platos principales', 'Ají de gallina', 'Pollo deshilachado en salsa de ají amarillo, con arroz y papa.', 28.00::numeric),
    ('Platos principales', 'Arroz con pollo', 'Arroz verde con presa de pollo y salsa criolla.', 25.00::numeric),
    ('Platos principales', 'Tallarines verdes con bistec', 'Tallarines con salsa verde y bistec a la plancha.', 30.00::numeric),
    ('Bebidas', 'Chicha morada', 'Vaso de chicha morada.', 8.00::numeric),
    ('Bebidas', 'Limonada', 'Limonada preparada en casa.', 7.00::numeric),
    ('Bebidas', 'Refresco de maracuyá', 'Vaso de refresco de maracuyá.', 8.00::numeric),
    ('Postres', 'Suspiro limeño', 'Porción individual de suspiro limeño.', 12.00::numeric),
    ('Postres', 'Tres leches', 'Porción individual de torta tres leches.', 12.00::numeric)
)
insert into public.products(category_id, name, description, price, is_active)
select c.id, m.name, m.description, m.price, true
from menu m
join public.categories c on c.name = m.category_name
where not exists (
  select 1 from public.products p where lower(p.name) = lower(m.name)
);

commit;
