-- MSUPath Admin Portal, Catalog & Recommendation Engine Schema for Supabase (PostgreSQL)
-- Safe to run on both fresh and existing databases in Supabase SQL Editor.
-- Preserves existing program statuses, custom thresholds, and career lists.

-- 1. CORE PORTAL TABLES (Admins, Programs, SASE Guidance Config)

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

-- 2. EXTENDED RECOMMENDATION, CURRICULUM & AUDIT TABLES

create table if not exists public.unipath_courses (
  id text primary key,
  program_id text not null references public.unipath_programs(id) on delete cascade,
  course_code text not null,
  course_title text not null,
  units integer not null default 3 check (units > 0),
  year_level integer not null check (year_level between 1 and 5),
  semester text not null check (semester in ('1st Semester', '2nd Semester', 'Summer')),
  is_major boolean not null default true,
  unique (program_id, course_code)
);

create table if not exists public.unipath_program_score_rules (
  program_id text primary key references public.unipath_programs(id) on delete cascade,
  min_math numeric(5,2) not null default 20,
  min_science numeric(5,2) not null default 15,
  min_english numeric(5,2) not null default 40,
  min_aptitude numeric(5,2) not null default 15,
  min_total_score numeric(6,2) not null default 90,
  weight_math numeric(3,2) not null default 0.25,
  weight_science numeric(3,2) not null default 0.25,
  weight_english numeric(3,2) not null default 0.25,
  weight_aptitude numeric(3,2) not null default 0.25,
  updated_at timestamptz not null default now(),
  constraint chk_subject_weights_sum check (
    round(weight_math + weight_science + weight_english + weight_aptitude, 2) = 1.00
  )
);

create table if not exists public.unipath_student_assessments (
  id uuid primary key default gen_random_uuid(),
  student_name text not null default 'Applicant',
  preferred_category text check (
    preferred_category in ('Technology', 'Agriculture', 'Engineering', 'Science', 'Education', 'Business')
  ),
  math_score numeric(5,2) not null,
  science_score numeric(5,2) not null,
  english_score numeric(5,2) not null,
  aptitude_score numeric(5,2) not null,
  total_score numeric(6,2) generated always as (
    math_score + science_score + english_score + aptitude_score
  ) stored,
  created_at timestamptz not null default now()
);

-- Upgrade existing 400-point rule/assessment bounds to official 180-item SASE bounds:
-- Aptitude (0-30), English (0-80), Math (0-40), Science (0-30), Total (0-180).
do $$
declare
  r record;
begin
  -- Drop any existing range check constraints on unipath_program_score_rules
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.unipath_program_score_rules'::regclass
      and contype = 'c'
      and conname <> 'chk_subject_weights_sum'
  loop
    execute format('alter table public.unipath_program_score_rules drop constraint if exists %I', r.conname);
  end loop;

  -- Drop any existing range check constraints on unipath_student_assessments (except category)
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.unipath_student_assessments'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) not ilike '%preferred_category%'
  loop
    execute format('alter table public.unipath_student_assessments drop constraint if exists %I', r.conname);
  end loop;

  -- Update defaults for newly created rules
  alter table public.unipath_program_score_rules alter column min_math set default 20;
  alter table public.unipath_program_score_rules alter column min_science set default 15;
  alter table public.unipath_program_score_rules alter column min_english set default 40;
  alter table public.unipath_program_score_rules alter column min_aptitude set default 15;
  alter table public.unipath_program_score_rules alter column min_total_score set default 90;

  -- Proportionally rescale any legacy 400-point rules still in the table
  update public.unipath_program_score_rules
  set
    min_math = round(least(100, greatest(0, min_math)) * 0.40),
    min_science = round(least(100, greatest(0, min_science)) * 0.30),
    min_english = round(least(100, greatest(0, min_english)) * 0.80),
    min_aptitude = round(least(100, greatest(0, min_aptitude)) * 0.30),
    min_total_score = round(least(400, greatest(0, min_total_score)) * 0.45),
    updated_at = now()
  where min_total_score > 180
     or min_math > 40
     or min_science > 30
     or min_aptitude > 30;

  -- Rescale any legacy 100-point assessment rows if present before tightening constraints
  update public.unipath_student_assessments
  set
    math_score = round(least(100, greatest(0, math_score)) * 0.40, 2),
    science_score = round(least(100, greatest(0, science_score)) * 0.30, 2),
    english_score = round(least(100, greatest(0, english_score)) * 0.80, 2),
    aptitude_score = round(least(100, greatest(0, aptitude_score)) * 0.30, 2)
  where math_score > 40
     or science_score > 30
     or aptitude_score > 30;

  -- Apply 180-item SASE constraints
  alter table public.unipath_program_score_rules
    add constraint chk_rule_min_math check (min_math between 0 and 40),
    add constraint chk_rule_min_science check (min_science between 0 and 30),
    add constraint chk_rule_min_english check (min_english between 0 and 80),
    add constraint chk_rule_min_aptitude check (min_aptitude between 0 and 30),
    add constraint chk_rule_min_total check (min_total_score between 0 and 180);

  alter table public.unipath_student_assessments
    add constraint chk_assessment_math check (math_score between 0 and 40),
    add constraint chk_assessment_science check (science_score between 0 and 30),
    add constraint chk_assessment_english check (english_score between 0 and 80),
    add constraint chk_assessment_aptitude check (aptitude_score between 0 and 30);
