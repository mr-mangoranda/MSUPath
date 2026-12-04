import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  createDefaultScoreRule,
  getDefaultCareersForProgram,
  type AdminCredentialRecord,
  type AdminRole,
  type Category,
  type CourseRecord,
  type DegreeType,
  type FitStatus,
  type ProgramAuditLogRecord,
  type ProgramRecord,
  type ProgramScoreRule,
  type ProgramStatus,
  type SaseConfig,
  type SemesterType,
  type StudentAssessmentRecord,
  type StudentRecommendationRecord,
} from "./storeModel.ts";

interface SupabaseProgramRow {
  id: string;
  name: string;
  category: Category;
  degree: DegreeType;
  description: string;
  icon: string;
  status: ProgramStatus;
  min_sase_score?: number | null;
  min_aptitude?: number | null;
  min_english?: number | null;
  min_math?: number | null;
  min_science?: number | null;
  possible_careers?: string[] | null;
  updated_at: string;
}

interface SupabaseAdminRow {
  id: string;
  full_name?: string | null;
  email: string;
  role?: AdminRole | null;
  salt: string;
  hash: string;
  claimed_at: string;
}

interface SupabaseSaseRow {
  id: number;
  enabled: boolean;
  minimum_notice_score: number;
  guidance_headline: string;
  guidance_summary: string;
  disclaimer: string;
  updated_at: string;
}

interface SupabaseCourseRow {
  id: string;
  program_id: string;
  course_code: string;
  course_title: string;
  units: number;
  year_level: number;
  semester: SemesterType;
  is_major: boolean;
}

interface SupabaseScoreRuleRow {
  program_id: string;
  min_math: number;
  min_science: number;
  min_english: number;
  min_aptitude: number;
  min_total_score: number;
  weight_math: number;
  weight_science: number;
  weight_english: number;
  weight_aptitude: number;
  updated_at: string;
}

interface SupabaseAssessmentRow {
  id: string;
  student_name: string;
  preferred_category: Category | null;
  math_score: number;
  science_score: number;
  english_score: number;
  aptitude_score: number;
  total_score: number;
  created_at: string;
}

interface SupabaseRecommendationRow {
  id: string;
  assessment_id: string;
  program_id: string;
  weighted_score: number;
  fit_status: FitStatus;
  rule_remarks: string;
  evaluated_at: string;
}

interface SupabaseAuditLogRow {
  id: number;
  program_id: string;
  action_type: string;
  old_status: string | null;
  new_status: string | null;
  changed_at: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = "";

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function getSupabaseClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim() ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const configKey = `${url}::${key.slice(0, 8)}`;

  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedConfigKey = configKey;
  }
  return cachedClient;
}

function mapAdminRow(row: SupabaseAdminRow): AdminCredentialRecord {
  return {
    id: String(row.id),
    fullName: row.full_name?.trim() || "Administrator",
    email: row.email,
    role: row.role === "admin" ? "admin" : "super_admin",
    salt: row.salt,
    hash: row.hash,
    claimedAt: row.claimed_at,
  };
}

function toNullableNumber(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return code === "42703" || code === "PGRST204" || msg.includes("column");
}

export function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return code === "42P01" || code === "PGRST205" || msg.includes("could not find the table");
}

function hasExtendedFields(record: ProgramRecord): boolean {
  const req = record.scoreRequirements;
  return (
    req.minSaseScore !== null ||
    req.minAptitude !== null ||
    req.minEnglish !== null ||
    req.minMath !== null ||
    req.minScience !== null ||
    record.possibleCareers.length > 0
  );
}

function mapCourseRow(row: SupabaseCourseRow): CourseRecord {
  return {
    id: row.id,
    programId: row.program_id,
    courseCode: row.course_code,
    courseTitle: row.course_title,
    units: Number(row.units),
    yearLevel: Number(row.year_level),
    semester: row.semester,
    isMajor: Boolean(row.is_major),
  };
}

