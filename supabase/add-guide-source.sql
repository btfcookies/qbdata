-- For a database created before guides had a source. Safe to run again. New databases only need schema.sql.
begin;

alter table public.guides
  add column if not exists source_url text check (source_url ~ '^https://');

create or replace function public.save_guide(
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

-- So the API sees the new column without a restart.
notify pgrst, 'reload schema';

commit;
