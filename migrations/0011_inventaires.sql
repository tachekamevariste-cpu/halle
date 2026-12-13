create table if not exists inventaires (
  id text primary key,
  number text not null unique,
  emplacement_id text not null references emplacements (id),
  status text not null,
  motif text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists lignes_inventaire (
  id text primary key,
  inventaire_id text not null references inventaires (id),
  article_id text not null references articles (id),
  qty_theorique numeric(14, 3) not null,
  qty_comptee numeric(14, 3),
  unique (inventaire_id, article_id)
);
