-- ӨНӨӨДӨР. PostgreSQL / Supabase Production Schema Foundation
-- Run this SQL in your Supabase SQL Editor when switching from local server storage to Supabase.

create extension if not exists "pgcrypto";

create table if not exists public.sources (
  id text primary key,
  name text not null,
  short_code text not null,
  country text not null check (country in ('Монгол', 'Олон улс')),
  country_detail text not null default '',
  description text not null default '',
  ownership_demo text not null default '',
  factuality_demo_score integer not null default 80 check (factuality_demo_score between 0 and 100),
  lean text not null check (lean in ('left', 'center-left', 'center', 'center-right', 'right')),
  lean_position integer not null default 0 check (lean_position between -100 and 100),
  lean_label text not null default 'Төв',
  article_count integer not null default 0,
  categories text[] not null default '{}',
  website text not null default '',
  status text not null default 'active' check (status in ('active', 'inactive')),
  founded_year text not null default '',
  methodology_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.articles (
  id text primary key,
  title text not null,
  subtitle text not null default '',
  summary text not null default '',
  content text[] not null default '{}',
  structured_body jsonb,
  category text not null,
  author text not null,
  source_id text references public.sources(id) on delete set null,
  source_name text not null,
  image text not null default '',
  image_caption text,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  read_time_minutes integer not null default 4,
  tags text[] not null default '{}',
  topic_slugs text[] not null default '{}',
  event_id text,
  -- Real engagement metrics (never overwritten by display overrides)
  real_views integer not null default 0 check (real_views >= 0),
  real_likes integer not null default 0 check (real_likes >= 0),
  -- Optional admin display overrides (public shows COALESCE(override, real))
  display_views_override integer check (display_views_override is null or display_views_override >= 0),
  display_likes_override integer check (display_likes_override is null or display_likes_override >= 0),
  display_comments_override integer check (display_comments_override is null or display_comments_override >= 0),
  is_breaking boolean not null default false,
  is_trending boolean not null default false,
  is_hero_featured boolean not null default false,
  status text not null default 'draft' check (status in ('published', 'draft', 'unpublished')),
  related_sources jsonb not null default '[]'::jsonb
);

create table if not exists public.comments (
  id text primary key,
  article_id text not null references public.articles(id) on delete cascade,
  author_name text not null default 'Зочин уншигч',
  is_anonymous boolean not null default true,
  content text not null,
  created_at timestamptz not null default now(),
  likes integer not null default 0 check (likes >= 0),
  status text not null default 'approved' check (status in ('approved', 'hidden'))
);

create table if not exists public.comment_replies (
  id text primary key,
  comment_id text not null references public.comments(id) on delete cascade,
  author_name text not null default 'Зочин уншигч',
  is_anonymous boolean not null default true,
  content text not null,
  created_at timestamptz not null default now(),
  likes integer not null default 0 check (likes >= 0)
);

create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  breaking_ticker_enabled boolean not null default true,
  allow_anonymous_comments boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Public-safe view resolving display overrides without exposing internal overrides/drafts
create or replace view public.public_articles as
select
  a.id,
  a.title,
  a.subtitle,
  a.summary,
  a.content,
  a.structured_body,
  a.category,
  a.author,
  a.source_id,
  a.source_name,
  a.image,
  a.image_caption,
  a.published_at,
  a.updated_at,
  a.read_time_minutes,
  a.tags,
  a.topic_slugs,
  a.event_id,
  coalesce(a.display_views_override, a.real_views) as views,
  coalesce(a.display_likes_override, a.real_likes) as likes,
  coalesce(
    a.display_comments_override,
    (
      select count(*)::integer
      from public.comments c
      where c.article_id = a.id and c.status = 'approved'
    )
  ) as comment_count,
  a.is_breaking,
  a.is_trending,
  a.is_hero_featured,
  a.status,
  a.related_sources
from public.articles a
where a.status = 'published';

alter table public.sources enable row level security;
alter table public.articles enable row level security;
alter table public.comments enable row level security;
alter table public.comment_replies enable row level security;
alter table public.site_settings enable row level security;

-- Public read policies (admin writes run through authenticated server or Supabase admin role)
create policy "Public read active sources" on public.sources
  for select using (status = 'active');

create policy "Public read published articles" on public.articles
  for select using (status = 'published');

create policy "Public read approved comments" on public.comments
  for select using (status = 'approved');

create policy "Public read replies of approved comments" on public.comment_replies
  for select using (
    exists (
      select 1 from public.comments c
      where c.id = comment_id and c.status = 'approved'
    )
  );

-- Supabase Storage bucket & RLS policies for custom article images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'article-images',
  'article-images',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read article images" on storage.objects;
create policy "Public read article images" on storage.objects
  for select using (
    bucket_id = 'article-images'
    and (
      auth.role() = 'service_role'
      or coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin'
      or exists (
        select 1 from public.articles a
        where a.status = 'published'
          and a.image like '%' || storage.objects.name
      )
    )
  );

drop policy if exists "Admin insert article images" on storage.objects;
create policy "Admin insert article images" on storage.objects
  for insert with check (
    bucket_id = 'article-images'
    and (
      auth.role() = 'service_role'
      or coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin'
    )
  );

drop policy if exists "Admin update article images" on storage.objects;
create policy "Admin update article images" on storage.objects
  for update using (
    bucket_id = 'article-images'
    and (
      auth.role() = 'service_role'
      or coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin'
    )
  );

drop policy if exists "Admin delete article images" on storage.objects;
create policy "Admin delete article images" on storage.objects
  for delete using (
    bucket_id = 'article-images'
    and (
      auth.role() = 'service_role'
      or coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin'
    )
  );
