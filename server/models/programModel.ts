import crypto from "node:crypto";
import {
  EMPTY_SCORE_REQUIREMENTS,
  createDefaultScoreRule,
  getDefaultIconForCategory,
  mutateStore,
  readStore,
  type Category,
  type CourseRecord,
  type DegreeType,
  type FitStatus,
  type ProgramAuditLogRecord,
  type ProgramRecord,
  type ProgramScoreRule,
  type ProgramStatus,
  type SaseConfig,
  type ScoreRequirements,
  type SemesterType,
  type StudentAssessmentRecord,
  type StudentRecommendationRecord,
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

const VALID_SEMESTERS: ReadonlySet<SemesterType> = new Set([
  "1st Semester",
  "2nd Semester",
  "Summer",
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

export interface CourseInput {
  courseCode: string;
  courseTitle: string;
  units: number;
  yearLevel: number;
  semester: SemesterType;
  isMajor: boolean;
}

export interface ScoreRuleInput {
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

export interface AssessmentInput {
  studentName: string;
  preferredCategory: Category | null;
  mathScore: number;
  scienceScore: number;
  englishScore: number;
  aptitudeScore: number;
}

function parseOptionalThreshold(
  value: unknown,
  label: string,
  max = 180,
): { ok: true; value: number | null } | { ok: false; message: string } {
  if (value === null || value === undefined || value === "") {
    return { ok: true, value: null };
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > max) {
    return { ok: false, message: `${label} must be a valid number between 0 and ${max}.` };
  }
  return { ok: true, value: num };
}

function parseBoundedNumber(
  value: unknown,
  label: string,
  min: number,
  max: number,
  precision = 2,
): { ok: true; value: number } | { ok: false; message: string } {
  if (value === null || value === undefined || value === "") {
    return { ok: false, message: `${label} is required.` };
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    return { ok: false, message: `${label} must be a number between ${min} and ${max}.` };
  }
  return { ok: true, value: Number(num.toFixed(precision)) };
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
    const saseCheck = parseOptionalThreshold(rawReqs.minSaseScore, "Minimum Overall SASE score", 180);
    if (!saseCheck.ok) return { ok: false, message: saseCheck.message };
    const aptCheck = parseOptionalThreshold(rawReqs.minAptitude, "Minimum Aptitude score", 30);
    if (!aptCheck.ok) return { ok: false, message: aptCheck.message };
    const engCheck = parseOptionalThreshold(rawReqs.minEnglish, "Minimum English score", 80);
    if (!engCheck.ok) return { ok: false, message: engCheck.message };
    const mathCheck = parseOptionalThreshold(rawReqs.minMath, "Minimum Math score", 40);
    if (!mathCheck.ok) return { ok: false, message: mathCheck.message };
    const sciCheck = parseOptionalThreshold(rawReqs.minScience, "Minimum Science score", 30);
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

export function validateCourseInput(
  raw: unknown,
): { ok: true; data: CourseInput } | { ok: false; message: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Request body must be a JSON object." };
  }
  const body = raw as Record<string, unknown>;
  const courseCode = typeof body.courseCode === "string" ? body.courseCode.trim().toUpperCase() : "";
  const courseTitle = typeof body.courseTitle === "string" ? body.courseTitle.trim() : "";
  const semester = body.semester as SemesterType;
  const isMajor = typeof body.isMajor === "boolean" ? body.isMajor : true;

  if (courseCode.length < 2 || courseCode.length > 24) {
    return { ok: false, message: "Course code must be between 2 and 24 characters." };
  }
  if (courseTitle.length < 3 || courseTitle.length > 140) {
    return { ok: false, message: "Course title must be between 3 and 140 characters." };
  }

  const unitsNum = Number(body.units);
  if (!Number.isInteger(unitsNum) || unitsNum < 1 || unitsNum > 12) {
    return { ok: false, message: "Units must be a whole number between 1 and 12." };
  }

  const yearNum = Number(body.yearLevel);
  if (!Number.isInteger(yearNum) || yearNum < 1 || yearNum > 5) {
    return { ok: false, message: "Year level must be between 1 and 5." };
  }

  if (!VALID_SEMESTERS.has(semester)) {
    return { ok: false, message: "Select a valid semester." };
  }

  return {
    ok: true,
    data: {
      courseCode,
      courseTitle,
      units: unitsNum,
      yearLevel: yearNum,
      semester,
      isMajor,
    },
  };
}

export function validateScoreRuleInput(
  raw: unknown,
): { ok: true; data: ScoreRuleInput } | { ok: false; message: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Request body must be a JSON object." };
  }
  const body = raw as Record<string, unknown>;

  const minMath = parseBoundedNumber(body.minMath, "Minimum Math", 0, 40);
  if (!minMath.ok) return minMath;
  const minScience = parseBoundedNumber(body.minScience, "Minimum Science", 0, 30);
  if (!minScience.ok) return minScience;
  const minEnglish = parseBoundedNumber(body.minEnglish, "Minimum English", 0, 80);
  if (!minEnglish.ok) return minEnglish;
  const minAptitude = parseBoundedNumber(body.minAptitude, "Minimum Aptitude", 0, 30);
  if (!minAptitude.ok) return minAptitude;
  const minTotalScore = parseBoundedNumber(body.minTotalScore, "Minimum Total Score", 0, 180);
  if (!minTotalScore.ok) return minTotalScore;

  const weightMath = parseBoundedNumber(body.weightMath, "Math weight", 0, 1);
  if (!weightMath.ok) return weightMath;
  const weightScience = parseBoundedNumber(body.weightScience, "Science weight", 0, 1);
  if (!weightScience.ok) return weightScience;
  const weightEnglish = parseBoundedNumber(body.weightEnglish, "English weight", 0, 1);
  if (!weightEnglish.ok) return weightEnglish;
  const weightAptitude = parseBoundedNumber(body.weightAptitude, "Aptitude weight", 0, 1);
  if (!weightAptitude.ok) return weightAptitude;

  const sumCents = Math.round(
    (weightMath.value + weightScience.value + weightEnglish.value + weightAptitude.value) * 100,
  );
  if (sumCents !== 100) {
    return {
      ok: false,
      message: `Subject weights must sum to 1.00 (currently ${(sumCents / 100).toFixed(2)}).`,
    };
  }

  return {
    ok: true,
    data: {
      minMath: minMath.value,
      minScience: minScience.value,
      minEnglish: minEnglish.value,
      minAptitude: minAptitude.value,
      minTotalScore: minTotalScore.value,
      weightMath: weightMath.value,
      weightScience: weightScience.value,
      weightEnglish: weightEnglish.value,
      weightAptitude: weightAptitude.value,
    },
  };
}

export function validateAssessmentInput(
  raw: unknown,
): { ok: true; data: AssessmentInput } | { ok: false; message: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Request body must be a JSON object." };
  }
  const body = raw as Record<string, unknown>;
  const rawName = typeof body.studentName === "string" ? body.studentName.trim() : "";
  if (rawName.length > 100) {
    return { ok: false, message: "Student name must be 100 characters or fewer." };
  }
  const studentName = rawName || "Applicant";

  let preferredCategory: Category | null = null;
  if (
    body.preferredCategory !== undefined &&
    body.preferredCategory !== null &&
    body.preferredCategory !== "" &&
    body.preferredCategory !== "All"
  ) {
    const candidate = body.preferredCategory as Category;
    if (!VALID_CATEGORIES.has(candidate)) {
      return { ok: false, message: "Select a valid academic category." };
    }
    preferredCategory = candidate;
  }

  const mathScore = parseBoundedNumber(body.mathScore, "Math score", 0, 40);
  if (!mathScore.ok) return mathScore;
  const scienceScore = parseBoundedNumber(body.scienceScore, "Science score", 0, 30);
  if (!scienceScore.ok) return scienceScore;
  const englishScore = parseBoundedNumber(body.englishScore, "English score", 0, 80);
  if (!englishScore.ok) return englishScore;
  const aptitudeScore = parseBoundedNumber(body.aptitudeScore, "Aptitude score", 0, 30);
  if (!aptitudeScore.ok) return aptitudeScore;

  return {
    ok: true,
    data: {
      studentName,
      preferredCategory,
      mathScore: mathScore.value,
      scienceScore: scienceScore.value,
      englishScore: englishScore.value,
      aptitudeScore: aptitudeScore.value,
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

  if (!Number.isFinite(minimumNoticeScore) || minimumNoticeScore < 0 || minimumNoticeScore > 180) {
    return { ok: false, message: "Reference score must be a number between 0 and 180." };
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

function hydrateProgramsFromStore(
  programs: ProgramRecord[],
  courses: CourseRecord[],
  scoreRules: ProgramScoreRule[],
): ProgramRecord[] {
  const coursesByProgram = new Map<string, CourseRecord[]>();
  for (const course of courses) {
    const list = coursesByProgram.get(course.programId) ?? [];
    list.push(course);
    coursesByProgram.set(course.programId, list);
  }
  for (const list of coursesByProgram.values()) {
    list.sort((a, b) => a.yearLevel - b.yearLevel || a.semester.localeCompare(b.semester) || a.courseCode.localeCompare(b.courseCode));
  }

  const rulesByProgram = new Map<string, ProgramScoreRule>();
  for (const rule of scoreRules) {
    rulesByProgram.set(rule.programId, rule);
  }

  return programs.map((program) => ({
    ...program,
    courses: coursesByProgram.get(program.id) ?? [],
    scoreRule: rulesByProgram.get(program.id) ?? null,
  }));
}

// Parity mirror of PostgreSQL stored procedure public.sp_evaluate_student_scores
function evaluateProgramsByRuleEngine(
  assessment: StudentAssessmentRecord,
  programs: ProgramRecord[],
  courses: CourseRecord[],
  rules: ProgramScoreRule[],
): StudentRecommendationRecord[] {
  const now = new Date().toISOString();
  const rulesByProgram = new Map(rules.map((r) => [r.programId, r]));
  const courseCountByProgram = new Map<string, number>();
  for (const course of courses) {
    courseCountByProgram.set(course.programId, (courseCountByProgram.get(course.programId) ?? 0) + 1);
  }

  const mathPct = Number(((assessment.mathScore / 40) * 100).toFixed(2));
  const sciencePct = Number(((assessment.scienceScore / 30) * 100).toFixed(2));
  const englishPct = Number(((assessment.englishScore / 80) * 100).toFixed(2));
  const aptitudePct = Number(((assessment.aptitudeScore / 30) * 100).toFixed(2));

  const recommendations: StudentRecommendationRecord[] = [];
  for (const program of programs) {
    if (program.status === "archived") continue;
    const rule = rulesByProgram.get(program.id) ?? program.scoreRule;
    if (!rule) continue;

    const weightedScore = Number(
      (
        mathPct * rule.weightMath +
        sciencePct * rule.weightScience +
        englishPct * rule.weightEnglish +
        aptitudePct * rule.weightAptitude
      ).toFixed(2),
    );

    let passedSubjects = 0;
    if (assessment.mathScore >= rule.minMath) passedSubjects += 1;
    if (assessment.scienceScore >= rule.minScience) passedSubjects += 1;
    if (assessment.englishScore >= rule.minEnglish) passedSubjects += 1;
    if (assessment.aptitudeScore >= rule.minAptitude) passedSubjects += 1;

    const courseCount = courseCountByProgram.get(program.id) ?? program.courses?.length ?? 0;
    let fitStatus: FitStatus;
    let ruleRemarks: string;

    if (passedSubjects === 4 && assessment.totalScore >= rule.minTotalScore) {
      if (
        (program.category === "Engineering" || program.category === "Technology") &&
        mathPct >= 85 &&
        sciencePct >= 80
      ) {
        fitStatus = "Highly Recommended";
        ruleRemarks = `Strong STEM readiness (Math: ${assessment.mathScore}/40, Science: ${assessment.scienceScore}/30) across ${courseCount} cataloged courses.`;
      } else if (
        program.category === "Education" &&
        englishPct >= 80 &&
        aptitudePct >= 80
      ) {
        fitStatus = "Highly Recommended";
        ruleRemarks = `Strong communication and teaching aptitude (English: ${assessment.englishScore}/80, Aptitude: ${assessment.aptitudeScore}/30).`;
      } else if (
        program.category === "Business" &&
        mathPct >= 80 &&
        englishPct >= 80
      ) {
        fitStatus = "Highly Recommended";
        ruleRemarks = `Strong quantitative and verbal readiness (Math: ${assessment.mathScore}/40, English: ${assessment.englishScore}/80).`;
      } else if (
        assessment.preferredCategory !== null &&
        program.category === assessment.preferredCategory
      ) {
        fitStatus = "Highly Recommended";
        ruleRemarks = `Matches your preferred ${program.category} track and meets all subject cutoffs.`;
      } else {
        fitStatus = "Qualified";
        ruleRemarks = "Meets all minimum Math, Science, English, Aptitude, and total SASE cutoffs.";
      }
    } else if (
      passedSubjects === 3 &&
      assessment.totalScore >= Math.max(0, rule.minTotalScore - 8)
    ) {
      fitStatus = "Conditional";
      ruleRemarks = "Passed 3 of 4 subject cutoffs; eligible for department interview or bridging.";
    } else {
      fitStatus = "Not Qualified";
      ruleRemarks = `Passed ${passedSubjects}/4 subject cutoffs (Total: ${assessment.totalScore}/180 vs. Required: ${rule.minTotalScore}/180).`;
    }

    recommendations.push({
      id: crypto.randomUUID(),
      assessmentId: assessment.id,
      programId: program.id,
      weightedScore,
      fitStatus,
      ruleRemarks,
      evaluatedAt: now,
    });
  }

  return recommendations.sort((a, b) => b.weightedScore - a.weightedScore);
}

export async function getAllPrograms(): Promise<ProgramRecord[]> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.listPrograms(true);
  }
  const store = await readStore();
  return hydrateProgramsFromStore(store.programs, store.courses, store.scoreRules);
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
  const hydrated = hydrateProgramsFromStore(
    store.programs.filter((program) => program.status !== "archived"),
    store.courses,
    store.scoreRules,
  );
  return {
    programs: hydrated,
    saseConfig: store.saseConfig,
  };
}

export async function createProgramRecord(input: ProgramInput): Promise<ProgramRecord> {
  const now = new Date().toISOString();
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
    updatedAt: now,
  };

  if (isSupabaseConfigured()) {
    return supabaseRepository.createProgram(record);
  }

  return mutateStore((store) => {
    const defaultRule = createDefaultScoreRule(record.id, now);
    store.programs.unshift(record);
    store.scoreRules.push(defaultRule);
    return { ...record, courses: [], scoreRule: defaultRule };
  });
}

export async function updateProgramRecord(
  id: string,
  input: ProgramInput,
): Promise<ProgramRecord | null> {
  const now = new Date().toISOString();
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
    updatedAt: now,
  };

  if (isSupabaseConfigured()) {
    return supabaseRepository.updateProgram(updated);
  }

  return mutateStore((store) => {
    const idx = store.programs.findIndex((item) => item.id === id);
    if (idx === -1) return null;
    const prevStatus = store.programs[idx].status;
    store.programs[idx] = updated;
    if (prevStatus !== updated.status) {
      const nextId = (store.auditLogs[0]?.id ?? store.auditLogs.length) + 1;
      store.auditLogs.unshift({
        id: nextId,
        programId: id,
        actionType: "STATUS_CHANGE",
        oldStatus: prevStatus,
        newStatus: updated.status,
        changedAt: now,
      });
    }
    return hydrateProgramsFromStore([updated], store.courses, store.scoreRules)[0];
  });
}

export async function deleteProgramRecord(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.deleteProgram(id);
  }

  return mutateStore((store) => {
    const before = store.programs.length;
    store.programs = store.programs.filter((item) => item.id !== id);
    if (store.programs.length === before) return false;
    store.courses = store.courses.filter((item) => item.programId !== id);
    store.scoreRules = store.scoreRules.filter((item) => item.programId !== id);
    store.recommendations = store.recommendations.filter((item) => item.programId !== id);
    return true;
  });
}

export async function listProgramCourses(programId: string): Promise<CourseRecord[]> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.listCoursesOptional(programId);
  }
  const store = await readStore();
  return store.courses
    .filter((item) => item.programId === programId)
    .sort((a, b) => a.yearLevel - b.yearLevel || a.semester.localeCompare(b.semester) || a.courseCode.localeCompare(b.courseCode));
}

