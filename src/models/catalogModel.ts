import type {
  AdminAccount,
  AdminAccountFormValues,
  AdminRole,
  Category,
  CategoryDefinition,
  DegreeType,
  ProgramFormValues,
  ProgramRecord,
  ProgramStatus,
  SaseConfig,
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
