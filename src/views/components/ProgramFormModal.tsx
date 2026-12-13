import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  CATEGORIES,
  DEFAULT_SCORE_RULE_VALUES,
  DEGREE_TYPES,
  EMPTY_SCORE_REQUIREMENTS,
  SASE_SUBTEST_MAX,
  SEMESTER_OPTIONS,
  formatWeightSum,
  normalizeScoreRequirements,
  parseCareersDraft,
  validateCourseForm,
  validateProgramForm,
  validateScoreRuleForm,
} from "../../models/catalogModel";
import type {
  Category,
  CourseFormValues,
  CourseRecord,
  DegreeType,
  ProgramFormValues,
  ProgramRecord,
  ProgramStatus,
  ScoreRequirements,
  ScoreRuleFormValues,
  SemesterType,
} from "../../models/types";
import { FormField } from "./FormField";
import { ModalDialog } from "./ModalDialog";

interface ProgramFormModalProps {
  open: boolean;
  program: ProgramRecord | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: ProgramFormValues) => Promise<{ ok: boolean; error?: string }>;
  onSaveScoreRule?: (
    programId: string,
    values: ScoreRuleFormValues,
  ) => Promise<{ ok: boolean; error?: string }>;
  onAddCourse?: (
    programId: string,
    values: CourseFormValues,
  ) => Promise<{ ok: boolean; error?: string }>;
  onEditCourse?: (
    programId: string,
    courseId: string,
    values: CourseFormValues,
  ) => Promise<{ ok: boolean; error?: string }>;
  onRemoveCourse?: (
    programId: string,
    courseId: string,
  ) => Promise<{ ok: boolean; error?: string }>;
}

type ModalTab = "details" | "rules" | "courses";

interface ThresholdDrafts {
  minSaseScore: string;
  minAptitude: string;
  minEnglish: string;
  minMath: string;
  minScience: string;
}

const DEFAULT_VALUES: ProgramFormValues = {
  name: "",
  category: "Technology",
  degree: "Bachelor of Science",
  description: "",
  status: "pending_verification",
  scoreRequirements: { ...EMPTY_SCORE_REQUIREMENTS },
  possibleCareers: [],
};

const EMPTY_DRAFTS: ThresholdDrafts = {
  minSaseScore: "",
  minAptitude: "",
  minEnglish: "",
  minMath: "",
  minScience: "",
};

const DEFAULT_COURSE_DRAFT: CourseFormValues = {
  courseCode: "",
  courseTitle: "",
  units: 3,
  yearLevel: 1,
  semester: "1st Semester",
  isMajor: true,
};

function draftsFromRequirements(req?: ScoreRequirements | null): ThresholdDrafts {
  const norm = normalizeScoreRequirements(req);
  return {
    minSaseScore: norm.minSaseScore !== null ? String(norm.minSaseScore) : "",
    minAptitude: norm.minAptitude !== null ? String(norm.minAptitude) : "",
    minEnglish: norm.minEnglish !== null ? String(norm.minEnglish) : "",
    minMath: norm.minMath !== null ? String(norm.minMath) : "",
    minScience: norm.minScience !== null ? String(norm.minScience) : "",
  };
}

function parseThresholdDraft(
  raw: string,
  label: string,
  max: number,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) {
    return { ok: false, error: `${label} must be a number between 0 and ${max}.` };
  }
  return { ok: true, value: parsed };
}

