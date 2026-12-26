-- La memoria del Holocrón, para el SQL Editor de tu proyecto de Supabase.
-- Se puede volver a correr entero: no borra nada de lo guardado.
--
-- Cómo está protegida:
--  * Las tablas viven en el esquema «holocron», que la API no muestra. Desde afuera solo existen las funciones del final.
--  * Cada equipo y cada bot tiene su propia llave, que se crea en ese equipo. Acá se guarda solamente su huella (SHA-256).
--  * Una llave nueva no sirve hasta que la aprobás desde un equipo que ya entró. Se puede revocar cuando quieras.
--  * Nadie puede borrar: cada cambio deja la versión anterior en «holocron.historia».

create schema if not exists holocron;
revoke all on schema holocron from public;

create table if not exists holocron.llaves (
  id       bigint generated always as identity primary key,
  huella   text not null unique check (huella ~ '^[0-9a-f]{64}$'),
  nombre   text not null check (char_length(nombre) between 1 and 60),
  rol      text not null check (rol in ('app', 'bot')),
  codigo   text not null,
  pedida   timestamptz not null default now(),
  aprobada timestamptz,
  revocada timestamptz,
  vista    timestamptz
);
create table if not exists holocron.docs (
  k text primary key,
  v jsonb,
  n bigint not null,
  q text not null,
  f timestamptz not null default now()
);
create index if not exists docs_por_version on holocron.docs (n);
create table if not exists holocron.historia (
  id bigint generated always as identity primary key,
  k text not null, v jsonb, n bigint not null, q text not null, f timestamptz not null
);
create index if not exists historia_por_clave on holocron.historia (k, id desc);
create sequence if not exists holocron.version;
-- el timbre: a quién avisarle cuando escribís en el chat o dejás material
create table if not exists holocron.timbre (
  uno boolean primary key default true check (uno), url text not null check (url ~ '^https://'), clave text not null default '', ultimo timestamptz
);
alter table holocron.timbre add column if not exists pedido bigint;  -- el número del último aviso, para saber qué contestó Grok
alter table holocron.llaves   enable row level security;
alter table holocron.docs     enable row level security;
alter table holocron.historia enable row level security;
alter table holocron.timbre   enable row level security;

-- ---------- piezas internas ----------
create or replace function holocron.huella(llave text) returns text
language sql immutable strict set search_path = '' as $$ select encode(sha256(convert_to(llave, 'UTF8')), 'hex') $$;

-- quién es: devuelve su fila si la llave está aprobada, o corta con un error que la app entiende
create or replace function holocron.quien(llave text) returns holocron.llaves
language plpgsql set search_path = '' as $$
declare r holocron.llaves;
begin
  if llave is null or char_length(llave) not between 40 and 200 then raise exception 'llave invalida' using errcode = '28000'; end if;
  select * into r from holocron.llaves where huella = holocron.huella(llave);
  if r.id is null or r.revocada is not null or r.aprobada is null then raise exception 'llave sin permiso' using errcode = '28000'; end if;
  if r.vista is null or r.vista < now() - interval '1 minute' then update holocron.llaves set vista = now() where id = r.id; end if;
  return r;
end $$;

-- lo que decidís vos no lo puede escribir el bot
create or replace function holocron.puede(rol text, k text) returns boolean
language sql immutable set search_path = '' as $$
  select k ~ '^[a-z]+(/[A-Za-z0-9._|:-]{1,90}){1,5}$' and char_length(k) <= 240
     and (rol = 'app' or split_part(k, '/', 1) <> all (array['ajuste', 'mio', 'marca', 'coleccion', 'foto', 'guia']))
$$;

-- toca el timbre, si está puesto y existe pg_net; nunca frena el guardado.
-- Un mensaje avisa en el momento; lo demás, como mucho cada tres minutos, para no gastar tu cupo de Grok en despertarlo de más
create or replace function holocron.tocar(motivo text) returns void
language plpgsql set search_path = '' as $$
declare t holocron.timbre; n bigint;
begin
  select * into t from holocron.timbre for update skip locked;
  if t.url is null or t.ultimo > now() - (case when motivo like 'Mensaje%' then interval '5 seconds' else interval '3 minutes' end) then return; end if;
  if not exists (select 1 from pg_catalog.pg_extension where extname = 'pg_net') then return; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 8000)' into n
    using t.url, jsonb_build_object('motivo', motivo, 'fecha', now()),
          jsonb_strip_nulls(jsonb_build_object('Content-Type', 'application/json', 'Authorization', case when t.clave <> '' then 'Bearer ' || t.clave end));
  update holocron.timbre set ultimo = now(), pedido = n where uno;  -- Supabase rechaza, desde la app, un «update» sin «where»
