export type Category =
  | "Technology"
  | "Agriculture"
  | "Engineering"
  | "Science"
  | "Education"
  | "Business";

export type DegreeType = "Bachelor of Science" | "Bachelor of Arts";

export type ProgramStatus = "verified" | "pending_verification" | "archived";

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

export interface CourseFormValues {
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

export interface ScoreRuleFormValues {
  minMath: number;
  minScience: number;
  minEnglish: number;
  minAptitude: number;
  minTotalScore: number;
  weightMath: number;
  weightScience: number;
  weightEnglish: number;
  weightAptitude: number;
}

export interface ProgramRecord {
  id: string;
  name: string;
  category: Category;
  degree: DegreeType;
  description: string;
  icon: string;
  status: ProgramStatus;
  scoreRequirements?: ScoreRequirements;
  possibleCareers?: string[];
  courses?: CourseRecord[];
  scoreRule?: ProgramScoreRule | null;
  updatedAt: string;
}

export interface ProgramFormValues {
  name: string;
  category: Category;
  degree: DegreeType;
  description: string;
  status: ProgramStatus;
  scoreRequirements: ScoreRequirements;
  possibleCareers: string[];
}

export interface SaseScoreSubmission {
  saseScore: number;
  aptitude: number;
  english: number;
  math: number;
  science: number;
}

export interface ScoreGap {
  key: keyof ScoreRequirements;
  label: string;
  actual: number;
  required: number;
  deficit: number;
}

export interface EvaluatedProgramMatch {
  program: ProgramRecord;
  qualified: boolean;
  gaps: ScoreGap[];
  totalDeficit: number;
  matchesPreference: boolean;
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

export interface AssessmentEvaluationResponse {
  persisted: boolean;
  assessment: StudentAssessmentRecord;
  recommendations: StudentRecommendationRecord[];
}

export interface EngineEvaluatedMatch {
  program: ProgramRecord;
  weightedScore: number;
  fitStatus: FitStatus;
  ruleRemarks: string;
  matchesPreference: boolean;
}

export interface SaseRecommendationResult {
  studentName: string;
  preference: "All" | Category;
  assessment: StudentAssessmentRecord;
  persisted: boolean;
  engineMatches: EngineEvaluatedMatch[];
  qualified: EvaluatedProgramMatch[];
  nearMatches: EvaluatedProgramMatch[];
}

export interface ProgramAuditLogRecord {
  id: number;
  programId: string;
  actionType: string;
  oldStatus: string | null;
  newStatus: string | null;
  changedAt: string;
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
