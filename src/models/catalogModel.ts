import type {
  AdminAccount,
  AdminAccountFormValues,
  AdminRole,
  Category,
  CategoryDefinition,
  DegreeType,
  EvaluatedProgramMatch,
  ProgramFormValues,
  ProgramRecord,
  ProgramStatus,
  SaseConfig,
  SaseRecommendationResult,
  SaseScoreSubmission,
  ScoreGap,
  ScoreRequirements,
} from "./types";

export const UNIPATH_ASSETS = {
  engineering: "/assets/aistudio/91ff5_0f987cec.svg",
  agriculture: "/assets/aistudio/96ac9_92bece77.svg",
  technology: "/assets/aistudio/948b2_609ae951.svg",
  science: "/assets/aistudio/995ac_2640a2ee.svg",
  campusEmblem: "/assets/aistudio/b598c_6ec57df7.svg",
  search: "/assets/aistudio/d3246_164b0fd4.svg",
  businessHealth: "/assets/aistudio/ec234_c070364f.svg",
  education: "/assets/aistudio/7feae_d250beaf.svg",
  arrowRight: "/assets/aistudio/8f23f_f27028df.svg",
  campusHero: "/assets/aistudio/e544c_f34f3cb6.png",
} as const;

export const CATEGORIES: CategoryDefinition[] = [
  {
    name: "Technology",
    description: "Explore computing, digital systems, and technology-led problem solving.",
    icon: UNIPATH_ASSETS.technology,
  },
  {
    name: "Agriculture",
    description: "Discover food systems, natural resources, and environmental development.",
    icon: UNIPATH_ASSETS.agriculture,
  },
  {
    name: "Engineering",
    description: "Explore infrastructure, design, innovation, and applied problem solving.",
    icon: UNIPATH_ASSETS.engineering,
  },
  {
    name: "Science",
    description: "Discover scientific inquiry, mathematics, and the natural sciences.",
    icon: UNIPATH_ASSETS.science,
  },
  {
    name: "Education",
    description: "Explore teaching, learning, and the development of future communities.",
    icon: UNIPATH_ASSETS.education,
  },
  {
    name: "Business",
    description: "Explore enterprise, organizations, leadership, and economic decision-making.",
    icon: UNIPATH_ASSETS.businessHealth,
  },
];

export const DEGREE_TYPES: DegreeType[] = ["Bachelor of Science", "Bachelor of Arts"];

export const PROGRAM_STATUS_LABELS: Record<ProgramStatus, string> = {
  verified: "Verified",
  pending_verification: "Pending verification",
  archived: "Archived",
};

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  admin: "Catalog Admin",
};

export const EMPTY_SCORE_REQUIREMENTS: ScoreRequirements = {
  minSaseScore: null,
  minAptitude: null,
  minEnglish: null,
  minMath: null,
  minScience: null,
};

export function normalizeScoreRequirements(req?: ScoreRequirements | null): ScoreRequirements {
  return {
    minSaseScore: req?.minSaseScore ?? null,
    minAptitude: req?.minAptitude ?? null,
    minEnglish: req?.minEnglish ?? null,
    minMath: req?.minMath ?? null,
    minScience: req?.minScience ?? null,
  };
}

export function formatScoreRequirementsSummary(req?: ScoreRequirements | null): string[] {
  const normalized = normalizeScoreRequirements(req);
  const items: string[] = [];
  if (normalized.minSaseScore !== null) items.push(`SASE ${normalized.minSaseScore}+`);
  if (normalized.minAptitude !== null) items.push(`Aptitude ${normalized.minAptitude}+`);
  if (normalized.minEnglish !== null) items.push(`English ${normalized.minEnglish}+`);
  if (normalized.minMath !== null) items.push(`Math ${normalized.minMath}+`);
  if (normalized.minScience !== null) items.push(`Science ${normalized.minScience}+`);
  return items;
}

