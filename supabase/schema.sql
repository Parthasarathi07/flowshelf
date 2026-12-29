-- FlowShelf Supabase Schema ($0/month Commercial-Ready MVP)
-- Run this in Supabase Dashboard -> SQL Editor -> New Query.
-- Includes: tables, indexes, Row Level Security (RLS), and auto-moderation flag trigger.

create extension if not exists pgcrypto;

-- 1. Public profiles (linked to Supabase Auth users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text unique not null check (char_length(handle) between 3 and 30),
  display_name text not null check (char_length(display_name) between 1 and 60),
  role_title text default 'Builder',
  tip_url text default '',
  is_moderator boolean default false,
  created_at timestamptz default now()
);

-- 2. Workflows (posts/blueprints)
create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles (id) on delete set null,
  author_name text not null,
  author_handle text not null,
  author_role text default 'Community Builder',
  title text not null check (char_length(title) between 4 and 120),
  summary text not null check (char_length(summary) between 10 and 600),
  category text not null check (category in (
    'Lead Gen', 'Content Ops', 'Customer Support',
    'Coding & Dev', 'Finance & Ops', 'Study & Research'
  )),
  difficulty text not null default 'Beginner' check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  time_saved text not null default '3 hrs/week',
  tier text not null default 'free' check (tier in ('free', 'pro')),
  price_label text not null default 'Free',
  tools jsonb not null default '[]'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  prompt_template text default '',
  affiliate_note text default '',
  votes_count integer not null default 0,
  saves_count integer not null default 0,
  reports_count integer not null default 0,
  status text not null default 'active' check (status in ('active', 'hidden', 'removed')),
  created_at timestamptz default now()
);

create index if not exists idx_workflows_status_created on public.workflows (status, created_at desc);
create index if not exists idx_workflows_category on public.workflows (category);
create index if not exists idx_workflows_votes on public.workflows (votes_count desc);

-- 3. Votes (one vote per user per workflow)
create table if not exists public.workflow_votes (
  workflow_id uuid references public.workflows (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz default now(),
  primary key (workflow_id, user_id)
);

-- 4. Bookmarks
create table if not exists public.bookmarks (
  workflow_id uuid references public.workflows (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz default now(),
  primary key (workflow_id, user_id)
);

-- 5. Comments
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null references public.workflows (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  author_name text not null,
  author_handle text not null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz default now()
);

create index if not exists idx_comments_workflow on public.comments (workflow_id, created_at asc);

-- 6. Moderation reports (auto-hides workflow at 3 distinct reports)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null references public.workflows (id) on delete cascade,
  reporter_id uuid references auth.users (id) on delete set null,
  reason text not null check (reason in ('Spam', 'Broken Link', 'Misleading', 'Unsafe')),
  created_at timestamptz default now(),
  unique (workflow_id, reporter_id)
);

create or replace function public.handle_new_report()
returns trigger language plpgsql security definer as $$
begin
  update public.workflows
  set reports_count = (
        select count(*) from public.reports where workflow_id = new.workflow_id
      ),
      status = case
        when (select count(*) from public.reports where workflow_id = new.workflow_id) >= 3
          then 'hidden'
        else status
      end
  where id = new.workflow_id;
  return new;
end;
$$;

drop trigger if exists trg_new_report on public.reports;
create trigger trg_new_report
  after insert on public.reports
  for each row execute function public.handle_new_report();

-- 7. Waitlist / newsletter emails (for organic traffic capture)
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  created_at timestamptz default now()
);

-- Enable Row Level Security (RLS) on every table
alter table public.profiles enable row level security;
alter table public.workflows enable row level security;
alter table public.workflow_votes enable row level security;
alter table public.bookmarks enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
alter table public.newsletter_subscribers enable row level security;

-- Public read policies
create policy "Public read profiles" on public.profiles
  for select using (true);

create policy "Public read active workflows" on public.workflows
  for select using (status = 'active');

create policy "Public read comments" on public.comments
  for select using (true);

-- Authenticated write policies
create policy "Users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Authenticated users create workflows" on public.workflows
  for insert with check (auth.uid() = author_id);

create policy "Authors update own workflows" on public.workflows
  for update using (auth.uid() = author_id);

create policy "Users manage own votes" on public.workflow_votes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own bookmarks" on public.bookmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Authenticated users post comments" on public.comments
  for insert with check (auth.uid() = author_id);

create policy "Authenticated users file reports" on public.reports
  for insert with check (auth.uid() = reporter_id);

create policy "Anyone can join newsletter" on public.newsletter_subscribers
  for insert with check (char_length(email) between 5 and 200);
