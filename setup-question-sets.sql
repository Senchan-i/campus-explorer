begin;

alter table public.question_sets
  add column if not exists published_at timestamptz,
  add column if not exists edit_revision integer not null default 0,
  add column if not exists draft_key uuid;

create unique index if not exists question_sets_draft_key_unique
  on public.question_sets (draft_key);

-- Invoker permissions keep the existing table grants and RLS policies in force.
create or replace function public.save_campus_question_set(
  p_set_id bigint,
  p_problem_id text,
  p_draft_key uuid,
  p_revision integer,
  p_items jsonb,
  p_publish boolean
)
returns table (saved_id bigint, saved_revision integer)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target public.question_sets%rowtype;
  affected integer;
begin
  if p_publish is null or p_revision is null
     or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception '保存内容が不正です。';
  end if;
  if jsonb_array_length(p_items) <> 12 then
    raise exception '出題枠が12枚必要です。';
  end if;
  if exists (
    select 1
    from jsonb_populate_recordset(null::public.set_images, p_items) as item
    left join public.prompts as prompt on prompt.id = item.prompt_id
    where prompt.id is null
       or item.image_type is distinct from prompt.prompt_type
       or item.image_type not in ('change', 'no_change')
       or (item.image_type = 'change'
            and (item.difficulty is null or item.difficulty not between 1 and 5))
       or (item.image_type = 'no_change' and item.difficulty is not null)
       or (p_publish and nullif(btrim(item.image_url), '') is null)
  ) then
    raise exception 'テーマ・難易度を確認してください。完成登録には12枚の画像が必要です。';
  end if;
  if (select count(*) from (
      select item.image_type, item.difficulty
      from jsonb_populate_recordset(null::public.set_images, p_items) as item
      group by item.image_type, item.difficulty
      having count(*) = 2
  ) as matching_groups) <> 6 then
    raise exception '難易度1～5と内容非変化を各2枚にしてください。';
  end if;

  if p_set_id is null then
    if p_draft_key is null or p_revision <> 0
       or not exists (select 1 from public.problems where id::text = p_problem_id) then
      raise exception '元写真を選び直してください。';
    end if;
    insert into public.question_sets (problem_id, draft_key)
      values (p_problem_id, p_draft_key)
      on conflict (draft_key) do nothing
      returning * into target;
    if not found then
      select * into target from public.question_sets
        where draft_key = p_draft_key for update;
    end if;
  else
    select * into target from public.question_sets
      where id = p_set_id for update;
  end if;

  if target.id is null or target.problem_id is distinct from p_problem_id then
    raise exception 'セットを読み込めませんでした。一覧から開き直してください。';
  end if;

  -- Retry a save whose response was lost when the stored snapshot already matches.
  if target.edit_revision = p_revision + 1
     and (target.published_at is not null) = p_publish
     and not exists (
       select 1
       from jsonb_array_elements(p_items) with ordinality as entry(value, position)
       cross join lateral jsonb_populate_record(null::public.set_images, entry.value) as item
       left join public.set_images as stored
         on stored.set_id = target.id and stored.display_order = entry.position
       where stored.id is null
          or stored.prompt_id is distinct from item.prompt_id
          or stored.difficulty is distinct from item.difficulty
          or stored.image_type is distinct from item.image_type
          or stored.image_url is distinct from item.image_url
     ) then
    return query select target.id, target.edit_revision;
    return;
  end if;

  if target.published_at is not null or target.edit_revision <> p_revision then
    raise exception '別の画面でセットが更新されました。一覧から開き直してください。';
  end if;

  if p_set_id is null then
    insert into public.set_images (set_id, display_order, prompt_id, difficulty, image_type, image_url)
      select target.id, entry.position::integer, item.prompt_id,
             item.difficulty, item.image_type, item.image_url
      from jsonb_array_elements(p_items) with ordinality as entry(value, position)
      cross join lateral jsonb_populate_record(null::public.set_images, entry.value) as item;
  else
    -- The existing database rows correspond to display slots 1–12.
    update public.set_images as slot
      set prompt_id = item.prompt_id,
          difficulty = item.difficulty,
          image_type = item.image_type,
          image_url = item.image_url
      from jsonb_array_elements(p_items) with ordinality as entry(value, position)
      cross join lateral jsonb_populate_record(null::public.set_images, entry.value) as item
      where slot.set_id = target.id and slot.display_order = entry.position;
  end if;

  get diagnostics affected = row_count;
  if affected <> 12 then
    raise exception '12枚分を保存できませんでした。テーブルの権限と出題枠を確認してください。';
  end if;

  update public.question_sets as qs
    set edit_revision = qs.edit_revision + 1,
        published_at = case when p_publish then now() else null end
    where qs.id = target.id
    returning qs.* into target;
  if not found then
    raise exception 'セットを更新できませんでした。テーブルの権限を確認してください。';
  end if;

  return query select target.id, target.edit_revision;
end;
$$;

revoke execute on function public.save_campus_question_set(bigint,text,uuid,integer,jsonb,boolean)
  from public;
grant execute on function public.save_campus_question_set(bigint,text,uuid,integer,jsonb,boolean)
  to anon, authenticated;

commit;
