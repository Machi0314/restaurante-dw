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
- SQL con perfiles/roles, RLS, relaciones e índices. Usuarios nuevos obtienen rol inicial de mesero; el propietario se promueve a administrador por SQL.
- Reportes iniciales con métricas y gráfica basadas en registros disponibles.

La interfaz permite abrir/cerrar caja y registrar pagos parciales mediante RPC. Aún se deben completar las pantallas de categorías, recetas y movimientos manuales de inventario, carga de imágenes a Storage, filtros avanzados y exportación Excel/PDF para cubrir íntegramente el pliego. La conexión live requiere las credenciales del proyecto de cada restaurante.

## Configuración

1. Instala Node.js 18 o posterior y crea un proyecto Supabase.
2. Ejecuta `supabase/schema.sql` en el SQL Editor de Supabase.
3. Copia `.env.example` a `.env` y coloca la URL y la clave pública (anon/publishable):

   ```env
   VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
   VITE_SUPABASE_ANON_KEY=TU_CLAVE_PUBLICA
   ```

4. Crea el usuario inicial en Supabase Auth y asígnale rol de administrador:

   ```sql
   update public.profiles
   set role_id = (select id from public.roles where name = 'admin')
   where id = (select id from auth.users where email = 'admin@tu-restaurante.com');
   ```

5. Instala y arranca el proyecto:

   ```bash
   npm install
   npm run dev
   ```

Para almacenar imágenes, crea el bucket `products` en Supabase Storage y agrega políticas de acceso autenticado. Nunca coloques `service_role` en el frontend.
