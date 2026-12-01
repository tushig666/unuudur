-- ӨНӨӨДӨР. — Non-Destructive Production PostgreSQL / Supabase Migration
-- Safe to run on both fresh databases and existing databases that already ran supabase/schema.sql.
-- Apply in Supabase Dashboard -> SQL Editor.

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. CORE EDITORIAL & COMMUNITY TABLES (Preserved + Hardened)
-- ============================================================================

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
  article_count integer not null default 0 check (article_count >= 0),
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
  read_time_minutes integer not null default 4 check (read_time_minutes between 1 and 60),
  tags text[] not null default '{}',
  topic_slugs text[] not null default '{}',
  event_id text,
  real_views integer not null default 0 check (real_views >= 0),
  real_likes integer not null default 0 check (real_likes >= 0),
  display_views_override integer check (display_views_override is null or display_views_override >= 0),
  display_likes_override integer check (display_likes_override is null or display_likes_override >= 0),
  display_comments_override integer check (display_comments_override is null or display_comments_override >= 0),
  is_breaking boolean not null default false,
  is_trending boolean not null default false,
  is_hero_featured boolean not null default false,
  status text not null default 'draft' check (status in ('published', 'draft', 'unpublished')),
  related_sources jsonb not null default '[]'::jsonb
);

-- Non-destructive column guards in case articles existed from an earlier revision
alter table public.articles add column if not exists structured_body jsonb;
alter table public.articles add column if not exists image_caption text;
alter table public.articles add column if not exists topic_slugs text[] not null default '{}';
alter table public.articles add column if not exists event_id text;
alter table public.articles add column if not exists display_views_override integer;
alter table public.articles add column if not exists display_likes_override integer;
alter table public.articles add column if not exists display_comments_override integer;
alter table public.articles add column if not exists is_hero_featured boolean not null default false;
alter table public.articles add column if not exists related_sources jsonb not null default '[]'::jsonb;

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

-- ============================================================================
-- 2. EDITORIAL INTELLIGENCE, ANALYTICS & ADMIN TABLES (New)
-- ============================================================================