end $$;

create table if not exists public.unipath_student_recommendations (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.unipath_student_assessments(id) on delete cascade,
  program_id text not null references public.unipath_programs(id) on delete cascade,
  weighted_score numeric(6,2) not null,
  fit_status text not null check (
    fit_status in ('Highly Recommended', 'Qualified', 'Conditional', 'Not Qualified')
  ),
  rule_remarks text not null,
  evaluated_at timestamptz not null default now(),
  unique (assessment_id, program_id)
);

create table if not exists public.unipath_program_audit_log (
  id bigserial primary key,
  program_id text not null,
  action_type text not null,
  old_status text,
  new_status text,
  changed_at timestamptz not null default now()
);

-- 3. STORED PROCEDURE + LOOP + RULE-BASED IF-THEN-ELSE ENGINE

create or replace procedure public.sp_evaluate_student_scores(
  p_assessment_id uuid
)
language plpgsql
as $$
declare
  v_student record;
  v_prog record;
  v_math_pct numeric(6,2);
  v_science_pct numeric(6,2);
  v_english_pct numeric(6,2);
  v_aptitude_pct numeric(6,2);
  v_weighted numeric(6,2);
  v_fit_status text;
  v_remarks text;
  v_passed_subjects integer;
  v_course_count integer;
begin
  select *
  into v_student
  from public.unipath_student_assessments
  where id = p_assessment_id;

  if not found then
    raise exception 'Student assessment % not found.', p_assessment_id;
  end if;

  delete from public.unipath_student_recommendations
  where assessment_id = p_assessment_id;

  -- Normalize subtest items (Math /40, Science /30, English /80, Aptitude /30) to 0-100%
  v_math_pct := round((v_student.math_score / 40.0) * 100.0, 2);
  v_science_pct := round((v_student.science_score / 30.0) * 100.0, 2);
  v_english_pct := round((v_student.english_score / 80.0) * 100.0, 2);
  v_aptitude_pct := round((v_student.aptitude_score / 30.0) * 100.0, 2);

  -- LOOP: Evaluate all active MSU programs and their score rules
  for v_prog in
    select
      p.id as program_id,
      p.name as program_name,
      p.category,
      r.min_math,
      r.min_science,
      r.min_english,
      r.min_aptitude,
      r.min_total_score,
      r.weight_math,
      r.weight_science,
      r.weight_english,
      r.weight_aptitude
    from public.unipath_programs p
    join public.unipath_program_score_rules r on r.program_id = p.id
    where p.status <> 'archived'
  loop
    v_weighted := round(
      (v_math_pct * v_prog.weight_math) +
      (v_science_pct * v_prog.weight_science) +
      (v_english_pct * v_prog.weight_english) +
      (v_aptitude_pct * v_prog.weight_aptitude),
      2
    );

    v_passed_subjects := 0;
    if v_student.math_score >= v_prog.min_math then
      v_passed_subjects := v_passed_subjects + 1;
    end if;
    if v_student.science_score >= v_prog.min_science then
      v_passed_subjects := v_passed_subjects + 1;
    end if;
    if v_student.english_score >= v_prog.min_english then
      v_passed_subjects := v_passed_subjects + 1;
    end if;
    if v_student.aptitude_score >= v_prog.min_aptitude then
      v_passed_subjects := v_passed_subjects + 1;
    end if;

    select count(*) into v_course_count
    from public.unipath_courses
    where program_id = v_prog.program_id;

    -- RULE BASE (IF / THEN / ELSIF / ELSE) using raw cutoffs + normalized % mastery tiers
    if v_passed_subjects = 4 and v_student.total_score >= v_prog.min_total_score then
      if v_prog.category in ('Engineering', 'Technology')
         and v_math_pct >= 85
         and v_science_pct >= 80 then
        v_fit_status := 'Highly Recommended';
        v_remarks := format(
          'Strong STEM readiness (Math: %s/40, Science: %s/30) across %s cataloged courses.',
          v_student.math_score, v_student.science_score, v_course_count
        );
      elsif v_prog.category = 'Education'
         and v_english_pct >= 80
         and v_aptitude_pct >= 80 then
        v_fit_status := 'Highly Recommended';
        v_remarks := format(
          'Strong communication and teaching aptitude (English: %s/80, Aptitude: %s/30).',
          v_student.english_score, v_student.aptitude_score
        );
      elsif v_prog.category = 'Business'
         and v_math_pct >= 80
         and v_english_pct >= 80 then
        v_fit_status := 'Highly Recommended';
        v_remarks := format(
          'Strong quantitative and verbal readiness (Math: %s/40, English: %s/80).',
          v_student.math_score, v_student.english_score
        );
      elsif v_student.preferred_category is not null
         and v_prog.category = v_student.preferred_category then
        v_fit_status := 'Highly Recommended';
        v_remarks := format(
          'Matches your preferred %s track and meets all subject cutoffs.',
          v_prog.category
        );
      else
        v_fit_status := 'Qualified';
        v_remarks := 'Meets all minimum Math, Science, English, Aptitude, and total SASE cutoffs.';
      end if;

    elsif v_passed_subjects = 3 and v_student.total_score >= greatest(0, v_prog.min_total_score - 8) then
      v_fit_status := 'Conditional';
      v_remarks := 'Passed 3 of 4 subject cutoffs; eligible for department interview or bridging.';

    else
      v_fit_status := 'Not Qualified';
      v_remarks := format(
        'Passed %s/4 subject cutoffs (Total: %s/180 vs. Required: %s/180).',
        v_passed_subjects, v_student.total_score, v_prog.min_total_score
      );
    end if;

    insert into public.unipath_student_recommendations (
      assessment_id,
      program_id,
      weighted_score,
      fit_status,
      rule_remarks
    ) values (
      p_assessment_id,
      v_prog.program_id,
      v_weighted,
      v_fit_status,
      v_remarks
    );
  end loop;
