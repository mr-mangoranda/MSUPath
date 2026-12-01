import crypto from "node:crypto";
import {
  getDefaultIconForCategory,
  mutateStore,
  readStore,
  type Category,
  type DegreeType,
  type ProgramRecord,
  type ProgramStatus,
  type SaseConfig,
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
}

export interface SaseConfigInput {
  enabled: boolean;
  minimumNoticeScore: number;
  guidanceHeadline: string;
  guidanceSummary: string;
  disclaimer: string;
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

  return {
    ok: true,
    data: { name, category, degree, description, status },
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
