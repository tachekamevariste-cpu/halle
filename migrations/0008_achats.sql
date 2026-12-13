alter table mouvements add column if not exists document text;

create table if not exists commandes_achat (
  id text primary key,
  number text not null unique,
  fournisseur_id text not null references fournisseurs (id),
  status text not null,
  created_at timestamptz not null default now()
);

create table if not exists lignes_achat (
  id text primary key,
  commande_id text not null references commandes_achat (id),
  article_id text not null references articles (id),
  qty_ordered numeric(14, 3) not null,
  qty_received numeric(14, 3) not null default 0
);

create table if not exists receptions (
  id text primary key,
  ligne_id text not null references lignes_achat (id),
  emplacement_id text not null references emplacements (id),
  qty numeric(14, 3) not null,
  created_at timestamptz not null default now()
);
