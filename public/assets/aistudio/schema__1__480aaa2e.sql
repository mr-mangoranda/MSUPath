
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
  updated_at timestamptz not null default now()
);

create table if not exists public.unipath_sase_config (
  id integer primary key default 1 check (id = 1),
  enabled boolean not null default true,
  minimum_notice_score numeric not null default 0,
  guidance_headline text not null,
  guidance_summary text not null,
  disclaimer text not null,
  updated_at timestamptz not null default now()
);

-- 2. EXTENDED RECOMMENDATION & CURRICULUM TABLES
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
  min_math numeric(5,2) not null default 50 check (min_math between 0 and 100),
  min_science numeric(5,2) not null default 50 check (min_science between 0 and 100),
  min_english numeric(5,2) not null default 50 check (min_english between 0 and 100),
  min_aptitude numeric(5,2) not null default 50 check (min_aptitude between 0 and 100),
  min_total_score numeric(6,2) not null default 200 check (min_total_score between 0 and 400),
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
  math_score numeric(5,2) not null check (math_score between 0 and 100),
  science_score numeric(5,2) not null check (science_score between 0 and 100),
  english_score numeric(5,2) not null check (english_score between 0 and 100),
  aptitude_score numeric(5,2) not null check (aptitude_score between 0 and 100),
  total_score numeric(6,2) generated always as (
    math_score + science_score + english_score + aptitude_score
  ) stored,
  created_at timestamptz not null default now()
);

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
      (v_student.math_score * v_prog.weight_math) +
      (v_student.science_score * v_prog.weight_science) +
      (v_student.english_score * v_prog.weight_english) +
      (v_student.aptitude_score * v_prog.weight_aptitude),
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

    -- RULE BASE (IF / THEN / ELSIF / ELSE)
    if v_passed_subjects = 4 and v_student.total_score >= v_prog.min_total_score then
      if v_prog.category in ('Engineering', 'Technology')
         and v_student.math_score >= 85
         and v_student.science_score >= 80 then
        v_fit_status := 'Highly Recommended';
        v_remarks := format(
          'Strong STEM aptitude (Math: %s, Science: %s) across %s cataloged courses.',
          v_student.math_score, v_student.science_score, v_course_count
        );
      elsif v_prog.category = 'Education'
         and v_student.english_score >= 80
         and v_student.aptitude_score >= 80 then
        v_fit_status := 'Highly Recommended';
        v_remarks := format(
          'Strong communication and teaching aptitude (English: %s, Aptitude: %s).',
          v_student.english_score, v_student.aptitude_score
        );
      elsif v_prog.category = 'Business'
         and v_student.math_score >= 80
         and v_student.english_score >= 80 then
        v_fit_status := 'Highly Recommended';
        v_remarks := 'Strong quantitative and verbal readiness for Business programs.';
      elsif v_student.preferred_category is not null
         and v_prog.category = v_student.preferred_category then
        v_fit_status := 'Highly Recommended';
        v_remarks := format(
          'Matches your preferred %s track and meets all subject cutoffs.',
          v_prog.category
        );
      else
        v_fit_status := 'Qualified';
        v_remarks := 'Meets all minimum Math, Science, English, Aptitude, and total score cutoffs.';
      end if;

    elsif v_passed_subjects = 3 and v_student.total_score >= (v_prog.min_total_score - 15) then
      v_fit_status := 'Conditional';
      v_remarks := 'Passed 3 of 4 subject cutoffs; eligible for department interview or bridging.';

    else
      v_fit_status := 'Not Qualified';
      v_remarks := format(
        'Passed %s/4 subject cutoffs (Total: %s vs. Required: %s).',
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
-- ============================================================================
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
insert into public.unipath_programs (id, name, category, degree, description, icon, status)
values
  -- TECHNOLOGY (College of Information and Computing Sciences)
  ('prog-bscs', 'Bachelor of Science in Computer Science', 'Technology', 'Bachelor of Science', 'Study algorithms, software engineering, artificial intelligence, and computing theory.', '/assets/aistudio/948b2_609ae951.svg', 'verified'),
  ('prog-bsit', 'Bachelor of Science in Information Technology', 'Technology', 'Bachelor of Science', 'Design, deploy, and manage enterprise networks, databases, and web applications.', '/assets/aistudio/948b2_609ae951.svg', 'verified'),
  ('prog-bsis', 'Bachelor of Science in Information Systems', 'Technology', 'Bachelor of Science', 'Bridge business processes and enterprise technology through systems analysis and IT governance.', '/assets/aistudio/948b2_609ae951.svg', 'verified'),
  ('prog-bsemc', 'Bachelor of Science in Entertainment and Multimedia Computing', 'Technology', 'Bachelor of Science', 'Develop interactive digital media, 3D animation, and game software applications.', '/assets/aistudio/948b2_609ae951.svg', 'verified'),

  -- AGRICULTURE, FORESTRY & FISHERIES
  ('prog-bsa', 'Bachelor of Science in Agriculture', 'Agriculture', 'Bachelor of Science', 'Explore food systems, sustainable production, and responsible resource management.', '/assets/aistudio/96ac9_92bece77.svg', 'verified'),
  ('prog-bsabe', 'Bachelor of Science in Agricultural and Biosystems Engineering', 'Agriculture', 'Bachelor of Science', 'Apply engineering principles to irrigation, farm machinery, and post-harvest systems.', '/assets/aistudio/96ac9_92bece77.svg', 'verified'),
  ('prog-bsagribiz', 'Bachelor of Science in Agribusiness', 'Agriculture', 'Bachelor of Science', 'Combine agricultural production with supply chain, enterprise, and rural market management.', '/assets/aistudio/96ac9_92bece77.svg', 'verified'),
  ('prog-bsf', 'Bachelor of Science in Forestry', 'Agriculture', 'Bachelor of Science', 'Manage forest ecosystems, watershed conservation, and sustainable timber resources.', '/assets/aistudio/96ac9_92bece77.svg', 'verified'),
  ('prog-bsenvsci', 'Bachelor of Science in Environmental Science', 'Agriculture', 'Bachelor of Science', 'Assess ecological impact, biodiversity conservation, and climate resilience strategies.', '/assets/aistudio/96ac9_92bece77.svg', 'verified'),
  ('prog-bsfish', 'Bachelor of Science in Fisheries', 'Agriculture', 'Bachelor of Science', 'Study aquaculture, aquatic ecology, and sustainable coastal and inland fisheries.', '/assets/aistudio/96ac9_92bece77.svg', 'verified'),

  -- ENGINEERING (College of Engineering)
  ('prog-bsce', 'Bachelor of Science in Civil Engineering', 'Engineering', 'Bachelor of Science', 'Explore the design of resilient structures, infrastructure, and communities.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified'),
  ('prog-bsee', 'Bachelor of Science in Electrical Engineering', 'Engineering', 'Bachelor of Science', 'Analyze power systems, electronics, control systems, and renewable energy infrastructure.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified'),
  ('prog-bsme', 'Bachelor of Science in Mechanical Engineering', 'Engineering', 'Bachelor of Science', 'Design thermal systems, industrial machinery, energy conversion, and manufacturing processes.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified'),
  ('prog-bsece', 'Bachelor of Science in Electronics Engineering', 'Engineering', 'Bachelor of Science', 'Develop telecommunications, embedded systems, microelectronics, and signal processing solutions.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified'),
  ('prog-bsche', 'Bachelor of Science in Chemical Engineering', 'Engineering', 'Bachelor of Science', 'Transform raw materials into industrial products through chemical process design and safety.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified'),
  ('prog-bscpe', 'Bachelor of Science in Computer Engineering', 'Engineering', 'Bachelor of Science', 'Integrate digital hardware design, microprocessors, and embedded systems software.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified'),
  ('prog-bsge', 'Bachelor of Science in Geodetic Engineering', 'Engineering', 'Bachelor of Science', 'Master land surveying, Geographic Information Systems (GIS), remote sensing, and cartography.', '/assets/aistudio/91ff5_0f987cec.svg', 'verified'),

  -- SCIENCE & HEALTH (College of Natural Sciences and Mathematics & College of Health Sciences)
  ('prog-bsn', 'Bachelor of Science in Nursing', 'Science', 'Bachelor of Science', 'Explore compassionate care, health, and the foundations of clinical practice.', '/assets/aistudio/ec234_c070364f.svg', 'verified'),
  ('prog-bsbio', 'Bachelor of Science in Biology', 'Science', 'Bachelor of Science', 'Understand living systems through scientific inquiry and discovery.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified'),
  ('prog-bsmath', 'Bachelor of Science in Mathematics', 'Science', 'Bachelor of Science', 'Develop analytical thinking through mathematical ideas and problem-solving.', '/assets/aistudio/948b2_609ae951.svg', 'verified'),
  ('prog-bschem', 'Bachelor of Science in Chemistry', 'Science', 'Bachelor of Science', 'Investigate molecular structure, analytical instrumentation, and chemical synthesis.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified'),
  ('prog-bsphysics', 'Bachelor of Science in Physics', 'Science', 'Bachelor of Science', 'Explore classical mechanics, electromagnetism, quantum theory, and computational modeling.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified'),
  ('prog-bsstat', 'Bachelor of Science in Statistics', 'Science', 'Bachelor of Science', 'Apply probability theory, statistical inference, and data modeling to empirical research.', '/assets/aistudio/948b2_609ae951.svg', 'verified'),
  ('prog-bsmarbio', 'Bachelor of Science in Marine Biology', 'Science', 'Bachelor of Science', 'Research marine biodiversity, coral reef ecology, and ocean conservation.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified'),
  ('prog-bspsych', 'Bachelor of Science in Psychology', 'Science', 'Bachelor of Science', 'Examine human behavior, cognitive processes, psychological assessment, and mental health.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified'),
  ('prog-bsmt', 'Bachelor of Science in Medical Technology', 'Science', 'Bachelor of Science', 'Perform clinical laboratory diagnostics in hematology, microbiology, and pathology.', '/assets/aistudio/ec234_c070364f.svg', 'verified'),

  -- EDUCATION, SOCIAL SCIENCES & HUMANITIES (CED, CSSH, KFCIAAS)
  ('prog-bsed-math', 'Bachelor of Secondary Education Major in Mathematics', 'Education', 'Bachelor of Science', 'Prepare for secondary mathematics instruction, curriculum design, and educational assessment.', '/assets/aistudio/948b2_609ae951.svg', 'verified'),
  ('prog-bsed-sci', 'Bachelor of Secondary Education Major in Sciences', 'Education', 'Bachelor of Science', 'Train in integrated biology, chemistry, and physics pedagogy for secondary classrooms.', '/assets/aistudio/995ac_2640a2ee.svg', 'verified'),
  ('prog-bsed-eng', 'Bachelor of Secondary Education Major in English', 'Education', 'Bachelor of Science', 'Develop expertise in language pedagogy, literature instruction, and communication assessment.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bsed-fil', 'Bachelor of Secondary Education Major in Filipino', 'Education', 'Bachelor of Science', 'Specialize in Filipino language instruction, Philippine literature, and cultural literacy.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-beed', 'Bachelor of Elementary Education', 'Education', 'Bachelor of Science', 'Build foundational teaching competencies across elementary subjects and child development.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bapolsci', 'Bachelor of Arts in Political Science', 'Education', 'Bachelor of Arts', 'Examine governance, public policy, and the institutions that shape society.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-baeng', 'Bachelor of Arts in English Language Studies', 'Education', 'Bachelor of Arts', 'Analyze linguistics, discourse, professional communication, and literary traditions.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bahist', 'Bachelor of Arts in History', 'Education', 'Bachelor of Arts', 'Study Philippine, Mindanao, and global historical scholarship and archival research.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-basocio', 'Bachelor of Arts in Sociology', 'Education', 'Bachelor of Arts', 'Investigate social structures, cultural dynamics, and community development in Mindanao.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bais', 'Bachelor of Arts in Islamic Studies', 'Education', 'Bachelor of Arts', 'Study Islamic jurisprudence, Arabic language, civilization, and comparative theology.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bair', 'Bachelor of Arts in International Relations', 'Education', 'Bachelor of Arts', 'Explore diplomacy, international law, regional cooperation, and global affairs.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bssw', 'Bachelor of Science in Social Work', 'Education', 'Bachelor of Science', 'Lead community organizing, social welfare administration, and humanitarian casework.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),

  -- BUSINESS, ACCOUNTANCY & HOSPITALITY (CBAA & CHTM)
  ('prog-bsa-acct', 'Bachelor of Science in Accountancy', 'Business', 'Bachelor of Science', 'Master financial reporting, auditing, taxation, and managerial accounting.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bsba-fm', 'Bachelor of Science in Business Administration Major in Financial Management', 'Business', 'Bachelor of Science', 'Specialize in corporate finance, investment analysis, banking, and capital markets.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bsba-mm', 'Bachelor of Science in Business Administration Major in Marketing Management', 'Business', 'Bachelor of Science', 'Develop brand strategy, consumer research, digital marketing, and sales management.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bsba-hrm', 'Bachelor of Science in Business Administration Major in Human Resource Management', 'Business', 'Bachelor of Science', 'Lead talent acquisition, labor relations, organizational behavior, and compensation systems.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bsecon', 'Bachelor of Science in Economics', 'Business', 'Bachelor of Science', 'Apply microeconomic, macroeconomic, and econometric tools to policy and market analysis.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bsentrep', 'Bachelor of Science in Entrepreneurship', 'Business', 'Bachelor of Science', 'Design, launch, and scale sustainable ventures and community enterprises.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bshm', 'Bachelor of Science in Hospitality Management', 'Business', 'Bachelor of Science', 'Manage hotel operations, culinary services, events, and hospitality quality standards.', '/assets/aistudio/7feae_d250beaf.svg', 'verified'),
  ('prog-bstm', 'Bachelor of Science in Tourism Management', 'Business', 'Bachelor of Science', 'Plan sustainable tourism destinations, travel operations, and cultural heritage programs.', '/assets/aistudio/7feae_d250beaf.svg', 'verified')
on conflict (id) do update set
  status = 'verified',
  updated_at = now();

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
  'UniPath uses your preferred academic category to create a shortlist from the catalog. Your score is accepted as part of the experience, and official admission cutoffs should always be confirmed with the university.',
  'Recommendations are informational only and do not indicate or guarantee admission eligibility.'
)
on conflict (id) do nothing;

insert into public.unipath_program_score_rules (
  program_id, min_math, min_science, min_english, min_aptitude, min_total_score,
  weight_math, weight_science, weight_english, weight_aptitude
)
values
  ('prog-bscs',      75, 70, 65, 75, 290, 0.35, 0.25, 0.15, 0.25),
  ('prog-bsit',      68, 65, 65, 70, 270, 0.30, 0.20, 0.20, 0.30),
  ('prog-bsis',      65, 60, 68, 70, 265, 0.25, 0.15, 0.25, 0.35),
  ('prog-bsemc',     65, 62, 65, 72, 265, 0.25, 0.20, 0.20, 0.35),
  ('prog-bsa',       60, 68, 60, 62, 250, 0.20, 0.35, 0.20, 0.25),
  ('prog-bsabe',     75, 72, 62, 70, 280, 0.35, 0.35, 0.10, 0.20),
  ('prog-bsagribiz', 62, 62, 64, 65, 255, 0.25, 0.25, 0.25, 0.25),
  ('prog-bsf',       60, 68, 60, 62, 250, 0.20, 0.35, 0.20, 0.25),
  ('prog-bsenvsci',  62, 72, 65, 65, 265, 0.20, 0.40, 0.20, 0.20),
  ('prog-bsfish',    60, 68, 60, 62, 250, 0.20, 0.35, 0.20, 0.25),
  ('prog-bsce',      80, 75, 65, 75, 300, 0.40, 0.30, 0.10, 0.20),
  ('prog-bsee',      78, 75, 65, 72, 295, 0.40, 0.30, 0.10, 0.20),
  ('prog-bsme',      78, 75, 65, 72, 295, 0.40, 0.30, 0.10, 0.20),
  ('prog-bsece',     78, 75, 65, 74, 295, 0.35, 0.35, 0.10, 0.20),
  ('prog-bsche',     78, 78, 65, 72, 298, 0.35, 0.35, 0.10, 0.20),
  ('prog-bscpe',     76, 72, 65, 75, 292, 0.35, 0.30, 0.15, 0.20),
  ('prog-bsge',      75, 70, 62, 70, 280, 0.40, 0.25, 0.10, 0.25),
  ('prog-bsn',       65, 75, 72, 70, 285, 0.15, 0.40, 0.25, 0.20),
  ('prog-bsbio',     65, 75, 68, 68, 280, 0.20, 0.40, 0.20, 0.20),
  ('prog-bsmath',    82, 70, 65, 75, 295, 0.45, 0.20, 0.15, 0.20),
  ('prog-bschem',    72, 78, 65, 70, 285, 0.30, 0.40, 0.10, 0.20),
  ('prog-bsphysics', 80, 78, 65, 74, 298, 0.40, 0.35, 0.10, 0.15),
  ('prog-bsstat',    80, 65, 68, 74, 288, 0.45, 0.15, 0.15, 0.25),
  ('prog-bsmarbio',  65, 75, 65, 68, 275, 0.20, 0.40, 0.20, 0.20),
  ('prog-bspsych',   62, 68, 72, 72, 275, 0.15, 0.25, 0.30, 0.30),
  ('prog-bsmt',      68, 78, 70, 72, 290, 0.20, 0.45, 0.15, 0.20),
  ('prog-bsed-math', 75, 65, 70, 72, 282, 0.40, 0.15, 0.20, 0.25),
  ('prog-bsed-sci',  68, 75, 70, 72, 285, 0.20, 0.35, 0.20, 0.25),
  ('prog-bsed-eng',  60, 60, 76, 72, 270, 0.15, 0.15, 0.45, 0.25),
  ('prog-bsed-fil',  58, 58, 72, 70, 260, 0.15, 0.15, 0.40, 0.30),
  ('prog-beed',      62, 62, 68, 70, 265, 0.20, 0.20, 0.30, 0.30),
  ('prog-bapolsci',  58, 58, 75, 70, 265, 0.10, 0.15, 0.45, 0.30),
  ('prog-baeng',     58, 58, 78, 70, 268, 0.10, 0.10, 0.50, 0.30),
  ('prog-bahist',    58, 58, 72, 68, 258, 0.10, 0.15, 0.45, 0.30),
  ('prog-basocio',   58, 58, 72, 70, 260, 0.15, 0.15, 0.40, 0.30),
  ('prog-bais',      58, 58, 70, 70, 258, 0.10, 0.15, 0.45, 0.30),
  ('prog-bair',      60, 58, 76, 72, 268, 0.15, 0.10, 0.45, 0.30),
  ('prog-bssw',      58, 60, 70, 70, 260, 0.15, 0.15, 0.35, 0.35),
  ('prog-bsa-acct',  75, 60, 72, 75, 285, 0.35, 0.10, 0.25, 0.30),
  ('prog-bsba-fm',   70, 58, 68, 70, 268, 0.30, 0.10, 0.30, 0.30),
  ('prog-bsba-mm',   62, 58, 70, 68, 260, 0.20, 0.10, 0.40, 0.30),
  ('prog-bsba-hrm',  60, 58, 70, 70, 260, 0.20, 0.10, 0.35, 0.35),
  ('prog-bsecon',    74, 60, 70, 72, 278, 0.35, 0.15, 0.25, 0.25),
  ('prog-bsentrep',  64, 58, 68, 70, 262, 0.25, 0.10, 0.35, 0.30),
  ('prog-bshm',      58, 58, 68, 68, 255, 0.15, 0.10, 0.40, 0.35),
  ('prog-bstm',      58, 58, 70, 68, 256, 0.15, 0.10, 0.45, 0.30)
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