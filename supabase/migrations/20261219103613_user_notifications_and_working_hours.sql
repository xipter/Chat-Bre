begin;

alter table public.workspaces
  add column business_days smallint[] not null default array[1, 2, 3, 4, 5]::smallint[],
  add column business_hours_start time not null default '08:00',
  add column business_hours_end time not null default '17:00',
  add column after_hours_message text not null default 'Terima kasih telah menghubungi kami. Saat ini kami sedang di luar jam operasional. Pesan Anda akan dibalas oleh tim kami pada jam kerja berikutnya.',
  add column after_hours_cooldown_minutes integer not null default 60,
  add constraint workspaces_business_days_check
    check (business_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  add constraint workspaces_after_hours_cooldown_check
    check (after_hours_cooldown_minutes >= 0);

alter table public.teams
  add column round_robin_last_user_id uuid references public.profiles(id) on delete set null;

alter table public.conversations
  add column last_auto_reply_at timestamptz;

alter table public.user_notification_preferences
  add column in_app_enabled boolean not null default true,
  add column notify_on_assigned_individual boolean not null default true,
  add column notify_on_assigned_team boolean not null default true,
  add column schedule_enabled boolean not null default false,
  add column schedule_days smallint[] not null default array[1, 2, 3, 4, 5]::smallint[],
  add column schedule_start time not null default '08:00',
  add column schedule_end time not null default '17:00',
  add column timezone text not null default 'Asia/Jakarta',
  add constraint user_notification_schedule_days_check
    check (schedule_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]);

create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint push_subscriptions_endpoint_check check (length(endpoint) between 1 and 2048),
  constraint push_subscriptions_keys_check check (
    length(p256dh) between 16 and 256 and length(auth) between 8 and 128
  )
);

create index push_subscriptions_user_workspace_idx
  on public.push_subscriptions (user_id, workspace_id);

create index push_subscriptions_workspace_idx
  on public.push_subscriptions (workspace_id);

create trigger set_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function private.set_updated_at();

create table public.user_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  conversation_id bigint not null references public.conversations(id) on delete cascade,
  message_id bigint references public.messages(id) on delete set null,
  kind text not null check (kind in ('new_message', 'assigned_individual', 'assigned_team', 'sla_warning')),
  title text not null,
  body text not null,
  url text not null default '/',
  payload jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint user_notifications_url_check check (url like '/%')
);

create index user_notifications_user_unread_idx
  on public.user_notifications (user_id, created_at desc)
  where is_read = false;

create index user_notifications_workspace_created_idx
  on public.user_notifications (workspace_id, created_at desc);

create unique index messages_workspace_external_id_unique
  on public.messages (workspace_id, external_message_id)
  where external_message_id is not null;

alter table public.push_subscriptions enable row level security;
alter table public.user_notifications enable row level security;

revoke all on public.push_subscriptions, public.user_notifications
  from public, anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select on public.user_notifications to authenticated;
grant update (is_read, read_at) on public.user_notifications to authenticated;
grant all on public.push_subscriptions, public.user_notifications to service_role;
revoke all on sequence public.push_subscriptions_id_seq from public, anon, authenticated;
revoke all on sequence public.user_notifications_id_seq from public, anon, authenticated;
grant usage, select on sequence public.push_subscriptions_id_seq to authenticated;
grant all on sequence public.push_subscriptions_id_seq to service_role;
grant all on sequence public.user_notifications_id_seq to service_role;

create policy push_subscriptions_select_self on public.push_subscriptions
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

create policy push_subscriptions_insert_self on public.push_subscriptions
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

create policy push_subscriptions_update_self on public.push_subscriptions
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  )
  with check (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

create policy push_subscriptions_delete_self on public.push_subscriptions
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

create policy user_notifications_select_self on public.user_notifications
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

create policy user_notifications_update_self on public.user_notifications
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  )
  with check (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

create or replace function public.pick_round_robin_agent(
  p_team_id bigint,
  p_workspace_id bigint
)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_last_user_id uuid;
  v_next_user_id uuid;
begin
  select t.round_robin_last_user_id
    into v_last_user_id
  from public.teams t
  where t.id = p_team_id
    and t.workspace_id = p_workspace_id
  for update;

  if not found then
    return null;
  end if;

  select tm.user_id
    into v_next_user_id
  from public.team_members tm
  join public.profiles p on p.id = tm.user_id
  where tm.team_id = p_team_id
    and tm.workspace_id = p_workspace_id
    and p.presence_status = 'online'
    and (v_last_user_id is null or tm.user_id > v_last_user_id)
  order by tm.user_id
  limit 1;

  if v_next_user_id is null then
    select tm.user_id
      into v_next_user_id
    from public.team_members tm
    join public.profiles p on p.id = tm.user_id
    where tm.team_id = p_team_id
      and tm.workspace_id = p_workspace_id
      and p.presence_status = 'online'
    order by tm.user_id
    limit 1;
  end if;

  if v_next_user_id is not null then
    update public.teams
    set round_robin_last_user_id = v_next_user_id
    where id = p_team_id
      and workspace_id = p_workspace_id;
  end if;

  return v_next_user_id;
end;
$$;

revoke execute on function public.pick_round_robin_agent(bigint, bigint)
  from public, anon, authenticated;
grant execute on function public.pick_round_robin_agent(bigint, bigint) to service_role;

create or replace function private.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_contact_id bigint;
begin
  update public.conversations
  set
    last_message_preview = left(new.body, 200),
    last_message_at = new.created_at,
    unread_count = case
      when new.sender_type = 'customer' then unread_count + 1
      when new.sender_type = 'system' then unread_count
      else 0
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

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'user_notifications'
     ) then
    alter publication supabase_realtime add table public.user_notifications;
  end if;
end $$;

commit;