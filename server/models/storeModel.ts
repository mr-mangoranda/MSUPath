import fs from "node:fs/promises";
import path from "node:path";
import {
  createSeedCourses,
  createSeedPrograms,
  createSeedScoreRules,
} from "./seedCatalogData.ts";

export type Category =
  | "Technology"
  | "Agriculture"
  | "Engineering"
  | "Science"
  | "Education"
  | "Business";

export type DegreeType = "Bachelor of Science" | "Bachelor of Arts";
export type ProgramStatus = "verified" | "pending_verification" | "archived";
export type AdminRole = "super_admin" | "admin";
export type SemesterType = "1st Semester" | "2nd Semester" | "Summer";
export type FitStatus =
  | "Highly Recommended"
  | "Qualified"
  | "Conditional"
  | "Not Qualified";

export interface ScoreRequirements {
  minSaseScore: number | null;
  minAptitude: number | null;
  minEnglish: number | null;
  minMath: number | null;
  minScience: number | null;
}

export interface CourseRecord {
  id: string;
  programId: string;
  courseCode: string;
  courseTitle: string;
  units: number;
  yearLevel: number;
  semester: SemesterType;
  isMajor: boolean;
}

export interface ProgramScoreRule {
  programId: string;
  minMath: number;
  minScience: number;
  minEnglish: number;
  minAptitude: number;
  minTotalScore: number;
  weightMath: number;
  weightScience: number;
  weightEnglish: number;
  weightAptitude: number;
  updatedAt: string;
}

export interface ProgramRecord {
  id: string;
  name: string;
  category: Category;
  degree: DegreeType;
  description: string;
  icon: string;
  status: ProgramStatus;
  scoreRequirements: ScoreRequirements;
  possibleCareers: string[];
  courses?: CourseRecord[];
  scoreRule?: ProgramScoreRule | null;
  updatedAt: string;
}

export interface StudentAssessmentRecord {
  id: string;
  studentName: string;
  preferredCategory: Category | null;
  mathScore: number;
  scienceScore: number;
  englishScore: number;
  aptitudeScore: number;
  totalScore: number;
  createdAt: string;
}

export interface StudentRecommendationRecord {
  id: string;
  assessmentId: string;
  programId: string;
  weightedScore: number;
  fitStatus: FitStatus;
  ruleRemarks: string;
  evaluatedAt: string;
}

export interface ProgramAuditLogRecord {
  id: number;
  programId: string;
  actionType: string;
  oldStatus: string | null;
  newStatus: string | null;
  changedAt: string;
}

export const EMPTY_SCORE_REQUIREMENTS: ScoreRequirements = {
  minSaseScore: null,
  minAptitude: null,
  minEnglish: null,
  minMath: null,
  minScience: null,
};

const SEEDED_CAREERS_BY_ID: Record<string, string[]> = {
  "prog-bsn": [
    "Registered Nurse",
    "Clinical Nurse Specialist",
    "Public Health Nurse",
    "Nurse Educator",
  ],
  "prog-bsa": [
    "Agricultural Scientist",
    "Agribusiness Manager",
    "Crop & Soil Specialist",
    "Farm Systems Consultant",
  ],
  "prog-bsce": [
    "Structural Engineer",
    "Construction Project Engineer",
    "Transportation Engineer",
    "Water Resources Engineer",
  ],
  "prog-bsbio": [
    "Research Biologist",
    "Microbiologist",
    "Environmental Conservationist",
    "Laboratory Specialist",
  ],
  "prog-bsmath": [
    "Data Analyst",
    "Actuary",
    "Quantitative Researcher",
    "Mathematics Educator",
  ],
  "prog-bapolsci": [
    "Policy Analyst",
    "Public Administration Officer",
    "Foreign Service Staff",
    "Legislative Researcher",
  ],
};

const FALLBACK_CAREERS_BY_CATEGORY: Record<Category, string[]> = {
  Technology: ["Software Developer", "Systems Analyst", "IT Project Specialist"],
  Agriculture: ["Agricultural Specialist", "Agribusiness Officer", "Resource Consultant"],
  Engineering: ["Design Engineer", "Project Engineer", "Technical Operations Lead"],
  Science: ["Research Scientist", "Laboratory Analyst", "Technical Specialist"],
  Education: ["Educator & Curriculum Specialist", "Academic Advisor", "Public Policy Officer"],
  Business: ["Business Analyst", "Operations Manager", "Financial & Enterprise Specialist"],
};

