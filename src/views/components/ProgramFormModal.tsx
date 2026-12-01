import { useEffect, useState, type FormEvent } from "react";
import { CATEGORIES, DEGREE_TYPES, validateProgramForm } from "../../models/catalogModel";
import type { Category, DegreeType, ProgramFormValues, ProgramRecord, ProgramStatus } from "../../models/types";
import { FormField } from "./FormField";
import { ModalDialog } from "./ModalDialog";

interface ProgramFormModalProps {
  open: boolean;
  program: ProgramRecord | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: ProgramFormValues) => Promise<{ ok: boolean; error?: string }>;
}

const DEFAULT_VALUES: ProgramFormValues = {
  name: "",
  category: "Technology",
  degree: "Bachelor of Science",
  description: "",
  status: "pending_verification",
};

export function ProgramFormModal({
  open,
  program,
  isSaving,
  onClose,
  onSubmit,
}: ProgramFormModalProps) {
  const [values, setValues] = useState<ProgramFormValues>(DEFAULT_VALUES);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (program) {
      setValues({
        name: program.name,
        category: program.category,
        degree: program.degree,
        description: program.description,
        status: program.status,
      });
    } else {
      setValues(DEFAULT_VALUES);
    }
  }, [open, program]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validateProgramForm(values);
    if (validation) {
      setError(validation);
      return;
    }
    setError("");
    const result = await onSubmit(values);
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

        {error && (
          <p role="alert" className="rounded-md border border-[#e3c6ce] bg-[#f4e9ed] px-3.5 py-2.5 text-xs font-medium text-[#800020]">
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
