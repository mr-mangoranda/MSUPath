import fs from "node:fs/promises";
import path from "node:path";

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

export interface ScoreRequirements {
  minSaseScore: number | null;
  minAptitude: number | null;
  minEnglish: number | null;
  minMath: number | null;
  minScience: number | null;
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
  updatedAt: string;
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
  admin?: Omit<AdminCredentialRecord, "id" | "fullName" | "role"> | null;
  admins: AdminCredentialRecord[];
  programs: ProgramRecord[];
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

function createInitialStore(): StoreSchema {
  const now = new Date().toISOString();
  return {
    admins: [],
    programs: [
      {
        id: "prog-bsn",
        name: "Bachelor of Science in Nursing",
        category: "Science",
        degree: "Bachelor of Science",
        description: "Explore compassionate care, health, and the foundations of clinical practice.",
        icon: "/assets/aistudio/ec234_c070364f.svg",
        status: "pending_verification",
        scoreRequirements: {
          minSaseScore: 100,
          minAptitude: null,
          minEnglish: null,
          minMath: null,
          minScience: 20,
        },
        possibleCareers: SEEDED_CAREERS_BY_ID["prog-bsn"],
        updatedAt: now,
      },
      {
        id: "prog-bsa",
        name: "Bachelor of Science in Agriculture",
        category: "Agriculture",
        degree: "Bachelor of Science",
        description:
          "Explore food systems, sustainable production, and responsible resource management.",
        icon: "/assets/aistudio/96ac9_92bece77.svg",
        status: "pending_verification",
        scoreRequirements: { ...EMPTY_SCORE_REQUIREMENTS },
        possibleCareers: SEEDED_CAREERS_BY_ID["prog-bsa"],
        updatedAt: now,
      },
      {
        id: "prog-bsce",
        name: "Bachelor of Science in Civil Engineering",
        category: "Engineering",
        degree: "Bachelor of Science",
        description: "Explore the design of resilient structures, infrastructure, and communities.",
        icon: "/assets/aistudio/91ff5_0f987cec.svg",
        status: "pending_verification",
        scoreRequirements: {
          minSaseScore: 100,
          minAptitude: null,
          minEnglish: null,
          minMath: 15,
          minScience: null,
        },
        possibleCareers: SEEDED_CAREERS_BY_ID["prog-bsce"],
        updatedAt: now,
      },
      {
        id: "prog-bsbio",
        name: "Bachelor of Science in Biology",
        category: "Science",
        degree: "Bachelor of Science",
        description: "Understand living systems through scientific inquiry and discovery.",
        icon: "/assets/aistudio/995ac_2640a2ee.svg",
        status: "pending_verification",
        scoreRequirements: { ...EMPTY_SCORE_REQUIREMENTS },
        possibleCareers: SEEDED_CAREERS_BY_ID["prog-bsbio"],
        updatedAt: now,
      },
      {
        id: "prog-bsmath",
        name: "Bachelor of Science in Mathematics",
        category: "Science",
        degree: "Bachelor of Science",
        description: "Develop analytical thinking through mathematical ideas and problem-solving.",
        icon: "/assets/aistudio/948b2_609ae951.svg",
        status: "pending_verification",
        scoreRequirements: { ...EMPTY_SCORE_REQUIREMENTS },
        possibleCareers: SEEDED_CAREERS_BY_ID["prog-bsmath"],
        updatedAt: now,
      },
      {
        id: "prog-bapolsci",
        name: "Bachelor of Arts in Political Science",
        category: "Education",
        degree: "Bachelor of Arts",
        description: "Examine governance, public policy, and the institutions that shape society.",
        icon: "/assets/aistudio/7feae_d250beaf.svg",
        status: "pending_verification",
        scoreRequirements: { ...EMPTY_SCORE_REQUIREMENTS },
        possibleCareers: SEEDED_CAREERS_BY_ID["prog-bapolsci"],
        updatedAt: now,
      },
    ],
    saseConfig: {
      enabled: true,
      minimumNoticeScore: 0,
      guidanceHeadline: "Recommendations offer direction—not a decision.",
      guidanceSummary:
        "MSUPath uses your preferred academic category to create a shortlist from the catalog. Your score is accepted as part of the experience, and official admission cutoffs should always be confirmed with the university.",
      disclaimer:
        "Recommendations are informational only and do not indicate or guarantee admission eligibility.",
      updatedAt: now,
    },
  };
}

let writeQueue: Promise<void> = Promise.resolve();

function normalizeStore(parsed: StoreSchema): StoreSchema {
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
  return parsed;
}

export async function readStore(): Promise<StoreSchema> {
  await writeQueue;
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    return normalizeStore(JSON.parse(raw) as StoreSchema);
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
