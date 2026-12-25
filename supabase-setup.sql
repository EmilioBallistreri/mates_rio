-- ============================================================================
-- MATES RÍO: CONFIGURACIÓN INICIAL DE SUPABASE (POSTGRESQL + STORAGE)
-- Ejecutar UNA SOLA VEZ en: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Tabla principal para el estado global de la tienda (catálogo, precios,
--    banners, categorías, plantillas/íconos del personalizador, pedidos, etc.)
create table if not exists public.store_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1 check (version >= 1),
  updated_at bigint not null default 0
);

-- Activar Row Level Security y otorgar permisos exclusivos al rol service_role (servidor Vercel)
alter table public.store_state enable row level security;
revoke all on table public.store_state from anon, authenticated;
grant usage on schema public to service_role;
grant all privileges on table public.store_state to service_role;

-- Insertar registro base si no existe
insert into public.store_state (id, data, version, updated_at)
values ('main', '{}'::jsonb, 1, 0)
on conflict (id) do nothing;

-- 2. Bucket público de Storage con límites de tamaño (3 MB) y MIME permitidos (sin SVG ejecutable)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'mates-rio-media',
  'mates-rio-media',
  true,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 3145728,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- Permitir lectura pública de las imágenes del bucket mates-rio-media
drop policy if exists "Lectura publica mates-rio-media" on storage.objects;
create policy "Lectura publica mates-rio-media"
on storage.objects
for select
using (bucket_id = 'mates-rio-media');

-- ============================================================================
-- 3. TABLAS NORMALIZADAS PARA SUPABASE TABLE EDITOR + AUTO-SINCRONIZACIÓN
--    Sincronizadas automáticamente en tiempo real mediante trigger desde
--    public.store_state (id = 'main').
-- ============================================================================

-- Schema privado para funciones internas de sincronización (no expuesto en Data API)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

