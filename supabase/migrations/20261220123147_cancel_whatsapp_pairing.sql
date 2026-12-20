begin;

alter table private.whatsapp_worker_commands
  add column if not exists target_worker_id text;

alter table private.whatsapp_worker_commands
  drop constraint if exists whatsapp_worker_commands_command_check;

alter table private.whatsapp_worker_commands
  add constraint whatsapp_worker_commands_command_check
  check (command in ('pair', 'stop'));

drop index if exists private.whatsapp_worker_commands_active_channel_idx;

create unique index whatsapp_worker_commands_active_channel_command_idx
  on private.whatsapp_worker_commands (channel_id, command)
  where status in ('pending', 'processing');

drop function public.whatsapp_claim_pairing_command();

create or replace function public.whatsapp_claim_pairing_command(p_worker_id text)
returns table(command_id bigint, channel_id bigint, command text, requested_by uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_worker_id is null or length(p_worker_id) = 0 or length(p_worker_id) > 256 then
    raise exception 'Invalid WhatsApp worker id' using errcode = '22023';
  end if;

  update private.whatsapp_worker_commands command
  set status = 'pending',
      claimed_at = null
  where command.status = 'processing'
    and command.claimed_at < now() - interval '90 seconds';

  return query
  with next_command as (
    select queued.id
    from private.whatsapp_worker_commands queued
    where queued.status = 'pending'
      and (
        (
          queued.command = 'pair'
          and not exists (
            select 1
            from private.whatsapp_worker_leases lease
            where lease.channel_id = queued.channel_id
              and lease.expires_at > now()
          )
        )
        or (
          queued.command = 'stop'
          and (
            queued.target_worker_id = p_worker_id
            or not exists (
              select 1
              from private.whatsapp_worker_leases lease
              where lease.channel_id = queued.channel_id
                and lease.worker_id = queued.target_worker_id
                and lease.expires_at > now()
            )
          )
        )
      )
    order by case when queued.command = 'stop' then 0 else 1 end,
      queued.created_at,
      queued.id
    limit 1
    for update skip locked
  )
  update private.whatsapp_worker_commands queued
  set status = 'processing',
      claimed_at = now()
  from next_command
  where queued.id = next_command.id
  returning queued.id, queued.channel_id, queued.command, queued.requested_by;
end;
$$;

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
    and command.command = 'pair'
    and command.status in ('pending', 'processing')
  order by command.id desc
  limit 1
  for update;

  if found then
    return v_command_id;
  end if;

  insert into private.whatsapp_worker_commands (channel_id, command, requested_by)
  values (p_channel_id, 'pair', p_requested_by)
  returning id into v_command_id;

  return v_command_id;
end;
$$;

create or replace function public.whatsapp_cancel_pairing(
  p_channel_id bigint,
  p_requested_by uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_last_connected_at timestamptz;
  v_worker_id text;
  v_has_pair_command boolean;
begin
  select channel.connection_status, channel.last_connected_at
  into v_status, v_last_connected_at
  from public.channels channel
  where channel.id = p_channel_id
    and channel.provider = 'whatsapp'
    and channel.is_enabled
  for update;

  if not found then
    raise exception 'WhatsApp channel unavailable' using errcode = 'P0001';
  end if;

  if v_status = 'connected'
    or (v_status = 'reconnecting' and v_last_connected_at is not null) then
    return 'connected';
  end if;

  select exists (
    select 1
    from private.whatsapp_worker_commands command
    where command.channel_id = p_channel_id
      and command.command = 'pair'
      and command.status in ('pending', 'processing')
  )
  into v_has_pair_command;

  if v_status not in ('qr_pending', 'connecting', 'reconnecting')
    and not v_has_pair_command then
    return 'not_pairing';
  end if;

  select lease.worker_id
  into v_worker_id
  from private.whatsapp_worker_leases lease
  where lease.channel_id = p_channel_id
    and lease.expires_at > now();

  update private.whatsapp_worker_commands command
  set status = 'failed',
      error_code = 'cancelled_by_admin',
      completed_at = now()
  where command.channel_id = p_channel_id
    and command.command = 'pair'
    and command.status in ('pending', 'processing');

  update public.channels channel
  set connection_status = 'disconnected',
      is_connected = false,
      last_error_code = 'pairing_cancelled',
      heartbeat_at = case when v_worker_id is null then null else now() end
  where channel.id = p_channel_id;

  delete from private.whatsapp_pairing_qr pairing_qr
  where pairing_qr.channel_id = p_channel_id;

  if v_worker_id is null then
    return 'stopped';
  end if;

  insert into private.whatsapp_worker_commands (
    channel_id,
    command,
    requested_by,
    target_worker_id
  )
  values (p_channel_id, 'stop', p_requested_by, v_worker_id)
  on conflict (channel_id, command)
    where status in ('pending', 'processing')
  do update
  set requested_by = excluded.requested_by,
      target_worker_id = excluded.target_worker_id;

  return 'stopping';
end;
$$;

create or replace function public.whatsapp_is_pairing_command_active(p_command_id bigint)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.whatsapp_worker_commands command
    where command.id = p_command_id
      and command.command = 'pair'
      and command.status = 'processing'
  );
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

  if exists (
    select 1
    from private.whatsapp_worker_commands stop_command
    where stop_command.channel_id = p_channel_id
      and stop_command.command = 'stop'
      and stop_command.status in ('pending', 'processing')
  ) then
    if p_connection_status <> 'connected' and p_error_code <> 'pairing_cancelled' then
      return;
    end if;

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

  if p_connection_status = 'connected' then
    update private.whatsapp_worker_commands stop_command
    set status = 'failed',
        error_code = 'already_connected',
        completed_at = now()
    where stop_command.channel_id = p_channel_id
      and stop_command.command = 'stop'
      and stop_command.status in ('pending', 'processing');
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

revoke all on function public.whatsapp_claim_pairing_command(text) from public, anon, authenticated;
revoke all on function public.whatsapp_cancel_pairing(bigint, uuid) from public, anon, authenticated;
revoke all on function public.whatsapp_is_pairing_command_active(bigint) from public, anon, authenticated;
revoke all on function public.whatsapp_enqueue_pairing(bigint, uuid) from public, anon, authenticated;
revoke all on function public.whatsapp_publish_connection_state(bigint, uuid, text, text, timestamptz, text, text) from public, anon, authenticated;

grant execute on function public.whatsapp_claim_pairing_command(text) to service_role;
grant execute on function public.whatsapp_cancel_pairing(bigint, uuid) to service_role;
grant execute on function public.whatsapp_is_pairing_command_active(bigint) to service_role;
grant execute on function public.whatsapp_enqueue_pairing(bigint, uuid) to service_role;
grant execute on function public.whatsapp_publish_connection_state(bigint, uuid, text, text, timestamptz, text, text) to service_role;

commit;