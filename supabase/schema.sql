-- MSUPath Admin Portal & Catalog Schema for Supabase (PostgreSQL)
-- Safe to run on both fresh and existing databases in Supabase SQL Editor.

create table if not exists public.unipath_admins (
  id text primary key,
  full_name text not null default '',
  email text not null unique,
  role text not null default 'admin' check (role in ('super_admin', 'admin')),
  salt text not null,
  hash text not null,
  claimed_at timestamptz not null default now()
);

-- Upgrade existing single-admin table if created from an earlier version
do $$
begin
  alter table public.unipath_admins drop constraint if exists unipath_admins_id_check;
  alter table public.unipath_admins alter column id drop default;
  alter table public.unipath_admins alter column id type text using id::text;
exception
  when others then null;
end $$;

alter table public.unipath_admins add column if not exists full_name text not null default '';
alter table public.unipath_admins add column if not exists role text not null default 'super_admin';

do $$
begin
  alter table public.unipath_admins drop constraint if exists unipath_admins_role_check;
  alter table public.unipath_admins
    add constraint unipath_admins_role_check check (role in ('super_admin', 'admin'));
exception
  when others then null;
end $$;

create table if not exists public.unipath_programs (
  id text primary key,
  name text not null,
  category text not null check (
    category in ('Technology', 'Agriculture', 'Engineering', 'Science', 'Education', 'Business')
  ),
  degree text not null check (degree in ('Bachelor of Science', 'Bachelor of Arts')),
  description text not null,
  icon text not null,
  status text not null default 'pending_verification' check (
    status in ('verified', 'pending_verification', 'archived')
  ),
  min_sase_score numeric,
  min_aptitude numeric,
  min_english numeric,
  min_math numeric,
  min_science numeric,
  possible_careers text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.unipath_programs add column if not exists min_sase_score numeric;
alter table public.unipath_programs add column if not exists min_aptitude numeric;
alter table public.unipath_programs add column if not exists min_english numeric;
alter table public.unipath_programs add column if not exists min_math numeric;
alter table public.unipath_programs add column if not exists min_science numeric;
alter table public.unipath_programs add column if not exists possible_careers text[] not null default '{}';

create table if not exists public.unipath_sase_config (
  id integer primary key default 1 check (id = 1),
  enabled boolean not null default true,
  minimum_notice_score numeric not null default 0,
  guidance_headline text not null,
  guidance_summary text not null,
  disclaimer text not null,
  updated_at timestamptz not null default now()
);

-- Grant schema and table privileges explicitly
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on table public.unipath_admins to service_role;
grant all privileges on table public.unipath_programs to service_role;
grant all privileges on table public.unipath_sase_config to service_role;
grant select on table public.unipath_programs, public.unipath_sase_config to anon, authenticated;

-- Enable Row Level Security across all tables.
-- The MSUPath Express server accesses these tables using SUPABASE_SERVICE_ROLE_KEY,
-- while unipath_admins stays completely inaccessible to anonymous/public keys.
alter table public.unipath_admins enable row level security;
alter table public.unipath_programs enable row level security;
alter table public.unipath_sase_config enable row level security;

drop policy if exists "Public read active programs" on public.unipath_programs;
create policy "Public read active programs"
  on public.unipath_programs
  for select
  to anon, authenticated
  using (status <> 'archived');

drop policy if exists "Public read SASE config" on public.unipath_sase_config;
create policy "Public read SASE config"
  on public.unipath_sase_config
  for select
  to anon, authenticated
  using (true);

-- Seed initial MSUPath catalog & SASE guidance settings
insert into public.unipath_programs (
  id,
  name,
  category,
  degree,
  description,
  icon,
  status,
  min_sase_score,
  min_aptitude,
  min_english,
  min_math,
  min_science,
  possible_careers
)
values
  ('prog-bsn', 'Bachelor of Science in Nursing', 'Science', 'Bachelor of Science', 'Explore compassionate care, health, and the foundations of clinical practice.', '/assets/aistudio/ec234_c070364f.svg', 'pending_verification', 100, null, null, null, 20, array['Registered Nurse', 'Clinical Nurse Specialist', 'Public Health Nurse', 'Nurse Educator']),
  ('prog-bsa', 'Bachelor of Science in Agriculture', 'Agriculture', 'Bachelor of Science', 'Explore food systems, sustainable production, and responsible resource management.', '/assets/aistudio/96ac9_92bece77.svg', 'pending_verification', null, null, null, null, null, array['Agricultural Scientist', 'Agribusiness Manager', 'Crop & Soil Specialist', 'Farm Systems Consultant']),
  ('prog-bsce', 'Bachelor of Science in Civil Engineering', 'Engineering', 'Bachelor of Science', 'Explore the design of resilient structures, infrastructure, and communities.', '/assets/aistudio/91ff5_0f987cec.svg', 'pending_verification', 100, null, null, 15, null, array['Structural Engineer', 'Construction Project Engineer', 'Transportation Engineer', 'Water Resources Engineer']),
  ('prog-bsbio', 'Bachelor of Science in Biology', 'Science', 'Bachelor of Science', 'Understand living systems through scientific inquiry and discovery.', '/assets/aistudio/995ac_2640a2ee.svg', 'pending_verification', null, null, null, null, null, array['Research Biologist', 'Microbiologist', 'Environmental Conservationist', 'Laboratory Specialist']),
  ('prog-bsmath', 'Bachelor of Science in Mathematics', 'Science', 'Bachelor of Science', 'Develop analytical thinking through mathematical ideas and problem-solving.', '/assets/aistudio/948b2_609ae951.svg', 'pending_verification', null, null, null, null, null, array['Data Analyst', 'Actuary', 'Quantitative Researcher', 'Mathematics Educator']),
  ('prog-bapolsci', 'Bachelor of Arts in Political Science', 'Education', 'Bachelor of Arts', 'Examine governance, public policy, and the institutions that shape society.', '/assets/aistudio/7feae_d250beaf.svg', 'pending_verification', null, null, null, null, null, array['Policy Analyst', 'Public Administration Officer', 'Foreign Service Staff', 'Legislative Researcher'])
on conflict (id) do nothing;

-- Backfill sample SASE cutoffs on existing seeded rows only when no thresholds are set yet
update public.unipath_programs
set min_sase_score = 100, min_science = 20
where id = 'prog-bsn'
  and min_sase_score is null
  and min_aptitude is null
  and min_english is null
  and min_math is null
  and min_science is null;

update public.unipath_programs
set min_sase_score = 100, min_math = 15
where id = 'prog-bsce'
  and min_sase_score is null
  and min_aptitude is null
  and min_english is null
  and min_math is null
  and min_science is null;

-- Backfill possible careers on existing seeded rows when empty
update public.unipath_programs set possible_careers = array['Registered Nurse', 'Clinical Nurse Specialist', 'Public Health Nurse', 'Nurse Educator'] where id = 'prog-bsn' and cardinality(possible_careers) = 0;
update public.unipath_programs set possible_careers = array['Agricultural Scientist', 'Agribusiness Manager', 'Crop & Soil Specialist', 'Farm Systems Consultant'] where id = 'prog-bsa' and cardinality(possible_careers) = 0;
update public.unipath_programs set possible_careers = array['Structural Engineer', 'Construction Project Engineer', 'Transportation Engineer', 'Water Resources Engineer'] where id = 'prog-bsce' and cardinality(possible_careers) = 0;
update public.unipath_programs set possible_careers = array['Research Biologist', 'Microbiologist', 'Environmental Conservationist', 'Laboratory Specialist'] where id = 'prog-bsbio' and cardinality(possible_careers) = 0;
update public.unipath_programs set possible_careers = array['Data Analyst', 'Actuary', 'Quantitative Researcher', 'Mathematics Educator'] where id = 'prog-bsmath' and cardinality(possible_careers) = 0;
update public.unipath_programs set possible_careers = array['Policy Analyst', 'Public Administration Officer', 'Foreign Service Staff', 'Legislative Researcher'] where id = 'prog-bapolsci' and cardinality(possible_careers) = 0;

insert into public.unipath_sase_config (
  id,
  enabled,
  minimum_notice_score,
  guidance_headline,
  guidance_summary,
  disclaimer
)
values (
  1,
  true,
  0,
  'Recommendations offer direction—not a decision.',
  'MSUPath uses your preferred academic category to create a shortlist from the catalog. Your score is accepted as part of the experience, and official admission cutoffs should always be confirmed with the university.',
  'Recommendations are informational only and do not indicate or guarantee admission eligibility.'
)
on conflict (id) do nothing;
