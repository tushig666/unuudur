-- ӨНӨӨДӨР. — Non-Destructive Additive Migration: Add 'hov-jiv' ("ХОВ ЖИВ") category
-- Safe to run on existing production databases without altering or deleting any data.
-- Apply in Supabase Dashboard -> SQL Editor.

do $$
declare
  v_con record;
begin
  -- Update category CHECK constraints on trending_topics, coverage_events, and blindspots
  for v_con in
    select conname, conrelid::regclass as tbl
    from pg_constraint
    where contype = 'c'
      and conrelid in (
        'public.trending_topics'::regclass,
        'public.coverage_events'::regclass,
        'public.blindspots'::regclass
      )
      and pg_get_constraintdef(oid) ilike '%category%'
  loop
    execute format('alter table %s drop constraint if exists %I', v_con.tbl, v_con.conname);
  end loop;

  alter table public.trending_topics
    add constraint trending_topics_category_check
    check (
      category in (
        'mongolia', 'world', 'politics', 'economy', 'business',
        'technology', 'society', 'science', 'sports', 'culture', 'hov-jiv'
      )
    );

  alter table public.coverage_events
    add constraint coverage_events_category_check
    check (
      category in (
        'mongolia', 'world', 'politics', 'economy', 'business',
        'technology', 'society', 'science', 'sports', 'culture', 'hov-jiv'
      )
    );

  alter table public.blindspots
    add constraint blindspots_category_check
    check (
      category in (
        'mongolia', 'world', 'politics', 'economy', 'business',
        'technology', 'society', 'science', 'sports', 'culture', 'hov-jiv'
      )
    );
end
$$;

-- Update atomic bulk import RPC to allow 'hov-jiv'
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
