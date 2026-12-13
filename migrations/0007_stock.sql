create table if not exists soldes (
  article_id text not null references articles (id),
  emplacement_id text not null references emplacements (id),
  qty numeric(14, 3) not null default 0,
  primary key (article_id, emplacement_id)
);

create table if not exists mouvements (
  id text primary key,
  kind text not null,
  article_id text not null references articles (id),
  emplacement_id text not null references emplacements (id),
  qty numeric(14, 3) not null,
  signed_qty numeric(14, 3) not null,
  motif text,
  actor_id text not null,
  actor_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists mouvements_created_idx on mouvements (created_at desc);
create index if not exists mouvements_article_idx on mouvements (article_id, emplacement_id);