function mapScoreRuleRow(row: SupabaseScoreRuleRow): ProgramScoreRule {
  const rawMath = Number(row.min_math);
  const rawScience = Number(row.min_science);
  const rawEnglish = Number(row.min_english);
  const rawAptitude = Number(row.min_aptitude);
  const rawTotal = Number(row.min_total_score);
  const isLegacyScale =
    rawTotal > 180 || rawMath > 40 || rawScience > 30 || rawAptitude > 30;

  return {
    programId: row.program_id,
    minMath: isLegacyScale ? Math.round(Math.min(100, Math.max(0, rawMath)) * 0.4) : rawMath,
    minScience: isLegacyScale ? Math.round(Math.min(100, Math.max(0, rawScience)) * 0.3) : rawScience,
    minEnglish: isLegacyScale ? Math.round(Math.min(100, Math.max(0, rawEnglish)) * 0.8) : rawEnglish,
    minAptitude: isLegacyScale ? Math.round(Math.min(100, Math.max(0, rawAptitude)) * 0.3) : rawAptitude,
    minTotalScore: isLegacyScale ? Math.round(Math.min(400, Math.max(0, rawTotal)) * 0.45) : rawTotal,
    weightMath: Number(row.weight_math),
    weightScience: Number(row.weight_science),
    weightEnglish: Number(row.weight_english),
    weightAptitude: Number(row.weight_aptitude),
    updatedAt: row.updated_at,
  };
}

function mapAssessmentRow(row: SupabaseAssessmentRow): StudentAssessmentRecord {
  const rawMath = Number(row.math_score);
  const rawScience = Number(row.science_score);
  const rawEnglish = Number(row.english_score);
  const rawAptitude = Number(row.aptitude_score);
  const isLegacyScale = rawMath > 40 || rawScience > 30 || rawAptitude > 30;

  const mathScore = isLegacyScale ? Number((Math.min(100, Math.max(0, rawMath)) * 0.4).toFixed(2)) : rawMath;
  const scienceScore = isLegacyScale ? Number((Math.min(100, Math.max(0, rawScience)) * 0.3).toFixed(2)) : rawScience;
  const englishScore = isLegacyScale ? Number((Math.min(100, Math.max(0, rawEnglish)) * 0.8).toFixed(2)) : rawEnglish;
  const aptitudeScore = isLegacyScale ? Number((Math.min(100, Math.max(0, rawAptitude)) * 0.3).toFixed(2)) : rawAptitude;

  return {
    id: row.id,
    studentName: row.student_name,
    preferredCategory: row.preferred_category,
    mathScore,
    scienceScore,
    englishScore,
    aptitudeScore,
    totalScore: isLegacyScale
      ? Number((mathScore + scienceScore + englishScore + aptitudeScore).toFixed(2))
      : Number(row.total_score),
    createdAt: row.created_at,
  };
}

function mapRecommendationRow(row: SupabaseRecommendationRow): StudentRecommendationRecord {
  return {
    id: row.id,
    assessmentId: row.assessment_id,
    programId: row.program_id,
    weightedScore: Number(row.weighted_score),
    fitStatus: row.fit_status,
    ruleRemarks: row.rule_remarks,
    evaluatedAt: row.evaluated_at,
  };
}

function mapAuditLogRow(row: SupabaseAuditLogRow): ProgramAuditLogRecord {
  return {
    id: Number(row.id),
    programId: row.program_id,
    actionType: row.action_type,
    oldStatus: row.old_status,
    newStatus: row.new_status,
    changedAt: row.changed_at,
  };
}

function mapProgramRow(
  row: SupabaseProgramRow,
  coursesByProgram?: Map<string, CourseRecord[]>,
  rulesByProgram?: Map<string, ProgramScoreRule>,
): ProgramRecord {
  const possibleCareers =
    "possible_careers" in row
      ? Array.isArray(row.possible_careers)
        ? row.possible_careers.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        : []
      : getDefaultCareersForProgram(row.id, row.category);

  return {
    id: row.id,
    name: row.name,
    category: row.category,
    degree: row.degree,
    description: row.description,
    icon: row.icon,
    status: row.status,
    scoreRequirements: {
      minSaseScore: toNullableNumber(row.min_sase_score),
      minAptitude: toNullableNumber(row.min_aptitude),
      minEnglish: toNullableNumber(row.min_english),
      minMath: toNullableNumber(row.min_math),
      minScience: toNullableNumber(row.min_science),
    },
    possibleCareers,
    courses: coursesByProgram?.get(row.id) ?? [],
    scoreRule: rulesByProgram?.get(row.id) ?? null,
    updatedAt: row.updated_at,
  };
}

