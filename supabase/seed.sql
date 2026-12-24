-- MondayClass 本機開發與測試種子資料（Seed）
-- 執行 `npx supabase db reset` 時會於套用 `supabase/migrations/` 後自動載入本檔案。
-- 測試帳號密碼皆為：Password123!
--   - 學員：student@mondayclass.test
--   - 教練（已通過且公開）：trainer@mondayclass.test
--   - 教練（需補件，供測試 AC-07-2）：trainer2@mondayclass.test
--   - 系統管理者：admin@mondayclass.test

create extension if not exists pgcrypto;

do $$
declare
  v_student_id uuid := '11111111-1111-4111-8111-111111111101';
  v_trainer_id uuid := '22222222-2222-4222-8222-222222222201';
  v_trainer2_id uuid := '22222222-2222-4222-8222-222222222202';
  v_admin_id uuid := '33333333-3333-4333-8333-333333333301';
  v_password_hash text := crypt('Password123!', gen_salt('bf'));
begin
  -- 1. 建立 Auth 測試帳號
  insert into auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) values
    (
      v_student_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'student@mondayclass.test',
      v_password_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"林小麥"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    ),
    (
      v_trainer_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'trainer@mondayclass.test',
      v_password_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"陳志豪教練"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    ),
    (
      v_trainer2_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'trainer2@mondayclass.test',
      v_password_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"張雅婷營養師"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    ),
    (
      v_admin_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'admin@mondayclass.test',
      v_password_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"平台管理員"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    )
  on conflict (id) do nothing;

  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) values
    (
      gen_random_uuid(),
      v_student_id,
      jsonb_build_object('sub', v_student_id::text, 'email', 'student@mondayclass.test'),
      'email',
      v_student_id::text,
      now(),
      now(),
      now()
    ),
    (
      gen_random_uuid(),
      v_trainer_id,
      jsonb_build_object('sub', v_trainer_id::text, 'email', 'trainer@mondayclass.test'),
      'email',
      v_trainer_id::text,
      now(),
      now(),
      now()
    ),
    (
      gen_random_uuid(),
      v_trainer2_id,
      jsonb_build_object('sub', v_trainer2_id::text, 'email', 'trainer2@mondayclass.test'),
      'email',
      v_trainer2_id::text,
      now(),
      now(),
      now()
    ),
    (
      gen_random_uuid(),
      v_admin_id,
      jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@mondayclass.test'),
      'email',
      v_admin_id::text,
      now(),
      now(),
      now()
    )
  on conflict do nothing;

  -- 2. 指派對應角色（auth.users Trigger 預設為 student）
  update public.profiles
  set role = 'trainer', display_name = '陳志豪教練'
  where user_id = v_trainer_id;

  update public.profiles
  set role = 'trainer', display_name = '張雅婷營養師'
  where user_id = v_trainer2_id;

  update public.profiles
  set role = 'admin', display_name = '平台管理員'
  where user_id = v_admin_id;

  -- 3. 學員健康檔案（US-01）
  insert into public.health_profiles (
    user_id,
    height_cm,
    weight_kg,
    body_fat_percent,
    age,
    sex,
    activity_level,
    fitness_goal,
    preferred_exercise_type,
    dietary_restrictions,
    daily_calorie_target,
    daily_carbohydrate_target,
    daily_protein_target,
    daily_fat_target
  ) values (
    v_student_id,
    172,
    68.5,
    19.5,
    27,
    'male',
    'moderate',
    'fat_loss',
    '重量訓練與慢跑',
    '{}'::text[],
    2100,
    210,
    158,
    70
  )
  on conflict (user_id) do nothing;

  -- 4. 教練公開資料與審核申請（US-03, US-07）
  insert into public.trainer_profiles (
    user_id,
    display_name,
    specialty,
    bio,
    hourly_rate,
    currency,
    session_duration_minutes,
    is_public,
    review_status,
    approved_at
  ) values
    (
      v_trainer_id,
      '陳志豪教練',
      '肌力與體能訓練',
      'NSCA-CSCS 認證教練，專長為增肌減脂週期化訓練與動作矯正。',
      1800,
      'TWD',
      60,
      true,
      'approved',
      now()
    ),
    (
      v_trainer2_id,
      '張雅婷營養師',
      '運動營養與減脂飲食',
      '國家高考營養師，擅長外食族備餐與三大營養素比例規劃。',
      1500,
      'TWD',
      60,
      false,
      'needs_revision',
      null
    )
  on conflict (user_id) do nothing;

  insert into public.trainer_verification_applications (
    id,
    trainer_id,
    license_name,
    document_path,
    status,
    reviewer_id,
    review_comment,
    reviewed_at
  ) values
    (
      '44444444-4444-4444-8444-444444444401',
      v_trainer_id,
      'NSCA-CSCS 肌力與體能專家證照',
      '22222222-2222-4222-8222-222222222201/nsca-cscs.pdf',
      'approved',
      v_admin_id,
      '證照效期與編號核對無誤，核准公開接案。',
      now()
    ),
    (
      '44444444-4444-4444-8444-444444444402',
      v_trainer2_id,
      '國家高考營養師證書',
      '22222222-2222-4222-8222-222222222202/rd-license.pdf',
      'needs_revision',
      v_admin_id,
      '請補齊有效期限頁與正面清晰照後重新提交。',
      now()
    )
  on conflict (id) do nothing;

  -- 5. 指導關係（US-04, US-05）
  insert into public.coaching_relationships (
    trainer_id,
    student_id,
    status
  ) values (
    v_trainer_id,
    v_student_id,
    'active'
  )
  on conflict (trainer_id, student_id) do nothing;

  -- 6. 客製化課表與營養計畫（US-04）
  insert into public.workout_plans (
    id,
    trainer_id,
    student_id,
    title,
    scheduled_date,
    exercises,
    status
  ) values (
    '55555555-5555-4555-8555-555555555501',
    v_trainer_id,
    v_student_id,
    '週四下肢肌力訓練',
    '2026-12-24',
    '[{"name":"槓鈴深蹲","sets":4,"reps":8,"suggestedWeightKg":60},{"name":"羅馬尼亞硬舉","sets":3,"reps":10,"suggestedWeightKg":50}]'::jsonb,
    'published'
  )
  on conflict (id) do nothing;

  insert into public.nutrition_plans (
    id,
    trainer_id,
    student_id,
    effective_date,
    daily_calorie_target,
    carb_ratio_percent,
    protein_ratio_percent,
    fat_ratio_percent,
    carb_target_g,
    protein_target_g,
    fat_target_g,
    status
  ) values (
    '66666666-6666-4666-8666-666666666601',
    v_trainer_id,
    v_student_id,
    '2026-12-24',
    2000,
    40,
    30,
    30,
    200,
    150,
    66.7,
    'published'
  )
  on conflict (id) do nothing;

  -- 7. 學員飲食與運動打卡 + 教練回饋（US-02, US-05）
  insert into public.meal_checkins (
    id,
    student_id,
    record_date,
    meal_name,
    calories,
    carbohydrate_g,
    protein_g,
    fat_g
  ) values (
    '77777777-7777-4777-8777-777777777701',
    v_student_id,
    '2026-12-24',
    '雞胸肉地瓜能量碗',
    620,
    58,
    48,
    18
  )
  on conflict (id) do nothing;

  insert into public.workout_checkins (
    id,
    student_id,
    record_date,
    exercise_name,
    started_at,
    duration_minutes,
    notes
  ) values (
    '88888888-8888-4888-8888-888888888801',
    v_student_id,
    '2026-12-24',
    '槓鈴深蹲與核心訓練',
    '2026-12-24T19:00:00+08:00',
    55,
    'RPE 8，組間休息 90 秒'
  )
  on conflict (id) do nothing;

  insert into public.checkin_feedback (
    id,
    trainer_id,
    student_id,
    checkin_type,
    checkin_id,
    comment,
    liked
  ) values (
    '99999999-9999-4999-8999-999999999901',
    v_trainer_id,
    v_student_id,
    'meal',
    '77777777-7777-4777-8777-777777777701',
    '蛋白質攝取很到位，晚上可再補充一點深綠色蔬菜！',
    true
  )
  on conflict (id) do nothing;

  -- 8. 教練開放時段、預約與付款交易（US-03, US-06, US-08）
  insert into public.trainer_availability_slots (
    id,
    trainer_id,
    weekday,
    start_time,
    end_time,
    valid_from,
    valid_to,
    timezone,
    is_exception
  ) values
    (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
      v_trainer_id,
      5,
      '10:00',
      '18:00',
      '2026-12-24',
      '2027-01-31',
      'Asia/Taipei',
      false
    ),
    (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02',
      v_trainer_id,
      6,
      '10:00',
      '16:00',
      '2026-12-24',
      '2027-01-31',
      'Asia/Taipei',
      false
    )
  on conflict (id) do nothing;

  insert into public.bookings (
    id,
    trainer_id,
    student_id,
    course_title,
    start_at,
    end_at,
    timezone,
    price_amount,
    currency,
    status,
    change_request_type,
    requested_start_at,
    requested_end_at,
    request_status,
    request_reason
  ) values
    (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01',
      v_trainer_id,
      v_student_id,
      '肌力與體能一對一指導',
      '2026-12-22T14:00:00+08:00',
      '2026-12-22T15:00:00+08:00',
      'Asia/Taipei',
      1800,
      'TWD',
      'completed',
      null,
      null,
      null,
      null,
      null
    ),
    (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02',
      v_trainer_id,
      v_student_id,
      '下肢爆發力專項課',
      '2026-12-28T10:00:00+08:00',
      '2026-12-28T11:00:00+08:00',
      'Asia/Taipei',
      1800,
      'TWD',
      'confirmed',
      'reschedule',
      '2026-12-29T14:00:00+08:00',
      '2026-12-29T15:00:00+08:00',
      'pending',
      '臨時加班希望改至隔天下午'
    )
  on conflict (id) do nothing;

  insert into public.payment_transactions (
    id,
    booking_id,
    amount,
    currency,
    commission_rate_snapshot,
    paid_at,
    refunded_at
  ) values
    (
      'cccccccc-cccc-4ccc-8ccc-cccccccccc01',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01',
      1800,
      'TWD',
      0.15,
      '2026-12-22T13:50:00+08:00',
      null
    ),
    (
      'cccccccc-cccc-4ccc-8ccc-cccccccccc02',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02',
      1800,
      'TWD',
      0.15,
      '2026-12-24T09:00:00+08:00',
      null
    )
  on conflict (id) do nothing;
end
$$;
