

begin;

alter table public.channels
  add column if not exists is_enabled boolean not null default true,
  add column if not exists connection_status text not null default 'disconnected',
  add column if not exists last_connected_at timestamptz,
  add column if not exists last_error_code text,
  add column if not exists heartbeat_at timestamptz;

alter table public.channels
  alter column identifier set default '';

update public.channels
set connection_status = case
      when provider = 'whatsapp' then 'disconnected'
      when is_connected then 'connected'
      else 'disconnected'
    end,
    is_connected = case when provider = 'whatsapp' then false else is_connected end;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'channels_connection_status_check'
      and conrelid = 'public.channels'::regclass
  ) then
    alter table public.channels
      add constraint channels_connection_status_check
      check (connection_status in (
        'disconnected',
        'qr_pending',
        'connecting',
        'connected',
        'reconnecting',
        'logged_out',
        'error'
      ));
  end if;
end
$$;

create table private.whatsapp_auth_state (
  channel_id bigint not null references public.channels(id) on delete cascade,
  record_type text not null check (record_type in (
    'creds',
    'pre-key',
    'session',
    'sender-key',
    'sender-key-memory',
    'app-state-sync-key',
    'app-state-sync-version',
    'lid-mapping',
    'device-list',
    'tctoken',
    'identity-key',
    'message-secret'
  )),
  record_id text not null,
  encrypted_value text not null,
  updated_at timestamptz not null default now(),
  primary key (channel_id, record_type, record_id)
);

create index whatsapp_auth_state_channel_type_idx
  on private.whatsapp_auth_state (channel_id, record_type);

