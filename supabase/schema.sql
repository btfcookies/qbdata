-- QBData schema. Run once in the Supabase SQL editor, then run seed.sql.
-- All page writes go through save_guide(); the tables are read-only to clients
-- except comments. Admin actions go through api/admin.ts with the service role.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Lowercase only, so "unique" also means unique regardless of case.
  username text not null unique check (
    username ~ '^[a-z0-9_]{3,20}$' and username not in ('admin', 'moderator', 'qbdata')
  ),
  is_admin boolean not null default false,
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

-- The username is the local part of the account's synthetic email. The domain must match EMAIL_DOMAIN in
-- src/auth.tsx: any other address is refused, so the Auth API cannot be used to claim names.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_username text := split_part(new.email, '@', 1);
begin
  if new.email is distinct from v_username || '@qbdata.vercel.app' then
    raise exception 'invalid_email';
  end if;
  insert into public.profiles (id, username) values (new.id, v_username);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- An account's email can only follow its username (change_username), never be set freely through the Auth API.
create function public.guard_user_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from
    (select username from public.profiles where id = new.id) || '@qbdata.vercel.app'
  then
    raise exception 'email_change_not_allowed';
  end if;
  return new;
end $$;

create trigger on_auth_user_email_change
  before update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function public.guard_user_email();

create table public.guides (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title text not null,
  -- Keep level and category in step with src/taxonomy.ts.
  level text not null check (level in ('middle-school', 'high-school', 'college')),
  category text not null check (category in (
    'literature', 'history', 'science', 'fine-arts', 'religion', 'mythology',
    'philosophy', 'social-science', 'geography', 'current-events', 'pop-culture'
  )),
  current_revision bigint,
  -- Set for articles republished from elsewhere: the original's address. Such guides are read-only.
  source_url text check (source_url ~ '^https://'),
  updated_at timestamptz not null default now(),
  search tsvector not null default ''
);

create index guides_section_idx on public.guides (level, category, title);
create index guides_search_idx on public.guides using gin (search);

create table public.revisions (
  id bigint generated always as identity primary key,
  guide_id bigint not null references public.guides (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 150),
  level text not null,
  category text not null,
  content jsonb not null check (
    content ->> 'type' is not distinct from 'doc' and octet_length(content::text) <= 200000
  ),
  chars integer not null,
  summary text not null default '' check (char_length(summary) <= 200),
  author_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index revisions_guide_idx on public.revisions (guide_id, id desc);
create index revisions_recent_idx on public.revisions (created_at desc);

alter table public.guides
  add constraint guides_current_revision_fkey
  foreign key (current_revision) references public.revisions (id);

create table public.comments (
  id bigint generated always as identity primary key,
  guide_id bigint not null references public.guides (id) on delete cascade,
  parent_id bigint,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  quote text check (char_length(quote) <= 300),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, guide_id),
  -- A reply belongs to the same guide as its parent. Admin deletes take replies with them;
  -- users cannot delete a comment that has replies (see delete_own_comment).
  foreign key (parent_id, guide_id) references public.comments (id, guide_id) on delete cascade
);

create index comments_guide_idx on public.comments (guide_id, id);

-- Banned accounts can read but not write. Triggers, so security definer functions are covered too.
create function public.reject_banned() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.profiles where id = auth.uid() and banned) then
    raise exception 'banned';
  end if;
  return coalesce(new, old);
end $$;

create trigger reject_banned before insert or update or delete on public.comments
  for each row execute function public.reject_banned();
create trigger reject_banned before insert on public.revisions
  for each row execute function public.reject_banned();
create trigger reject_banned before update on public.profiles
  for each row execute function public.reject_banned();

-- Internal: appends a revision and makes it current. Not callable by clients.
create function public.write_revision(
  p_guide_id bigint, p_title text, p_level text, p_category text, p_content jsonb, p_summary text, p_author uuid
) returns void
language plpgsql set search_path = '' as $$
declare
  v_text text;
  v_revision bigint;