exception when others then raise log 'holocron, el timbre no sono: %', sqlerrm;
end $$;

-- ---------- lo único que se ve desde afuera ----------
-- Supabase corta a los 3 segundos cualquier pedido de afuera. Las tres que mueven más datos o salen a internet piden 20
-- un equipo nuevo pide entrar. El primero de todos entra solo: es el tuyo
create or replace function public.holocron_pedir(huella text, nombre text, rol text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r holocron.llaves; primero boolean; c text;
begin
  if huella !~ '^[0-9a-f]{64}$' or rol not in ('app', 'bot') then raise exception 'pedido invalido' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(74001);
  delete from holocron.llaves l where l.aprobada is null and l.pedida < now() - interval '15 minutes';
  select * into r from holocron.llaves l where l.huella = holocron_pedir.huella;
  if r.id is null then
    if (select count(*) from holocron.llaves l where l.aprobada is null) >= 10 then raise exception 'hay demasiados pedidos esperando' using errcode = '53400'; end if;
    primero := rol = 'app' and not exists (select 1 from holocron.llaves l where l.aprobada is not null);
    -- seis letras y números sin los que se confunden
    select string_agg(substr('ACDEFGHJKMNPQRTUVWXY34679', 1 + get_byte(b.x, i) % 25, 1), '') into c from (select uuid_send(gen_random_uuid()) x) b, unnest(array[0, 1, 2, 3, 4, 5]) i;
    insert into holocron.llaves (huella, nombre, rol, codigo, aprobada)
      values (holocron_pedir.huella, left(coalesce(nullif(btrim(nombre), ''), 'Equipo'), 60), rol, c, case when primero then now() end) returning * into r;
  end if;
  return jsonb_build_object('codigo', r.codigo, 'estado', case when r.revocada is not null then 'revocada' when r.aprobada is not null then 'aprobada' else 'espera' end);
end $$;

create or replace function public.holocron_estado(llave text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r holocron.llaves;
begin
  select * into r from holocron.llaves where huella = holocron.huella(llave);
  if r.id is null then return jsonb_build_object('estado', 'nadie'); end if;
  if r.revocada is not null then return jsonb_build_object('estado', 'revocada'); end if;
  if r.aprobada is null then return jsonb_build_object('estado', case when r.pedida < now() - interval '15 minutes' then 'vencida' else 'espera' end, 'codigo', r.codigo); end if;
  return jsonb_build_object('estado', 'aprobada', 'id', r.id, 'nombre', r.nombre, 'rol', r.rol, 'n', (select coalesce(max(n), 0) from holocron.docs), 'timbre', exists (select 1 from holocron.timbre));
end $$;

-- lo que cambió después de la versión «desde», en orden. «prefijo» trae solo un tema
create or replace function public.holocron_leer(llave text, desde bigint default 0, limite int default 300, prefijo text default '') returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout = '20s' as $$
declare l jsonb; ult bigint; tam int := least(greatest(limite, 1), 500);
begin
  perform holocron.quien(llave);
  -- hasta 500 documentos o poco más de 1 MB por vuelta, lo que llegue primero: así también entra con la señal del celular
  with a as (select k, v, n, q, f, sum(coalesce(pg_column_size(v), 0)) over (order by n) as peso, row_number() over (order by n) as i
             from (select * from holocron.docs d where d.n > desde and (prefijo = '' or left(d.k, char_length(prefijo)) = prefijo) order by d.n limit tam) t)
  select coalesce(jsonb_agg(jsonb_build_object('k', k, 'v', v, 'n', n, 'q', q, 'f', f) order by n), '[]'), max(n) into l, ult from a where peso < 1200000 or i = 1;
  return jsonb_build_object('docs', l, 'n', coalesce(ult, desde), 'mas', exists (select 1 from holocron.docs d where d.n > coalesce(ult, desde) and (prefijo = '' or left(d.k, char_length(prefijo)) = prefijo)));
end $$;

-- guarda documentos: [{"k": "cruce/obiwan/lando", "v": {...}}]. v = null lo oculta, pero queda en la historia
create or replace function public.holocron_escribir(llave text, docs jsonb) returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout = '20s' as $$
declare r holocron.llaves; d jsonb; k0 text; v0 jsonb; a holocron.docs; n0 bigint; sale jsonb := '[]'; avisa int := 0;
begin
  r := holocron.quien(llave);
  if jsonb_typeof(docs) <> 'array' or jsonb_array_length(docs) > 500 then raise exception 'lista invalida' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(74002);  -- de a uno, para que nadie se saltee una versión al leer
  for d in select * from jsonb_array_elements(docs) loop
    k0 := d ->> 'k'; v0 := nullif(d -> 'v', 'null'::jsonb);
    if k0 is null or not holocron.puede(r.rol, k0) then raise exception 'no podes escribir %', left(coalesce(k0, ''), 80) using errcode = '42501'; end if;
    if octet_length(v0::text) > 400000 then raise exception '% es demasiado grande', k0 using errcode = '54000'; end if;
    select * into a from holocron.docs x where x.k = k0;
    -- lo que decidís o contestás lo escribe la app. El bot solo anota lo que le dijiste en su chat, con tus palabras en «dijo», y nunca encima de lo que tocaste en la app
    if r.rol = 'bot' and split_part(k0, '/', 1) in ('decision', 'respuesta') and (coalesce(v0 ->> 'dijo', '') = '' or (a.v is not null and a.v ->> 'dijo' is null)) then raise exception 'eso lo decide el jugador: %', left(k0, 80) using errcode = '42501'; end if;
    if a.k is not null and a.v is not distinct from v0 then sale := sale || jsonb_build_object('k', k0, 'n', a.n); continue; end if;
    n0 := nextval('holocron.version');
    if a.k is not null and left(k0, 5) <> 'foto/' then insert into holocron.historia (k, v, n, q, f) values (a.k, a.v, a.n, a.q, a.f); end if;
    insert into holocron.docs (k, v, n, q, f) values (k0, v0, n0, r.nombre, now()) on conflict (k) do update set v = excluded.v, n = excluded.n, q = excluded.q, f = excluded.f;
    sale := sale || jsonb_build_object('k', k0, 'n', n0);
    if r.rol = 'app' and v0 is not null then avisa := greatest(avisa, case split_part(k0, '/', 1) when 'mensaje' then 2 when 'pedido' then 1 when 'respuesta' then 1 else 0 end); end if;
  end loop;
  if avisa > 0 then perform holocron.tocar(case avisa when 2 then 'Mensaje nuevo en el Holocron' else 'Hay algo nuevo en el Holocron' end); end if;
  return sale;
end $$;

-- las versiones anteriores de un documento, de la más nueva a la más vieja
create or replace function public.holocron_historia(llave text, clave text, limite int default 20) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform holocron.quien(llave);
  return (select coalesce(jsonb_agg(jsonb_build_object('v', v, 'n', n, 'q', q, 'f', f) order by id desc), '[]') from (select * from holocron.historia h where h.k = clave order by h.id desc limit least(greatest(limite, 1), 100)) t);
end $$;

-- aprobar o rechazar a un equipo por su código, desde uno que ya entró
create or replace function public.holocron_aprobar(llave text, codigo text, si boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r holocron.llaves; x holocron.llaves;
begin
  r := holocron.quien(llave); if r.rol <> 'app' then raise exception 'solo desde la app' using errcode = '42501'; end if;
  select * into x from holocron.llaves l where l.codigo = upper(btrim(holocron_aprobar.codigo)) and l.aprobada is null and l.revocada is null and l.pedida > now() - interval '15 minutes';
  if x.id is null then raise exception 'ese codigo no existe o vencio' using errcode = 'P0002'; end if;
  if si then update holocron.llaves set aprobada = now() where id = x.id; else delete from holocron.llaves where id = x.id; end if;
  return jsonb_build_object('nombre', x.nombre, 'rol', x.rol, 'aprobada', si);
end $$;

create or replace function public.holocron_equipos(llave text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r holocron.llaves;
begin
  r := holocron.quien(llave); if r.rol <> 'app' then raise exception 'solo desde la app' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'nombre', l.nombre, 'rol', l.rol, 'codigo', case when l.aprobada is null then l.codigo end, 'aprobada', l.aprobada, 'vista', l.vista, 'este', l.id = r.id) order by l.id), '[]')
          from holocron.llaves l where l.revocada is null and (l.aprobada is not null or l.pedida > now() - interval '15 minutes'));