end;
$$;

-- 4. TRIGGERS

create or replace function public.fn_trg_evaluate_assessment()
returns trigger
language plpgsql
as $$
begin
  call public.sp_evaluate_student_scores(new.id);
  return new;
end;
$$;

drop trigger if exists trg_auto_evaluate_assessment on public.unipath_student_assessments;
create trigger trg_auto_evaluate_assessment
  after insert on public.unipath_student_assessments
  for each row
  execute function public.fn_trg_evaluate_assessment();

create or replace function public.fn_trg_audit_program_changes()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();

  if old.status is distinct from new.status then
    insert into public.unipath_program_audit_log (
      program_id, action_type, old_status, new_status
    ) values (
      new.id, 'STATUS_CHANGE', old.status, new.status
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_audit_program_changes on public.unipath_programs;
create trigger trg_audit_program_changes
  before update on public.unipath_programs
  for each row
  execute function public.fn_trg_audit_program_changes();

-- 5. GRANTS & ROW LEVEL SECURITY

grant usage on schema public to anon, authenticated, service_role;
grant all privileges on table
  public.unipath_admins,
  public.unipath_programs,
  public.unipath_sase_config,
  public.unipath_courses,
  public.unipath_program_score_rules,
  public.unipath_student_assessments,
  public.unipath_student_recommendations,
  public.unipath_program_audit_log
to service_role;

grant usage, select on sequence public.unipath_program_audit_log_id_seq to service_role;
grant select on table
  public.unipath_programs,
  public.unipath_sase_config,
  public.unipath_courses,
  public.unipath_program_score_rules
to anon, authenticated;

-- Enable Row Level Security across all tables.
-- The MSUPath Express server accesses these tables using SUPABASE_SERVICE_ROLE_KEY,
-- while private admin, assessment, recommendation, and audit tables stay inaccessible to anon keys.
alter table public.unipath_admins enable row level security;
alter table public.unipath_programs enable row level security;
alter table public.unipath_sase_config enable row level security;
alter table public.unipath_courses enable row level security;
alter table public.unipath_program_score_rules enable row level security;
alter table public.unipath_student_assessments enable row level security;
alter table public.unipath_student_recommendations enable row level security;
alter table public.unipath_program_audit_log enable row level security;

drop policy if exists "Public read active programs" on public.unipath_programs;
create policy "Public read active programs"
  on public.unipath_programs for select to anon, authenticated
  using (status <> 'archived');

drop policy if exists "Public read SASE config" on public.unipath_sase_config;
create policy "Public read SASE config"
  on public.unipath_sase_config for select to anon, authenticated
  using (true);

drop policy if exists "Public read courses" on public.unipath_courses;
create policy "Public read courses"
  on public.unipath_courses for select to anon, authenticated
  using (true);

drop policy if exists "Public read score rules" on public.unipath_program_score_rules;
create policy "Public read score rules"
  on public.unipath_program_score_rules for select to anon, authenticated
  using (true);

-- 6. SEED ALL 46 MSU PROGRAMS, SASE CONFIG, SCORE RULES & COURSES
-- Uses ON CONFLICT DO NOTHING to keep existing program statuses and edits unchanged.

insert into public.unipath_programs (
  id, name, category, degree, description, icon, status,
  min_sase_score, min_aptitude, min_english, min_math, min_science, possible_careers
)
values
  -- TECHNOLOGY (College of Information and Computing Sciences)
  ('prog-bscs', 'Bachelor of Science in Computer Science', 'Technology', 'Bachelor of Science', 'Study algorithms, software engineering, artificial intelligence, and computing theory.', '/assets/aistudio/948b2_609ae951.svg', 'verified', null, null, null, null, null, array['Software Engineer', 'Systems Architect', 'Machine Learning Engineer', 'Research Scientist']),
  ('prog-bsit', 'Bachelor of Science in Information Technology', 'Technology', 'Bachelor of Science', 'Design, deploy, and manage enterprise networks, databases, and web applications.', '/assets/aistudio/948b2_609ae951.svg', 'verified', null, null, null, null, null, array['Full-Stack Developer', 'Network Administrator', 'Database Administrator', 'Cloud Operations Specialist']),
  ('prog-bsis', 'Bachelor of Science in Information Systems', 'Technology', 'Bachelor of Science', 'Bridge business processes and enterprise technology through systems analysis and IT governance.', '/assets/aistudio/948b2_609ae951.svg', 'verified', null, null, null, null, null, array['Systems Analyst', 'IT Project Manager', 'Business Intelligence Analyst', 'Enterprise Architect']),
  ('prog-bsemc', 'Bachelor of Science in Entertainment and Multimedia Computing', 'Technology', 'Bachelor of Science', 'Develop interactive digital media, 3D animation, and game software applications.', '/assets/aistudio/948b2_609ae951.svg', 'verified', null, null, null, null, null, array['Game Developer', 'Technical Artist', '3D Animator', 'Interactive Media Designer']),

  -- AGRICULTURE, FORESTRY & FISHERIES
  ('prog-bsa', 'Bachelor of Science in Agriculture', 'Agriculture', 'Bachelor of Science', 'Explore food systems, sustainable production, and responsible resource management.', '/assets/aistudio/96ac9_92bece77.svg', 'pending_verification', null, null, null, null, null, array['Agricultural Scientist', 'Agribusiness Manager', 'Crop & Soil Specialist', 'Farm Systems Consultant']),
  ('prog-bsabe', 'Bachelor of Science in Agricultural and Biosystems Engineering', 'Agriculture', 'Bachelor of Science', 'Apply engineering principles to irrigation, farm machinery, and post-harvest systems.', '/assets/aistudio/96ac9_92bece77.svg', 'verified', null, null, null, null, null, array['Agricultural Engineer', 'Irrigation Systems Designer', 'Post-Harvest Specialist', 'Biosystems Consultant']),
  ('prog-bsagribiz', 'Bachelor of Science in Agribusiness', 'Agriculture', 'Bachelor of Science', 'Combine agricultural production with supply chain, enterprise, and rural market management.', '/assets/aistudio/96ac9_92bece77.svg', 'verified', null, null, null, null, null, array['Agribusiness Manager', 'Supply Chain Coordinator', 'Agricultural Economist', 'Enterprise Development Officer']),
  ('prog-bsf', 'Bachelor of Science in Forestry', 'Agriculture', 'Bachelor of Science', 'Manage forest ecosystems, watershed conservation, and sustainable timber resources.', '/assets/aistudio/96ac9_92bece77.svg', 'verified', null, null, null, null, null, array['Licensed Forester', 'Watershed Manager', 'Conservation Officer', 'Forestry Planner']),
  ('prog-bsenvsci', 'Bachelor of Science in Environmental Science', 'Agriculture', 'Bachelor of Science', 'Assess ecological impact, biodiversity conservation, and climate resilience strategies.', '/assets/aistudio/96ac9_92bece77.svg', 'verified', null, null, null, null, null, array['Environmental Specialist', 'EIA Consultant', 'Climate Resilience Analyst', 'Ecology Researcher']),
  ('prog-bsfish', 'Bachelor of Science in Fisheries', 'Agriculture', 'Bachelor of Science', 'Study aquaculture, aquatic ecology, and sustainable coastal and inland fisheries.', '/assets/aistudio/96ac9_92bece77.svg', 'verified', null, null, null, null, null, array['Aquaculture Technologist', 'Fisheries Biologist', 'Coastal Resource Manager', 'Hatchery Supervisor']),

  -- ENGINEERING (College of Engineering)
  ('prog-bsce', 'Bachelor of Science in Civil Engineering', 'Engineering', 'Bachelor of Science', 'Explore the design of resilient structures, infrastructure, and communities.', '/assets/aistudio/91ff5_0f987cec.svg', 'pending_verification', 100, null, null, 15, null, array['Structural Engineer', 'Construction Project Engineer', 'Transportation Engineer', 'Water Resources Engineer']),
  ('prog-bsee', 'Bachelor of Science in Electrical Engineering', 'Engineering', 'Bachelor of Science', 'Analyze power systems, electronics, control systems, and renewable energy infrastructure.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified', null, null, null, null, null, array['Power Systems Engineer', 'Control Systems Engineer', 'Renewable Energy Designer', 'Plant Electrical Engineer']),
  ('prog-bsme', 'Bachelor of Science in Mechanical Engineering', 'Engineering', 'Bachelor of Science', 'Design thermal systems, industrial machinery, energy conversion, and manufacturing processes.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified', null, null, null, null, null, array['Mechanical Design Engineer', 'HVAC Engineer', 'Manufacturing Engineer', 'Energy Systems Specialist']),
  ('prog-bsece', 'Bachelor of Science in Electronics Engineering', 'Engineering', 'Bachelor of Science', 'Develop telecommunications, embedded systems, microelectronics, and signal processing solutions.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified', null, null, null, null, null, array['Telecommunications Engineer', 'Embedded Systems Engineer', 'RF & Network Designer', 'Hardware Test Engineer']),
  ('prog-bsche', 'Bachelor of Science in Chemical Engineering', 'Engineering', 'Bachelor of Science', 'Transform raw materials into industrial products through chemical process design and safety.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified', null, null, null, null, null, array['Process Engineer', 'Plant Operations Engineer', 'Quality & Safety Engineer', 'Materials Researcher']),
  ('prog-bscpe', 'Bachelor of Science in Computer Engineering', 'Engineering', 'Bachelor of Science', 'Integrate digital hardware design, microprocessors, and embedded systems software.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified', null, null, null, null, null, array['Embedded Hardware Engineer', 'Firmware Developer', 'Systems Integration Engineer', 'IoT Architect']),
  ('prog-bsge', 'Bachelor of Science in Geodetic Engineering', 'Engineering', 'Bachelor of Science', 'Master land surveying, Geographic Information Systems (GIS), remote sensing, and cartography.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified', null, null, null, null, null, array['Licensed Geodetic Engineer', 'GIS Analyst', 'Remote Sensing Specialist', 'Land Development Surveyor']),

  -- SCIENCE & HEALTH (College of Natural Sciences and Mathematics & College of Health Sciences)
  ('prog-bsn', 'Bachelor of Science in Nursing', 'Science', 'Bachelor of Science', 'Explore compassionate care, health, and the foundations of clinical practice.', '/assets/aistudio/ec234_c070364f.svg', 'pending_verification', 100, null, null, null, 20, array['Registered Nurse', 'Clinical Nurse Specialist', 'Public Health Nurse', 'Nurse Educator']),
  ('prog-bsbio', 'Bachelor of Science in Biology', 'Science', 'Bachelor of Science', 'Understand living systems through scientific inquiry and discovery.', '/assets/aistudio/995ac_2640a2ee.svg', 'pending_verification', null, null, null, null, null, array['Research Biologist', 'Microbiologist', 'Environmental Conservationist', 'Laboratory Specialist']),
  ('prog-bsmath', 'Bachelor of Science in Mathematics', 'Science', 'Bachelor of Science', 'Develop analytical thinking through mathematical ideas and problem-solving.', '/assets/aistudio/948b2_609ae951.svg', 'pending_verification', null, null, null, null, null, array['Data Analyst', 'Actuary', 'Quantitative Researcher', 'Mathematics Educator']),
  ('prog-bschem', 'Bachelor of Science in Chemistry', 'Science', 'Bachelor of Science', 'Investigate molecular structure, analytical instrumentation, and chemical synthesis.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified', null, null, null, null, null, array['Licensed Chemist', 'Analytical Laboratory Specialist', 'Quality Assurance Chemist', 'Research Scientist']),
  ('prog-bsphysics', 'Bachelor of Science in Physics', 'Science', 'Bachelor of Science', 'Explore classical mechanics, electromagnetism, quantum theory, and computational modeling.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified', null, null, null, null, null, array['Applied Physicist', 'Computational Modeler', 'Instrumentation Specialist', 'Physics Researcher']),
  ('prog-bsstat', 'Bachelor of Science in Statistics', 'Science', 'Bachelor of Science', 'Apply probability theory, statistical inference, and data modeling to empirical research.', '/assets/aistudio/948b2_609ae951.svg', 'verified', null, null, null, null, null, array['Statistician', 'Data Scientist', 'Risk Analyst', 'Survey Methodologist']),
  ('prog-bsmarbio', 'Bachelor of Science in Marine Biology', 'Science', 'Bachelor of Science', 'Research marine biodiversity, coral reef ecology, and ocean conservation.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified', null, null, null, null, null, array['Marine Biologist', 'Reef Conservationist', 'Aquatic Ecologist', 'Oceanographic Researcher']),
  ('prog-bspsych', 'Bachelor of Science in Psychology', 'Science', 'Bachelor of Science', 'Examine human behavior, cognitive processes, psychological assessment, and mental health.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified', null, null, null, null, null, array['Psychometrician', 'Human Resources Specialist', 'Clinical Psychology Track', 'Behavioral Researcher']),
  ('prog-bsmt', 'Bachelor of Science in Medical Technology', 'Science', 'Bachelor of Science', 'Perform clinical laboratory diagnostics in hematology, microbiology, and pathology.', '/assets/aistudio/ec234_c070364f.svg', 'verified', null, null, null, null, null, array['Registered Medical Technologist', 'Clinical Lab Scientist', 'Histopathologist Assistant', 'Public Health Lab Analyst']),

  -- EDUCATION, SOCIAL SCIENCES & HUMANITIES (CED, CSSH, KFCIAAS)
  ('prog-bsed-math', 'Bachelor of Secondary Education Major in Mathematics', 'Education', 'Bachelor of Science', 'Prepare for secondary mathematics instruction, curriculum design, and educational assessment.', '/assets/aistudio/948b2_609ae951.svg', 'verified', null, null, null, null, null, array['Secondary Mathematics Teacher', 'Curriculum Designer', 'Academic Coordinator', 'Assessment Specialist']),
  ('prog-bsed-sci', 'Bachelor of Secondary Education Major in Sciences', 'Education', 'Bachelor of Science', 'Train in integrated biology, chemistry, and physics pedagogy for secondary classrooms.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified', null, null, null, null, null, array['Secondary Science Teacher', 'Laboratory Coordinator', 'STEM Curriculum Writer', 'Instructional Coach']),
  ('prog-bsed-eng', 'Bachelor of Secondary Education Major in English', 'Education', 'Bachelor of Science', 'Develop expertise in language pedagogy, literature instruction, and communication assessment.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Secondary English Teacher', 'Language Program Coordinator', 'Instructional Editor', 'Literacy Specialist']),
  ('prog-bsed-fil', 'Bachelor of Secondary Education Major in Filipino', 'Education', 'Bachelor of Science', 'Specialize in Filipino language instruction, Philippine literature, and cultural literacy.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Secondary Filipino Teacher', 'Language Researcher', 'Cultural Literacy Educator', 'Curriculum Specialist']),
  ('prog-beed', 'Bachelor of Elementary Education', 'Education', 'Bachelor of Science', 'Build foundational teaching competencies across elementary subjects and child development.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Elementary School Teacher', 'Early Childhood Coordinator', 'Learning Support Specialist', 'School Administrator']),
  ('prog-bapolsci', 'Bachelor of Arts in Political Science', 'Education', 'Bachelor of Arts', 'Examine governance, public policy, and the institutions that shape society.', '/assets/aistudio/7feae_d250beaf.svg', 'pending_verification', null, null, null, null, null, array['Policy Analyst', 'Public Administration Officer', 'Foreign Service Staff', 'Legislative Researcher']),
  ('prog-baeng', 'Bachelor of Arts in English Language Studies', 'Education', 'Bachelor of Arts', 'Analyze linguistics, discourse, professional communication, and literary traditions.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Communications Specialist', 'Technical Writer', 'Editorial Analyst', 'Linguistics Researcher']),
  ('prog-bahist', 'Bachelor of Arts in History', 'Education', 'Bachelor of Arts', 'Study Philippine, Mindanao, and global historical scholarship and archival research.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Archivist', 'Heritage Researcher', 'Museum Curator', 'Policy & Historical Analyst']),
  ('prog-basocio', 'Bachelor of Arts in Sociology', 'Education', 'Bachelor of Arts', 'Investigate social structures, cultural dynamics, and community development in Mindanao.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Social Research Analyst', 'Community Development Officer', 'Program Evaluator', 'NGO Project Lead']),
  ('prog-bais', 'Bachelor of Arts in Islamic Studies', 'Education', 'Bachelor of Arts', 'Study Islamic jurisprudence, Arabic language, civilization, and comparative theology.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Islamic Studies Educator', 'Shari''ah Researcher', 'Arabic Language Specialist', 'Community Advisor']),
  ('prog-bair', 'Bachelor of Arts in International Relations', 'Education', 'Bachelor of Arts', 'Explore diplomacy, international law, regional cooperation, and global affairs.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Foreign Service Officer Track', 'Diplomatic Analyst', 'International NGO Coordinator', 'Global Policy Researcher']),
  ('prog-bssw', 'Bachelor of Science in Social Work', 'Education', 'Bachelor of Science', 'Lead community organizing, social welfare administration, and humanitarian casework.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Registered Social Worker', 'Case Manager', 'Community Organizer', 'Humanitarian Program Officer']),

  -- BUSINESS, ACCOUNTANCY & HOSPITALITY (CBAA & CHTM)
  ('prog-bsa-acct', 'Bachelor of Science in Accountancy', 'Business', 'Bachelor of Science', 'Master financial reporting, auditing, taxation, and managerial accounting.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Certified Public Accountant', 'External Auditor', 'Tax Consultant', 'Chief Financial Analyst']),
  ('prog-bsba-fm', 'Bachelor of Science in Business Administration Major in Financial Management', 'Business', 'Bachelor of Science', 'Specialize in corporate finance, investment analysis, banking, and capital markets.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Financial Analyst', 'Investment Officer', 'Corporate Treasurer', 'Credit Risk Specialist']),
  ('prog-bsba-mm', 'Bachelor of Science in Business Administration Major in Marketing Management', 'Business', 'Bachelor of Science', 'Develop brand strategy, consumer research, digital marketing, and sales management.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Brand Strategist', 'Digital Marketing Manager', 'Market Research Analyst', 'Sales Operations Lead']),
  ('prog-bsba-hrm', 'Bachelor of Science in Business Administration Major in Human Resource Management', 'Business', 'Bachelor of Science', 'Lead talent acquisition, labor relations, organizational behavior, and compensation systems.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['HR Business Partner', 'Talent Acquisition Lead', 'Compensation Analyst', 'Organizational Development Specialist']),
  ('prog-bsecon', 'Bachelor of Science in Economics', 'Business', 'Bachelor of Science', 'Apply microeconomic, macroeconomic, and econometric tools to policy and market analysis.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Economic Analyst', 'Policy Researcher', 'Market Forecaster', 'Development Economist']),
  ('prog-bsentrep', 'Bachelor of Science in Entrepreneurship', 'Business', 'Bachelor of Science', 'Design, launch, and scale sustainable ventures and community enterprises.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Startup Founder', 'Venture Operations Lead', 'Small Business Consultant', 'Social Enterprise Manager']),
  ('prog-bshm', 'Bachelor of Science in Hospitality Management', 'Business', 'Bachelor of Science', 'Manage hotel operations, culinary services, events, and hospitality quality standards.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Hotel Operations Manager', 'Food & Beverage Director', 'Events Coordinator', 'Hospitality Quality Auditor']),
  ('prog-bstm', 'Bachelor of Science in Tourism Management', 'Business', 'Bachelor of Science', 'Plan sustainable tourism destinations, travel operations, and cultural heritage programs.', '/assets/aistudio/7feae_d250beaf.svg', 'verified', null, null, null, null, null, array['Destination Planner', 'Travel Operations Manager', 'Heritage Tourism Officer', 'Airline & Hospitality Specialist'])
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
  'MSUPath uses your preferred academic category and subject scores to evaluate program fit across the catalog. Official admission cutoffs should always be confirmed with the university.',
  'Recommendations are informational only and do not indicate or guarantee admission eligibility.'
)
on conflict (id) do nothing;