export async function createCourseRecord(
  programId: string,
  input: CourseInput,
): Promise<CourseRecord> {
  const record: CourseRecord = {
    id: `crs-${crypto.randomUUID().slice(0, 8)}`,
    programId,
    courseCode: input.courseCode,
    courseTitle: input.courseTitle,
    units: input.units,
    yearLevel: input.yearLevel,
    semester: input.semester,
    isMajor: input.isMajor,
  };

  if (isSupabaseConfigured()) {
    return supabaseRepository.createCourse(record);
  }

  return mutateStore((store) => {
    const exists = store.programs.some((p) => p.id === programId);
    if (!exists) {
      throw new Error("Program not found.");
    }
    const duplicate = store.courses.some(
      (c) =>
        c.programId === programId &&
        c.courseCode.toLowerCase() === record.courseCode.toLowerCase(),
    );
    if (duplicate) {
      throw new Error("A course with that code already exists in this program.");
    }
    store.courses.push(record);
    return record;
  });
}

export async function updateCourseRecord(
  programId: string,
  courseId: string,
  input: CourseInput,
): Promise<CourseRecord | null> {
  const updated: CourseRecord = {
    id: courseId,
    programId,
    courseCode: input.courseCode,
    courseTitle: input.courseTitle,
    units: input.units,
    yearLevel: input.yearLevel,
    semester: input.semester,
    isMajor: input.isMajor,
  };

  if (isSupabaseConfigured()) {
    return supabaseRepository.updateCourse(updated);
  }

  return mutateStore((store) => {
    const idx = store.courses.findIndex(
      (c) => c.id === courseId && c.programId === programId,
    );
    if (idx === -1) return null;
    const duplicate = store.courses.some(
      (c) =>
        c.id !== courseId &&
        c.programId === programId &&
        c.courseCode.toLowerCase() === updated.courseCode.toLowerCase(),
    );
    if (duplicate) {
      throw new Error("A course with that code already exists in this program.");
    }
    store.courses[idx] = updated;
    return updated;
  });
}