function mapSaseRow(row: SupabaseSaseRow): SaseConfig {
  return {
    enabled: Boolean(row.enabled),
    minimumNoticeScore: Number(row.minimum_notice_score),
    guidanceHeadline: row.guidance_headline,
    guidanceSummary: row.guidance_summary,
    disclaimer: row.disclaimer,
    updatedAt: row.updated_at,
  };
}

function inspectKeyRole(): "service_role" | "anon" | "secret" | "unknown" {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (key.startsWith("sb_secret_")) return "secret";
  if (key.startsWith("sb_publishable_")) return "anon";
  const parts = key.split(".");
  if (parts.length === 3 && parts[1]) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
        role?: string;
      };
      if (payload.role === "service_role") return "service_role";
      if (payload.role === "anon") return "anon";
    } catch {
      return "unknown";
    }
  }
  return "unknown";
}

function translateSupabaseError(
  error: { code?: string; message?: string } | null,
  fallback: string,
): Error {
  const code = error?.code ?? "";
  const rawMessage = error?.message ?? "";
  const msg = rawMessage.toLowerCase();

  if (isMissingTableError(error)) {
    return new Error(
      "Supabase tables are not created or updated yet. Run supabase/schema.sql in your Supabase SQL Editor.",
    );
  }
  if (code === "42703" || code === "PGRST204" || msg.includes("column")) {
    return new Error(
      "Supabase schema needs updating. Run the latest supabase/schema.sql in your Supabase SQL Editor.",
    );
  }
  if (code === "42501" || msg.includes("row-level security") || msg.includes("permission denied")) {
    const role = inspectKeyRole();
    if (role === "anon") {
      return new Error(
        "SUPABASE_SERVICE_ROLE_KEY currently holds the public anon/publishable key. Replace it with the service_role (secret) key in Settings → Secrets.",
      );
    }
    return new Error(
      `Supabase permission error (${code || "42501"}: ${rawMessage}). Run the updated supabase/schema.sql grants in your Supabase SQL Editor.`,
    );
  }
  if (msg.includes("invalid api key") || msg.includes("jwt")) {
    return new Error(
      "Invalid Supabase API key. Check SUPABASE_SERVICE_ROLE_KEY in Settings → Secrets.",
    );
  }
  return new Error(fallback, { cause: error ?? undefined });
}