export function ProgramFormModal({
  open,
  program,
  isSaving,
  onClose,
  onSubmit,
  onSaveScoreRule,
  onAddCourse,
  onEditCourse,
  onRemoveCourse,
}: ProgramFormModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>("details");
  const [values, setValues] = useState<ProgramFormValues>(DEFAULT_VALUES);
  const [thresholds, setThresholds] = useState<ThresholdDrafts>(EMPTY_DRAFTS);
  const [careersDraft, setCareersDraft] = useState("");
  const [error, setError] = useState("");

  // Weighted Score Rule state
  const [ruleValues, setRuleValues] = useState<ScoreRuleFormValues>(DEFAULT_SCORE_RULE_VALUES);
  const [ruleFeedback, setRuleFeedback] = useState("");

  // Course management state
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [courseDraft, setCourseDraft] = useState<CourseFormValues>(DEFAULT_COURSE_DRAFT);
  const [courseFeedback, setCourseFeedback] = useState("");

  useEffect(() => {
    if (!open) return;
    setActiveTab("details");
    setError("");
    setRuleFeedback("");
    setCourseFeedback("");
    setEditingCourseId(null);
    setCourseDraft(DEFAULT_COURSE_DRAFT);

    if (program) {
      const normalizedReqs = normalizeScoreRequirements(program.scoreRequirements);
      const careers = program.possibleCareers ?? [];
      setValues({
        name: program.name,
        category: program.category,
        degree: program.degree,
        description: program.description,
        status: program.status,
        scoreRequirements: normalizedReqs,
        possibleCareers: careers,
      });
      setThresholds(draftsFromRequirements(normalizedReqs));
      setCareersDraft(careers.join(", "));

      if (program.scoreRule) {
        setRuleValues({
          minMath: program.scoreRule.minMath,
          minScience: program.scoreRule.minScience,
          minEnglish: program.scoreRule.minEnglish,
          minAptitude: program.scoreRule.minAptitude,
          minTotalScore: program.scoreRule.minTotalScore,
          weightMath: program.scoreRule.weightMath,
          weightScience: program.scoreRule.weightScience,
          weightEnglish: program.scoreRule.weightEnglish,
          weightAptitude: program.scoreRule.weightAptitude,
        });
      } else {
        setRuleValues(DEFAULT_SCORE_RULE_VALUES);
      }
    } else {
      setValues({
        ...DEFAULT_VALUES,
        scoreRequirements: { ...EMPTY_SCORE_REQUIREMENTS },
        possibleCareers: [],
      });
      setThresholds(EMPTY_DRAFTS);
      setCareersDraft("");
      setRuleValues(DEFAULT_SCORE_RULE_VALUES);
    }
  }, [open, program?.id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const saseCheck = parseThresholdDraft(
      thresholds.minSaseScore,
      "Minimum Overall SASE",
      SASE_SUBTEST_MAX.total,
    );
    if (!saseCheck.ok) {
      setError(saseCheck.error);
      return;
    }
    const aptCheck = parseThresholdDraft(
      thresholds.minAptitude,
      "Minimum Aptitude",
      SASE_SUBTEST_MAX.aptitude,
    );
    if (!aptCheck.ok) {
      setError(aptCheck.error);
      return;
    }
    const engCheck = parseThresholdDraft(
      thresholds.minEnglish,
      "Minimum English",
      SASE_SUBTEST_MAX.english,
    );
    if (!engCheck.ok) {
      setError(engCheck.error);
      return;
    }
    const mathCheck = parseThresholdDraft(
      thresholds.minMath,
      "Minimum Math",
      SASE_SUBTEST_MAX.math,
    );
    if (!mathCheck.ok) {
      setError(mathCheck.error);
      return;
    }
    const sciCheck = parseThresholdDraft(
      thresholds.minScience,
      "Minimum Science",
      SASE_SUBTEST_MAX.science,
    );
    if (!sciCheck.ok) {
      setError(sciCheck.error);
      return;
    }

    const nextValues: ProgramFormValues = {
      ...values,
      scoreRequirements: {
        minSaseScore: saseCheck.value,
        minAptitude: aptCheck.value,
        minEnglish: engCheck.value,
        minMath: mathCheck.value,
        minScience: sciCheck.value,
      },
      possibleCareers: parseCareersDraft(careersDraft),
    };

    const validation = validateProgramForm(nextValues);
    if (validation) {
      setError(validation);
      return;
    }
    setError("");
    const result = await onSubmit(nextValues);
    if (result.ok) {
      onClose();
    } else if (result.error) {
      setError(result.error);
    }
  };

  const handleSaveScoreRule = async (event: FormEvent) => {
    event.preventDefault();
    if (!program || !onSaveScoreRule) return;
    setError("");
    setRuleFeedback("");

    const validation = validateScoreRuleForm(ruleValues);
    if (validation) {
      setError(validation);
      return;
    }

    const result = await onSaveScoreRule(program.id, ruleValues);
    if (result.ok) {
      setRuleFeedback("Weighted score rules saved.");
    } else if (result.error) {
      setError(result.error);
    }
  };

  const handleSaveCourse = async (event: FormEvent) => {
    event.preventDefault();
    if (!program) return;
    setError("");
    setCourseFeedback("");

    const validation = validateCourseForm(courseDraft);
    if (validation) {
      setError(validation);
      return;
    }

    if (editingCourseId && onEditCourse) {
      const result = await onEditCourse(program.id, editingCourseId, courseDraft);
      if (result.ok) {
        setEditingCourseId(null);
        setCourseDraft(DEFAULT_COURSE_DRAFT);
        setCourseFeedback("Course updated.");
      } else if (result.error) {
        setError(result.error);
      }
    } else if (onAddCourse) {
      const result = await onAddCourse(program.id, courseDraft);
      if (result.ok) {
        setCourseDraft(DEFAULT_COURSE_DRAFT);
        setCourseFeedback("Course added to curriculum.");
      } else if (result.error) {
        setError(result.error);
      }
    }
  };

  const startEditCourse = (course: CourseRecord) => {
    setError("");
    setCourseFeedback("");
    setEditingCourseId(course.id);
    setCourseDraft({
      courseCode: course.courseCode,
      courseTitle: course.courseTitle,
      units: course.units,
      yearLevel: course.yearLevel,
      semester: course.semester,
      isMajor: course.isMajor,
    });
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!program || !onRemoveCourse) return;
    setError("");
    setCourseFeedback("");
    const result = await onRemoveCourse(program.id, courseId);
    if (result.ok) {
      if (editingCourseId === courseId) {
        setEditingCourseId(null);
        setCourseDraft(DEFAULT_COURSE_DRAFT);
      }
      setCourseFeedback("Course removed.");
    } else if (result.error) {
      setError(result.error);
    }
  };

  const weightSumLabel = formatWeightSum(ruleValues);
  const weightsValid = Math.round(Number(weightSumLabel) * 100) === 100;
  const programCourses = program?.courses ?? [];

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      subtitle={program ? "Update catalog entry" : "New catalog entry"}
      title={program ? "Edit Academic Program" : "Add Academic Program"}
    >
      {program && (
        <div
          role="tablist"
          aria-label="Program configuration sections"
          className="mb-5 grid grid-cols-3 gap-1 rounded-lg border border-[#dfd8cb] bg-[#f4efe6] p-1"
        >
          {(
            [
              ["details", "Details & Cutoffs"],
              ["rules", "Score Rules"],
              ["courses", `Courses (${programCourses.length})`],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={activeTab === tabKey}
              onClick={() => {
                setError("");
                setRuleFeedback("");
                setCourseFeedback("");
                setActiveTab(tabKey);
              }}
              className={`min-h-9 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === tabKey
                  ? "bg-white text-[#043927] shadow-xs"
                  : "text-[#5d6a64] hover:text-[#043927]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {activeTab === "details" && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <FormField id="program-name" label="Program title">
            <input
              id="program-name"
              type="text"
              value={values.name}
              onChange={(e) => setValues((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Bachelor of Science in Computer Science"
              className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
              required
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="program-category" label="Academic category">
              <select
                id="program-category"
                value={values.category}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, category: e.target.value as Category }))
                }
                className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
              >
                {CATEGORIES.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="program-degree" label="Degree type">
              <select
                id="program-degree"
                value={values.degree}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, degree: e.target.value as DegreeType }))
                }
                className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
              >
                {DEGREE_TYPES.map((degree) => (
                  <option key={degree} value={degree}>
                    {degree}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField id="program-status" label="Catalog verification status">
            <select
              id="program-status"
              value={values.status}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, status: e.target.value as ProgramStatus }))
              }
              className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
            >
              <option value="verified">Verified — visible on student explorer</option>
              <option value="pending_verification">
                Pending verification — visible as sample on student explorer
              </option>
              <option value="archived">Archived — hidden from student explorer</option>
            </select>
          </FormField>

          <FormField
            id="program-description"
            label="Program summary"
            helperText="Describe what students explore in this academic path (10–500 characters)."
          >
            <textarea
              id="program-description"
              rows={3}
              value={values.description}
              onChange={(e) => setValues((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Summarize core focus areas and career directions..."
              className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
              required
            />
          </FormField>

          <FormField
            id="program-careers"
            label="Possible careers"
            helperText="Separate career roles with commas or new lines (up to 12)."
          >
            <textarea
              id="program-careers"
              rows={2}
              value={careersDraft}
              onChange={(e) => setCareersDraft(e.target.value)}
              placeholder="e.g. Structural Engineer, Construction Project Engineer, Water Resources Engineer"
              className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
            />
          </FormField>

          <div className="border-t border-[#dfd8cb] pt-4">
            <p className="text-xs font-semibold text-[#043927]">SASE Score Requirements (Optional)</p>
            <p className="mt-0.5 text-[11px] text-[#5d6a64]">
              Set minimum required scores (e.g. SASE 100, Math 15, Science 20). Leave blank if not
              required.
            </p>

            <div className="mt-3 flex flex-col gap-3">
              <FormField id="program-min-sase" label="Minimum Overall SASE (0–180)">
                <input
                  id="program-min-sase"
                  type="number"
                  min="0"
                  max={SASE_SUBTEST_MAX.total}
                  step="any"
                  inputMode="decimal"
                  value={thresholds.minSaseScore}
                  onChange={(e) =>
                    setThresholds((prev) => ({ ...prev, minSaseScore: e.target.value }))
                  }
                  placeholder="No minimum (e.g. 100)"
                  className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField id="program-min-aptitude" label="Min. Aptitude (0–30)">
                  <input
                    id="program-min-aptitude"
                    type="number"
                    min="0"
                    max={SASE_SUBTEST_MAX.aptitude}
                    step="any"
                    inputMode="decimal"
                    value={thresholds.minAptitude}
                    onChange={(e) =>
                      setThresholds((prev) => ({ ...prev, minAptitude: e.target.value }))
                    }
                    placeholder="Optional"
                    className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                  />
                </FormField>
                <FormField id="program-min-english" label="Min. English (0–80)">
                  <input
                    id="program-min-english"
                    type="number"
                    min="0"
                    max={SASE_SUBTEST_MAX.english}
                    step="any"
                    inputMode="decimal"
                    value={thresholds.minEnglish}
                    onChange={(e) =>
                      setThresholds((prev) => ({ ...prev, minEnglish: e.target.value }))
                    }
                    placeholder="Optional"
                    className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                  />
                </FormField>
                <FormField id="program-min-math" label="Min. Math (0–40)">
                  <input
                    id="program-min-math"
                    type="number"
                    min="0"
                    max={SASE_SUBTEST_MAX.math}
                    step="any"
                    inputMode="decimal"
                    value={thresholds.minMath}
                    onChange={(e) =>
                      setThresholds((prev) => ({ ...prev, minMath: e.target.value }))
                    }
                    placeholder="e.g. 15"
                    className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                  />
                </FormField>
                <FormField id="program-min-science" label="Min. Science (0–30)">
                  <input
                    id="program-min-science"
                    type="number"
                    min="0"
                    max={SASE_SUBTEST_MAX.science}
                    step="any"
                    inputMode="decimal"
                    value={thresholds.minScience}
                    onChange={(e) =>
                      setThresholds((prev) => ({ ...prev, minScience: e.target.value }))
                    }
                    placeholder="e.g. 20"
                    className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                  />
                </FormField>
              </div>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-md border border-[#800020]/25 bg-[#f8ecef] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
            >
              {error}
            </p>
          )}

          <div className="mt-2 flex items-center justify-end gap-3 border-t border-[#dfd8cb] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-md border border-[#dfd8cb] bg-white px-4 py-2 text-xs font-semibold text-[#17201c] transition-colors hover:bg-[#f4efe6] whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-10 rounded-md border border-[#d5a62e]/30 bg-gradient-to-r from-[#087a56] to-[#043927] px-5 py-2 text-xs font-semibold text-white transition-all hover:from-[#043927] hover:to-[#6b0f24] disabled:opacity-60 whitespace-nowrap"
            >
              {isSaving ? "Saving..." : program ? "Save Changes" : "Create Program"}
            </button>
          </div>
        </form>
      )}

      {activeTab === "rules" && program && (
        <form onSubmit={(e) => void handleSaveScoreRule(e)} className="flex flex-col gap-4" noValidate>
          <p className="text-xs leading-relaxed text-[#5d6a64]">
            Configure SASE item cutoffs (out of 180 total) and percentage-normalized weights used by
            the recommendation engine. Weights must total exactly{" "}
            <span className="font-mono font-semibold text-[#043927]">1.00</span>.
          </p>

          <FormField id="rule-min-total" label="Minimum Total SASE Score (0–180)">
            <input
              id="rule-min-total"
              type="number"
              min="0"
              max={SASE_SUBTEST_MAX.total}
              step="1"
              value={ruleValues.minTotalScore}
              onChange={(e) =>
                setRuleValues((prev) => ({ ...prev, minTotalScore: Number(e.target.value) || 0 }))
              }
              className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField id="rule-min-math" label="Min. Math (0–40)">
              <input
                id="rule-min-math"
                type="number"
                min="0"
                max={SASE_SUBTEST_MAX.math}
                step="any"
                value={ruleValues.minMath}
                onChange={(e) =>
                  setRuleValues((prev) => ({ ...prev, minMath: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
              />
            </FormField>
            <FormField id="rule-min-science" label="Min. Science (0–30)">
              <input
                id="rule-min-science"
                type="number"
                min="0"
                max={SASE_SUBTEST_MAX.science}
                step="any"
                value={ruleValues.minScience}
                onChange={(e) =>
                  setRuleValues((prev) => ({ ...prev, minScience: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
              />
            </FormField>
            <FormField id="rule-min-english" label="Min. English (0–80)">
              <input
                id="rule-min-english"
                type="number"
                min="0"
                max={SASE_SUBTEST_MAX.english}
                step="any"
                value={ruleValues.minEnglish}
                onChange={(e) =>
                  setRuleValues((prev) => ({ ...prev, minEnglish: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
              />
            </FormField>
            <FormField id="rule-min-aptitude" label="Min. Aptitude (0–30)">
              <input
                id="rule-min-aptitude"
                type="number"
                min="0"
                max={SASE_SUBTEST_MAX.aptitude}
                step="any"
                value={ruleValues.minAptitude}
                onChange={(e) =>
                  setRuleValues((prev) => ({ ...prev, minAptitude: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
              />
            </FormField>
          </div>

          <div className="border-t border-[#dfd8cb] pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#043927]">Subject Weights</p>
              <span
                className={`font-mono text-xs font-semibold tabular-nums ${
                  weightsValid ? "text-[#087a56]" : "text-[#800020]"
                }`}
              >
                Sum: {weightSumLabel} / 1.00 {weightsValid ? "· Valid" : "· Must equal 1.00"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <FormField id="rule-w-math" label="Math weight">
                <input
                  id="rule-w-math"
                  type="number"
                  min="0"
                  max="1"
                  step="0.05"
                  value={ruleValues.weightMath}
                  onChange={(e) =>
                    setRuleValues((prev) => ({
                      ...prev,
                      weightMath: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
              <FormField id="rule-w-science" label="Science weight">
                <input
                  id="rule-w-science"
                  type="number"
                  min="0"
                  max="1"
                  step="0.05"
                  value={ruleValues.weightScience}
                  onChange={(e) =>
                    setRuleValues((prev) => ({
                      ...prev,
                      weightScience: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
              <FormField id="rule-w-english" label="English weight">
                <input
                  id="rule-w-english"
                  type="number"
                  min="0"
                  max="1"
                  step="0.05"
                  value={ruleValues.weightEnglish}
                  onChange={(e) =>
                    setRuleValues((prev) => ({
                      ...prev,
                      weightEnglish: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
              <FormField id="rule-w-aptitude" label="Aptitude weight">
                <input
                  id="rule-w-aptitude"
                  type="number"
                  min="0"
                  max="1"
                  step="0.05"
                  value={ruleValues.weightAptitude}
                  onChange={(e) =>
                    setRuleValues((prev) => ({
                      ...prev,
                      weightAptitude: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-md border border-[#800020]/25 bg-[#f8ecef] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
            >
              {error}
            </p>
          )}
          {ruleFeedback && (
            <p
              role="status"
              className="rounded-md border border-[#087a56]/30 bg-[#e9f0eb] px-3.5 py-2.5 text-xs font-medium text-[#043927]"
            >
              {ruleFeedback}
            </p>
          )}

          <div className="mt-2 flex items-center justify-end gap-3 border-t border-[#dfd8cb] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-md border border-[#dfd8cb] bg-white px-4 py-2 text-xs font-semibold text-[#17201c] transition-colors hover:bg-[#f4efe6] whitespace-nowrap"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isSaving || !weightsValid}
              className="min-h-10 rounded-md border border-[#d5a62e]/30 bg-gradient-to-r from-[#087a56] to-[#043927] px-5 py-2 text-xs font-semibold text-white transition-all hover:from-[#043927] hover:to-[#6b0f24] disabled:opacity-60 whitespace-nowrap"
            >
              {isSaving ? "Saving..." : "Save Score Rules"}
            </button>
          </div>
        </form>
      )}

      {activeTab === "courses" && program && (
        <div className="flex flex-col gap-4">
          {programCourses.length > 0 ? (
            <div className="max-h-52 overflow-y-auto rounded-md border border-[#dfd8cb] divide-y divide-[#dfd8cb]">
              {programCourses.map((course) => (
                <div
                  key={course.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#043927]">
                      {course.courseCode} — {course.courseTitle}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5d6a64] tabular-nums">
                      Year {course.yearLevel} · {course.semester} · {course.units} units ·{" "}
                      {course.isMajor ? "Major" : "Core"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditCourse(course)}
                      aria-label={`Edit ${course.courseCode}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#dfd8cb] text-[#043927] hover:bg-[#f4efe6]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCourse(course.id)}
                      aria-label={`Remove ${course.courseCode}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#e3c6ce] text-[#800020] hover:bg-[#f4e9ed]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-md border border-dashed border-[#dfd8cb] px-4 py-5 text-center text-xs text-[#5d6a64]">
              No curriculum courses cataloged for this program yet.
            </p>
          )}

          <form
            onSubmit={(e) => void handleSaveCourse(e)}
            className="flex flex-col gap-3 border-t border-[#dfd8cb] pt-4"
            noValidate
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#043927]">
                {editingCourseId ? "Edit Course Entry" : "Add Curriculum Course"}
              </p>
              {editingCourseId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCourseId(null);
                    setCourseDraft(DEFAULT_COURSE_DRAFT);
                  }}
                  className="text-[11px] font-semibold text-[#087a56] underline underline-offset-4"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField id="course-code" label="Course code">
                <input
                  id="course-code"
                  type="text"
                  value={courseDraft.courseCode}
                  onChange={(e) =>
                    setCourseDraft((prev) => ({ ...prev, courseCode: e.target.value }))
                  }
                  placeholder="e.g. CSC 101"
                  className="w-full rounded-md border border-[#dfd8cb] bg-white px-3 py-2 text-xs text-[#17201c] focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
              <div className="sm:col-span-2">
                <FormField id="course-title" label="Course title">
                  <input
                    id="course-title"
                    type="text"
                    value={courseDraft.courseTitle}
                    onChange={(e) =>
                      setCourseDraft((prev) => ({ ...prev, courseTitle: e.target.value }))
                    }
                    placeholder="e.g. Introduction to Computing"
                    className="w-full rounded-md border border-[#dfd8cb] bg-white px-3 py-2 text-xs text-[#17201c] focus:border-[#087a56] focus:outline-none"
                  />
                </FormField>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <FormField id="course-year" label="Year level">
                <select
                  id="course-year"
                  value={courseDraft.yearLevel}
                  onChange={(e) =>
                    setCourseDraft((prev) => ({ ...prev, yearLevel: Number(e.target.value) }))
                  }
                  className="w-full rounded-md border border-[#dfd8cb] bg-white px-3 py-2 text-xs text-[#17201c] focus:border-[#087a56] focus:outline-none"
                >
                  {[1, 2, 3, 4, 5].map((yr) => (
                    <option key={yr} value={yr}>
                      Year {yr}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="course-semester" label="Semester">
                <select
                  id="course-semester"
                  value={courseDraft.semester}
                  onChange={(e) =>
                    setCourseDraft((prev) => ({
                      ...prev,
                      semester: e.target.value as SemesterType,
                    }))
                  }
                  className="w-full rounded-md border border-[#dfd8cb] bg-white px-3 py-2 text-xs text-[#17201c] focus:border-[#087a56] focus:outline-none"
                >
                  {SEMESTER_OPTIONS.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="course-units" label="Units">
                <input
                  id="course-units"
                  type="number"
                  min="1"
                  max="12"
                  step="1"
                  value={courseDraft.units}
                  onChange={(e) =>
                    setCourseDraft((prev) => ({ ...prev, units: Number(e.target.value) || 1 }))
                  }
                  className="w-full rounded-md border border-[#dfd8cb] bg-white px-3 py-2 font-mono text-xs text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#17201c]">
              <input
                type="checkbox"
                checked={courseDraft.isMajor}
                onChange={(e) =>
                  setCourseDraft((prev) => ({ ...prev, isMajor: e.target.checked }))
                }
                className="h-4 w-4 rounded border-[#dfd8cb] accent-[#087a56]"
              />
              Major / specialization subject
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-md border border-[#800020]/25 bg-[#f8ecef] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
              >
                {error}
              </p>
            )}
            {courseFeedback && (
              <p
                role="status"
                className="rounded-md border border-[#087a56]/30 bg-[#e9f0eb] px-3.5 py-2.5 text-xs font-medium text-[#043927]"
              >
                {courseFeedback}
              </p>
            )}

            <div className="mt-1 flex items-center justify-end gap-3 border-t border-[#dfd8cb] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 rounded-md border border-[#dfd8cb] bg-white px-4 py-2 text-xs font-semibold text-[#17201c] transition-colors hover:bg-[#f4efe6] whitespace-nowrap"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[#d5a62e]/30 bg-gradient-to-r from-[#087a56] to-[#043927] px-4 py-2 text-xs font-semibold text-white transition-all hover:from-[#043927] hover:to-[#6b0f24] disabled:opacity-60 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {isSaving
                  ? "Saving..."
                  : editingCourseId
                    ? "Update Course"
                    : "Add Course"}
              </button>
            </div>
          </form>
        </div>
      )}
    </ModalDialog>
  );
}
