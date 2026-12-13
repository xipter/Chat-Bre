-- ============================================================================
-- Chat Bre — Initial Omnichannel Schema & Row Level Security
-- Postgres 17 / Supabase
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Private internal schema (NOT exposed via PostgREST Data API)
-- ----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Shared trigger helper: updated_at
-- ----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3. Core Tables
-- ----------------------------------------------------------------------------

-- 3.1 Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  initials text not null,
  phone text not null default '',
  avatar_url text,
  presence_status text not null default 'online'
    constraint profiles_presence_status_check check (presence_status in ('online', 'busy', 'offline')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_email_idx on public.profiles (email);

-- 3.2 Workspaces
create table if not exists public.workspaces (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique,
  timezone text not null default 'Asia/Jakarta',
  round_robin_enabled boolean not null default true,
  after_hours_auto_reply boolean not null default false,
  after_hours_schedule text not null default '',
  webhook_url text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workspaces_created_by_idx on public.workspaces (created_by);

-- 3.3 Workspace Members (Server-authoritative RBAC; never trust user_metadata)
create table if not exists public.workspace_members (
  id bigint generated always as identity primary key,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'agent'
    constraint workspace_members_role_check check (role in ('owner', 'admin', 'supervisor', 'agent')),
  job_title text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workspace_members_workspace_user_unique unique (workspace_id, user_id)
);

create index if not exists workspace_members_user_id_idx on public.workspace_members (user_id);
create index if not exists workspace_members_workspace_role_idx on public.workspace_members (workspace_id, role);

-- 3.4 Teams
create table if not exists public.teams (
  id bigint generated always as identity primary key,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  name text not null,
  description text not null default '',
  icon text not null default 'material-symbols:groups-outline',
  icon_tone text not null default 'brand'
    constraint teams_icon_tone_check check (icon_tone in ('success', 'brand', 'warning', 'muted')),
  routing_mode text not null default 'round_robin'
    constraint teams_routing_mode_check check (routing_mode in ('round_robin', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teams_workspace_name_unique unique (workspace_id, name)
);

create index if not exists teams_workspace_id_idx on public.teams (workspace_id);

-- 3.5 Team Members
create table if not exists public.team_members (
  team_id bigint not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create index if not exists team_members_user_id_idx on public.team_members (user_id);
create index if not exists team_members_workspace_id_idx on public.team_members (workspace_id);

-- 3.6 Channels
create table if not exists public.channels (
  id bigint generated always as identity primary key,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  provider text not null
    constraint channels_provider_check check (provider in ('whatsapp', 'instagram', 'web_chat', 'email', 'facebook')),
  account_name text not null,
  identifier text not null,
  assigned_team_id bigint references public.teams(id) on delete set null,
  is_connected boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists channels_workspace_id_idx on public.channels (workspace_id);
create index if not exists channels_assigned_team_id_idx on public.channels (assigned_team_id);

-- 3.7 Contacts
create table if not exists public.contacts (
  id bigint generated always as identity primary key,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  name text not null,
  initials text not null,
  avatar_url text,
  city text not null default '',
  phone text not null default '',
  email text not null default '',
  primary_channel text not null default 'whatsapp'
    constraint contacts_primary_channel_check check (primary_channel in ('whatsapp', 'instagram', 'web_chat', 'email', 'facebook')),
  segment text not null default 'pelanggan'
    constraint contacts_segment_check check (segment in ('vip', 'pelanggan', 'prospek')),
  is_online boolean not null default false,
  last_interaction_at timestamptz,
  external_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists contacts_workspace_id_idx on public.contacts (workspace_id);
create index if not exists contacts_workspace_segment_idx on public.contacts (workspace_id, segment);
create index if not exists contacts_workspace_phone_idx on public.contacts (workspace_id, phone) where phone <> '';
create index if not exists contacts_workspace_email_idx on public.contacts (workspace_id, email) where email <> '';

-- 3.8 Conversations
create table if not exists public.conversations (
  id bigint generated always as identity primary key,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  contact_id bigint not null references public.contacts(id) on delete cascade,
  channel_id bigint references public.channels(id) on delete set null,
  channel_type text not null
    constraint conversations_channel_type_check check (channel_type in ('whatsapp', 'instagram', 'web_chat', 'email', 'facebook')),
  assigned_team_id bigint references public.teams(id) on delete set null,
  assigned_agent_id uuid references public.profiles(id) on delete set null,
  status text not null default 'active'
    constraint conversations_status_check check (status in ('active', 'pending', 'resolved')),
  unread_count integer not null default 0
    constraint conversations_unread_count_check check (unread_count >= 0),
  last_message_preview text not null default '',
  last_message_at timestamptz not null default now(),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists conversations_workspace_inbox_idx
  on public.conversations (workspace_id, status, last_message_at desc);
create index if not exists conversations_contact_id_idx on public.conversations (contact_id);
create index if not exists conversations_channel_id_idx on public.conversations (channel_id);
create index if not exists conversations_assigned_team_id_idx on public.conversations (assigned_team_id);
create index if not exists conversations_assigned_agent_id_idx on public.conversations (assigned_agent_id);

-- 3.9 Messages
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  conversation_id bigint not null references public.conversations(id) on delete cascade,
  sender_type text not null
    constraint messages_sender_type_check check (sender_type in ('customer', 'agent', 'system')),
  sender_agent_id uuid references public.profiles(id) on delete set null,
  body text not null,
  order_context jsonb,
  is_read boolean not null default false,
  external_message_id text,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at asc);
create index if not exists messages_workspace_id_idx on public.messages (workspace_id);
create index if not exists messages_sender_agent_id_idx on public.messages (sender_agent_id);

-- 3.10 Message Templates
create table if not exists public.message_templates (
  id bigint generated always as identity primary key,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  shortcut text not null,
  title text not null,
  body text not null,
  category text not null default 'umum'
    constraint message_templates_category_check check (category in ('umum', 'pengiriman', 'pembayaran')),
  tone text not null default 'brand'
    constraint message_templates_tone_check check (tone in ('success', 'brand', 'warning')),
  is_featured boolean not null default false,
  usage_count integer not null default 0
    constraint message_templates_usage_count_check check (usage_count >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint message_templates_workspace_shortcut_unique unique (workspace_id, shortcut)
);

create index if not exists message_templates_workspace_category_idx
  on public.message_templates (workspace_id, category);
create index if not exists message_templates_created_by_idx on public.message_templates (created_by);

-- 3.11 Workspace Integrations (non-secret metadata; keep API secrets server-side/Vault)
create table if not exists public.workspace_integrations (
  id bigint generated always as identity primary key,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  provider text not null
    constraint workspace_integrations_provider_check check (provider in ('odoo', 'webhook')),
  is_connected boolean not null default false,
  base_url text not null default '',
  database_name text not null default '',
  username text not null default '',
  sync_contacts boolean not null default true,
  sync_sales_orders boolean not null default true,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workspace_integrations_workspace_provider_unique unique (workspace_id, provider)
);

create index if not exists workspace_integrations_workspace_id_idx
  on public.workspace_integrations (workspace_id);

-- 3.12 User Notification Preferences
create table if not exists public.user_notification_preferences (
  user_id uuid not null references public.profiles(id) on delete cascade,
  workspace_id bigint not null references public.workspaces(id) on delete cascade,
  sound_enabled boolean not null default true,
  desktop_enabled boolean not null default true,
  sla_warning_enabled boolean not null default true,
  daily_digest_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, workspace_id)
);

create index if not exists user_notification_preferences_workspace_id_idx
  on public.user_notification_preferences (workspace_id);

-- ----------------------------------------------------------------------------
-- 4. Triggers (updated_at, auth.users -> profiles, message -> conversation summary)
-- ----------------------------------------------------------------------------

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists set_workspaces_updated_at on public.workspaces;
create trigger set_workspaces_updated_at
  before update on public.workspaces
  for each row execute function private.set_updated_at();

drop trigger if exists set_workspace_members_updated_at on public.workspace_members;
create trigger set_workspace_members_updated_at
  before update on public.workspace_members
  for each row execute function private.set_updated_at();

drop trigger if exists set_teams_updated_at on public.teams;
create trigger set_teams_updated_at
  before update on public.teams
  for each row execute function private.set_updated_at();

drop trigger if exists set_channels_updated_at on public.channels;
create trigger set_channels_updated_at
  before update on public.channels
  for each row execute function private.set_updated_at();

drop trigger if exists set_contacts_updated_at on public.contacts;
create trigger set_contacts_updated_at
  before update on public.contacts
  for each row execute function private.set_updated_at();

drop trigger if exists set_conversations_updated_at on public.conversations;
create trigger set_conversations_updated_at
  before update on public.conversations
  for each row execute function private.set_updated_at();

drop trigger if exists set_message_templates_updated_at on public.message_templates;
create trigger set_message_templates_updated_at
  before update on public.message_templates
  for each row execute function private.set_updated_at();

drop trigger if exists set_workspace_integrations_updated_at on public.workspace_integrations;
create trigger set_workspace_integrations_updated_at
  before update on public.workspace_integrations
  for each row execute function private.set_updated_at();

drop trigger if exists set_user_notification_preferences_updated_at on public.user_notification_preferences;
create trigger set_user_notification_preferences_updated_at
  before update on public.user_notification_preferences
  for each row execute function private.set_updated_at();

-- Auto-create profile when a new auth.users account is created
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_full_name text;
  v_initials text;
begin
  v_email := coalesce(new.email, '');
  v_full_name := nullif(
    trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')),
    ''
  );

  if v_full_name is null then
    v_full_name := initcap(regexp_replace(split_part(v_email, '@', 1), '[._-]+', ' ', 'g'));
  end if;

  if v_full_name = '' then
    v_full_name := 'Pengguna';
  end if;

  select coalesce(
    string_agg(upper(left(word, 1)), ''),
    'CB'
  )
  into v_initials
  from (
    select word
    from unnest(regexp_split_to_array(v_full_name, '\s+')) as word
    where word <> ''
    limit 2
  ) t;

  insert into public.profiles (id, email, full_name, initials, avatar_url)
  values (
    new.id,
    v_email,
    v_full_name,
    v_initials,
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep conversation preview, timestamp, unread counter, and contact last_interaction in sync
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

drop trigger if exists on_message_inserted on public.messages;
create trigger on_message_inserted
  after insert on public.messages
  for each row execute function private.handle_new_message();

-- ----------------------------------------------------------------------------
-- 5. RLS Helper Functions (non-exposed private schema, explicit auth.uid() checks)
-- ----------------------------------------------------------------------------

create or replace function private.is_workspace_member(p_workspace_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_workspace_role(p_workspace_id bigint, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role = any(p_roles)
  );
$$;

create or replace function private.shares_workspace_with(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) = p_profile_id
    or exists (
      select 1
      from public.workspace_members my_wm
      join public.workspace_members target_wm
        on target_wm.workspace_id = my_wm.workspace_id
      where my_wm.user_id = (select auth.uid())
        and target_wm.user_id = p_profile_id
    );
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.is_workspace_member(bigint) to authenticated, service_role;
grant execute on function private.has_workspace_role(bigint, text[]) to authenticated, service_role;
grant execute on function private.shares_workspace_with(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 6. Explicit Data API Privileges & Enable Row Level Security
-- ----------------------------------------------------------------------------

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

grant select, insert, update, delete on
  public.profiles,
  public.workspaces,
  public.workspace_members,
  public.teams,
  public.team_members,
  public.channels,
  public.contacts,
  public.conversations,
  public.messages,
  public.message_templates,
  public.workspace_integrations,
  public.user_notification_preferences
to authenticated;

grant usage, select on all sequences in schema public to authenticated;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.channels enable row level security;
alter table public.contacts enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.message_templates enable row level security;
alter table public.workspace_integrations enable row level security;
alter table public.user_notification_preferences enable row level security;

-- ----------------------------------------------------------------------------
-- 7. Row Level Security Policies (all scoped to `authenticated` + workspace/ownership)
-- ----------------------------------------------------------------------------

-- 7.1 profiles
drop policy if exists profiles_select_same_workspace on public.profiles;
create policy profiles_select_same_workspace on public.profiles
  for select to authenticated
  using ((select private.shares_workspace_with(id)));

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 7.2 workspaces
drop policy if exists workspaces_select_member on public.workspaces;
create policy workspaces_select_member on public.workspaces
  for select to authenticated
  using ((select private.is_workspace_member(id)));

drop policy if exists workspaces_update_admin on public.workspaces;
create policy workspaces_update_admin on public.workspaces
  for update to authenticated
  using ((select private.has_workspace_role(id, array['owner', 'admin'])))
  with check ((select private.has_workspace_role(id, array['owner', 'admin'])));

-- 7.3 workspace_members
drop policy if exists workspace_members_select_member on public.workspace_members;
create policy workspace_members_select_member on public.workspace_members
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

drop policy if exists workspace_members_insert_admin on public.workspace_members;
create policy workspace_members_insert_admin on public.workspace_members
  for insert to authenticated
  with check ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

drop policy if exists workspace_members_update_admin on public.workspace_members;
create policy workspace_members_update_admin on public.workspace_members
  for update to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])))
  with check ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

drop policy if exists workspace_members_delete_admin on public.workspace_members;
create policy workspace_members_delete_admin on public.workspace_members
  for delete to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

-- 7.4 teams
drop policy if exists teams_select_member on public.teams;
create policy teams_select_member on public.teams
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

drop policy if exists teams_insert_manager on public.teams;
create policy teams_insert_manager on public.teams
  for insert to authenticated
  with check ((select private.has_workspace_role(workspace_id, array['owner', 'admin', 'supervisor'])));

drop policy if exists teams_update_manager on public.teams;
create policy teams_update_manager on public.teams
  for update to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin', 'supervisor'])))
  with check ((select private.has_workspace_role(workspace_id, array['owner', 'admin', 'supervisor'])));

drop policy if exists teams_delete_admin on public.teams;
create policy teams_delete_admin on public.teams
  for delete to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

-- 7.5 team_members
drop policy if exists team_members_select_member on public.team_members;
create policy team_members_select_member on public.team_members
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

drop policy if exists team_members_insert_manager on public.team_members;
create policy team_members_insert_manager on public.team_members
  for insert to authenticated
  with check ((select private.has_workspace_role(workspace_id, array['owner', 'admin', 'supervisor'])));

drop policy if exists team_members_delete_manager on public.team_members;
create policy team_members_delete_manager on public.team_members
  for delete to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin', 'supervisor'])));

-- 7.6 channels
drop policy if exists channels_select_member on public.channels;
create policy channels_select_member on public.channels
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

drop policy if exists channels_insert_admin on public.channels;
create policy channels_insert_admin on public.channels
  for insert to authenticated
  with check ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

drop policy if exists channels_update_admin on public.channels;
create policy channels_update_admin on public.channels
  for update to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])))
  with check ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

drop policy if exists channels_delete_admin on public.channels;
create policy channels_delete_admin on public.channels
  for delete to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

-- 7.7 contacts
drop policy if exists contacts_select_member on public.contacts;
create policy contacts_select_member on public.contacts
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

drop policy if exists contacts_insert_member on public.contacts;
create policy contacts_insert_member on public.contacts
  for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));

