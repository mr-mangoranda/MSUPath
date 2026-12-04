import { useEffect, useState, type FormEvent } from "react";
import { useSaseController } from "../../controllers/useSaseController";
import { AdminLayout } from "../components/AdminLayout";
import { FormField } from "../components/FormField";

export function AdminSaseView() {
  const { config, isLoading, isSaving, error, savedMessage, saveConfig } = useSaseController();

  const [enabled, setEnabled] = useState(true);
  const [minimumNoticeScore, setMinimumNoticeScore] = useState("0");
  const [guidanceHeadline, setGuidanceHeadline] = useState("");
  const [guidanceSummary, setGuidanceSummary] = useState("");
  const [disclaimer, setDisclaimer] = useState("");

  useEffect(() => {
    if (!config) return;
    setEnabled(config.enabled);
    setMinimumNoticeScore(String(config.minimumNoticeScore));
    setGuidanceHeadline(config.guidanceHeadline);
    setGuidanceSummary(config.guidanceSummary);
    setDisclaimer(config.disclaimer);
  }, [config]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await saveConfig({
      enabled,
      minimumNoticeScore: Number(minimumNoticeScore),
      guidanceHeadline,
      guidanceSummary,
      disclaimer,
    });
  };

  return (
    <AdminLayout
      breadcrumb="Admin Portal / Guidance"
      title="SASE Guidance Settings"
    >
      <div className="max-w-2xl rounded-lg border border-[#d8e4da] bg-white p-6 sm:p-8">
        <div className="border-b border-[#d8e4da] pb-4">
          <h2 className="text-base font-bold text-[#064e3b]">
            Student Guidance & Disclaimer Controls
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#62716a]">
            Configure how the SASE recommendation tool presents guidance and official verification
            notices to students on the public explorer.
          </p>
        </div>

        {isLoading ? (
          <div className="mt-6 space-y-4">
            <div className="h-10 rounded bg-[#f2f6f2]" />
            <div className="h-10 rounded bg-[#f2f6f2]" />
            <div className="h-24 rounded bg-[#f2f6f2]" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5" noValidate>
            <label className="flex items-start gap-3 rounded-md border border-[#d8e4da] bg-[#f8faf7] p-4">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#087a56]"
              />
              <span className="text-xs leading-relaxed">
                <strong className="block font-semibold text-[#064e3b]">
                  Enable SASE guidance tool on public explorer
                </strong>
                <span className="text-[#62716a]">
                  Allow students to generate category-based illustrative shortlists.
                </span>
              </span>
            </label>

            <FormField
              id="sase-min-score"
              label="Reference score threshold (0–180)"
              helperText="Informational baseline out of 180 displayed in guidance documentation (0 when cutoffs are unverified)."
            >
              <input
                id="sase-min-score"
                type="number"
                min="0"
                max="180"
                step="any"
                value={minimumNoticeScore}
                onChange={(e) => setMinimumNoticeScore(e.target.value)}
                className="min-h-11 w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 font-mono text-sm text-[#17251f] tabular-nums focus:border-[#087a56] focus:outline-none"
              />
            </FormField>

            <FormField id="sase-headline" label="How it works headline">
              <input
                id="sase-headline"
                type="text"
                value={guidanceHeadline}
                onChange={(e) => setGuidanceHeadline(e.target.value)}
                className="min-h-11 w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
              />
            </FormField>

            <FormField id="sase-summary" label="Guidance explanation">
              <textarea
                id="sase-summary"
                rows={3}
                value={guidanceSummary}
                onChange={(e) => setGuidanceSummary(e.target.value)}
                className="w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
              />
            </FormField>

            <FormField id="sase-disclaimer" label="Student form disclaimer">
              <textarea
                id="sase-disclaimer"
                rows={2}
                value={disclaimer}
                onChange={(e) => setDisclaimer(e.target.value)}
                className="w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
              />
            </FormField>

            {error && (
              <p
                role="alert"
                className="rounded-md border border-[#e3c6ce] bg-[#f4e9ed] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
              >
                {error}
              </p>
            )}

            {savedMessage && (
              <p
                role="status"
                className="rounded-md border border-[#cfe0d2] bg-[#e8f1ea] px-3.5 py-2.5 text-xs font-medium text-[#064e3b]"
              >
                {savedMessage}
              </p>
            )}

            <div className="flex items-center justify-between gap-4 border-t border-[#d8e4da] pt-4">
              <span className="font-mono text-[11px] text-[#62716a] tabular-nums">
                {config?.updatedAt
                  ? `Last saved ${new Date(config.updatedAt).toLocaleString()}`
                  : ""}
              </span>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-10 rounded-md bg-[#087a56] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#064e3b] disabled:opacity-60 whitespace-nowrap"
              >
                {isSaving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        )}
      </div>
    </AdminLayout>
  );
}
