create table if not exists fournisseurs (
  id text primary key,
  name text not null,
  email text not null default '',
  phone text not null default '',
  city text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists fournisseurs_name_lower_idx on fournisseurs (lower(name));

create table if not exists clients (
  id text primary key,
  name text not null,
  email text not null default '',
  phone text not null default '',
  city text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists clients_name_lower_idx on clients (lower(name));
