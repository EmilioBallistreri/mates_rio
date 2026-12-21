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
