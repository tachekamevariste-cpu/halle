create table if not exists commandes_vente (
  id text primary key,
  number text not null unique,
  client_id text not null references clients (id),
  status text not null,
  created_at timestamptz not null default now()
);

create table if not exists lignes_vente (
  id text primary key,
  commande_id text not null references commandes_vente (id),
  article_id text not null references articles (id),
  qty_ordered numeric(14, 3) not null,
  qty_shipped numeric(14, 3) not null default 0
);

create table if not exists livraisons (
  id text primary key,
  ligne_id text not null references lignes_vente (id),
  emplacement_id text not null references emplacements (id),
  qty numeric(14, 3) not null,
  created_at timestamptz not null default now()
);
