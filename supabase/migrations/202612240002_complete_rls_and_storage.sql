-- 補齊平台 RLS 政策（UPDATE / DELETE / 教練補件重新提交）與 Supabase Storage Buckets（餐點照片與證照文件）

-- 1. nutrition_plans 補齊 UPDATE / DELETE 政策
drop policy if exists "有效指導教練可更新營養計畫" on public.nutrition_plans;
create policy "有效指導教練可更新營養計畫"
  on public.nutrition_plans for update
  to authenticated
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);

drop policy if exists "有效指導教練可刪除營養計畫" on public.nutrition_plans;
create policy "有效指導教練可刪除營養計畫"
  on public.nutrition_plans for delete
  to authenticated
  using (auth.uid() = trainer_id);

-- 2. workout_plans 補齊 DELETE 政策
drop policy if exists "有效指導教練可刪除課表" on public.workout_plans;
create policy "有效指導教練可刪除課表"
  on public.workout_plans for delete
  to authenticated
  using (auth.uid() = trainer_id);

-- 3. trainer_availability_slots 補齊 UPDATE / DELETE 政策
drop policy if exists "教練可更新自己的排程時段" on public.trainer_availability_slots;
create policy "教練可更新自己的排程時段"
  on public.trainer_availability_slots for update
  to authenticated
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);

drop policy if exists "教練可刪除自己的排程時段" on public.trainer_availability_slots;
create policy "教練可刪除自己的排程時段"
  on public.trainer_availability_slots for delete
  to authenticated
  using (auth.uid() = trainer_id);

-- 4. trainer_verification_applications 補齊教練於 needs_revision 時重新提交（AC-07-2）
drop policy if exists "教練於需補件時可重新提交申請" on public.trainer_verification_applications;
create policy "教練於需補件時可重新提交申請"
  on public.trainer_verification_applications for update
  to authenticated
  using (
    auth.uid() = trainer_id
    and status = 'needs_revision'
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'trainer'
    )
  )
  with check (
    auth.uid() = trainer_id
    and status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'trainer'
    )
  );

-- 5. coaching_relationships 允許教練建立或更新指導關係
drop policy if exists "教練可建立自己的指導關係" on public.coaching_relationships;
create policy "教練可建立自己的指導關係"
  on public.coaching_relationships for insert
  to authenticated
  with check (
    auth.uid() = trainer_id
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'trainer'
    )
  );

drop policy if exists "教練可更新自己的指導關係" on public.coaching_relationships;
create policy "教練可更新自己的指導關係"
  on public.coaching_relationships for update
  to authenticated
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);

-- 6. Storage Buckets：餐點照片（meal-photos）與教練證照文件（trainer-documents）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'meal-photos',
    'meal-photos',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'trainer-documents',
    'trainer-documents',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
on conflict (id) do nothing;

-- meal-photos Storage RLS：學員可上傳/讀取/更新/刪除自己目錄，有效指導教練可讀取
drop policy if exists "學員可上傳餐點照片" on storage.objects;
create policy "學員可上傳餐點照片"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "學員與有效指導教練可讀取餐點照片" on storage.objects;
create policy "學員與有效指導教練可讀取餐點照片"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'meal-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or exists (
        select 1 from public.coaching_relationships r
        where r.student_id::text = (storage.foldername(name))[1]
          and r.trainer_id = (select auth.uid())
          and r.status = 'active'
      )
    )
  );

drop policy if exists "學員可更新餐點照片" on storage.objects;
create policy "學員可更新餐點照片"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "學員可刪除餐點照片" on storage.objects;
create policy "學員可刪除餐點照片"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- trainer-documents Storage RLS：教練可管理自己目錄，管理者可讀取審核
drop policy if exists "教練可上傳證照文件" on storage.objects;
create policy "教練可上傳證照文件"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'trainer-documents'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "教練與管理者可讀取證照文件" on storage.objects;
create policy "教練與管理者可讀取證照文件"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'trainer-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid()) and p.role = 'admin'
      )
    )
  );

drop policy if exists "教練可更新證照文件" on storage.objects;
create policy "教練可更新證照文件"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'trainer-documents'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'trainer-documents'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "教練可刪除證照文件" on storage.objects;
create policy "教練可刪除證照文件"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'trainer-documents'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
