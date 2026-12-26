-- Jyan-Quiz V3.1 管理后台升级
-- 先确认 V3.0 的 supabase-schema.sql 已成功执行，再单独运行本文件。
-- 此升级只新增管理员学生名单查询，不删除原有表或数据。

create or replace function public.admin_list_students()
returns table (
  user_id uuid,
  email text,
  bound_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_quiz_admin() then
    raise exception '仅管理员可以查看学生名单';
  end if;

  return query
    select sd.user_id, au.email::text, sd.bound_at
    from public.student_devices as sd
    left join auth.users as au on au.id = sd.user_id
    order by sd.bound_at desc;
end;
$$;

revoke all on function public.admin_list_students() from public, anon;
grant execute on function public.admin_list_students() to authenticated;
