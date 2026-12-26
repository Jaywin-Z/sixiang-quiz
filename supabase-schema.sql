-- 思想道德与法治在线练习系统 V3.0
-- 在 Supabase Dashboard -> SQL Editor 中一次性执行。
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.quiz_settings (
  id boolean primary key default true check (id = true),
  max_users integer not null default 100 check (max_users between 1 and 100)
);
insert into public.quiz_settings(id,max_users) values(true,100) on conflict(id) do update set max_users=100;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.invite_codes (
  id bigint generated always as identity primary key,
  code_hash text not null unique,
  claimed_by uuid unique references auth.users(id) on delete set null,
  device_hash text,
  claimed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check ((claimed_by is null and device_hash is null and claimed_at is null) or (claimed_by is not null and device_hash is not null and claimed_at is not null))
);
create table if not exists public.student_devices (
  user_id uuid primary key references auth.users(id) on delete cascade,
  device_hash text not null unique,
  bound_at timestamptz not null default now()
);

alter table public.quiz_settings enable row level security;
alter table public.admin_users enable row level security;
alter table public.invite_codes enable row level security;
alter table public.student_devices enable row level security;
revoke all on public.quiz_settings, public.admin_users, public.invite_codes, public.student_devices from anon, authenticated;

create or replace function public.is_quiz_admin() returns boolean
language sql stable security definer set search_path=public,auth as $$
  select exists(select 1 from public.admin_users where user_id=auth.uid());
$$;

create or replace function public.claim_invite_and_bind_device(p_invite_code text,p_device_id text) returns boolean
language plpgsql security definer set search_path=public,auth,extensions as $$
declare v_uid uuid:=auth.uid(); v_hash text; v_invite_id bigint; v_existing text;
begin
  if v_uid is null then raise exception '请先登录学生账号'; end if;
  if p_device_id is null or length(p_device_id)<20 or length(p_device_id)>100 then raise exception '设备标识无效'; end if;
  v_hash:=encode(extensions.digest(p_device_id,'sha256'),'hex');
  select device_hash into v_existing from public.student_devices where user_id=v_uid;
  if v_existing is not null then
    if v_existing=v_hash then return true; else raise exception '该学生账号已绑定其他设备'; end if;
  end if;
  select id into v_invite_id from public.invite_codes
   where code_hash=encode(extensions.digest(upper(trim(p_invite_code)),'sha256'),'hex')
     and claimed_by is null and revoked_at is null for update;
  if v_invite_id is null then raise exception '邀请码无效、已使用或已撤销'; end if;
  if (select count(*) from public.invite_codes where claimed_by is not null) >= (select max_users from public.quiz_settings where id=true) then
    raise exception '授权名额已满';
  end if;
  insert into public.student_devices(user_id,device_hash) values(v_uid,v_hash);
  update public.invite_codes set claimed_by=v_uid,device_hash=v_hash,claimed_at=now() where id=v_invite_id;
  return true;
exception when unique_violation then
  raise exception '该设备或账号已经绑定其他授权，请联系管理员';
end; $$;

create or replace function public.verify_my_device(p_device_id text) returns boolean
language plpgsql stable security definer set search_path=public,auth,extensions as $$
declare v_hash text;
begin
  if auth.uid() is null or p_device_id is null then return false; end if;
  v_hash:=encode(extensions.digest(p_device_id,'sha256'),'hex');
  return exists(select 1 from public.student_devices where user_id=auth.uid() and device_hash=v_hash)
    and exists(select 1 from public.invite_codes where claimed_by=auth.uid() and device_hash=v_hash and revoked_at is null);
end; $$;

create or replace function public.admin_generate_invites(p_count integer)
returns table(invite_code text)
language plpgsql security definer set search_path=public,auth,extensions as $$
declare i integer; v_code text; v_total integer; v_limit integer;
begin
  if not public.is_quiz_admin() then raise exception '仅管理员可以生成邀请码'; end if;
  if p_count is null or p_count<1 or p_count>100 then raise exception '每次生成数量必须为 1 至 100'; end if;
  select max_users into v_limit from public.quiz_settings where id=true;
  select count(*) into v_total from public.invite_codes where revoked_at is null;
  if v_total+p_count>v_limit then raise exception '名额不足：当前已生成 % 个，最多允许 % 个',v_total,v_limit; end if;
  for i in 1..p_count loop
    v_code:=upper(encode(extensions.gen_random_bytes(6),'hex'));
    insert into public.invite_codes(code_hash) values(encode(extensions.digest(v_code,'sha256'),'hex'));
    invite_code:=v_code; return next;
  end loop;
end; $$;

create or replace function public.admin_invite_stats()
returns json
language plpgsql security definer set search_path=public,auth as $$
declare v_total int;v_claimed int;v_revoked int;v_limit int;
begin
 if not public.is_quiz_admin() then raise exception '仅管理员可以查看统计'; end if;
 select max_users into v_limit from public.quiz_settings where id=true;
 select count(*) filter(where revoked_at is null),count(*) filter(where claimed_by is not null and revoked_at is null),count(*) filter(where revoked_at is not null)
 into v_total,v_claimed,v_revoked from public.invite_codes;
 return json_build_object('total',v_limit,'claimed',v_claimed,'available',greatest(v_limit-v_total,0),'revoked',v_revoked);
end; $$;

-- 管理员解除某学生的设备绑定：只允许管理员调用；撤销旧邀请码后需重新生成新码。
create or replace function public.admin_unbind_student(p_student_user_id uuid)
returns boolean language plpgsql security definer set search_path=public,auth as $$
begin
 if not public.is_quiz_admin() then raise exception '仅管理员可以解除绑定'; end if;
 delete from public.student_devices where user_id=p_student_user_id;
 update public.invite_codes set revoked_at=now() where claimed_by=p_student_user_id and revoked_at is null;
 return true;
end; $$;

revoke all on function public.is_quiz_admin() from public,anon;
revoke all on function public.claim_invite_and_bind_device(text,text) from public,anon;
revoke all on function public.verify_my_device(text) from public,anon;
revoke all on function public.admin_generate_invites(integer) from public,anon;
revoke all on function public.admin_invite_stats() from public,anon;
revoke all on function public.admin_unbind_student(uuid) from public,anon;
grant execute on function public.is_quiz_admin() to authenticated;
grant execute on function public.claim_invite_and_bind_device(text,text) to authenticated;
grant execute on function public.verify_my_device(text) to authenticated;
grant execute on function public.admin_generate_invites(integer) to authenticated;
grant execute on function public.admin_invite_stats() to authenticated;
grant execute on function public.admin_unbind_student(uuid) to authenticated;

-- 初始化管理员（必须在你已于 Supabase Auth 创建管理员账号后执行）：
-- 将下面的 UUID 替换成你自己的 Auth user UID，然后单独执行：
-- insert into public.admin_users(user_id) values ('替换成你的管理员用户UUID');
