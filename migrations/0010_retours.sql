create table if not exists retours (
  id text primary key,
  number text not null unique,
  sens text not null,
  origine_id text not null,
  article_id text not null references articles (id),
  emplacement_id text not null references emplacements (id),
  qty numeric(14, 3) not null,
  origine_label text not null,
  created_at timestamptz not null default now()
);