insert into public.unipath_program_score_rules (
  program_id, min_math, min_science, min_english, min_aptitude, min_total_score,
  weight_math, weight_science, weight_english, weight_aptitude
)
values
  ('prog-bscs',      30, 21, 52, 23, 131, 0.35, 0.25, 0.15, 0.25),
  ('prog-bsit',      27, 20, 52, 21, 122, 0.30, 0.20, 0.20, 0.30),
  ('prog-bsis',      26, 18, 54, 21, 119, 0.25, 0.15, 0.25, 0.35),
  ('prog-bsemc',     26, 19, 52, 22, 119, 0.25, 0.20, 0.20, 0.35),
  ('prog-bsa',       24, 20, 48, 19, 113, 0.20, 0.35, 0.20, 0.25),
  ('prog-bsabe',     30, 22, 50, 21, 126, 0.35, 0.35, 0.10, 0.20),
  ('prog-bsagribiz', 25, 19, 51, 20, 115, 0.25, 0.25, 0.25, 0.25),
  ('prog-bsf',       24, 20, 48, 19, 113, 0.20, 0.35, 0.20, 0.25),
  ('prog-bsenvsci',  25, 22, 52, 20, 119, 0.20, 0.40, 0.20, 0.20),
  ('prog-bsfish',    24, 20, 48, 19, 113, 0.20, 0.35, 0.20, 0.25),
  ('prog-bsce',      32, 23, 52, 23, 135, 0.40, 0.30, 0.10, 0.20),
  ('prog-bsee',      31, 23, 52, 22, 133, 0.40, 0.30, 0.10, 0.20),
  ('prog-bsme',      31, 23, 52, 22, 133, 0.40, 0.30, 0.10, 0.20),
  ('prog-bsece',     31, 23, 52, 22, 133, 0.35, 0.35, 0.10, 0.20),
  ('prog-bsche',     31, 23, 52, 22, 134, 0.35, 0.35, 0.10, 0.20),
  ('prog-bscpe',     30, 22, 52, 23, 131, 0.35, 0.30, 0.15, 0.20),
  ('prog-bsge',      30, 21, 50, 21, 126, 0.40, 0.25, 0.10, 0.25),
  ('prog-bsn',       26, 23, 58, 21, 128, 0.15, 0.40, 0.25, 0.20),
  ('prog-bsbio',     26, 23, 54, 20, 126, 0.20, 0.40, 0.20, 0.20),
  ('prog-bsmath',    33, 21, 52, 23, 133, 0.45, 0.20, 0.15, 0.20),
  ('prog-bschem',    29, 23, 52, 21, 128, 0.30, 0.40, 0.10, 0.20),
  ('prog-bsphysics', 32, 23, 52, 22, 134, 0.40, 0.35, 0.10, 0.15),
  ('prog-bsstat',    32, 20, 54, 22, 130, 0.45, 0.15, 0.15, 0.25),
  ('prog-bsmarbio',  26, 23, 52, 20, 124, 0.20, 0.40, 0.20, 0.20),
  ('prog-bspsych',   25, 20, 58, 22, 124, 0.15, 0.25, 0.30, 0.30),
  ('prog-bsmt',      27, 23, 56, 22, 131, 0.20, 0.45, 0.15, 0.20),
  ('prog-bsed-math', 30, 20, 56, 22, 127, 0.40, 0.15, 0.20, 0.25),
  ('prog-bsed-sci',  27, 23, 56, 22, 128, 0.20, 0.35, 0.20, 0.25),
  ('prog-bsed-eng',  24, 18, 61, 22, 122, 0.15, 0.15, 0.45, 0.25),
  ('prog-bsed-fil',  23, 17, 58, 21, 117, 0.15, 0.15, 0.40, 0.30),
  ('prog-beed',      25, 19, 54, 21, 119, 0.20, 0.20, 0.30, 0.30),
  ('prog-bapolsci',  23, 17, 60, 21, 119, 0.10, 0.15, 0.45, 0.30),
  ('prog-baeng',     23, 17, 62, 21, 121, 0.10, 0.10, 0.50, 0.30),
  ('prog-bahist',    23, 17, 58, 20, 116, 0.10, 0.15, 0.45, 0.30),
  ('prog-basocio',   23, 17, 58, 21, 117, 0.15, 0.15, 0.40, 0.30),
  ('prog-bais',      23, 17, 56, 21, 116, 0.10, 0.15, 0.45, 0.30),
  ('prog-bair',      24, 17, 61, 22, 121, 0.15, 0.10, 0.45, 0.30),
  ('prog-bssw',      23, 18, 56, 21, 117, 0.15, 0.15, 0.35, 0.35),
  ('prog-bsa-acct',  30, 18, 58, 23, 128, 0.35, 0.10, 0.25, 0.30),
  ('prog-bsba-fm',   28, 17, 54, 21, 121, 0.30, 0.10, 0.30, 0.30),
  ('prog-bsba-mm',   25, 17, 56, 20, 117, 0.20, 0.10, 0.40, 0.30),
  ('prog-bsba-hrm',  24, 17, 56, 21, 117, 0.20, 0.10, 0.35, 0.35),
  ('prog-bsecon',    30, 18, 56, 22, 125, 0.35, 0.15, 0.25, 0.25),
  ('prog-bsentrep',  26, 17, 54, 21, 118, 0.25, 0.10, 0.35, 0.30),
  ('prog-bshm',      23, 17, 54, 20, 115, 0.15, 0.10, 0.40, 0.35),
  ('prog-bstm',      23, 17, 56, 20, 115, 0.15, 0.10, 0.45, 0.30)
