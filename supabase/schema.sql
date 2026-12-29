-- Run once in the Supabase SQL editor.

create table campaigns (
  id text primary key,
  name text not null,
  artist text not null,
  cents_per_thousand_views integer not null check (cents_per_thousand_views >= 0),
  min_views integer not null default 0 check (min_views >= 0),
  max_cents_per_clip integer not null check (max_cents_per_clip >= 0),
  budget_cents integer not null check (budget_cents >= 0)
);

create table clips (
  campaign_id text not null references campaigns (id) on delete cascade,
  id text not null,
  title text not null,
  creator text not null,
  platform text not null check (platform in ('tiktok', 'instagram')),
  type text not null default 'other' check (type in ('dance', 'pov', 'concert', 'cover', 'other')),
  url text check (url like 'https://%'),
  posted_at timestamptz not null,
  primary key (campaign_id, id)
);

-- One row per clip per moment. Rows are added, never overwritten,
-- because growth and view spikes can only be seen in the history.
create table clip_snapshots (
  campaign_id text not null,
  clip_id text not null,
  captured_at timestamptz not null,
  views bigint not null check (views >= 0),
  likes bigint not null check (likes >= 0),
  comments bigint not null check (comments >= 0),
  shares bigint not null check (shares >= 0),
  primary key (campaign_id, clip_id, captured_at),
  foreign key (campaign_id, clip_id) references clips (campaign_id, id) on delete cascade
);

-- Row level security with no policies: browsers can read nothing.
-- Only the server reads the data, with the secret key.
alter table campaigns enable row level security;
alter table clips enable row level security;
alter table clip_snapshots enable row level security;

-- New Supabase projects do not open new tables to the API on their own.
grant select, insert, update on campaigns, clips, clip_snapshots to service_role;

insert into campaigns values ('marea-alta', 'Marea Alta', 'Luna Norte', 100, 5000, 25000, 150000);