create table if not exists public.trending_topics (
  slug text primary key,
  title text not null,
  description text not null default '',
  category text not null check (
    category in (
      'mongolia', 'world', 'politics', 'economy', 'business',
      'technology', 'society', 'science', 'sports', 'culture', 'hov-jiv'
    )
  ),
  article_count integer not null default 0 check (article_count >= 0),
  growth_percent integer not null default 0,
  trend_series jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coverage_events (
  id text primary key,
  title text not null,
  summary text not null default '',
  category text not null check (
    category in (
      'mongolia', 'world', 'politics', 'economy', 'business',
      'technology', 'society', 'science', 'sports', 'culture', 'hov-jiv'
    )
  ),
  updated_at timestamptz not null default now(),
  total_articles integer not null default 0 check (total_articles >= 0),
  publication_count integer not null default 0 check (publication_count >= 0),
  distribution jsonb not null default '{"left":33,"center":34,"right":33}'::jsonb,
  timeline jsonb not null default '[]'::jsonb,
  coverages jsonb not null default '[]'::jsonb,
  primary_article_id text references public.articles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.blindspots (
  id text primary key,
  title text not null,
  summary text not null default '',
  category text not null check (
    category in (
      'mongolia', 'world', 'politics', 'economy', 'business',
      'technology', 'society', 'science', 'sports', 'culture', 'hov-jiv'
    )
  ),
  blindspot_type text not null check (
    blindspot_type in ('domestic-focus', 'international-focus', 'niche-focus')
  ),
  blindspot_label text not null default '',
  publication_count integer not null default 0 check (publication_count >= 0),
  total_tracked_outlets integer not null default 1 check (total_tracked_outlets >= 0),
  coverage_share_percent integer not null default 0 check (coverage_share_percent between 0 and 100),
  distribution jsonb not null default '{"mongolian":0,"international":0,"independent":0}'::jsonb,
  published_window text not null default '',
  timeline jsonb not null default '[]'::jsonb,
  related_articles jsonb not null default '[]'::jsonb,
  primary_article_id text references public.articles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.digest_items (
  id text primary key,
  sort_order integer not null default 1 check (sort_order >= 1),
  section text not null check (
    section in ('Гол үйл явдал', 'Дотоод мэдээ', 'Дэлхий дахин', 'Эдийн засаг', 'Технологи')
  ),
  title text not null,
  summary text not null default '',
  key_takeaway text not null default '',
  article_id text not null references public.articles(id) on delete cascade,
  source_count integer not null default 1 check (source_count >= 0),
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_stats (
  id integer primary key default 1 check (id = 1),
  total_site_views bigint not null default 0 check (total_site_views >= 0),
  analytics jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_auth (
  id integer primary key default 1 check (id = 1),
  admin_email text not null,
  password_salt text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.revoked_admin_tokens (
  jti text primary key,
  expires_at timestamptz not null,
  revoked_at timestamptz not null default now()
);

-- Seed singleton rows non-destructively
insert into public.site_settings (id, breaking_ticker_enabled, allow_anonymous_comments)
values (1, true, true)
on conflict (id) do nothing;

insert into public.site_stats (id, total_site_views, analytics)
values (1, 0, '{}'::jsonb)
on conflict (id) do nothing;

insert into public.sources (
  id, name, short_code, country, country_detail, description, ownership_demo,
  factuality_demo_score, lean, lean_position, lean_label, article_count,
  categories, website, status, founded_year, methodology_note
)
values (
  'unuudur',
  'ӨНӨӨДӨР.',
  'ӨН',
  'Монгол',
  'Монгол Улс · Улаанбаатар',
  'Бие даасан дижитал редакци болон олон эх сурвалжийн харьцуулалт.',
  'Бие даасан редакци',
  92,
  'center',
  0,
  'Төв (Жишээ)',
  0,
  array['mongolia', 'politics', 'economy', 'technology', 'society'],
  'https://unuudur.mn',
  'active',
  '2026',
  'Редакцийн шинжилгээний үзүүлэлт.'
)
on conflict (id) do nothing;

-- ============================================================================
-- 3. INDEXES
-- ============================================================================

create index if not exists idx_sources_status on public.sources (status);
create index if not exists idx_articles_status_published_at on public.articles (status, published_at desc);
create index if not exists idx_articles_category_status on public.articles (category, status);
create index if not exists idx_articles_source_id on public.articles (source_id);
create index if not exists idx_articles_event_id on public.articles (event_id);
create index if not exists idx_articles_topic_slugs_gin on public.articles using gin (topic_slugs);
create index if not exists idx_comments_article_status on public.comments (article_id, status, created_at desc);
create index if not exists idx_comment_replies_comment_id on public.comment_replies (comment_id, created_at asc);
create index if not exists idx_trending_topics_category on public.trending_topics (category);
create index if not exists idx_coverage_events_updated_at on public.coverage_events (updated_at desc);
create index if not exists idx_coverage_events_primary_article on public.coverage_events (primary_article_id);
create index if not exists idx_blindspots_category on public.blindspots (category);
create index if not exists idx_blindspots_primary_article on public.blindspots (primary_article_id);
create index if not exists idx_digest_items_sort_order on public.digest_items (sort_order asc, published_at desc);
create index if not exists idx_digest_items_article_id on public.digest_items (article_id);
create index if not exists idx_revoked_admin_tokens_expires_at on public.revoked_admin_tokens (expires_at);

-- ============================================================================
-- 4. PUBLIC-SAFE VIEW
-- ============================================================================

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

-- ============================================================================
-- 5. ROW LEVEL SECURITY & ACCESS POLICIES
-- ============================================================================

alter table public.sources enable row level security;
alter table public.articles enable row level security;
alter table public.comments enable row level security;
alter table public.comment_replies enable row level security;
alter table public.site_settings enable row level security;
alter table public.trending_topics enable row level security;
alter table public.coverage_events enable row level security;
alter table public.blindspots enable row level security;
alter table public.digest_items enable row level security;
alter table public.site_stats enable row level security;
alter table public.admin_auth enable row level security;
alter table public.revoked_admin_tokens enable row level security;

-- Public read-only policies for published/active content
drop policy if exists "Public read active sources" on public.sources;
create policy "Public read active sources" on public.sources
  for select using (status = 'active');

drop policy if exists "Public read published articles" on public.articles;
create policy "Public read published articles" on public.articles
  for select using (status = 'published');

drop policy if exists "Public read approved comments" on public.comments;
create policy "Public read approved comments" on public.comments
  for select using (status = 'approved');

drop policy if exists "Public read replies of approved comments" on public.comment_replies;
create policy "Public read replies of approved comments" on public.comment_replies
  for select using (
    exists (
      select 1 from public.comments c
      where c.id = comment_id and c.status = 'approved'
    )
  );

drop policy if exists "Public read trending topics" on public.trending_topics;
create policy "Public read trending topics" on public.trending_topics
  for select using (true);

drop policy if exists "Public read coverage events" on public.coverage_events;
create policy "Public read coverage events" on public.coverage_events
  for select using (true);

drop policy if exists "Public read blindspots" on public.blindspots;
create policy "Public read blindspots" on public.blindspots
  for select using (true);

drop policy if exists "Public read digest items" on public.digest_items;
create policy "Public read digest items" on public.digest_items
  for select using (true);

-- Note: site_settings, site_stats, admin_auth, and revoked_admin_tokens have RLS enabled
-- with NO anon/authenticated policies, locking them strictly to server-side service_role.

-- ============================================================================
-- 6. ATOMIC POSTGRESQL RPC FUNCTIONS (Server-Side Only)
-- ============================================================================

create or replace function public.increment_article_view(p_article_id text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_real_views integer;
  v_override integer;
begin
  update public.articles
  set real_views = real_views + 1
  where id = p_article_id and status = 'published'
  returning real_views, display_views_override
  into v_real_views, v_override;

  if not found then
    return null;
  end if;

  insert into public.site_stats (id, total_site_views, analytics, updated_at)
  values (1, 1, '{}'::jsonb, now())
  on conflict (id) do update
  set
    total_site_views = public.site_stats.total_site_views + 1,
    updated_at = now();

  return coalesce(v_override, v_real_views);
end;
$$;

revoke all on function public.increment_article_view(text) from public, anon, authenticated;
grant execute on function public.increment_article_view(text) to service_role;

create or replace function public.import_editorial_bundle(bundle jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_inserted boolean;
  v_sources_created integer := 0;
  v_sources_updated integer := 0;
  v_topics_created integer := 0;
  v_topics_updated integer := 0;
  v_articles_created integer := 0;
  v_articles_updated integer := 0;
  v_events_created integer := 0;
  v_events_updated integer := 0;
  v_blindspots_created integer := 0;
  v_blindspots_updated integer := 0;
  v_digest_created integer := 0;
  v_digest_updated integer := 0;
  v_cat text;
begin
  if bundle is null or jsonb_typeof(bundle) <> 'object' then
    raise exception 'Invalid editorial bundle: JSON object required';
  end if;

  -- 1. Sources
  for v_item in select * from jsonb_array_elements(coalesce(bundle->'sources', '[]'::jsonb))
  loop
    insert into public.sources (
      id, name, short_code, country, country_detail, description,
      ownership_demo, factuality_demo_score, lean, lean_position, lean_label,
      article_count, categories, website, status, founded_year, methodology_note,
      updated_at
    )
    values (
      v_item->>'id',
      v_item->>'name',
      coalesce(nullif(v_item->>'shortCode', ''), 'ЭХ'),
      coalesce(nullif(v_item->>'country', ''), 'Монгол'),
      coalesce(v_item->>'countryDetail', ''),
      coalesce(v_item->>'description', ''),
      coalesce(v_item->>'ownershipDemo', 'Бие даасан редакци'),
      coalesce((v_item->>'factualityDemoScore')::integer, 85),
      coalesce(nullif(v_item->>'lean', ''), 'center'),
      coalesce((v_item->>'leanPosition')::integer, 0),
      coalesce(nullif(v_item->>'leanLabel', ''), 'Төв (Жишээ)'),
      coalesce((v_item->>'articleCount')::integer, 0),
      coalesce(array(select jsonb_array_elements_text(coalesce(v_item->'categories', '[]'::jsonb))), '{}'::text[]),
      coalesce(v_item->>'website', ''),
      coalesce(nullif(v_item->>'status', ''), 'active'),
      coalesce(v_item->>'foundedYear', '2026'),
      coalesce(v_item->>'methodologyNote', ''),
      now()
    )
    on conflict (id) do update set
      name = excluded.name,
      short_code = excluded.short_code,
      country = excluded.country,
      country_detail = excluded.country_detail,
      description = excluded.description,
      ownership_demo = excluded.ownership_demo,
      factuality_demo_score = excluded.factuality_demo_score,
      lean = excluded.lean,
      lean_position = excluded.lean_position,
      lean_label = excluded.lean_label,
      article_count = excluded.article_count,
      categories = excluded.categories,
      website = excluded.website,
      status = excluded.status,
      founded_year = excluded.founded_year,
      methodology_note = excluded.methodology_note,
      updated_at = now()
    returning (xmax = 0) into v_inserted;

    if v_inserted then v_sources_created := v_sources_created + 1;
    else v_sources_updated := v_sources_updated + 1;
    end if;
  end loop;

  -- 2. Trending Topics
  for v_item in select * from jsonb_array_elements(coalesce(bundle->'topics', '[]'::jsonb))
  loop
    insert into public.trending_topics (
      slug, title, description, category, article_count, growth_percent, trend_series, updated_at
    )
    values (
      v_item->>'slug',
      v_item->>'title',
      coalesce(v_item->>'description', ''),
      v_item->>'category',
      coalesce((v_item->>'articleCount')::integer, 0),
      coalesce((v_item->>'growthPercent')::integer, 0),
      coalesce(v_item->'trendSeries', '[]'::jsonb),
      now()
    )
    on conflict (slug) do update set
      title = excluded.title,
      description = excluded.description,
      category = excluded.category,
      article_count = excluded.article_count,
      growth_percent = excluded.growth_percent,
      trend_series = excluded.trend_series,
      updated_at = now()
    returning (xmax = 0) into v_inserted;

    if v_inserted then v_topics_created := v_topics_created + 1;
    else v_topics_updated := v_topics_updated + 1;
    end if;
  end loop;

  -- 3. Articles (Preserves real_views & real_likes on conflict update)
  for v_item in select * from jsonb_array_elements(coalesce(bundle->'articles', '[]'::jsonb))
  loop
    v_cat := v_item->>'category';
    if v_cat not in (
      'mongolia', 'world', 'politics', 'economy', 'business',
      'technology', 'society', 'science', 'sports', 'culture', 'hov-jiv'
    ) then
      raise exception 'Invalid article category: %', v_cat;
    end if;

    insert into public.articles (
      id, title, subtitle, summary, content, structured_body, category,
      author, source_id, source_name, image, image_caption,
      published_at, updated_at, read_time_minutes, tags, topic_slugs, event_id,
      real_views, real_likes,
      display_views_override, display_likes_override, display_comments_override,
      is_breaking, is_trending, is_hero_featured, status, related_sources
    )
    values (
      v_item->>'id',
      v_item->>'title',
      coalesce(v_item->>'subtitle', ''),
      coalesce(v_item->>'summary', ''),
      coalesce(array(select jsonb_array_elements_text(coalesce(v_item->'content', '[]'::jsonb))), '{}'::text[]),
      case when v_item ? 'structuredBody' and jsonb_typeof(v_item->'structuredBody') = 'array' then v_item->'structuredBody' else null end,
      v_cat,
      coalesce(nullif(v_item->>'author', ''), 'Редакцийн баг'),
      nullif(v_item->>'sourceId', ''),
      coalesce(nullif(v_item->>'sourceName', ''), 'ӨНӨӨДӨР.'),
      coalesce(v_item->>'image', ''),
      nullif(v_item->>'imageCaption', ''),
      coalesce((v_item->>'publishedAt')::timestamptz, now()),
      coalesce((v_item->>'updatedAt')::timestamptz, now()),
      coalesce((v_item->>'readTimeMinutes')::integer, 4),
      coalesce(array(select jsonb_array_elements_text(coalesce(v_item->'tags', '[]'::jsonb))), '{}'::text[]),
      coalesce(array(select jsonb_array_elements_text(coalesce(v_item->'topicSlugs', '[]'::jsonb))), '{}'::text[]),
      nullif(v_item->>'eventId', ''),
      0,
      0,
      case when jsonb_typeof(v_item->'displayViewsOverride') = 'number' then (v_item->>'displayViewsOverride')::integer else null end,
      case when jsonb_typeof(v_item->'displayLikesOverride') = 'number' then (v_item->>'displayLikesOverride')::integer else null end,
      case when jsonb_typeof(v_item->'displayCommentsOverride') = 'number' then (v_item->>'displayCommentsOverride')::integer else null end,
      coalesce((v_item->>'isBreaking')::boolean, false),
      coalesce((v_item->>'isTrending')::boolean, false),
      coalesce((v_item->>'isHeroFeatured')::boolean, false),
      coalesce(nullif(v_item->>'status', ''), 'published'),
      coalesce(v_item->'relatedSources', '[]'::jsonb)
    )
    on conflict (id) do update set
      title = excluded.title,
      subtitle = excluded.subtitle,
      summary = excluded.summary,
      content = excluded.content,
      structured_body = excluded.structured_body,
      category = excluded.category,
      author = excluded.author,
      source_id = excluded.source_id,
      source_name = excluded.source_name,
      image = excluded.image,
      image_caption = excluded.image_caption,
      published_at = excluded.published_at,
      updated_at = excluded.updated_at,
      read_time_minutes = excluded.read_time_minutes,
      tags = excluded.tags,
      topic_slugs = excluded.topic_slugs,
      event_id = excluded.event_id,
      display_views_override = excluded.display_views_override,
      display_likes_override = excluded.display_likes_override,
      display_comments_override = excluded.display_comments_override,
      is_breaking = excluded.is_breaking,
      is_trending = excluded.is_trending,
      is_hero_featured = excluded.is_hero_featured,
      status = excluded.status,
      related_sources = excluded.related_sources
    returning (xmax = 0) into v_inserted;

    if v_inserted then v_articles_created := v_articles_created + 1;
    else v_articles_updated := v_articles_updated + 1;
    end if;
  end loop;

  -- 4. Coverage Events
  for v_item in select * from jsonb_array_elements(coalesce(bundle->'coverageEvents', '[]'::jsonb))
  loop
    insert into public.coverage_events (
      id, title, summary, category, updated_at, total_articles, publication_count,
      distribution, timeline, coverages, primary_article_id
    )
    values (
      v_item->>'id',
      v_item->>'title',
      coalesce(v_item->>'summary', ''),
      v_item->>'category',
      coalesce((v_item->>'updatedAt')::timestamptz, now()),
      coalesce((v_item->>'totalArticles')::integer, 0),
      coalesce((v_item->>'publicationCount')::integer, 0),
      coalesce(v_item->'distribution', '{"left":33,"center":34,"right":33}'::jsonb),
      coalesce(v_item->'timeline', '[]'::jsonb),
      coalesce(v_item->'coverages', '[]'::jsonb),
      nullif(v_item->>'primaryArticleId', '')
    )
    on conflict (id) do update set
      title = excluded.title,
      summary = excluded.summary,
      category = excluded.category,
      updated_at = excluded.updated_at,
      total_articles = excluded.total_articles,
      publication_count = excluded.publication_count,
      distribution = excluded.distribution,
      timeline = excluded.timeline,
      coverages = excluded.coverages,
      primary_article_id = excluded.primary_article_id
    returning (xmax = 0) into v_inserted;

    if v_inserted then v_events_created := v_events_created + 1;
    else v_events_updated := v_events_updated + 1;
    end if;
  end loop;

  -- 5. Blindspots
  for v_item in select * from jsonb_array_elements(coalesce(bundle->'blindspots', '[]'::jsonb))
  loop
    insert into public.blindspots (
      id, title, summary, category, blindspot_type, blindspot_label,
      publication_count, total_tracked_outlets, coverage_share_percent,
      distribution, published_window, timeline, related_articles, primary_article_id,
      updated_at
    )
    values (
      v_item->>'id',
      v_item->>'title',
      coalesce(v_item->>'summary', ''),
      v_item->>'category',
      v_item->>'blindspotType',
      coalesce(v_item->>'blindspotLabel', ''),
      coalesce((v_item->>'publicationCount')::integer, 0),
      coalesce((v_item->>'totalTrackedOutlets')::integer, 1),
      coalesce((v_item->>'coverageSharePercent')::integer, 0),
      coalesce(v_item->'distribution', '{"mongolian":0,"international":0,"independent":0}'::jsonb),
      coalesce(v_item->>'publishedWindow', ''),
      coalesce(v_item->'timeline', '[]'::jsonb),
      coalesce(v_item->'relatedArticles', '[]'::jsonb),
      nullif(v_item->>'primaryArticleId', ''),
      now()
    )
    on conflict (id) do update set
      title = excluded.title,
      summary = excluded.summary,
      category = excluded.category,
      blindspot_type = excluded.blindspot_type,
      blindspot_label = excluded.blindspot_label,
      publication_count = excluded.publication_count,
      total_tracked_outlets = excluded.total_tracked_outlets,
      coverage_share_percent = excluded.coverage_share_percent,
      distribution = excluded.distribution,
      published_window = excluded.published_window,
      timeline = excluded.timeline,
      related_articles = excluded.related_articles,
      primary_article_id = excluded.primary_article_id,
      updated_at = now()
    returning (xmax = 0) into v_inserted;

    if v_inserted then v_blindspots_created := v_blindspots_created + 1;
    else v_blindspots_updated := v_blindspots_updated + 1;
    end if;
  end loop;

  -- 6. Daily Digest Items
  for v_item in select * from jsonb_array_elements(coalesce(bundle->'digestItems', '[]'::jsonb))
  loop
    insert into public.digest_items (
      id, sort_order, section, title, summary, key_takeaway,
      article_id, source_count, published_at, updated_at
    )
    values (
      v_item->>'id',
      coalesce((v_item->>'order')::integer, 1),
      v_item->>'section',
      v_item->>'title',
      coalesce(v_item->>'summary', ''),
      coalesce(v_item->>'keyTakeaway', ''),
      v_item->>'articleId',
      coalesce((v_item->>'sourceCount')::integer, 1),
      coalesce((v_item->>'publishedAt')::timestamptz, now()),
      now()
    )
    on conflict (id) do update set
      sort_order = excluded.sort_order,
      section = excluded.section,
      title = excluded.title,
      summary = excluded.summary,
      key_takeaway = excluded.key_takeaway,
      article_id = excluded.article_id,
      source_count = excluded.source_count,
      published_at = excluded.published_at,
      updated_at = now()
    returning (xmax = 0) into v_inserted;

    if v_inserted then v_digest_created := v_digest_created + 1;
    else v_digest_updated := v_digest_updated + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'sources', jsonb_build_object('created', v_sources_created, 'updated', v_sources_updated, 'skipped', 0),
    'topics', jsonb_build_object('created', v_topics_created, 'updated', v_topics_updated, 'skipped', 0),
    'articles', jsonb_build_object('created', v_articles_created, 'updated', v_articles_updated, 'skipped', 0),
    'coverageEvents', jsonb_build_object('created', v_events_created, 'updated', v_events_updated, 'skipped', 0),
    'blindspots', jsonb_build_object('created', v_blindspots_created, 'updated', v_blindspots_updated, 'skipped', 0),
    'digestItems', jsonb_build_object('created', v_digest_created, 'updated', v_digest_updated, 'skipped', 0)
  );
end;
$$;

revoke all on function public.import_editorial_bundle(jsonb) from public, anon, authenticated;
grant execute on function public.import_editorial_bundle(jsonb) to service_role;

-- ============================================================================
-- 7. SUPABASE STORAGE BUCKET & RLS POLICIES
-- ============================================================================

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