on conflict (program_id) do nothing;

insert into public.unipath_courses (id, program_id, course_code, course_title, units, year_level, semester, is_major)
values
  ('crs-csc101', 'prog-bscs',     'CSC 101', 'Introduction to Computing', 3, 1, '1st Semester', true),
  ('crs-csc102', 'prog-bscs',     'CSC 102', 'Computer Programming 1', 3, 1, '1st Semester', true),
  ('crs-csc201', 'prog-bscs',     'CSC 201', 'Data Structures and Algorithms', 3, 2, '1st Semester', true),
  ('crs-ite101', 'prog-bsit',     'ITE 101', 'Database Management Systems', 3, 2, '1st Semester', true),
  ('crs-ite202', 'prog-bsit',     'ITE 202', 'Web Systems and Technologies', 3, 2, '2nd Semester', true),
  ('crs-is101',  'prog-bsis',     'IS 101',  'Fundamentals of Information Systems', 3, 1, '1st Semester', true),
  ('crs-ce101',  'prog-bsce',     'CE 101',  'Engineering Calculus 1', 4, 1, '1st Semester', true),
  ('crs-ee101',  'prog-bsee',     'EE 101',  'Electrical Circuits 1', 4, 2, '1st Semester', true),
  ('crs-me101',  'prog-bsme',     'ME 101',  'Thermodynamics 1', 3, 2, '1st Semester', true),
  ('crs-ece101', 'prog-bsece',    'ECE 101', 'Electronic Devices and Circuits', 4, 2, '1st Semester', true),
  ('crs-che101', 'prog-bsche',    'CHE 101', 'Chemical Process Principles', 3, 2, '1st Semester', true),
  ('crs-cpe101', 'prog-bscpe',    'CPE 101', 'Logic Circuits and Switching Theory', 4, 2, '1st Semester', true),
  ('crs-ge101',  'prog-bsge',     'GE 101',  'General Surveying 1', 4, 1, '2nd Semester', true),
  ('crs-nur101', 'prog-bsn',      'NUR 101', 'Theoretical Foundations of Nursing', 3, 1, '1st Semester', true),
  ('crs-bio101', 'prog-bsbio',    'BIO 101', 'General Botany and Zoology', 5, 1, '1st Semester', true),
  ('crs-mth101', 'prog-bsmath',   'MAT 101', 'College and Advanced Algebra', 3, 1, '1st Semester', true),
  ('crs-chm101', 'prog-bschem',   'CHM 101', 'General and Inorganic Chemistry', 5, 1, '1st Semester', true),
  ('crs-phy101', 'prog-bsphysics','PHY 101', 'University Physics 1', 4, 1, '1st Semester', true),
  ('crs-stt101', 'prog-bsstat',   'STT 101', 'Elementary Statistics and Probability', 3, 1, '1st Semester', true),
  ('crs-psy101', 'prog-bspsych',  'PSY 101', 'Introduction to Psychology', 3, 1, '1st Semester', true),
  ('crs-mt101',  'prog-bsmt',     'MT 101',  'Principles of Medical Technology Practice', 3, 1, '1st Semester', true),
  ('crs-agr101', 'prog-bsa',      'AGR 101', 'Principles of Crop Science', 3, 1, '1st Semester', true),
  ('crs-for101', 'prog-bsf',      'FOR 101', 'Forest Ecology and Biodiversity', 3, 1, '1st Semester', true),
  ('crs-fsh101', 'prog-bsfish',   'FSH 101', 'Ichthyology and Aquatic Biology', 3, 1, '1st Semester', true),
  ('crs-edu101', 'prog-bsed-math','EDU 101', 'The Child and Adolescent Learners', 3, 1, '1st Semester', true),
  ('crs-pol101', 'prog-bapolsci', 'POL 101', 'Fundamentals of Political Science', 3, 1, '1st Semester', true),
  ('crs-isl101', 'prog-bais',     'ISL 101', 'Introduction to Islamic Jurisprudence', 3, 1, '1st Semester', true),
  ('crs-acc101', 'prog-bsa-acct', 'ACC 101', 'Financial Accounting and Reporting', 6, 1, '1st Semester', true),
  ('crs-ecn101', 'prog-bsecon',   'ECN 101', 'Principles of Microeconomics', 3, 1, '1st Semester', true),
  ('crs-hm101',  'prog-bshm',     'HM 101',  'Macro Perspective of Tourism and Hospitality', 3, 1, '1st Semester', true)
on conflict (id) do nothing;