drop policy if exists contacts_update_member on public.contacts;
create policy contacts_update_member on public.contacts
  for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));

drop policy if exists contacts_delete_manager on public.contacts;
create policy contacts_delete_manager on public.contacts
  for delete to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin', 'supervisor'])));

-- 7.8 conversations
drop policy if exists conversations_select_member on public.conversations;
create policy conversations_select_member on public.conversations
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

drop policy if exists conversations_insert_member on public.conversations;
create policy conversations_insert_member on public.conversations
  for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));

drop policy if exists conversations_update_member on public.conversations;
create policy conversations_update_member on public.conversations
  for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));

drop policy if exists conversations_delete_admin on public.conversations;
create policy conversations_delete_admin on public.conversations
  for delete to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

-- 7.9 messages
drop policy if exists messages_select_member on public.messages;
create policy messages_select_member on public.messages
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

drop policy if exists messages_insert_member on public.messages;
create policy messages_insert_member on public.messages
  for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));

drop policy if exists messages_update_member on public.messages;
create policy messages_update_member on public.messages
  for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));

-- 7.10 message_templates
drop policy if exists message_templates_select_member on public.message_templates;
create policy message_templates_select_member on public.message_templates
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

drop policy if exists message_templates_insert_member on public.message_templates;
create policy message_templates_insert_member on public.message_templates
  for insert to authenticated
  with check ((select private.is_workspace_member(workspace_id)));

