import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  getDefaultCareersForProgram,
  type AdminCredentialRecord,
  type AdminRole,
  type Category,
  type DegreeType,
  type ProgramRecord,
  type ProgramStatus,
  type SaseConfig,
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

function mapProgramRow(row: SupabaseProgramRow): ProgramRecord {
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

  if (code === "42P01" || code === "PGRST205" || msg.includes("could not find the table")) {
    return new Error(
      "Supabase tables are not created yet. Run supabase/schema.sql in your Supabase SQL Editor.",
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
    const { data, error } = await buildQuery(fullColumns);

    if (error && isMissingColumnError(error)) {
      const baseColumns = "id, name, category, degree, description, icon, status, updated_at";
      const fallback = await buildQuery(baseColumns);
      if (fallback.error) {
        throw translateSupabaseError(fallback.error, "Unable to fetch programs.");
      }
      return (fallback.data ?? []).map(mapProgramRow);
    }

    if (error) {
      throw translateSupabaseError(error, "Unable to fetch programs.");
    }
    return (data ?? []).map(mapProgramRow);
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
      return mapProgramRow(fallback.data);
    }

    if (error || !data) {
      throw translateSupabaseError(error, "Unable to create program.");
    }
    return mapProgramRow(data);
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
      return fallback.data ? mapProgramRow(fallback.data) : null;
    }

    if (error) {
      throw translateSupabaseError(error, "Unable to update program.");
    }
    return data ? mapProgramRow(data) : null;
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
          "MSUPath uses your preferred academic category to create a shortlist from the catalog. Your score is accepted as part of the experience, and official admission cutoffs should always be confirmed with the university.",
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
