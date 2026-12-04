import { useEffect, useState, type FormEvent } from "react";
import {
  CATEGORIES,
  DEGREE_TYPES,
  EMPTY_SCORE_REQUIREMENTS,
  normalizeScoreRequirements,
  parseCareersDraft,
  validateProgramForm,
} from "../../models/catalogModel";
import type {
  Category,
  DegreeType,
  ProgramFormValues,
  ProgramRecord,
  ProgramStatus,
  ScoreRequirements,
} from "../../models/types";
import { FormField } from "./FormField";
import { ModalDialog } from "./ModalDialog";

interface ProgramFormModalProps {
  open: boolean;
  program: ProgramRecord | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: ProgramFormValues) => Promise<{ ok: boolean; error?: string }>;
}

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

function parseThresholdDraft(raw: string, label: string): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000) {
    return { ok: false, error: `${label} must be a number between 0 and 1000.` };
  }
  return { ok: true, value: parsed };
}

export function ProgramFormModal({
  open,
  program,
  isSaving,
  onClose,
  onSubmit,
}: ProgramFormModalProps) {
  const [values, setValues] = useState<ProgramFormValues>(DEFAULT_VALUES);
  const [thresholds, setThresholds] = useState<ThresholdDrafts>(EMPTY_DRAFTS);
  const [careersDraft, setCareersDraft] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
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
    } else {
      setValues({
        ...DEFAULT_VALUES,
        scoreRequirements: { ...EMPTY_SCORE_REQUIREMENTS },
        possibleCareers: [],
      });
      setThresholds(EMPTY_DRAFTS);
      setCareersDraft("");
    }
  }, [open, program]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const saseCheck = parseThresholdDraft(thresholds.minSaseScore, "Minimum Overall SASE");
    if (!saseCheck.ok) {
      setError(saseCheck.error);
      return;
    }
    const aptCheck = parseThresholdDraft(thresholds.minAptitude, "Minimum Aptitude");
    if (!aptCheck.ok) {
      setError(aptCheck.error);
      return;
    }
    const engCheck = parseThresholdDraft(thresholds.minEnglish, "Minimum English");
    if (!engCheck.ok) {
      setError(engCheck.error);
      return;
    }
    const mathCheck = parseThresholdDraft(thresholds.minMath, "Minimum Math");
    if (!mathCheck.ok) {
      setError(mathCheck.error);
      return;
    }
    const sciCheck = parseThresholdDraft(thresholds.minScience, "Minimum Science");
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

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      subtitle={program ? "Update catalog entry" : "New catalog entry"}
      title={program ? "Edit Academic Program" : "Add Academic Program"}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <FormField id="program-name" label="Program title">
          <input
            id="program-name"
            type="text"
            value={values.name}
            onChange={(e) => setValues((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="e.g. Bachelor of Science in Computer Science"
            className="w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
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
              className="w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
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
              className="w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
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
            className="w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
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
            className="w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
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
            className="w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
          />
        </FormField>

        <div className="border-t border-[#d8e4da] pt-4">
          <p className="text-xs font-semibold text-[#064e3b]">SASE Score Requirements (Optional)</p>
          <p className="mt-0.5 text-[11px] text-[#62716a]">
            Set minimum required scores (e.g. SASE 100, Math 15, Science 20). Leave blank if not
            required.
          </p>

          <div className="mt-3 flex flex-col gap-3">
            <FormField id="program-min-sase" label="Minimum Overall SASE">
              <input
                id="program-min-sase"
                type="number"
                min="0"
                max="1000"
                step="any"
                inputMode="decimal"
                value={thresholds.minSaseScore}
                onChange={(e) =>
                  setThresholds((prev) => ({ ...prev, minSaseScore: e.target.value }))
                }
                placeholder="No minimum (e.g. 100)"
                className="w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2 font-mono text-sm text-[#17251f] tabular-nums focus:border-[#087a56] focus:outline-none"
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField id="program-min-aptitude" label="Min. Aptitude">
                <input
                  id="program-min-aptitude"
                  type="number"
                  min="0"
                  max="1000"
                  step="any"
                  inputMode="decimal"
                  value={thresholds.minAptitude}
                  onChange={(e) =>
                    setThresholds((prev) => ({ ...prev, minAptitude: e.target.value }))
                  }
                  placeholder="Optional"
                  className="w-full rounded-md border border-[#d8e4da] bg-white px-3 py-2 font-mono text-sm text-[#17251f] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
              <FormField id="program-min-english" label="Min. English">
                <input
                  id="program-min-english"
                  type="number"
                  min="0"
                  max="1000"
                  step="any"
                  inputMode="decimal"
                  value={thresholds.minEnglish}
                  onChange={(e) =>
                    setThresholds((prev) => ({ ...prev, minEnglish: e.target.value }))
                  }
                  placeholder="Optional"
                  className="w-full rounded-md border border-[#d8e4da] bg-white px-3 py-2 font-mono text-sm text-[#17251f] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
              <FormField id="program-min-math" label="Min. Math">
                <input
                  id="program-min-math"
                  type="number"
                  min="0"
                  max="1000"
                  step="any"
                  inputMode="decimal"
                  value={thresholds.minMath}
                  onChange={(e) =>
                    setThresholds((prev) => ({ ...prev, minMath: e.target.value }))
                  }
                  placeholder="e.g. 15"
                  className="w-full rounded-md border border-[#d8e4da] bg-white px-3 py-2 font-mono text-sm text-[#17251f] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
              <FormField id="program-min-science" label="Min. Science">
                <input
                  id="program-min-science"
                  type="number"
                  min="0"
                  max="1000"
                  step="any"
                  inputMode="decimal"
                  value={thresholds.minScience}
                  onChange={(e) =>
                    setThresholds((prev) => ({ ...prev, minScience: e.target.value }))
                  }
                  placeholder="e.g. 20"
                  className="w-full rounded-md border border-[#d8e4da] bg-white px-3 py-2 font-mono text-sm text-[#17251f] tabular-nums focus:border-[#087a56] focus:outline-none"
                />
              </FormField>
            </div>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-[#e3c6ce] bg-[#f4e9ed] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
          >
            {error}
          </p>
        )}

        <div className="mt-2 flex items-center justify-end gap-3 border-t border-[#d8e4da] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-md border border-[#d8e4da] px-4 py-2 text-xs font-semibold text-[#17251f] transition-colors hover:bg-[#f2f6f2] whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-10 rounded-md bg-[#087a56] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#064e3b] disabled:opacity-60 whitespace-nowrap"
          >
            {isSaving ? "Saving..." : program ? "Save Changes" : "Create Program"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

