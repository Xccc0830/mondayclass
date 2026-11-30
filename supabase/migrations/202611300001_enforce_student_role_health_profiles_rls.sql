-- 補齊既有帳號缺少的預設學員身分，避免收緊 RLS 後鎖定既有學員
insert into public.profiles (user_id, role)
select id, 'student' from auth.users
on conflict (user_id) do nothing;

-- 強化 health_profiles RLS：除本人 user_id 外，亦須在 profiles 具備 student 角色
drop policy if exists "學員只能讀取自己的健康檔案" on public.health_profiles;
create policy "學員只能讀取自己的健康檔案"
  on public.health_profiles for select
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.user_id = auth.uid()
        and p.role = 'student'
    )
  );

drop policy if exists "學員只能建立自己的健康檔案" on public.health_profiles;
create policy "學員只能建立自己的健康檔案"
  on public.health_profiles for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.user_id = auth.uid()
        and p.role = 'student'
    )
  );

drop policy if exists "學員只能更新自己的健康檔案" on public.health_profiles;
create policy "學員只能更新自己的健康檔案"
  on public.health_profiles for update
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.user_id = auth.uid()
        and p.role = 'student'
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.user_id = auth.uid()
        and p.role = 'student'
    )
  );
