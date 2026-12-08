-- Asocia las imágenes locales de public/menu con el menú inicial.
-- Ejecutar después de desplegar los archivos estáticos de public/menu.
begin;

update public.products set image_url = '/menu/causa-limena.png'
where lower(btrim(name)) = lower('Causa limeña');

update public.products set image_url = '/menu/papas-a-la-huancaina.png'
where lower(btrim(name)) = lower('Papas a la huancaína');

update public.products set image_url = '/menu/tequenos-de-queso.png'
where lower(btrim(name)) = lower('Tequeños de queso');

update public.products set image_url = '/menu/lomo-saltado.png'
where lower(btrim(name)) = lower('Lomo saltado');

update public.products set image_url = '/menu/aji-de-gallina.png'
where lower(btrim(name)) = lower('Ají de gallina');

update public.products set image_url = '/menu/arroz-con-pollo.png'
where lower(btrim(name)) = lower('Arroz con pollo');

update public.products set image_url = '/menu/tallarines-verdes-con-bistec.png'
where lower(btrim(name)) = lower('Tallarines verdes con bistec');

update public.products set image_url = '/menu/chicha-morada.png'
where lower(btrim(name)) = lower('Chicha morada');

update public.products set image_url = '/menu/limonada.png'
where lower(btrim(name)) = lower('Limonada');

update public.products set image_url = '/menu/refresco-de-maracuya.png'
where lower(btrim(name)) = lower('Refresco de maracuyá');

update public.products set image_url = '/menu/suspiro-limeno.png'
where lower(btrim(name)) = lower('Suspiro limeño');

update public.products set image_url = '/menu/tres-leches.png'
where lower(btrim(name)) = lower('Tres leches');

commit;
