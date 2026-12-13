create table if not exists entrepot (
  id text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists entrepot_singleton_idx on entrepot ((1));

insert into entrepot (id, name)
values ('principal', 'Principal')
on conflict (id) do nothing;

create table if not exists emplacements (
  id text primary key,
  entrepot_id text not null references entrepot (id),
  code text not null,
  name text not null,
  is_default boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists emplacements_code_lower_idx on emplacements (lower(code));

insert into emplacements (id, entrepot_id, code, name, is_default, active)
values ('principal', 'principal', 'PRINCIPAL', 'Principal', true, true)
on conflict (id) do nothing;
