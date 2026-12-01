export type Category =
  | "Technology"
  | "Agriculture"
  | "Engineering"
  | "Science"
  | "Education"
  | "Business";

export type DegreeType = "Bachelor of Science" | "Bachelor of Arts";

export type ProgramStatus = "verified" | "pending_verification" | "archived";

export interface ProgramRecord {
  id: string;
  name: string;
  category: Category;
  degree: DegreeType;
  description: string;
  icon: string;
  status: ProgramStatus;
  updatedAt: string;
}

export interface ProgramFormValues {
  name: string;
  category: Category;
  degree: DegreeType;
  description: string;
  status: ProgramStatus;
}

export interface SaseConfig {
  enabled: boolean;
  minimumNoticeScore: number;
  guidanceHeadline: string;
  guidanceSummary: string;
  disclaimer: string;
  updatedAt: string;
}

export interface CategoryDefinition {
  name: Category;
  description: string;
  icon: string;
}

export type AuthMode = "claim" | "login" | "passcode";

export type AdminRole = "super_admin" | "admin";

export interface AuthStatus {
  mode: AuthMode;
  configuredEmail: string | null;
}

export interface AdminUser {
  email: string;
  fullName: string;
  role: AdminRole;
  expiresAt: string;
}

export interface AuthSessionResponse {
  token: string;
  admin: AdminUser;
}

export interface AdminAccount {
  id: string;
  fullName: string;
  email: string;
  role: AdminRole;
  createdAt: string;
}

export interface AdminAccountFormValues {
  fullName: string;
  email: string;
  role: AdminRole;
  password: string;
}