export function getDefaultCareersForProgram(id: string, category: Category): string[] {
  return [...(SEEDED_CAREERS_BY_ID[id] ?? FALLBACK_CAREERS_BY_CATEGORY[category])];
}

export interface SaseConfig {
  enabled: boolean;
  minimumNoticeScore: number;
  guidanceHeadline: string;
  guidanceSummary: string;
  disclaimer: string;
  updatedAt: string;
}

export interface AdminCredentialRecord {
  id: string;
  fullName: string;
  email: string;
  role: AdminRole;
  salt: string;
  hash: string;
  claimedAt: string;
}

export interface StoreSchema {
  seedVersion?: number;
  admin?: Omit<AdminCredentialRecord, "id" | "fullName" | "role"> | null;
  admins: AdminCredentialRecord[];
  programs: ProgramRecord[];
  courses: CourseRecord[];
  scoreRules: ProgramScoreRule[];
  assessments: StudentAssessmentRecord[];
  recommendations: StudentRecommendationRecord[];
  auditLogs: ProgramAuditLogRecord[];
  saseConfig: SaseConfig;
}

const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "unipath-data")
  : path.resolve(process.cwd(), "server", "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

const CATEGORY_ICONS: Record<Category, string> = {
  Technology: "/assets/aistudio/948b2_609ae951.svg",
  Agriculture: "/assets/aistudio/96ac9_92bece77.svg",
  Engineering: "/assets/aistudio/91ff5_0f987cec.svg",
  Science: "/assets/aistudio/995ac_2640a2ee.svg",
  Education: "/assets/aistudio/7feae_d250beaf.svg",
  Business: "/assets/aistudio/ec234_c070364f.svg",
};

export function getDefaultIconForCategory(category: Category): string {
  return CATEGORY_ICONS[category];
}

export function createDefaultScoreRule(programId: string, now: string): ProgramScoreRule {
  return {
    programId,
    minMath: 20,
    minScience: 15,
    minEnglish: 40,
    minAptitude: 15,
    minTotalScore: 90,
    weightMath: 0.25,
    weightScience: 0.25,
    weightEnglish: 0.25,
    weightAptitude: 0.25,
    updatedAt: now,
  };
}

function createInitialStore(): StoreSchema {
  const now = new Date().toISOString();
  return {
    seedVersion: 3,
    admins: [],
    programs: createSeedPrograms(now),
    courses: createSeedCourses(),
    scoreRules: createSeedScoreRules(now),
    assessments: [],
    recommendations: [],
    auditLogs: [],
    saseConfig: {
      enabled: true,
      minimumNoticeScore: 0,
      guidanceHeadline: "Recommendations offer direction—not a decision.",
      guidanceSummary:
        "MSUPath uses your preferred academic category and subject scores to evaluate program fit across the catalog. Official admission cutoffs should always be confirmed with the university.",
      disclaimer:
        "Recommendations are informational only and do not indicate or guarantee admission eligibility.",
      updatedAt: now,
    },
  };
}

let writeQueue: Promise<void> = Promise.resolve();

function normalizeStore(parsed: StoreSchema): StoreSchema {
  const now = new Date().toISOString();
  if (!Array.isArray(parsed.admins)) {
    parsed.admins = [];
  }
  if (parsed.admin && parsed.admins.length === 0) {
    parsed.admins.push({
      id: "adm-primary",
      fullName: "Primary Administrator",
      email: parsed.admin.email,
      role: "super_admin",
      salt: parsed.admin.salt,
      hash: parsed.admin.hash,
      claimedAt: parsed.admin.claimedAt,
    });
    delete parsed.admin;
  }

  if (Array.isArray(parsed.programs)) {
    parsed.programs = parsed.programs.map((program) => ({
      ...program,
      scoreRequirements: {
        minSaseScore: program.scoreRequirements?.minSaseScore ?? null,
        minAptitude: program.scoreRequirements?.minAptitude ?? null,
        minEnglish: program.scoreRequirements?.minEnglish ?? null,
        minMath: program.scoreRequirements?.minMath ?? null,
        minScience: program.scoreRequirements?.minScience ?? null,
      },
      possibleCareers: Array.isArray(program.possibleCareers)
        ? program.possibleCareers
        : getDefaultCareersForProgram(program.id, program.category),
    }));
  } else {
    parsed.programs = [];
  }

  if (!Array.isArray(parsed.courses)) {
    parsed.courses = [];
  }
  if (!Array.isArray(parsed.scoreRules)) {
    parsed.scoreRules = [];
  }
  if (!Array.isArray(parsed.assessments)) {
    parsed.assessments = [];
  }
  if (!Array.isArray(parsed.recommendations)) {
    parsed.recommendations = [];
  }
  if (!Array.isArray(parsed.auditLogs)) {
    parsed.auditLogs = [];
  }

  // One-time non-destructive merge of the 46 MSU programs, score rules, and starter courses.
  // Existing programs retain their status, cutoffs, descriptions, and careers untouched.
  if ((parsed.seedVersion ?? 1) < 2) {
    const existingProgramIds = new Set(parsed.programs.map((item) => item.id));
    for (const seedProgram of createSeedPrograms(now)) {
      if (!existingProgramIds.has(seedProgram.id)) {
        parsed.programs.push(seedProgram);
        existingProgramIds.add(seedProgram.id);
      }
    }

    const existingRuleIds = new Set(parsed.scoreRules.map((item) => item.programId));
    for (const seedRule of createSeedScoreRules(now)) {
      if (!existingRuleIds.has(seedRule.programId)) {
        parsed.scoreRules.push(seedRule);
        existingRuleIds.add(seedRule.programId);
      }
    }

    const existingCourseIds = new Set(parsed.courses.map((item) => item.id));
    for (const seedCourse of createSeedCourses()) {
      if (!existingCourseIds.has(seedCourse.id) && existingProgramIds.has(seedCourse.programId)) {
        parsed.courses.push(seedCourse);
        existingCourseIds.add(seedCourse.id);
      }
    }

    parsed.seedVersion = 2;
  }

  // Non-destructive v3 migration: rescale legacy 400-point score rules to official 180-item SASE bounds
  if ((parsed.seedVersion ?? 1) < 3) {
    const seedRulesByProgram = new Map(createSeedScoreRules(now).map((r) => [r.programId, r]));
    parsed.scoreRules = parsed.scoreRules.map((rule) => {
      const isLegacyScale =
        rule.minTotalScore > 180 ||
        rule.minMath > 40 ||
        rule.minScience > 30 ||
        rule.minAptitude > 30;
      if (!isLegacyScale) return rule;
      const seeded = seedRulesByProgram.get(rule.programId);
      if (seeded) return seeded;
      return {
        ...rule,
        minMath: Math.round(Math.min(100, Math.max(0, rule.minMath)) * 0.4),
        minScience: Math.round(Math.min(100, Math.max(0, rule.minScience)) * 0.3),
        minEnglish: Math.round(Math.min(100, Math.max(0, rule.minEnglish)) * 0.8),
        minAptitude: Math.round(Math.min(100, Math.max(0, rule.minAptitude)) * 0.3),
        minTotalScore: Math.round(Math.min(400, Math.max(0, rule.minTotalScore)) * 0.45),
        updatedAt: now,
      };
    });

    parsed.assessments = parsed.assessments.map((item) => {
      if (item.mathScore <= 40 && item.scienceScore <= 30 && item.aptitudeScore <= 30) {
        return item;
      }
      const mathScore = Number((Math.min(100, Math.max(0, item.mathScore)) * 0.4).toFixed(2));
      const scienceScore = Number((Math.min(100, Math.max(0, item.scienceScore)) * 0.3).toFixed(2));
      const englishScore = Number((Math.min(100, Math.max(0, item.englishScore)) * 0.8).toFixed(2));
      const aptitudeScore = Number((Math.min(100, Math.max(0, item.aptitudeScore)) * 0.3).toFixed(2));
      return {
        ...item,
        mathScore,
        scienceScore,
        englishScore,
        aptitudeScore,
        totalScore: Number((mathScore + scienceScore + englishScore + aptitudeScore).toFixed(2)),
      };
    });

    parsed.seedVersion = 3;
  }

  return parsed;
}

export async function readStore(): Promise<StoreSchema> {
  await writeQueue;
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as StoreSchema;
    const needsUpgrade = (parsed.seedVersion ?? 1) < 3;
    const normalized = normalizeStore(parsed);
    if (needsUpgrade) {
      await writeStore(normalized);
    }
    return normalized;
  } catch {
    const initial = createInitialStore();
    await writeStore(initial);
    return initial;
  }
}

export async function writeStore(data: StoreSchema): Promise<void> {
  const nextWrite = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tempPath = `${STORE_PATH}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tempPath, STORE_PATH);
  });
  writeQueue = nextWrite.catch(() => undefined);
  return nextWrite;
}

export async function mutateStore<T>(updater: (draft: StoreSchema) => T | Promise<T>): Promise<T> {
  const store = await readStore();
  const result = await updater(store);
  await writeStore(store);
  return result;
}