drop policy if exists message_templates_update_member on public.message_templates;
create policy message_templates_update_member on public.message_templates
  for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));

drop policy if exists message_templates_delete_manager on public.message_templates;
create policy message_templates_delete_manager on public.message_templates
  for delete to authenticated
  using (
    (select private.has_workspace_role(workspace_id, array['owner', 'admin', 'supervisor']))
    or created_by = (select auth.uid())
  );

-- 7.11 workspace_integrations (admin/owner only)
drop policy if exists workspace_integrations_select_admin on public.workspace_integrations;
create policy workspace_integrations_select_admin on public.workspace_integrations
  for select to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

drop policy if exists workspace_integrations_insert_admin on public.workspace_integrations;
create policy workspace_integrations_insert_admin on public.workspace_integrations
  for insert to authenticated
  with check ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

drop policy if exists workspace_integrations_update_admin on public.workspace_integrations;
create policy workspace_integrations_update_admin on public.workspace_integrations
  for update to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])))
  with check ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

drop policy if exists workspace_integrations_delete_admin on public.workspace_integrations;
create policy workspace_integrations_delete_admin on public.workspace_integrations
  for delete to authenticated
  using ((select private.has_workspace_role(workspace_id, array['owner', 'admin'])));

-- 7.12 user_notification_preferences (self + workspace member)
drop policy if exists user_notification_preferences_select_self on public.user_notification_preferences;
create policy user_notification_preferences_select_self on public.user_notification_preferences
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

drop policy if exists user_notification_preferences_insert_self on public.user_notification_preferences;
create policy user_notification_preferences_insert_self on public.user_notification_preferences
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

drop policy if exists user_notification_preferences_update_self on public.user_notification_preferences;
create policy user_notification_preferences_update_self on public.user_notification_preferences
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  )
  with check (
    user_id = (select auth.uid())
    and (select private.is_workspace_member(workspace_id))
  );

-- ----------------------------------------------------------------------------
-- 8. Realtime Publication (for live inbox & chat bubbles)
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations'
    ) then
      alter publication supabase_realtime add table public.conversations;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;
  end if;
end $$;

commit;
