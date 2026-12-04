import crypto from "node:crypto";
import {
  EMPTY_SCORE_REQUIREMENTS,
  getDefaultIconForCategory,
  mutateStore,
  readStore,
  type Category,
  type DegreeType,
  type ProgramRecord,
  type ProgramStatus,
  type SaseConfig,
  type ScoreRequirements,
} from "./storeModel.ts";
import { isSupabaseConfigured, supabaseRepository } from "./supabaseAdapter.ts";

const VALID_CATEGORIES: ReadonlySet<Category> = new Set([
  "Technology",
  "Agriculture",
  "Engineering",
  "Science",
  "Education",
  "Business",
]);

const VALID_DEGREES: ReadonlySet<DegreeType> = new Set([
  "Bachelor of Science",
  "Bachelor of Arts",
]);

const VALID_STATUSES: ReadonlySet<ProgramStatus> = new Set([
  "verified",
  "pending_verification",
  "archived",
]);

export interface ProgramInput {
  name: string;
  category: Category;
  degree: DegreeType;
  description: string;
  status: ProgramStatus;
  scoreRequirements: ScoreRequirements;
  possibleCareers: string[];
}

export interface SaseConfigInput {
  enabled: boolean;
  minimumNoticeScore: number;
  guidanceHeadline: string;
  guidanceSummary: string;
  disclaimer: string;
}

function parseOptionalThreshold(
  value: unknown,
  label: string,
): { ok: true; value: number | null } | { ok: false; message: string } {
  if (value === null || value === undefined || value === "") {
    return { ok: true, value: null };
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 1000) {
    return { ok: false, message: `${label} must be a valid number between 0 and 1000.` };
  }
  return { ok: true, value: num };
}

function parsePossibleCareers(
  raw: unknown,
): { ok: true; value: string[] } | { ok: false; message: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: [] };
  }
  const list = Array.isArray(raw)
    ? raw.filter((item): item is string => typeof item === "string")
    : typeof raw === "string"
      ? raw.split(/[\n,]/)
      : null;

  if (!list) {
    return { ok: false, message: "Possible careers must be a list of career titles." };
  }

  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (trimmed.length < 2 || trimmed.length > 80) {
      return { ok: false, message: "Each career title must be between 2 and 80 characters." };
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }

  if (cleaned.length > 12) {
    return { ok: false, message: "Enter up to 12 possible careers per program." };
  }
  return { ok: true, value: cleaned };
}

export function validateProgramInput(
  raw: unknown,
): { ok: true; data: ProgramInput } | { ok: false; message: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Request body must be a JSON object." };
  }
  const body = raw as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const category = body.category as Category;
  const degree = body.degree as DegreeType;
  const status = (body.status ?? "pending_verification") as ProgramStatus;

  if (name.length < 3 || name.length > 140) {
    return { ok: false, message: "Program name must be between 3 and 140 characters." };
  }
  if (!VALID_CATEGORIES.has(category)) {
    return { ok: false, message: "Select a valid academic category." };
  }
  if (!VALID_DEGREES.has(degree)) {
    return { ok: false, message: "Select a valid degree type." };
  }
  if (description.length < 10 || description.length > 500) {
    return { ok: false, message: "Description must be between 10 and 500 characters." };
  }
  if (!VALID_STATUSES.has(status)) {
    return { ok: false, message: "Select a valid verification status." };
  }

  const rawReqs =
    body.scoreRequirements && typeof body.scoreRequirements === "object"
      ? (body.scoreRequirements as Record<string, unknown>)
      : null;

  let scoreRequirements: ScoreRequirements = { ...EMPTY_SCORE_REQUIREMENTS };
  if (rawReqs) {
    const saseCheck = parseOptionalThreshold(rawReqs.minSaseScore, "Minimum SASE score");
    if (!saseCheck.ok) return { ok: false, message: saseCheck.message };
    const aptCheck = parseOptionalThreshold(rawReqs.minAptitude, "Minimum Aptitude score");
    if (!aptCheck.ok) return { ok: false, message: aptCheck.message };
    const engCheck = parseOptionalThreshold(rawReqs.minEnglish, "Minimum English score");
    if (!engCheck.ok) return { ok: false, message: engCheck.message };
    const mathCheck = parseOptionalThreshold(rawReqs.minMath, "Minimum Math score");
    if (!mathCheck.ok) return { ok: false, message: mathCheck.message };
    const sciCheck = parseOptionalThreshold(rawReqs.minScience, "Minimum Science score");
    if (!sciCheck.ok) return { ok: false, message: sciCheck.message };

    scoreRequirements = {
      minSaseScore: saseCheck.value,
      minAptitude: aptCheck.value,
      minEnglish: engCheck.value,
      minMath: mathCheck.value,
      minScience: sciCheck.value,
    };
  }

  const careersCheck = parsePossibleCareers(body.possibleCareers);
  if (!careersCheck.ok) {
    return { ok: false, message: careersCheck.message };
  }

  return {
    ok: true,
    data: {
      name,
      category,
      degree,
      description,
      status,
      scoreRequirements,
      possibleCareers: careersCheck.value,
    },
  };
}