end $$;

create or replace function public.holocron_revocar(llave text, id bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r holocron.llaves;
begin
  r := holocron.quien(llave); if r.rol <> 'app' then raise exception 'solo desde la app' using errcode = '42501'; end if;
  update holocron.llaves l set revocada = now() where l.id = holocron_revocar.id and l.revocada is null; return found;
end $$;

-- dónde despertar a tu bot cuando le escribís. Con url vacía se saca
create or replace function public.holocron_timbre(llave text, url text, clave text default '') returns boolean
language plpgsql security definer set search_path = '' as $$
declare r holocron.llaves;
begin
  r := holocron.quien(llave); if r.rol <> 'app' then raise exception 'solo desde la app' using errcode = '42501'; end if;
  if coalesce(holocron_timbre.url, '') = '' then delete from holocron.timbre where uno; return false; end if;
  if holocron_timbre.url !~ '^https://[A-Za-z0-9.-]+(/|$)' or char_length(holocron_timbre.url) > 500 or char_length(holocron_timbre.clave) > 500 then raise exception 'direccion invalida' using errcode = '22023'; end if;
  insert into holocron.timbre (uno, url, clave) values (true, holocron_timbre.url, coalesce(holocron_timbre.clave, '')) on conflict (uno) do update set url = excluded.url, clave = excluded.clave, ultimo = null, pedido = null; return true;
end $$;

-- cómo anda el timbre: si está puesto, cuándo sonó y qué contestó Grok (200 es que arrancó). Con «probar» lo toca ahora
create or replace function public.holocron_aviso(llave text, probar boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r holocron.llaves; t holocron.timbre; s int; e text; v boolean;
begin
  r := holocron.quien(llave); if r.rol <> 'app' then raise exception 'solo desde la app' using errcode = '42501'; end if;
  if probar then perform holocron.tocar('Mensaje de prueba del Holocron'); end if;
  select * into t from holocron.timbre; if t.url is null then return jsonb_build_object('puesto', false); end if;
  if t.pedido is not null then begin execute 'select status_code, error_msg, timed_out from net._http_response where id = $1' into s, e, v using t.pedido; exception when others then null; end; end if;
  return jsonb_build_object('puesto', true, 'ultimo', t.ultimo, 'codigo', s, 'error', case when v then 'tarda' else left(e, 200) end);
end $$;

-- trae un mazo público de swudb: el navegador no puede leerlo directo
create or replace function public.holocron_swudb(llave text, mazo text) returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout = '20s' as $$
declare s int; c text;
begin
  perform holocron.quien(llave); if mazo !~ '^[A-Za-z0-9]{6,24}$' then raise exception 'mazo invalido' using errcode = '22023'; end if;
  if not exists (select 1 from pg_catalog.pg_extension where extname = 'http') then raise exception 'falta la extension http' using errcode = '0A000'; end if;
  execute 'select status, content from extensions.http_get($1)' into s, c using 'https://swudb.com/api/deck/' || mazo;
  if s <> 200 then raise exception 'swudb contesto %', s using errcode = '08006'; end if;
  return c::jsonb;
end $$;

-- si perdés todos tus equipos: corré «select holocron.empezar_de_nuevo();» acá, y el próximo equipo que entre queda aprobado
create or replace function holocron.empezar_de_nuevo() returns text
language sql set search_path = '' as $$ delete from holocron.llaves; select 'Listo: el proximo equipo que se conecte entra solo'; $$;

do $$
declare f text;
begin
  -- nadie llama a una función salvo que se diga acá
  revoke all on all functions in schema holocron from public;
  revoke all on all tables in schema holocron from public;
  foreach f in array array['holocron_pedir(text,text,text)', 'holocron_estado(text)', 'holocron_leer(text,bigint,int,text)', 'holocron_escribir(text,jsonb)', 'holocron_historia(text,text,int)', 'holocron_aprobar(text,text,boolean)', 'holocron_equipos(text)', 'holocron_revocar(text,bigint)', 'holocron_timbre(text,text,text)', 'holocron_aviso(text,boolean)', 'holocron_swudb(text,text)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on function public.%s from authenticated', f); end if;
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('grant execute on function public.%s to anon', f); end if;
  end loop;
end $$;

-- extensiones de Supabase: «pg_net» toca el timbre y «http» lee swudb. Si alguna falta, el resto anda igual
do $$ begin create extension if not exists pg_net; exception when others then raise notice 'sin pg_net: %', sqlerrm; end $$;
do $$ begin create schema if not exists extensions; create extension if not exists http with schema extensions; exception when others then raise notice 'sin http: %', sqlerrm; end $$;

select 'La memoria del Holocron esta lista' as resultado, (select count(*) from holocron.docs) as documentos, (select count(*) from holocron.llaves where aprobada is not null and revocada is null) as equipos;