export function parseCareersDraft(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[\n,]/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

const THRESHOLD_CHECKS: {
  reqKey: keyof ScoreRequirements;
  scoreKey: keyof SaseScoreSubmission;
  label: string;
}[] = [
  { reqKey: "minSaseScore", scoreKey: "saseScore", label: "Overall SASE" },
  { reqKey: "minAptitude", scoreKey: "aptitude", label: "Aptitude" },
  { reqKey: "minEnglish", scoreKey: "english", label: "English" },
  { reqKey: "minMath", scoreKey: "math", label: "Math" },
  { reqKey: "minScience", scoreKey: "science", label: "Science" },
];

function countConfiguredThresholds(req?: ScoreRequirements | null): number {
  const normalized = normalizeScoreRequirements(req);
  return THRESHOLD_CHECKS.filter(({ reqKey }) => normalized[reqKey] !== null).length;
}

export function evaluateProgramEligibility(
  program: ProgramRecord,
  scores: SaseScoreSubmission,
  preference: "All" | Category,
): EvaluatedProgramMatch {
  const req = normalizeScoreRequirements(program.scoreRequirements);
  const gaps: ScoreGap[] = [];

  for (const { reqKey, scoreKey, label } of THRESHOLD_CHECKS) {
    const required = req[reqKey];
    if (required === null) continue;
    const actual = scores[scoreKey];
    if (actual < required) {
      gaps.push({
        key: reqKey,
        label,
        actual,
        required,
        deficit: Number((required - actual).toFixed(2)),
      });
    }
  }

  const totalDeficit = gaps.reduce((sum, gap) => sum + gap.deficit, 0);
  return {
    program,
    qualified: gaps.length === 0,
    gaps,
    totalDeficit,
    matchesPreference: preference === "All" || program.category === preference,
  };
}

export function buildSaseRecommendations(
  programs: ProgramRecord[],
  scores: SaseScoreSubmission,
  preference: "All" | Category,
  studentName: string,
): SaseRecommendationResult {
  const evaluated = programs.map((program) =>
    evaluateProgramEligibility(program, scores, preference),
  );
  const scoped = preference === "All" ? evaluated : evaluated.filter((item) => item.matchesPreference);

  const qualified = scoped
    .filter((item) => item.qualified)
    .sort((a, b) => {
      const aRules = countConfiguredThresholds(a.program.scoreRequirements);
      const bRules = countConfiguredThresholds(b.program.scoreRequirements);
      if (bRules !== aRules) return bRules - aRules;
      return a.program.name.localeCompare(b.program.name);
    });

  const nearMatches = scoped
    .filter((item) => !item.qualified)
    .sort((a, b) => {
      if (a.gaps.length !== b.gaps.length) return a.gaps.length - b.gaps.length;
      if (a.totalDeficit !== b.totalDeficit) return a.totalDeficit - b.totalDeficit;
      return a.program.name.localeCompare(b.program.name);
    });

  return {
    studentName: studentName.trim(),
    preference,
    qualified,
    nearMatches,
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function filterPrograms(
  programs: ProgramRecord[],
  filters: {
    query: string;
    category: "All" | Category;
    degree?: "All" | DegreeType;
    status?: "All" | ProgramStatus;
  },
): ProgramRecord[] {
  const normalized = filters.query.trim().toLowerCase();
  return programs.filter((program) => {
    const matchesCategory = filters.category === "All" || program.category === filters.category;
    const matchesDegree =
      !filters.degree || filters.degree === "All" || program.degree === filters.degree;
    const matchesStatus =
      !filters.status || filters.status === "All" || program.status === filters.status;
    const matchesQuery =
      !normalized ||
      program.name.toLowerCase().includes(normalized) ||
      program.category.toLowerCase().includes(normalized) ||
      program.description.toLowerCase().includes(normalized);
    return matchesCategory && matchesDegree && matchesStatus && matchesQuery;
  });
}

export function validateLoginForm(email: string, password: string): string | null {
  if (!EMAIL_PATTERN.test(email.trim())) {
    return "Enter a valid administrator email address.";
  }
  if (!password) {
    return "Enter your password or administrator passcode.";
  }
  return null;
}

export function validateClaimForm(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string,
): string | null {
  if (fullName.trim().length < 2 || fullName.trim().length > 100) {
    return "Enter your full name (2–100 characters).";
  }
  if (!EMAIL_PATTERN.test(email.trim())) {
    return "Enter a valid administrator email address.";
  }
  if (password.length < 8) {
    return "Choose a password with at least 8 characters.";
  }
  if (password !== confirmPassword) {
    return "Passwords do not match.";
  }
  return null;
}

export function validateAdminAccountForm(
  values: AdminAccountFormValues,
  isEditing: boolean,
): string | null {
  if (values.fullName.trim().length < 2 || values.fullName.trim().length > 100) {
    return "Full name must be between 2 and 100 characters.";
  }
  if (!EMAIL_PATTERN.test(values.email.trim()) || values.email.trim().length > 160) {
    return "Enter a valid administrator email address.";
  }
  if (values.role !== "super_admin" && values.role !== "admin") {
    return "Select a valid administrator role.";
  }
  if (!isEditing || values.password.length > 0) {
    if (values.password.length < 8 || values.password.length > 128) {
      return "Password must be between 8 and 128 characters.";
    }
  }
  return null;
}

export function filterAdminAccounts(accounts: AdminAccount[], query: string): AdminAccount[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return accounts;
  return accounts.filter(
    (account) =>
      account.fullName.toLowerCase().includes(normalized) ||
      account.email.toLowerCase().includes(normalized) ||
      ADMIN_ROLE_LABELS[account.role].toLowerCase().includes(normalized),
  );
}

export function validateProgramForm(values: ProgramFormValues): string | null {
  if (values.name.trim().length < 3) {
    return "Program name must be at least 3 characters.";
  }
  if (values.description.trim().length < 10) {
    return "Description must be at least 10 characters.";
  }
  for (const { reqKey, label } of THRESHOLD_CHECKS) {
    const val = values.scoreRequirements[reqKey];
    if (val !== null && (!Number.isFinite(val) || val < 0 || val > 1000)) {
      return `${label} threshold must be a valid number between 0 and 1000.`;
    }
  }
  if (values.possibleCareers.length > 12) {
    return "Enter up to 12 possible careers per program.";
  }
  for (const career of values.possibleCareers) {
    if (career.length < 2 || career.length > 80) {
      return "Each career title must be between 2 and 80 characters.";
    }
  }
  return null;
}

export function validateSaseForm(values: Omit<SaseConfig, "updatedAt">): string | null {
  if (!Number.isFinite(values.minimumNoticeScore) || values.minimumNoticeScore < 0) {
    return "Reference score must be a valid non-negative number.";
  }
  if (values.guidanceHeadline.trim().length < 5) {
    return "Guidance headline must be at least 5 characters.";
  }
  if (values.guidanceSummary.trim().length < 15) {
    return "Guidance summary must be at least 15 characters.";
  }
  if (values.disclaimer.trim().length < 10) {
    return "Disclaimer must be at least 10 characters.";
  }
  return null;
}
