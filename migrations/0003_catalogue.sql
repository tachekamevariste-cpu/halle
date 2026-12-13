create table if not exists categories (
  id text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists categories_name_lower_idx on categories (lower(name));

create table if not exists articles (
  id text primary key,
  reference text not null,
  name text not null,
  unit text not null,
  threshold numeric(14, 3) not null default 0,
  active boolean not null default true,
  category_id text references categories (id),
  created_at timestamptz not null default now()
);

create unique index if not exists articles_reference_lower_idx on articles (lower(reference));
create index if not exists articles_category_idx on articles (category_id);
