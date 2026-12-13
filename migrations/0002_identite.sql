create table if not exists membres (
  user_id text primary key references "user" (id) on delete cascade,
  role text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists membres_role_idx on membres (role);