begin
  select coalesce(string_agg(t #>> '{}', ' '), '') into v_text
  from jsonb_path_query(p_content, 'strict $.**.text') as t;

  insert into public.revisions (guide_id, title, level, category, content, chars, summary, author_id)
  values (p_guide_id, p_title, p_level, p_category, p_content, char_length(v_text), p_summary, p_author)
  returning id into v_revision;

  update public.guides set
    title = p_title,
    level = p_level,
    category = p_category,
    current_revision = v_revision,
    updated_at = now(),
    search = setweight(to_tsvector('english', p_title), 'A') || to_tsvector('english', v_text)
  where id = p_guide_id;
end $$;

-- Internal: creates a guide under a unique slug.
create function public.create_guide(
  p_title text, p_level text, p_category text, p_content jsonb, p_summary text, p_author uuid
) returns text
language plpgsql set search_path = '' as $$
declare
  v_base text;
  v_slug text;
  v_id bigint;
  n integer := 1;
begin
  v_base := left(trim(both '-' from regexp_replace(
    lower(regexp_replace(normalize(p_title, NFKD), '[\u0300-\u036f]', '', 'g')),
    '[^a-z0-9]+', '-', 'g')), 80);
  if v_base = '' then v_base := 'guide'; end if;
  v_slug := v_base;
  loop
    insert into public.guides (slug, title, level, category) values (v_slug, p_title, p_level, p_category)
    on conflict (slug) do nothing
    returning id into v_id;
    exit when v_id is not null;
    n := n + 1;
    v_slug := v_base || '-' || n;
  end loop;
  perform public.write_revision(v_id, p_title, p_level, p_category, p_content, p_summary, p_author);
  return v_slug;
end $$;

-- The only client write path for pages. p_guide_id null creates a guide.
-- p_base_revision must be the revision the editor started from, else 'edit_conflict'.
create function public.save_guide(
  p_guide_id bigint, p_base_revision bigint, p_title text, p_level text, p_category text,
  p_content jsonb, p_summary text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_title text := btrim(p_title);
  v_current bigint;
  v_slug text;
  v_source text;
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;

  if p_guide_id is null then
    return public.create_guide(v_title, p_level, p_category, p_content, coalesce(p_summary, ''), auth.uid());
  end if;

  select current_revision, slug, source_url into v_current, v_slug, v_source
  from public.guides where id = p_guide_id for update;
  if not found then
    raise exception 'guide_not_found';
  end if;
  if v_source is not null then
    raise exception 'guide_locked';
  end if;
  if v_current is distinct from p_base_revision then
    raise exception 'edit_conflict';
  end if;

  perform public.write_revision(p_guide_id, v_title, p_level, p_category, p_content, coalesce(p_summary, ''), auth.uid());
  return v_slug;
end $$;

-- The username is both profiles.username and the local part of the account's email, so both change together.
-- The profiles constraints reject invalid (23514) and taken (23505) names.
create function public.change_username(p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_username text := lower(p_username);
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;

  update public.profiles set username = v_username where id = auth.uid();
  update auth.users set email = v_username || '@' || split_part(email, '@', 2), updated_at = now()
  where id = auth.uid()
  returning email into v_email;
  update auth.identities set identity_data = jsonb_set(identity_data, '{email}', to_jsonb(v_email)), updated_at = now()
  where user_id = auth.uid() and provider = 'email';
end $$;

create function public.search_guides(q text)
returns table (slug text, title text, level text, category text, updated_at timestamptz)
language sql stable set search_path = '' as $$
  select g.slug, g.title, g.level, g.category, g.updated_at
  from public.guides g
  where btrim(q) <> ''
    and (position(lower(btrim(q)) in lower(g.title)) > 0 or g.search @@ websearch_to_tsquery('english', q))
  order by
    position(lower(btrim(q)) in lower(g.title)) > 0 desc,
    ts_rank(g.search, websearch_to_tsquery('english', q)) desc,
    g.title
  limit 50
$$;

-- Access rules
alter table public.profiles enable row level security;
alter table public.guides enable row level security;
alter table public.revisions enable row level security;
alter table public.comments enable row level security;

create policy read_profiles on public.profiles for select using (true);
create policy read_guides on public.guides for select using (true);
create policy read_revisions on public.revisions for select using (true);
create policy read_comments on public.comments for select using (true);
create policy add_comment on public.comments for insert to authenticated
  with check (author_id = auth.uid());
-- Anyone signed in may resolve or reopen; the column grant limits updates to "resolved".
create policy resolve_comment on public.comments for update to authenticated
  using (true) with check (true);
-- A function, because a policy cannot query its own table directly.
create function public.has_replies(comment_id bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.comments where parent_id = comment_id)
$$;
create policy delete_own_comment on public.comments for delete to authenticated
  using (author_id = auth.uid() and not public.has_replies(id));

revoke all on public.profiles, public.guides, public.revisions, public.comments from anon, authenticated;
grant select on public.profiles, public.guides, public.revisions, public.comments to anon, authenticated;
grant insert (guide_id, parent_id, body, quote) on public.comments to authenticated;
grant update (resolved) on public.comments to authenticated;
grant delete on public.comments to authenticated;
grant select on public.profiles, public.guides, public.comments to service_role;
grant update (banned) on public.profiles to service_role;
grant delete on public.guides, public.comments to service_role;

revoke execute on function
  public.write_revision(bigint, text, text, text, jsonb, text, uuid),
  public.create_guide(text, text, text, jsonb, text, uuid),
  public.save_guide(bigint, bigint, text, text, text, jsonb, text),
  public.change_username(text),
  public.handle_new_user(),
  public.guard_user_email(),
  public.reject_banned()
from public, anon, authenticated;
grant execute on function public.save_guide(bigint, bigint, text, text, text, jsonb, text) to authenticated;
grant execute on function public.change_username(text) to authenticated;
