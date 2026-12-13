create table if not exists journal (
  id text primary key,
  action text not null,
  target text not null,
  detail text not null default '',
  actor_id text not null,
  actor_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists journal_created_idx on journal (created_at desc);