create table private.whatsapp_pairing_qr (
  channel_id bigint primary key references public.channels(id) on delete cascade,
  qr_payload text not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create table private.whatsapp_worker_leases (
  channel_id bigint primary key references public.channels(id) on delete cascade,
  worker_id text not null,
  lease_token uuid not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create table private.whatsapp_worker_commands (
  id bigint generated always as identity primary key,
  channel_id bigint not null references public.channels(id) on delete cascade,
  command text not null default 'pair' check (command = 'pair'),
  status text not null default 'pending' check (
    status in ('pending', 'processing', 'completed', 'failed')
  ),
  requested_by uuid references public.profiles(id) on delete set null,
  error_code text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  completed_at timestamptz
);

create unique index whatsapp_worker_commands_active_channel_idx
  on private.whatsapp_worker_commands (channel_id)
  where status in ('pending', 'processing');

create index whatsapp_worker_commands_pending_idx
  on private.whatsapp_worker_commands (created_at, id)
  where status = 'pending';

alter table private.whatsapp_auth_state enable row level security;
alter table private.whatsapp_pairing_qr enable row level security;
alter table private.whatsapp_worker_leases enable row level security;
alter table private.whatsapp_worker_commands enable row level security;

revoke all on table private.whatsapp_auth_state from public, anon, authenticated, service_role;
revoke all on table private.whatsapp_pairing_qr from public, anon, authenticated, service_role;
revoke all on table private.whatsapp_worker_leases from public, anon, authenticated, service_role;
revoke all on table private.whatsapp_worker_commands from public, anon, authenticated, service_role;
revoke all on sequence private.whatsapp_worker_commands_id_seq from public, anon, authenticated, service_role;

create or replace function public.whatsapp_enqueue_pairing(
  p_channel_id bigint,
  p_requested_by uuid
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_command_id bigint;
begin
  select c.connection_status
  into v_status
  from public.channels c
  where c.id = p_channel_id
    and c.provider = 'whatsapp'
    and c.is_enabled
  for update;

  if not found then
    raise exception 'WhatsApp channel unavailable' using errcode = 'P0001';
  end if;

  if v_status not in ('disconnected', 'logged_out', 'error') then
    raise exception 'WhatsApp channel is not ready to pair' using errcode = 'P0001';
  end if;

  select command.id
  into v_command_id
  from private.whatsapp_worker_commands command
  where command.channel_id = p_channel_id
    and command.status in ('pending', 'processing')
  order by command.id desc
  limit 1
  for update;

  if found then
    return v_command_id;
  end if;

  insert into private.whatsapp_worker_commands (channel_id, requested_by)
  values (p_channel_id, p_requested_by)
  returning id into v_command_id;

  return v_command_id;
end;
$$;

create or replace function public.whatsapp_claim_pairing_command()
returns table(command_id bigint, channel_id bigint, requested_by uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.whatsapp_pairing_qr pairing_qr
  where pairing_qr.expires_at <= now();

  update private.whatsapp_worker_commands command
  set status = 'pending',
      claimed_at = null
  where command.status = 'processing'
    and command.claimed_at < now() - interval '90 seconds';

  return query
  with next_command as (
    select command.id
    from private.whatsapp_worker_commands command
    where command.status = 'pending'
    order by command.created_at, command.id
    limit 1
    for update skip locked
  )
  update private.whatsapp_worker_commands command
  set status = 'processing',
      claimed_at = now()
  from next_command
  where command.id = next_command.id
  returning command.id, command.channel_id, command.requested_by;
end;
$$;

create or replace function public.whatsapp_finish_pairing_command(
  p_command_id bigint,
  p_succeeded boolean,
  p_error_code text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update private.whatsapp_worker_commands command
  set status = case when p_succeeded then 'completed' else 'failed' end,
      error_code = case
        when p_succeeded then null
        when p_error_code ~ '^[a-z0-9_]{1,64}$' then p_error_code
        else 'worker_error'
      end,
      completed_at = now()
  where command.id = p_command_id
    and command.status in ('pending', 'processing');
end;
$$;

create or replace function public.whatsapp_acquire_channel_lease(
  p_channel_id bigint,
  p_worker_id text,
  p_lease_token uuid,
  p_ttl_seconds integer default 45
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_acquired boolean;
begin
  if not exists (
    select 1
    from public.channels c
    where c.id = p_channel_id
      and c.provider = 'whatsapp'
      and c.is_enabled
  ) then
    return false;
  end if;

  insert into private.whatsapp_worker_leases as current_lease (
    channel_id,
    worker_id,
    lease_token,
    expires_at,
    updated_at
  )
  values (
    p_channel_id,
    p_worker_id,
    p_lease_token,
    now() + make_interval(secs => greatest(30, least(p_ttl_seconds, 120))),
    now()
  )
  on conflict (channel_id) do update
  set worker_id = excluded.worker_id,
      lease_token = excluded.lease_token,
      expires_at = excluded.expires_at,
      updated_at = now()
  where current_lease.expires_at <= now()
  returning true into v_acquired;

  return coalesce(v_acquired, false);
end;
$$;

create or replace function public.whatsapp_renew_channel_lease(
  p_channel_id bigint,
  p_lease_token uuid,
  p_ttl_seconds integer default 45
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update private.whatsapp_worker_leases lease
  set expires_at = now() + make_interval(secs => greatest(30, least(p_ttl_seconds, 120))),
      updated_at = now()
  where lease.channel_id = p_channel_id
    and lease.lease_token = p_lease_token;

  if not found then
    return false;
  end if;

  update public.channels channel
  set heartbeat_at = now()
  where channel.id = p_channel_id
    and channel.provider = 'whatsapp';

  update private.whatsapp_worker_commands command
  set claimed_at = now()
  where command.channel_id = p_channel_id
    and command.status = 'processing';

  return true;
end;
$$;

create or replace function public.whatsapp_release_channel_lease(
  p_channel_id bigint,
  p_lease_token uuid
)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.whatsapp_worker_leases lease
  where lease.channel_id = p_channel_id
    and lease.lease_token = p_lease_token;
$$;

create or replace function public.whatsapp_get_auth_state(
  p_channel_id bigint,
  p_lease_token uuid,
  p_record_type text,
  p_record_ids text[]
)
returns table(record_id text, encrypted_value text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from private.whatsapp_worker_leases lease
    where lease.channel_id = p_channel_id
      and lease.lease_token = p_lease_token
      and lease.expires_at > now()
  ) then
    raise exception 'WhatsApp worker lease required' using errcode = '42501';
  end if;

  if p_record_type is null or p_record_type not in (
    'creds',
    'pre-key',
    'session',
    'sender-key',
    'sender-key-memory',
    'app-state-sync-key',
    'app-state-sync-version',
    'lid-mapping',
    'device-list',
    'tctoken',
    'identity-key',
    'message-secret'
  ) or p_record_ids is null or cardinality(p_record_ids) > 1000 then
    raise exception 'Invalid WhatsApp auth lookup' using errcode = '22023';
  end if;

  return query
  select auth_state.record_id, auth_state.encrypted_value
  from private.whatsapp_auth_state auth_state
  where auth_state.channel_id = p_channel_id
    and auth_state.record_type = p_record_type
    and auth_state.record_id = any(p_record_ids);
end;
$$;

create or replace function public.whatsapp_write_auth_state(
  p_channel_id bigint,
  p_lease_token uuid,
  p_records jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_record record;
begin
  if not exists (
    select 1 from private.whatsapp_worker_leases lease
    where lease.channel_id = p_channel_id
      and lease.lease_token = p_lease_token
      and lease.expires_at > now()
  ) then
    raise exception 'WhatsApp worker lease required' using errcode = '42501';
  end if;

  if p_records is null
    or jsonb_typeof(p_records) <> 'array'
    or jsonb_array_length(p_records) > 1000 then
    raise exception 'Invalid WhatsApp auth batch' using errcode = '22023';
  end if;

  for v_record in
    select entry.record_type, entry.record_id, entry.encrypted_value
    from jsonb_to_recordset(p_records) as entry(
      record_type text,
      record_id text,
      encrypted_value text
    )
  loop
    if v_record.record_type is null or v_record.record_type not in (
      'creds',
      'pre-key',
      'session',
      'sender-key',
      'sender-key-memory',
      'app-state-sync-key',
      'app-state-sync-version',
      'lid-mapping',
      'device-list',
      'tctoken',
      'identity-key',
      'message-secret'
    ) or v_record.record_id is null or length(v_record.record_id) = 0
      or length(v_record.record_id) > 2048
      or v_record.encrypted_value = '' then
      raise exception 'Invalid WhatsApp auth record' using errcode = '22023';
    end if;

    if v_record.encrypted_value is null then
      delete from private.whatsapp_auth_state auth_state
      where auth_state.channel_id = p_channel_id
        and auth_state.record_type = v_record.record_type
        and auth_state.record_id = v_record.record_id;
    else
      insert into private.whatsapp_auth_state (
        channel_id,
        record_type,
        record_id,
        encrypted_value,
        updated_at
      )
      values (
        p_channel_id,
        v_record.record_type,
        v_record.record_id,
        v_record.encrypted_value,
        now()
      )
      on conflict (channel_id, record_type, record_id) do update
      set encrypted_value = excluded.encrypted_value,
          updated_at = now();
    end if;
  end loop;
end;
$$;

create or replace function public.whatsapp_list_auth_ids(
  p_channel_id bigint,
  p_lease_token uuid,
  p_record_type text
)
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_record_type is null or p_record_type not in (
    'pre-key',
    'session',
    'sender-key',
    'sender-key-memory',
    'app-state-sync-key',
    'app-state-sync-version',
    'lid-mapping',
    'device-list',
    'tctoken',
    'identity-key',
    'message-secret'
  ) then
    raise exception 'Invalid WhatsApp auth record type' using errcode = '22023';
  end if;

  if not exists (
    select 1 from private.whatsapp_worker_leases lease
    where lease.channel_id = p_channel_id
      and lease.lease_token = p_lease_token
      and lease.expires_at > now()
  ) then
    raise exception 'WhatsApp worker lease required' using errcode = '42501';
  end if;

  return query
  select auth_state.record_id
  from private.whatsapp_auth_state auth_state
  where auth_state.channel_id = p_channel_id
    and auth_state.record_type = p_record_type
  order by auth_state.record_id;
end;
$$;

create or replace function public.whatsapp_clear_auth_state(
  p_channel_id bigint,
  p_lease_token uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from private.whatsapp_worker_leases lease
    where lease.channel_id = p_channel_id
      and lease.lease_token = p_lease_token
      and lease.expires_at > now()
  ) then
    raise exception 'WhatsApp worker lease required' using errcode = '42501';
  end if;

  delete from private.whatsapp_auth_state auth_state
  where auth_state.channel_id = p_channel_id;

  delete from private.whatsapp_pairing_qr pairing_qr
  where pairing_qr.channel_id = p_channel_id;
end;
$$;

create or replace function public.whatsapp_publish_connection_state(
  p_channel_id bigint,
  p_lease_token uuid,
  p_connection_status text,
  p_qr_payload text default null,
  p_qr_expires_at timestamptz default null,
  p_error_code text default null,
  p_identifier text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from private.whatsapp_worker_leases lease
    where lease.channel_id = p_channel_id
      and lease.lease_token = p_lease_token
      and lease.expires_at > now()
  ) then
    raise exception 'WhatsApp worker lease required' using errcode = '42501';
  end if;

  if p_connection_status not in (
    'disconnected',
    'qr_pending',
    'connecting',
    'connected',
    'reconnecting',
    'logged_out',
    'error'
  ) then
    raise exception 'Invalid WhatsApp connection state' using errcode = '22023';
  end if;

  if p_qr_payload is not null and (
    p_connection_status <> 'qr_pending'
    or length(p_qr_payload) > 8192
    or p_qr_expires_at is null
    or p_qr_expires_at <= now()
    or p_qr_expires_at > now() + interval '2 minutes'
  ) then
    raise exception 'Invalid WhatsApp pairing QR' using errcode = '22023';
  end if;

  update public.channels channel
  set connection_status = p_connection_status,
      is_connected = p_connection_status = 'connected',
      last_connected_at = case
        when p_connection_status = 'connected'
          and channel.connection_status <> 'connected' then now()
        else channel.last_connected_at
      end,
      last_error_code = case
        when p_error_code is null then null
        when p_error_code ~ '^[a-z0-9_]{1,64}$' then p_error_code
        else 'worker_error'
      end,
      heartbeat_at = now(),
      identifier = coalesce(nullif(p_identifier, ''), channel.identifier)
  where channel.id = p_channel_id
    and channel.provider = 'whatsapp';

  if not found then
    raise exception 'WhatsApp channel unavailable' using errcode = 'P0001';
  end if;

  if p_qr_payload is not null then
    insert into private.whatsapp_pairing_qr (
      channel_id,
      qr_payload,
      expires_at,
      updated_at
    )
    values (p_channel_id, p_qr_payload, p_qr_expires_at, now())
    on conflict (channel_id) do update
    set qr_payload = excluded.qr_payload,
        expires_at = excluded.expires_at,
        updated_at = now();
  else
    delete from private.whatsapp_pairing_qr pairing_qr
    where pairing_qr.channel_id = p_channel_id;
  end if;
end;
$$;

create or replace function public.whatsapp_get_pairing_state(p_channel_id bigint)
returns table(
  connection_status text,
  qr_payload text,
  qr_expires_at timestamptz,
  last_connected_at timestamptz,
  last_error_code text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.whatsapp_pairing_qr pairing_qr
  where pairing_qr.channel_id = p_channel_id
    and pairing_qr.expires_at <= now();

  return query
  select
    channel.connection_status,
    case when pairing_qr.expires_at > now() then pairing_qr.qr_payload else null end,
    case when pairing_qr.expires_at > now() then pairing_qr.expires_at else null end,
    channel.last_connected_at,
    channel.last_error_code
  from public.channels channel
  left join private.whatsapp_pairing_qr pairing_qr
    on pairing_qr.channel_id = channel.id
  where channel.id = p_channel_id
    and channel.provider = 'whatsapp';
end;
$$;

create or replace function public.whatsapp_list_channels_with_auth()
returns setof bigint
language sql
security definer
set search_path = ''
as $$
  select distinct auth_state.channel_id
  from private.whatsapp_auth_state auth_state
  join public.channels channel on channel.id = auth_state.channel_id
  where auth_state.record_type = 'creds'
    and channel.provider = 'whatsapp'
    and channel.is_enabled
  order by auth_state.channel_id;
$$;

revoke all on function public.whatsapp_enqueue_pairing(bigint, uuid) from public, anon, authenticated;
revoke all on function public.whatsapp_claim_pairing_command() from public, anon, authenticated;
revoke all on function public.whatsapp_finish_pairing_command(bigint, boolean, text) from public, anon, authenticated;
revoke all on function public.whatsapp_acquire_channel_lease(bigint, text, uuid, integer) from public, anon, authenticated;
revoke all on function public.whatsapp_renew_channel_lease(bigint, uuid, integer) from public, anon, authenticated;
revoke all on function public.whatsapp_release_channel_lease(bigint, uuid) from public, anon, authenticated;
revoke all on function public.whatsapp_get_auth_state(bigint, uuid, text, text[]) from public, anon, authenticated;
revoke all on function public.whatsapp_write_auth_state(bigint, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.whatsapp_list_auth_ids(bigint, uuid, text) from public, anon, authenticated;
revoke all on function public.whatsapp_clear_auth_state(bigint, uuid) from public, anon, authenticated;
revoke all on function public.whatsapp_publish_connection_state(bigint, uuid, text, text, timestamptz, text, text) from public, anon, authenticated;
revoke all on function public.whatsapp_get_pairing_state(bigint) from public, anon, authenticated;
revoke all on function public.whatsapp_list_channels_with_auth() from public, anon, authenticated;

grant execute on function public.whatsapp_enqueue_pairing(bigint, uuid) to service_role;
grant execute on function public.whatsapp_claim_pairing_command() to service_role;
grant execute on function public.whatsapp_finish_pairing_command(bigint, boolean, text) to service_role;
grant execute on function public.whatsapp_acquire_channel_lease(bigint, text, uuid, integer) to service_role;
grant execute on function public.whatsapp_renew_channel_lease(bigint, uuid, integer) to service_role;
grant execute on function public.whatsapp_release_channel_lease(bigint, uuid) to service_role;
grant execute on function public.whatsapp_get_auth_state(bigint, uuid, text, text[]) to service_role;
grant execute on function public.whatsapp_write_auth_state(bigint, uuid, jsonb) to service_role;
grant execute on function public.whatsapp_list_auth_ids(bigint, uuid, text) to service_role;
grant execute on function public.whatsapp_clear_auth_state(bigint, uuid) to service_role;
grant execute on function public.whatsapp_publish_connection_state(bigint, uuid, text, text, timestamptz, text, text) to service_role;
grant execute on function public.whatsapp_get_pairing_state(bigint) to service_role;
grant execute on function public.whatsapp_list_channels_with_auth() to service_role;

commit;