-- 3.1 Tabla de Productos (Catálogo & Control de Stock)
create table if not exists public.productos (
  id text primary key,
  sku text not null default '',
  nombre text not null,
  categoria text not null default '',
  subcategoria text not null default '',
  precio_lista numeric(12, 2) not null default 0,
  precio_transferencia numeric(12, 2),
  precio_mayorista numeric(12, 2),
  precio_original numeric(12, 2),
  costo numeric(12, 2),
  stock integer not null default 0,
  stock_minimo integer not null default 5,
  en_stock boolean not null default true,
  destacado boolean not null default false,
  tiene_foto boolean not null default false,
  imagen_principal text not null default '',
  colores jsonb not null default '[]'::jsonb,
  imagenes jsonb not null default '[]'::jsonb,
  descripcion text not null default '',
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_productos_categoria on public.productos (categoria);
create index if not exists idx_productos_stock on public.productos (stock);

-- 3.2 Tabla de Usuarios y Administradores
create table if not exists public.usuarios (
  email text primary key,
  nombre text not null default '',
  telefono text not null default '',
  rol text not null default 'customer',
  creado_en text not null default '',
  actualizado_en timestamptz not null default now()
);

-- 3.3 Tabla de Ventas / Pedidos Minoristas
create table if not exists public.ventas (
  id text primary key,
  fecha text not null default '',
  cliente_nombre text not null default '',
  cliente_email text not null default '',
  cliente_telefono text not null default '',
  direccion text not null default '',
  metodo_pago text not null default '',
  estado text not null default '',
  total numeric(12, 2) not null default 0,
  tiene_grabado boolean not null default false,
  items jsonb not null default '[]'::jsonb,
  detalle_grabado jsonb,
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_ventas_estado on public.ventas (estado);

-- 3.4 Tabla de Pedidos Mayoristas (Canal B2B)
create table if not exists public.pedidos_mayoristas (
  id text primary key,
  fecha text not null default '',
  razon_social text not null default '',
  cuit text not null default '',
  contacto_nombre text not null default '',
  telefono text not null default '',
  email text not null default '',
  localidad text not null default '',
  rubro text not null default '',
  unidades_totales integer not null default 0,
  total_mayorista numeric(12, 2) not null default 0,
  costo_total numeric(12, 2) not null default 0,
  margen_bruto numeric(12, 2) not null default 0,
  estado text not null default '',
  notas text not null default '',
  items jsonb not null default '[]'::jsonb,
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_pedidos_mayoristas_estado on public.pedidos_mayoristas (estado);

-- 3.5 Tabla de Compras a Proveedores
create table if not exists public.compras_proveedores (
  id text primary key,
  fecha text not null default '',
  proveedor text not null default '',
  articulo text not null default '',
  categoria text not null default '',
  cantidad integer not null default 0,
  costo_unitario numeric(12, 2) not null default 0,
  costo_total numeric(12, 2) not null default 0,
  estado text not null default '',
  notas text not null default '',
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_compras_proveedores_estado on public.compras_proveedores (estado);

-- 3.6 Tabla de Registro de Actividad (Auditoría Admin)
create table if not exists public.registro_actividad (
  id bigint generated always as identity primary key,
  fecha text not null default '',
  usuario text not null default '',
  accion text not null default '',
  detalle text not null default '',
  actualizado_en timestamptz not null default now()
);

-- RLS estricto: solo accesible desde service_role (Vercel server) y Supabase Dashboard
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'productos',
    'usuarios',
    'ventas',
    'pedidos_mayoristas',
    'compras_proveedores',
    'registro_actividad'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on table public.%I from anon, authenticated', tbl);
    execute format('grant all privileges on table public.%I to service_role', tbl);
  end loop;
end $$;

-- Función de sincronización automática desde public.store_state -> tablas legibles en Table Editor
create or replace function private.sync_tables_from_store_state(state_data jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if state_data is null or jsonb_typeof(state_data) <> 'object' then
    return;
  end if;

  -- 1. Productos (inventory)
  if jsonb_typeof(state_data -> 'inventory') = 'object' then
    delete from public.productos
    where id not in (select key from jsonb_each(state_data -> 'inventory'));

    insert into public.productos (
      id, sku, nombre, categoria, subcategoria,
      precio_lista, precio_transferencia, precio_mayorista, precio_original, costo,
      stock, stock_minimo, en_stock, destacado, tiene_foto,
      imagen_principal, colores, imagenes, descripcion, actualizado_en
    )
    select
      e.key,
      coalesce(e.value ->> 'sku', ''),
      coalesce(e.value ->> 'name', e.key),
      coalesce(e.value ->> 'categoryName', e.value ->> 'category', ''),
      coalesce(e.value ->> 'subcategory', ''),
      coalesce(nullif(e.value ->> 'price', '')::numeric, 0),
      nullif(e.value ->> 'transferPrice', '')::numeric,
      nullif(e.value ->> 'wholesalePrice', '')::numeric,
      nullif(e.value ->> 'originalPrice', '')::numeric,
      nullif(e.value ->> 'cost', '')::numeric,
      coalesce(nullif(e.value ->> 'stock', '')::integer, 0),
      coalesce(nullif(e.value ->> 'minStock', '')::integer, 5),
      coalesce((e.value ->> 'inStock')::boolean, true),
      coalesce((e.value ->> 'featured')::boolean, false),
      coalesce((e.value ->> 'hasRealPhoto')::boolean, coalesce(e.value ->> 'image', '') <> ''),
      coalesce(e.value ->> 'image', ''),
      case when jsonb_typeof(e.value -> 'colors') = 'array' then e.value -> 'colors' else '[]'::jsonb end,
      case when jsonb_typeof(e.value -> 'images') = 'array' then e.value -> 'images' else '[]'::jsonb end,
      coalesce(e.value ->> 'description', ''),
      now()
    from jsonb_each(state_data -> 'inventory') as e
    where jsonb_typeof(e.value) = 'object'
    on conflict (id) do update set
      sku = excluded.sku,
      nombre = excluded.nombre,
      categoria = excluded.categoria,
      subcategoria = excluded.subcategoria,
      precio_lista = excluded.precio_lista,
      precio_transferencia = excluded.precio_transferencia,
      precio_mayorista = excluded.precio_mayorista,
      precio_original = excluded.precio_original,
      costo = excluded.costo,
      stock = excluded.stock,
      stock_minimo = excluded.stock_minimo,
      en_stock = excluded.en_stock,
      destacado = excluded.destacado,
      tiene_foto = excluded.tiene_foto,
      imagen_principal = excluded.imagen_principal,
      colores = excluded.colores,
      imagenes = excluded.imagenes,
      descripcion = excluded.descripcion,
      actualizado_en = now();
  end if;

  -- 2. Usuarios (usersDb)
  if jsonb_typeof(state_data -> 'usersDb') = 'array' then
    delete from public.usuarios
    where email not in (
      select lower(trim(u ->> 'email'))
      from jsonb_array_elements(state_data -> 'usersDb') as u
      where coalesce(trim(u ->> 'email'), '') <> ''
    );

    insert into public.usuarios (email, nombre, telefono, rol, creado_en, actualizado_en)
    select distinct on (lower(trim(u ->> 'email')))
      lower(trim(u ->> 'email')),
      coalesce(u ->> 'name', ''),
      coalesce(u ->> 'phone', ''),
      coalesce(u ->> 'role', 'customer'),
      coalesce(u ->> 'createdAt', ''),
      now()
    from jsonb_array_elements(state_data -> 'usersDb') as u
    where jsonb_typeof(u) = 'object'
      and coalesce(trim(u ->> 'email'), '') <> ''
    on conflict (email) do update set
      nombre = excluded.nombre,
      telefono = excluded.telefono,
      rol = excluded.rol,
      creado_en = excluded.creado_en,
      actualizado_en = now();
  end if;

  -- 3. Ventas Minoristas (orders)
  if jsonb_typeof(state_data -> 'orders') = 'array' then
    delete from public.ventas
    where id not in (
      select o ->> 'id'
      from jsonb_array_elements(state_data -> 'orders') as o
      where coalesce(o ->> 'id', '') <> ''
    );

    insert into public.ventas (
      id, fecha, cliente_nombre, cliente_email, cliente_telefono,
      direccion, metodo_pago, estado, total, tiene_grabado,
      items, detalle_grabado, actualizado_en
    )
    select distinct on (o ->> 'id')
      o ->> 'id',
      coalesce(o ->> 'date', ''),
      coalesce(o ->> 'customerName', ''),
      coalesce(o ->> 'customerEmail', ''),
      coalesce(o ->> 'customerPhone', ''),
      coalesce(o ->> 'address', ''),
      coalesce(o ->> 'paymentMethod', ''),
      coalesce(o ->> 'status', ''),
      coalesce(nullif(o ->> 'total', '')::numeric, 0),
      coalesce((o ->> 'hasCustomEngraving')::boolean, false),
      case
        when jsonb_typeof(o -> 'itemsDetail') = 'array' then o -> 'itemsDetail'
        when jsonb_typeof(o -> 'items') = 'array' then o -> 'items'
        when o ? 'items' then to_jsonb(o ->> 'items')
        else '[]'::jsonb
      end,
      o -> 'engravingDetails',
      now()
    from jsonb_array_elements(state_data -> 'orders') as o
    where jsonb_typeof(o) = 'object'
      and coalesce(o ->> 'id', '') <> ''
    on conflict (id) do update set
      fecha = excluded.fecha,
      cliente_nombre = excluded.cliente_nombre,
      cliente_email = excluded.cliente_email,
      cliente_telefono = excluded.cliente_telefono,
      direccion = excluded.direccion,
      metodo_pago = excluded.metodo_pago,
      estado = excluded.estado,
      total = excluded.total,
      tiene_grabado = excluded.tiene_grabado,
      items = excluded.items,
      detalle_grabado = excluded.detalle_grabado,
      actualizado_en = now();
  end if;

  -- 4. Pedidos Mayoristas (wholesaleOrders)
  if jsonb_typeof(state_data -> 'wholesaleOrders') = 'array' then
    delete from public.pedidos_mayoristas
    where id not in (
      select w ->> 'id'
      from jsonb_array_elements(state_data -> 'wholesaleOrders') as w
      where coalesce(w ->> 'id', '') <> ''
    );

    insert into public.pedidos_mayoristas (
      id, fecha, razon_social, cuit, contacto_nombre, telefono, email,
      localidad, rubro, unidades_totales, total_mayorista, costo_total,
      margen_bruto, estado, notas, items, actualizado_en
    )
    select distinct on (w ->> 'id')
      w ->> 'id',
      coalesce(w ->> 'date', ''),
      coalesce(w ->> 'businessName', ''),
      coalesce(w ->> 'cuit', ''),
      coalesce(w ->> 'contactName', ''),
      coalesce(w ->> 'phone', ''),
      coalesce(w ->> 'email', ''),
      coalesce(w ->> 'location', ''),
      coalesce(w ->> 'businessType', ''),
      coalesce(nullif(w ->> 'totalUnits', '')::integer, 0),
      coalesce(nullif(coalesce(w ->> 'totalWholesale', w ->> 'total'), '')::numeric, 0),
      coalesce(nullif(w ->> 'totalCost', '')::numeric, 0),
      coalesce(nullif(coalesce(w ->> 'totalWholesale', w ->> 'total'), '')::numeric, 0)
        - coalesce(nullif(w ->> 'totalCost', '')::numeric, 0),
      coalesce(w ->> 'status', ''),
      coalesce(w ->> 'notes', ''),
      case when jsonb_typeof(w -> 'items') = 'array' then w -> 'items' else '[]'::jsonb end,
      now()
    from jsonb_array_elements(state_data -> 'wholesaleOrders') as w
    where jsonb_typeof(w) = 'object'
      and coalesce(w ->> 'id', '') <> ''
    on conflict (id) do update set
      fecha = excluded.fecha,
      razon_social = excluded.razon_social,
      cuit = excluded.cuit,
      contacto_nombre = excluded.contacto_nombre,
      telefono = excluded.telefono,
      email = excluded.email,
      localidad = excluded.localidad,
      rubro = excluded.rubro,
      unidades_totales = excluded.unidades_totales,
      total_mayorista = excluded.total_mayorista,
      costo_total = excluded.costo_total,
      margen_bruto = excluded.margen_bruto,
      estado = excluded.estado,
      notas = excluded.notas,
      items = excluded.items,
      actualizado_en = now();
  end if;

  -- 5. Compras a Proveedores (supplierPurchases)
  if jsonb_typeof(state_data -> 'supplierPurchases') = 'array' then
    delete from public.compras_proveedores
    where id not in (
      select p ->> 'id'
      from jsonb_array_elements(state_data -> 'supplierPurchases') as p
      where coalesce(p ->> 'id', '') <> ''
    );

    insert into public.compras_proveedores (
      id, fecha, proveedor, articulo, categoria, cantidad,
      costo_unitario, costo_total, estado, notas, actualizado_en
    )
    select distinct on (p ->> 'id')
      p ->> 'id',
      coalesce(p ->> 'date', ''),
      coalesce(p ->> 'supplier', ''),
      coalesce(p ->> 'item', p ->> 'items', ''),
      coalesce(p ->> 'category', ''),
      coalesce(nullif(p ->> 'quantity', '')::integer, 0),
      coalesce(nullif(p ->> 'unitCost', '')::numeric, 0),
      coalesce(nullif(p ->> 'totalCost', '')::numeric, 0),
      coalesce(p ->> 'status', ''),
      coalesce(p ->> 'notes', ''),
      now()
    from jsonb_array_elements(state_data -> 'supplierPurchases') as p
    where jsonb_typeof(p) = 'object'
      and coalesce(p ->> 'id', '') <> ''
    on conflict (id) do update set
      fecha = excluded.fecha,
      proveedor = excluded.proveedor,
      articulo = excluded.articulo,
      categoria = excluded.categoria,
      cantidad = excluded.cantidad,
      costo_unitario = excluded.costo_unitario,
      costo_total = excluded.costo_total,
      estado = excluded.estado,
      notas = excluded.notas,
      actualizado_en = now();
  end if;

  -- 6. Registro de Actividad (auditLog)
  if jsonb_typeof(state_data -> 'auditLog') = 'array' then
    delete from public.registro_actividad;
    insert into public.registro_actividad (fecha, usuario, accion, detalle, actualizado_en)
    select
      coalesce(a ->> 'date', ''),
      coalesce(a ->> 'user', ''),
      coalesce(a ->> 'action', ''),
      coalesce(a ->> 'detail', ''),
      now()
    from jsonb_array_elements(state_data -> 'auditLog') as a
    where jsonb_typeof(a) = 'object';
  end if;
end;
$$;

-- Trigger wrapper
create or replace function private.trg_sync_store_state_tables()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.id = 'main' then
    perform private.sync_tables_from_store_state(new.data);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_store_state_sync_tables on public.store_state;
create trigger trg_store_state_sync_tables
after insert or update of data on public.store_state
for each row
execute function private.trg_sync_store_state_tables();

-- Sincronización inicial inmediata con el estado actual de public.store_state
do $$
declare
  current_data jsonb;
begin
  select data into current_data from public.store_state where id = 'main';
  if current_data is not null then
    perform private.sync_tables_from_store_state(current_data);
  end if;
end $$;