export function validateSaseInput(
  raw: unknown,
): { ok: true; data: SaseConfigInput } | { ok: false; message: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Request body must be a JSON object." };
  }
  const body = raw as Record<string, unknown>;
  const enabled = typeof body.enabled === "boolean" ? body.enabled : true;
  const minimumNoticeScore = Number(body.minimumNoticeScore);
  const guidanceHeadline =
    typeof body.guidanceHeadline === "string" ? body.guidanceHeadline.trim() : "";
  const guidanceSummary =
    typeof body.guidanceSummary === "string" ? body.guidanceSummary.trim() : "";
  const disclaimer = typeof body.disclaimer === "string" ? body.disclaimer.trim() : "";

  if (!Number.isFinite(minimumNoticeScore) || minimumNoticeScore < 0 || minimumNoticeScore > 1000) {
    return { ok: false, message: "Reference score must be a number between 0 and 1000." };
  }
  if (guidanceHeadline.length < 5 || guidanceHeadline.length > 160) {
    return { ok: false, message: "Guidance headline must be between 5 and 160 characters." };
  }
  if (guidanceSummary.length < 15 || guidanceSummary.length > 600) {
    return { ok: false, message: "Guidance summary must be between 15 and 600 characters." };
  }
  if (disclaimer.length < 10 || disclaimer.length > 400) {
    return { ok: false, message: "Disclaimer must be between 10 and 400 characters." };
  }

  return {
    ok: true,
    data: { enabled, minimumNoticeScore, guidanceHeadline, guidanceSummary, disclaimer },
  };
}

export async function getAllPrograms(): Promise<ProgramRecord[]> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.listPrograms(true);
  }
  const store = await readStore();
  return store.programs;
}

export async function getPublicCatalog(): Promise<{ programs: ProgramRecord[]; saseConfig: SaseConfig }> {
  if (isSupabaseConfigured()) {
    const [programs, saseConfig] = await Promise.all([
      supabaseRepository.listPrograms(false),
      supabaseRepository.getSaseConfig(),
    ]);
    return { programs, saseConfig };
  }
  const store = await readStore();
  return {
    programs: store.programs.filter((program) => program.status !== "archived"),
    saseConfig: store.saseConfig,
  };
}

export async function createProgramRecord(input: ProgramInput): Promise<ProgramRecord> {
  const record: ProgramRecord = {
    id: `prog-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name,
    category: input.category,
    degree: input.degree,
    description: input.description,
    icon: getDefaultIconForCategory(input.category),
    status: input.status,
    scoreRequirements: input.scoreRequirements,
    possibleCareers: input.possibleCareers,
    updatedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    return supabaseRepository.createProgram(record);
  }

  return mutateStore((store) => {
    store.programs.unshift(record);
    return record;
  });
}

export async function updateProgramRecord(
  id: string,
  input: ProgramInput,
): Promise<ProgramRecord | null> {
  const updated: ProgramRecord = {
    id,
    name: input.name,
    category: input.category,
    degree: input.degree,
    description: input.description,
    icon: getDefaultIconForCategory(input.category),
    status: input.status,
    scoreRequirements: input.scoreRequirements,
    possibleCareers: input.possibleCareers,
    updatedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    return supabaseRepository.updateProgram(updated);
  }

  return mutateStore((store) => {
    const idx = store.programs.findIndex((item) => item.id === id);
    if (idx === -1) return null;
    store.programs[idx] = updated;
    return updated;
  });
}

export async function deleteProgramRecord(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.deleteProgram(id);
  }

  return mutateStore((store) => {
    const before = store.programs.length;
    store.programs = store.programs.filter((item) => item.id !== id);
    return store.programs.length !== before;
  });
}

export async function getSaseConfig(): Promise<SaseConfig> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.getSaseConfig();
  }
  const store = await readStore();
  return store.saseConfig;
}

export async function updateSaseConfig(input: SaseConfigInput): Promise<SaseConfig> {
  const nextConfig: SaseConfig = {
    ...input,
    updatedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    return supabaseRepository.updateSaseConfig(nextConfig);
  }

  return mutateStore((store) => {
    store.saseConfig = nextConfig;
    return store.saseConfig;
  });
}
