-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Profiles Table (Extends Supabase Auth Auth.users)
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  role text not null check (role in ('student', 'admin', 'super_admin')) default 'student',
  full_name text not null,
  phone text unique,
  grade_level text check (grade_level in ('الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي')),
  governorate text,
  city text,
  parent_phone text,
  id_document_url text,
  email text,
  avatar_url text,
  last_login_at timestamp with time zone,
  approval_status text not null check (approval_status in ('pending', 'approved', 'rejected', 'suspended')) default 'pending',
  points integer default 0,
  streak_days integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Turn on Row Level Security (RLS)
alter table public.profiles enable row level security;

-- RLS Policies for Profiles
create policy "Public profiles are viewable by everyone." on profiles for select using (true);
create policy "Users can insert their own profile." on profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile." on profiles for update using (auth.uid() = id);

-- 2. Courses Table
create table if not exists public.courses (
  id uuid default uuid_generate_v4() primary key,
  title text not null,
  description text,
  grade_level text not null check (grade_level in ('الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي', 'عام')),
  subject text not null,
  teacher_id uuid references public.profiles(id),
  thumbnail_url text,
  price numeric default 0,
  status text check (status in ('draft', 'published', 'archived')) default 'draft',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.courses enable row level security;
create policy "Published courses are viewable by everyone." on courses for select using (status = 'published');
create policy "Admins can manage all courses" on courses for all using (
  exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'super_admin'))
);

-- 3. Lessons/Content Table
create table if not exists public.lessons (
  id uuid default uuid_generate_v4() primary key,
  course_id uuid references public.courses(id) on delete cascade,
  title text not null,
  description text,
  content_type text check (content_type in ('video', 'pdf', 'quiz')) not null,
  content_url text not null,
  duration_minutes integer,
  order_index integer not null default 0,
  is_preview boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.lessons enable row level security;
create policy "Lessons are viewable by everyone." on lessons for select using (true);
create policy "Admins can manage all lessons" on lessons for all using (
  exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'super_admin'))
);

-- 4. Enrollments Table (Students enrolled in courses)
create table if not exists public.enrollments (
  id uuid default uuid_generate_v4() primary key,
  student_id uuid references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete cascade,
  enrolled_at timestamp with time zone default timezone('utc'::text, now()) not null,
  progress_percentage integer default 0,
  completed_at timestamp with time zone,
  unique(student_id, course_id)
);

alter table public.enrollments enable row level security;
create policy "Users can view their own enrollments" on enrollments for select using (auth.uid() = student_id);
create policy "Admins can manage enrollments" on enrollments for all using (
  exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'super_admin'))
);

-- 5. Progress Tracking (Individual lesson completion)
create table if not exists public.lesson_progress (
  id uuid default uuid_generate_v4() primary key,
  student_id uuid references public.profiles(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  is_completed boolean default false,
  watch_time_seconds integer default 0,
  last_accessed_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(student_id, lesson_id)
);

alter table public.lesson_progress enable row level security;
create policy "Users can manage their own progress" on lesson_progress for all using (auth.uid() = student_id);

-- 6. Quizzes Table (Linked to lessons or courses)
create table if not exists public.quizzes (
  id uuid default uuid_generate_v4() primary key,
  course_id uuid references public.courses(id) on delete cascade,
  title text not null,
  duration_minutes integer not null,
  max_score integer not null,
  status text check (status in ('draft', 'published')) default 'draft',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.quizzes enable row level security;
create policy "Quizzes are viewable by everyone." on quizzes for select using (true);
create policy "Admins can manage quizzes" on quizzes for all using (
  exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'super_admin'))
);

-- 7. Storage Buckets configuration
-- Note: You might need to create these buckets in the Supabase Dashboard UI if SQL creation fails
insert into storage.buckets (id, name, public) values ('id-documents', 'id-documents', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('course-materials', 'course-materials', true) on conflict do nothing;

-- Storage Policies for ID Documents (Private)
create policy "Users can upload their own ID" on storage.objects for insert with check ( bucket_id = 'id-documents' and auth.uid()::text = (storage.foldername(name))[1] );
create policy "Users can view their own ID" on storage.objects for select using ( bucket_id = 'id-documents' and auth.uid()::text = (storage.foldername(name))[1] );
create policy "Admins can view all IDs" on storage.objects for select using ( 
  bucket_id = 'id-documents' and exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'super_admin'))
);

-- Trigger for updated_at on profiles
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger on_profile_updated
  before update on public.profiles
  for each row
  execute procedure public.handle_updated_at();

-- Trigger to create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
declare
  is_approval_required boolean;
begin
  -- Get the setting from platform_settings
  select (value::text)::boolean into is_approval_required 
  from public.platform_settings 
  where key = 'require_approval';

  -- Default to true if setting not found
  if is_approval_required is null then
    is_approval_required := true;
  end if;

  insert into public.profiles (
    id, 
    email,
    full_name, 
    role, 
    phone,
    grade_level, 
    governorate, 
    city,
    parent_phone, 
    id_document_url,
    avatar_url,
    approval_status,
    last_login_at
  )
  values (
    new.id, 
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', 'طالب جديد'), 
    'student', 
    COALESCE(new.phone, new.raw_user_meta_data->>'phone'),
    COALESCE(new.raw_user_meta_data->>'grade_level', 'غير محدد'),
    new.raw_user_meta_data->>'governorate',
    new.raw_user_meta_data->>'city',
    new.raw_user_meta_data->>'parent_phone',
    new.raw_user_meta_data->>'id_document_url',
    new.raw_user_meta_data->>'avatar_url',
    case when is_approval_required = false then 'approved' else 'pending' end,
    now()
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
