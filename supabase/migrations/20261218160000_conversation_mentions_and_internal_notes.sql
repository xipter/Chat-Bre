-- ============================================================================
-- Chat Bre — Internal Notes, Mentions (@) & Conversations Page Indexes
-- Postgres 17 / Supabase
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Support internal agent notes on messages
-- ----------------------------------------------------------------------------
alter table public.messages
  add column if not exists is_internal boolean not null default false;

create index if not exists messages_conversation_internal_created_idx
  on public.messages (conversation_id, is_internal, created_at asc);

-- ----------------------------------------------------------------------------
-- 2. Indexes on conversations for Unassigned & Channel-account filters
-- ----------------------------------------------------------------------------
create index if not exists conversations_unassigned_idx
  on public.conversations (workspace_id, last_message_at desc)
  where assigned_agent_id is null and status <> 'resolved';

create index if not exists conversations_workspace_channel_idx
  on public.conversations (workspace_id, channel_id, last_message_at desc);

-- ----------------------------------------------------------------------------
-- 3. Conversation Mentions (@mention in internal notes)
-- ----------------------------------------------------------------------------
create table if not exists public.conversation_mentions (
  id bigint generated always as identity primary key,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  conversation_id bigint not null references public.conversations(id) on delete cascade,
  message_id bigint not null references public.messages(id) on delete cascade,
  mentioned_user_id uuid not null references public.profiles(id) on delete cascade,
  mentioned_by_user_id uuid references public.profiles(id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint conversation_mentions_message_user_unique unique (message_id, mentioned_user_id)
);

create index if not exists conversation_mentions_user_workspace_idx
  on public.conversation_mentions (mentioned_user_id, workspace_id, is_read, created_at desc);
create index if not exists conversation_mentions_conversation_idx
  on public.conversation_mentions (conversation_id);
create index if not exists conversation_mentions_workspace_idx
  on public.conversation_mentions (workspace_id);

revoke all on table public.conversation_mentions from anon;
grant select, insert, update, delete on public.conversation_mentions to authenticated;
grant usage, select on sequence public.conversation_mentions_id_seq to authenticated;

alter table public.conversation_mentions enable row level security;

drop policy if exists conversation_mentions_select_member on public.conversation_mentions;
create policy conversation_mentions_select_member on public.conversation_mentions
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

drop policy if exists conversation_mentions_insert_member on public.conversation_mentions;
create policy conversation_mentions_insert_member on public.conversation_mentions
  for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));

drop policy if exists conversation_mentions_update_mentioned on public.conversation_mentions;
create policy conversation_mentions_update_mentioned on public.conversation_mentions
  for update to authenticated
  using (
    mentioned_user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  )
  with check (
    mentioned_user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

drop policy if exists conversation_mentions_delete_member on public.conversation_mentions;
create policy conversation_mentions_delete_member on public.conversation_mentions
  for delete to authenticated
  using ((select private.is_workspace_member(workspace_id)));

-- ----------------------------------------------------------------------------
-- 4. Update message trigger: internal notes should not alter customer preview/unread
-- ----------------------------------------------------------------------------
create or replace function private.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_contact_id bigint;
begin
  if new.is_internal then
    update public.conversations
    set updated_at = now()
    where id = new.conversation_id;

    return new;
  end if;

  update public.conversations
  set
    last_message_preview = left(new.body, 200),
    last_message_at = new.created_at,
    unread_count = case
      when new.sender_type = 'customer' then unread_count + 1
      when new.sender_type = 'agent' then 0
      else unread_count
    end,
    updated_at = now()
  where id = new.conversation_id
  returning contact_id into v_contact_id;

  if v_contact_id is not null then
    update public.contacts
    set last_interaction_at = new.created_at,
        updated_at = now()
    where id = v_contact_id;
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. Realtime publication for live @mentions
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'conversation_mentions'
    ) then
      alter publication supabase_realtime add table public.conversation_mentions;
    end if;
  end if;
end $$;

commit;