export const supabaseRepository = {
  async listAdmins(): Promise<AdminCredentialRecord[]> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_admins")
      .select("id, full_name, email, role, salt, hash, claimed_at")
      .order("claimed_at", { ascending: true })
      .returns<SupabaseAdminRow[]>();

    if (error) {
      throw translateSupabaseError(error, "Unable to list administrator accounts.");
    }
    return (data ?? []).map(mapAdminRow);
  },

  async findAdminByEmail(email: string): Promise<AdminCredentialRecord | null> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_admins")
      .select("id, full_name, email, role, salt, hash, claimed_at")
      .ilike("email", email.trim())
      .maybeSingle<SupabaseAdminRow>();

    if (error) {
      throw translateSupabaseError(error, "Unable to read administrator record.");
    }
    return data ? mapAdminRow(data) : null;
  },

  async createAdmin(
    record: AdminCredentialRecord,
  ): Promise<{ ok: true; admin: AdminCredentialRecord } | { ok: false; conflict: true }> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_admins")
      .insert({
        id: record.id,
        full_name: record.fullName,
        email: record.email,
        role: record.role,
        salt: record.salt,
        hash: record.hash,
        claimed_at: record.claimedAt,
      })
      .select("id, full_name, email, role, salt, hash, claimed_at")
      .single<SupabaseAdminRow>();

    if (error) {
      if (error.code === "23505") {
        return { ok: false, conflict: true };
      }
      throw translateSupabaseError(error, "Unable to create administrator account.");
    }
    return { ok: true, admin: mapAdminRow(data) };
  },

  async updateAdmin(
    record: {
      id: string;
      fullName: string;
      email: string;
      role: AdminRole;
      salt?: string;
      hash?: string;
    },
  ): Promise<{ ok: true; admin: AdminCredentialRecord | null } | { ok: false; conflict: true }> {
    const client = getSupabaseClient();
    const updates: Record<string, unknown> = {
      full_name: record.fullName,
      email: record.email,
      role: record.role,
    };
    if (record.salt && record.hash) {
      updates.salt = record.salt;
      updates.hash = record.hash;
    }

    const { data, error } = await client
      .from("unipath_admins")
      .update(updates)
      .eq("id", record.id)
      .select("id, full_name, email, role, salt, hash, claimed_at")
      .maybeSingle<SupabaseAdminRow>();

    if (error) {
      if (error.code === "23505") {
        return { ok: false, conflict: true };
      }
      throw translateSupabaseError(error, "Unable to update administrator account.");
    }
    return { ok: true, admin: data ? mapAdminRow(data) : null };
  },

  async deleteAdmin(id: string): Promise<boolean> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_admins")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) {
      throw translateSupabaseError(error, "Unable to delete administrator account.");
    }
    return Boolean(data && data.length > 0);
  },

  async listCoursesOptional(programId?: string): Promise<CourseRecord[]> {
    const client = getSupabaseClient();
    let query = client
      .from("unipath_courses")
      .select("id, program_id, course_code, course_title, units, year_level, semester, is_major")
      .order("year_level", { ascending: true })
      .order("semester", { ascending: true })
      .order("course_code", { ascending: true });

    if (programId) {
      query = query.eq("program_id", programId);
    }

    const { data, error } = await query.returns<SupabaseCourseRow[]>();
    if (error) {
      if (isMissingTableError(error)) return [];
      throw translateSupabaseError(error, "Unable to load program courses.");
    }
    return (data ?? []).map(mapCourseRow);
  },

  async listScoreRulesOptional(): Promise<ProgramScoreRule[]> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_program_score_rules")
      .select(
        "program_id, min_math, min_science, min_english, min_aptitude, min_total_score, weight_math, weight_science, weight_english, weight_aptitude, updated_at",
      )
      .returns<SupabaseScoreRuleRow[]>();

    if (error) {
      if (isMissingTableError(error)) return [];
      throw translateSupabaseError(error, "Unable to load program score rules.");
    }
    return (data ?? []).map(mapScoreRuleRow);
  },

  async listPrograms(includeArchived: boolean): Promise<ProgramRecord[]> {
    const client = getSupabaseClient();
    const buildQuery = (columns: string) => {
      let query = client
        .from("unipath_programs")
        .select(columns)
        .order("updated_at", { ascending: false });

      if (!includeArchived) {
        query = query.neq("status", "archived");
      }
      return query.returns<SupabaseProgramRow[]>();
    };

    const fullColumns =
      "id, name, category, degree, description, icon, status, min_sase_score, min_aptitude, min_english, min_math, min_science, possible_careers, updated_at";

    const [programsResult, coursesList, rulesList] = await Promise.all([
      buildQuery(fullColumns),
      this.listCoursesOptional(),
      this.listScoreRulesOptional(),
    ]);

    const coursesByProgram = new Map<string, CourseRecord[]>();
    for (const course of coursesList) {
      const existing = coursesByProgram.get(course.programId) ?? [];
      existing.push(course);
      coursesByProgram.set(course.programId, existing);
    }

    const rulesByProgram = new Map<string, ProgramScoreRule>();
    for (const rule of rulesList) {
      rulesByProgram.set(rule.programId, rule);
    }

    if (programsResult.error && isMissingColumnError(programsResult.error)) {
      const baseColumns = "id, name, category, degree, description, icon, status, updated_at";
      const fallback = await buildQuery(baseColumns);
      if (fallback.error) {
        throw translateSupabaseError(fallback.error, "Unable to fetch programs.");
      }
      return (fallback.data ?? []).map((row) => mapProgramRow(row, coursesByProgram, rulesByProgram));
    }

    if (programsResult.error) {
      throw translateSupabaseError(programsResult.error, "Unable to fetch programs.");
    }
    return (programsResult.data ?? []).map((row) =>
      mapProgramRow(row, coursesByProgram, rulesByProgram),
    );
  },

  async createProgram(record: ProgramRecord): Promise<ProgramRecord> {
    const client = getSupabaseClient();
    const fullColumns =
      "id, name, category, degree, description, icon, status, min_sase_score, min_aptitude, min_english, min_math, min_science, possible_careers, updated_at";
    const { data, error } = await client
      .from("unipath_programs")
      .insert({
        id: record.id,
        name: record.name,
        category: record.category,
        degree: record.degree,
        description: record.description,
        icon: record.icon,
        status: record.status,
        min_sase_score: record.scoreRequirements.minSaseScore,
        min_aptitude: record.scoreRequirements.minAptitude,
        min_english: record.scoreRequirements.minEnglish,
        min_math: record.scoreRequirements.minMath,
        min_science: record.scoreRequirements.minScience,
        possible_careers: record.possibleCareers,
        updated_at: record.updatedAt,
      })
      .select(fullColumns)
      .single<SupabaseProgramRow>();

    let createdRow: SupabaseProgramRow;
    if (error && isMissingColumnError(error) && !hasExtendedFields(record)) {
      const fallback = await client
        .from("unipath_programs")
        .insert({
          id: record.id,
          name: record.name,
          category: record.category,
          degree: record.degree,
          description: record.description,
          icon: record.icon,
          status: record.status,
          updated_at: record.updatedAt,
        })
        .select("id, name, category, degree, description, icon, status, updated_at")
        .single<SupabaseProgramRow>();
      if (fallback.error || !fallback.data) {
        throw translateSupabaseError(fallback.error, "Unable to create program.");
      }
      createdRow = fallback.data;
    } else if (error || !data) {
      throw translateSupabaseError(error, "Unable to create program.");
    } else {
      createdRow = data;
    }

    const defaultRule = createDefaultScoreRule(createdRow.id, record.updatedAt);
    const { error: ruleError } = await client
      .from("unipath_program_score_rules")
      .upsert(
        {
          program_id: defaultRule.programId,
          min_math: defaultRule.minMath,
          min_science: defaultRule.minScience,
          min_english: defaultRule.minEnglish,
          min_aptitude: defaultRule.minAptitude,
          min_total_score: defaultRule.minTotalScore,
          weight_math: defaultRule.weightMath,
          weight_science: defaultRule.weightScience,
          weight_english: defaultRule.weightEnglish,
          weight_aptitude: defaultRule.weightAptitude,
          updated_at: defaultRule.updatedAt,
        },
        { onConflict: "program_id" },
      );

    const mapped = mapProgramRow(createdRow);
    mapped.courses = [];
    mapped.scoreRule = ruleError && isMissingTableError(ruleError) ? null : defaultRule;
    return mapped;
  },

  async updateProgram(record: ProgramRecord): Promise<ProgramRecord | null> {
    const client = getSupabaseClient();
    const fullColumns =
      "id, name, category, degree, description, icon, status, min_sase_score, min_aptitude, min_english, min_math, min_science, possible_careers, updated_at";
    const { data, error } = await client
      .from("unipath_programs")
      .update({
        name: record.name,
        category: record.category,
        degree: record.degree,
        description: record.description,
        icon: record.icon,
        status: record.status,
        min_sase_score: record.scoreRequirements.minSaseScore,
        min_aptitude: record.scoreRequirements.minAptitude,
        min_english: record.scoreRequirements.minEnglish,
        min_math: record.scoreRequirements.minMath,
        min_science: record.scoreRequirements.minScience,
        possible_careers: record.possibleCareers,
        updated_at: record.updatedAt,
      })
      .eq("id", record.id)
      .select(fullColumns)
      .maybeSingle<SupabaseProgramRow>();

    let updatedRow: SupabaseProgramRow | null = null;
    if (error && isMissingColumnError(error) && !hasExtendedFields(record)) {
      const fallback = await client
        .from("unipath_programs")
        .update({
          name: record.name,
          category: record.category,
          degree: record.degree,
          description: record.description,
          icon: record.icon,
          status: record.status,
          updated_at: record.updatedAt,
        })
        .eq("id", record.id)
        .select("id, name, category, degree, description, icon, status, updated_at")
        .maybeSingle<SupabaseProgramRow>();
      if (fallback.error) {
        throw translateSupabaseError(fallback.error, "Unable to update program.");
      }
      updatedRow = fallback.data ?? null;
    } else if (error) {
      throw translateSupabaseError(error, "Unable to update program.");
    } else {
      updatedRow = data ?? null;
    }

    if (!updatedRow) return null;
    const [courses, rules] = await Promise.all([
      this.listCoursesOptional(updatedRow.id),
      this.listScoreRulesOptional(),
    ]);
    const rulesMap = new Map(rules.map((r) => [r.programId, r]));
    const coursesMap = new Map([[updatedRow.id, courses]]);
    return mapProgramRow(updatedRow, coursesMap, rulesMap);
  },

  async deleteProgram(id: string): Promise<boolean> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_programs")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) {
      throw translateSupabaseError(error, "Unable to delete program.");
    }
    return Boolean(data && data.length > 0);
  },

  async createCourse(record: CourseRecord): Promise<CourseRecord> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_courses")
      .insert({
        id: record.id,
        program_id: record.programId,
        course_code: record.courseCode,
        course_title: record.courseTitle,
        units: record.units,
        year_level: record.yearLevel,
        semester: record.semester,
        is_major: record.isMajor,
      })
      .select("id, program_id, course_code, course_title, units, year_level, semester, is_major")
      .single<SupabaseCourseRow>();

    if (error || !data) {
      if (error?.code === "23505") {
        throw new Error("A course with that code already exists in this program.");
      }
      throw translateSupabaseError(error, "Unable to add course.");
    }
    return mapCourseRow(data);
  },

  async updateCourse(record: CourseRecord): Promise<CourseRecord | null> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_courses")
      .update({
        course_code: record.courseCode,
        course_title: record.courseTitle,
        units: record.units,
        year_level: record.yearLevel,
        semester: record.semester,
        is_major: record.isMajor,
      })
      .eq("id", record.id)
      .eq("program_id", record.programId)
      .select("id, program_id, course_code, course_title, units, year_level, semester, is_major")
      .maybeSingle<SupabaseCourseRow>();

    if (error) {
      if (error.code === "23505") {
        throw new Error("A course with that code already exists in this program.");
      }
      throw translateSupabaseError(error, "Unable to update course.");
    }
    return data ? mapCourseRow(data) : null;
  },

  async deleteCourse(programId: string, courseId: string): Promise<boolean> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_courses")
      .delete()
      .eq("id", courseId)
      .eq("program_id", programId)
      .select("id");

    if (error) {
      throw translateSupabaseError(error, "Unable to remove course.");
    }
    return Boolean(data && data.length > 0);
  },

  async upsertScoreRule(rule: ProgramScoreRule): Promise<ProgramScoreRule> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_program_score_rules")
      .upsert(
        {
          program_id: rule.programId,
          min_math: rule.minMath,
          min_science: rule.minScience,
          min_english: rule.minEnglish,
          min_aptitude: rule.minAptitude,
          min_total_score: rule.minTotalScore,
          weight_math: rule.weightMath,
          weight_science: rule.weightScience,
          weight_english: rule.weightEnglish,
          weight_aptitude: rule.weightAptitude,
          updated_at: rule.updatedAt,
        },
        { onConflict: "program_id" },
      )
      .select(
        "program_id, min_math, min_science, min_english, min_aptitude, min_total_score, weight_math, weight_science, weight_english, weight_aptitude, updated_at",
      )
      .single<SupabaseScoreRuleRow>();

    if (error || !data) {
      throw translateSupabaseError(error, "Unable to update program score rules.");
    }
    return mapScoreRuleRow(data);
  },

  async hasLegacy400PointRules(): Promise<boolean> {
    const client = getSupabaseClient();
    const { count, error } = await client
      .from("unipath_program_score_rules")
      .select("program_id", { count: "exact", head: true })
      .or("min_total_score.gt.180,min_math.gt.40,min_science.gt.30,min_aptitude.gt.30");

    if (error) {
      return false;
    }
    return (count ?? 0) > 0;
  },

  async createAssessmentAndEvaluate(input: {
    studentName: string;
    preferredCategory: Category | null;
    mathScore: number;
    scienceScore: number;
    englishScore: number;
    aptitudeScore: number;
  }): Promise<{
    persisted: boolean;
    assessment: StudentAssessmentRecord;
    recommendations: StudentRecommendationRecord[];
    usedLegacyDbTrigger?: boolean;
  } | null> {
    const client = getSupabaseClient();
    const usedLegacyDbTrigger = await this.hasLegacy400PointRules();
    const { data: inserted, error: insertError } = await client
      .from("unipath_student_assessments")
      .insert({
        student_name: input.studentName,
        preferred_category: input.preferredCategory,
        math_score: input.mathScore,
        science_score: input.scienceScore,
        english_score: input.englishScore,
        aptitude_score: input.aptitudeScore,
      })
      .select(
        "id, student_name, preferred_category, math_score, science_score, english_score, aptitude_score, total_score, created_at",
      )
      .single<SupabaseAssessmentRow>();

    if (insertError) {
      if (isMissingTableError(insertError)) {
        return null;
      }
      throw translateSupabaseError(insertError, "Unable to evaluate student assessment.");
    }

    if (usedLegacyDbTrigger) {
      return {
        persisted: true,
        assessment: mapAssessmentRow(inserted),
        recommendations: [],
        usedLegacyDbTrigger: true,
      };
    }

    const { data: recs, error: recError } = await client
      .from("unipath_student_recommendations")
      .select("id, assessment_id, program_id, weighted_score, fit_status, rule_remarks, evaluated_at")
      .eq("assessment_id", inserted.id)
      .order("weighted_score", { ascending: false })
      .returns<SupabaseRecommendationRow[]>();

    if (recError) {
      throw translateSupabaseError(recError, "Unable to read evaluation results.");
    }

    return {
      persisted: true,
      assessment: mapAssessmentRow(inserted),
      recommendations: (recs ?? []).map(mapRecommendationRow),
    };
  },

  async listAuditLogs(limit = 50): Promise<ProgramAuditLogRecord[]> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_program_audit_log")
      .select("id, program_id, action_type, old_status, new_status, changed_at")
      .order("changed_at", { ascending: false })
      .limit(limit)
      .returns<SupabaseAuditLogRow[]>();

    if (error) {
      if (isMissingTableError(error)) return [];
      throw translateSupabaseError(error, "Unable to load program audit log.");
    }
    return (data ?? []).map(mapAuditLogRow);
  },

  async listAssessments(limit = 20): Promise<StudentAssessmentRecord[]> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_student_assessments")
      .select(
        "id, student_name, preferred_category, math_score, science_score, english_score, aptitude_score, total_score, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(limit)
      .returns<SupabaseAssessmentRow[]>();

    if (error) {
      if (isMissingTableError(error)) return [];
      throw translateSupabaseError(error, "Unable to load assessment history.");
    }
    return (data ?? []).map(mapAssessmentRow);
  },

  async getSaseConfig(): Promise<SaseConfig> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_sase_config")
      .select("id, enabled, minimum_notice_score, guidance_headline, guidance_summary, disclaimer, updated_at")
      .eq("id", 1)
      .maybeSingle<SupabaseSaseRow>();

    if (error) {
      throw translateSupabaseError(error, "Unable to load SASE settings.");
    }
    if (!data) {
      return {
        enabled: true,
        minimumNoticeScore: 0,
        guidanceHeadline: "Recommendations offer direction—not a decision.",
        guidanceSummary:
          "MSUPath uses your preferred academic category and subject scores to evaluate program fit across the catalog. Official admission cutoffs should always be confirmed with the university.",
        disclaimer:
          "Recommendations are informational only and do not indicate or guarantee admission eligibility.",
        updatedAt: new Date().toISOString(),
      };
    }
    return mapSaseRow(data);
  },

  async updateSaseConfig(config: SaseConfig): Promise<SaseConfig> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("unipath_sase_config")
      .upsert(
        {
          id: 1,
          enabled: config.enabled,
          minimum_notice_score: config.minimumNoticeScore,
          guidance_headline: config.guidanceHeadline,
          guidance_summary: config.guidanceSummary,
          disclaimer: config.disclaimer,
          updated_at: config.updatedAt,
        },
        { onConflict: "id" },
      )
      .select("id, enabled, minimum_notice_score, guidance_headline, guidance_summary, disclaimer, updated_at")
      .single<SupabaseSaseRow>();

    if (error || !data) {
      throw translateSupabaseError(error, "Unable to update SASE settings.");
    }
    return mapSaseRow(data);
  },
};