export async function deleteCourseRecord(
  programId: string,
  courseId: string,
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.deleteCourse(programId, courseId);
  }

  return mutateStore((store) => {
    const before = store.courses.length;
    store.courses = store.courses.filter(
      (c) => !(c.id === courseId && c.programId === programId),
    );
    return store.courses.length !== before;
  });
}

export async function upsertProgramScoreRule(
  programId: string,
  input: ScoreRuleInput,
): Promise<ProgramScoreRule> {
  const rule: ProgramScoreRule = {
    programId,
    ...input,
    updatedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    return supabaseRepository.upsertScoreRule(rule);
  }

  return mutateStore((store) => {
    const exists = store.programs.some((p) => p.id === programId);
    if (!exists) {
      throw new Error("Program not found.");
    }
    const idx = store.scoreRules.findIndex((r) => r.programId === programId);
    if (idx === -1) {
      store.scoreRules.push(rule);
    } else {
      store.scoreRules[idx] = rule;
    }
    return rule;
  });
}

export async function submitStudentAssessment(input: AssessmentInput): Promise<{
  persisted: boolean;
  assessment: StudentAssessmentRecord;
  recommendations: StudentRecommendationRecord[];
}> {
  if (isSupabaseConfigured()) {
    const dbResult = await supabaseRepository.createAssessmentAndEvaluate(input);
    if (dbResult && !dbResult.usedLegacyDbTrigger) {
      return {
        persisted: dbResult.persisted,
        assessment: dbResult.assessment,
        recommendations: dbResult.recommendations,
      };
    }
    // Graceful fallback if user hasn't executed the updated 180-item schema.sql yet in Supabase
    const programs = await supabaseRepository.listPrograms(false);
    const now = new Date().toISOString();
    const assessment: StudentAssessmentRecord = dbResult?.assessment ?? {
      id: crypto.randomUUID(),
      studentName: input.studentName,
      preferredCategory: input.preferredCategory,
      mathScore: input.mathScore,
      scienceScore: input.scienceScore,
      englishScore: input.englishScore,
      aptitudeScore: input.aptitudeScore,
      totalScore: Number(
        (input.mathScore + input.scienceScore + input.englishScore + input.aptitudeScore).toFixed(2),
      ),
      createdAt: now,
    };
    const rules = programs
      .map((p) => p.scoreRule ?? createDefaultScoreRule(p.id, now))
      .filter(Boolean);
    const courses = programs.flatMap((p) => p.courses ?? []);
    const recommendations = evaluateProgramsByRuleEngine(assessment, programs, courses, rules);
    return { persisted: Boolean(dbResult?.persisted), assessment, recommendations };
  }

  return mutateStore((store) => {
    const now = new Date().toISOString();
    const assessment: StudentAssessmentRecord = {
      id: crypto.randomUUID(),
      studentName: input.studentName,
      preferredCategory: input.preferredCategory,
      mathScore: input.mathScore,
      scienceScore: input.scienceScore,
      englishScore: input.englishScore,
      aptitudeScore: input.aptitudeScore,
      totalScore: Number(
        (input.mathScore + input.scienceScore + input.englishScore + input.aptitudeScore).toFixed(2),
      ),
      createdAt: now,
    };
    const recommendations = evaluateProgramsByRuleEngine(
      assessment,
      store.programs,
      store.courses,
      store.scoreRules,
    );
    store.assessments.unshift(assessment);
    store.assessments = store.assessments.slice(0, 100);
    store.recommendations = [
      ...recommendations,
      ...store.recommendations,
    ].slice(0, 5000);
    return { persisted: true, assessment, recommendations };
  });
}

export async function listProgramAuditLogs(): Promise<ProgramAuditLogRecord[]> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.listAuditLogs(50);
  }
  const store = await readStore();
  return store.auditLogs.slice(0, 50);
}

export async function listRecentAssessments(): Promise<StudentAssessmentRecord[]> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.listAssessments(25);
  }
  const store = await readStore();
  return store.assessments.slice(0, 25);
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
