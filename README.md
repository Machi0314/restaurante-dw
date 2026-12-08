# Mesa — Sistema de gestión de restaurante

Aplicación React + Vite con Supabase Auth, PostgreSQL y RLS. La aplicación no carga datos de muestra automáticamente. Si necesitas poblar el menú para probarla, puedes ejecutar [menu_inicial.sql](supabase/menu_inicial.sql); sus productos y precios son ejemplos editables.

## Arquitectura

```mermaid
flowchart LR
  Staff[Administrador · Cajero · Mesero · Cocinero] --> UI[React + Vite · UI responsive]
  UI --> Auth[Supabase Auth]
  UI --> Data[Supabase JS · lecturas y CRUD]
  UI --> RPC[Funciones RPC transaccionales]
  Auth --> Profiles[profiles + roles]
  Data --> PG[(PostgreSQL + RLS)]
  RPC --> PG
  Customer[Comensal autenticado · /cliente] --> RPC
```

## Modelo entidad–relación

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : tiene
  ROLES ||--o{ PROFILES : asigna
  CATEGORIES ||--o{ PRODUCTS : clasifica
  TABLES ||--o{ ORDERS : atiende
  CUSTOMERS ||--o{ ORDERS : realiza
  PROFILES ||--o{ ORDERS : registra
  ORDERS ||--|{ ORDER_ITEMS : contiene
  PRODUCTS ||--o{ ORDER_ITEMS : vende
  ORDERS ||--o{ PAYMENTS : cobra
  CASH_REGISTERS ||--o{ PAYMENTS : recibe
  PRODUCTS ||--o{ RECIPES : compone
  INGREDIENTS ||--o{ RECIPES : requiere
  INGREDIENTS ||--o{ INVENTORY_MOVEMENTS : registra
  ORDERS ||--o{ INVENTORY_MOVEMENTS : consume
  CASH_REGISTERS ||--o{ CASH_MOVEMENTS : registra
```

El esquema SQL completo, índices, relaciones, triggers, funciones RPC y políticas RLS está en [supabase/schema.sql](supabase/schema.sql). `create_order` crea pedido y líneas, ocupa la mesa y descuenta recetas dentro de una transacción. `process_payment` rechaza cobros superiores al saldo pendiente. `record_inventory_movement` actualiza stock y deja trazabilidad.

## Estado de implementación

- Proyecto Vite, UI adaptable, autenticación y conexión configurable con Supabase.
- Dashboard con datos reales, indicadores y gráficos.
- Tablas de pedidos, mesas, menú, clientes, inventario y caja consultan Supabase.
- CRUD para productos, mesas, clientes e insumos; pedidos se crean por RPC transaccional y permiten cambios de estado.
- SQL con perfiles/roles, RLS, relaciones e índices. Después de aplicar `supabase/cliente.sql`, los registros nuevos reciben el rol `customer`; el personal se promueve por SQL.
- Reportes iniciales con métricas y gráfica basadas en registros disponibles.
- Portal autenticado `/cliente`, con registro/login, carta con filtros, carrito guardado por cuenta y sección de pedidos propios.
- Los clientes crean pedidos con `create_customer_order` y cancelan solo pedidos pendientes con `cancel_my_order`; no reciben permisos de escritura directa en pedidos ni líneas.
- El menú de ejemplo incluye fotos en `public/menu/`; `supabase/menu_fotos.sql` asigna una foto a cada producto inicial.

La interfaz permite abrir/cerrar caja y registrar pagos parciales mediante RPC. Aún se deben completar las pantallas de categorías, recetas y movimientos manuales de inventario, carga de imágenes a Storage, filtros avanzados y exportación Excel/PDF para cubrir íntegramente el pliego. La conexión live requiere las credenciales del proyecto de cada restaurante.

Para usar las fotos del menú inicial, primero publica los archivos de `public/menu/` y luego ejecuta `supabase/menu_fotos.sql` en el SQL Editor de Supabase. El script actualiza `image_url` para los productos que encuentre por nombre.

## Configuración

1. Instala Node.js 18 o posterior y crea un proyecto Supabase.
2. Ejecuta `supabase/schema.sql` en el SQL Editor de Supabase.
3. Ejecuta `supabase/cliente.sql` para habilitar el rol `customer`, políticas RLS, RPCs seguras, la marca de origen del pedido y Realtime para pedidos.
4. Copia `.env.example` a `.env` y coloca la URL y la clave pública (anon/publishable):

   ```env
   VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
   VITE_SUPABASE_ANON_KEY=TU_CLAVE_PUBLICA
   ```

5. Los registros de la aplicación crean cuentas de comensales. Promueve al propietario y al personal con SQL; los nombres de rol se usan para resolver los IDs:

   ```sql
   update public.profiles
   set role_id = (select id from public.roles where name = 'admin')
   where id = (select id from auth.users where email = 'admin@tu-restaurante.com');

   -- Repite el cambio para el personal, usando cashier, waiter o cook:
   update public.profiles
   set role_id = (select id from public.roles where name = 'waiter')
   where id = (select id from auth.users where email = 'mesero@tu-restaurante.com');
   ```

6. Instala y arranca el proyecto:

   ```bash
   npm install
   npm run dev
   ```

Para almacenar imágenes, crea el bucket `products` en Supabase Storage y agrega políticas de acceso autenticado. Nunca coloques `service_role` en el frontend.

## Auth y registro de clientes

En Supabase Auth, configura las URL de redirección del sitio y la plantilla de correo de confirmación. Se recomienda mantener activa la confirmación de correo. La aplicación permite registrarse como comensal; la función `handle_new_user` asigna siempre `customer` y descarta cualquier rol recibido en metadata. Promueve las cuentas del personal manualmente con el SQL anterior. Así, el registro abierto no crea cuentas de personal.

## Probar pedidos de comensales

1. Después de ejecutar `supabase/schema.sql` y `supabase/cliente.sql`, verifica que haya categorías, productos activos y mesas disponibles.
2. Abre `/cliente` o `/cliente?mesa=5`, crea una cuenta y confirma el correo si Auth lo solicita. Inicia sesión.
3. Busca platos, agrega cantidades y notas, valida la mesa y confirma el pedido. El carrito se conserva por cuenta en `localStorage` y se borra al cerrar sesión.
4. Revisa **Mis pedidos**. El estado se actualiza con Supabase Realtime y una consulta de respaldo cada 10 segundos. El botón de cancelar aparece solo para pedidos pendientes.
5. Entra con un usuario del personal y confirma que los pedidos de clientes aparecen en Operaciones → Pedidos con origen **Cliente** y en el flujo de cocina.

### Pruebas manuales de seguridad

- Inicia sesión como cliente e intenta consultar por REST un pedido creado por otra cuenta: RLS debe devolver cero filas.
- Intenta crear o cambiar directamente filas en `orders` y `order_items`: la operación debe fallar. La cancelación de otro cliente también debe fallar.
- Llama a `create_order` o `set_order_status` con una sesión de cliente: ambas funciones deben rechazar la operación por rol.
- Envía un precio manipulado en `p_items`: la RPC no usa ese campo y toma el precio actual de `products`.
- Abre `/`, `/pedidos` u otra ruta del personal con una cuenta cliente: debe redirigir a `/cliente`. Abre `/cliente` con una cuenta del personal: debe volver al panel.
- Cancela un pedido pendiente y confirma que inventario y mesa se restauren; intenta cancelar uno en preparación y confirma que el servidor lo rechace.
