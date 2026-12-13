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
      <div className="editorial-surface relative max-w-2xl overflow-hidden rounded-xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="absolute top-0 right-6 left-6 h-[3px] rounded-b bg-gradient-to-r from-[#087a56] via-[#d5a62e] to-[#6b0f24]"
        />
        <div className="border-b border-[#dfd8cb] pb-4">
          <h2 className="font-editorial text-xl font-bold text-[#043927]">
            Student Guidance &amp; Disclaimer Controls
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#5d6a64]">
            Configure how the SASE recommendation tool presents guidance and official verification
            notices to students on the public explorer.
          </p>
        </div>

        {isLoading ? (
          <div className="mt-6 space-y-4">
            <div className="h-10 rounded bg-[#f4efe6]" />
            <div className="h-10 rounded bg-[#f4efe6]" />
            <div className="h-24 rounded bg-[#f4efe6]" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5" noValidate>
            <label className="flex items-start gap-3 rounded-md border border-[#dfd8cb] bg-[#fbf9f5] p-4">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#087a56]"
              />
              <span className="text-xs leading-relaxed">
                <strong className="block font-semibold text-[#043927]">
                  Enable SASE guidance tool on public explorer
                </strong>
                <span className="text-[#5d6a64]">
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
                className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 font-mono text-sm text-[#17201c] tabular-nums focus:border-[#087a56] focus:outline-none"
              />
            </FormField>

            <FormField id="sase-headline" label="How it works headline">
              <input
                id="sase-headline"
                type="text"
                value={guidanceHeadline}
                onChange={(e) => setGuidanceHeadline(e.target.value)}
                className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
              />
            </FormField>

            <FormField id="sase-summary" label="Guidance explanation">
              <textarea
                id="sase-summary"
                rows={3}
                value={guidanceSummary}
                onChange={(e) => setGuidanceSummary(e.target.value)}
                className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
              />
            </FormField>

            <FormField id="sase-disclaimer" label="Student form disclaimer">
              <textarea
                id="sase-disclaimer"
                rows={2}
                value={disclaimer}
                onChange={(e) => setDisclaimer(e.target.value)}
                className="w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
              />
            </FormField>

            {error && (
              <p
                role="alert"
                className="rounded-md border border-[#800020]/25 bg-[#f8ecef] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
              >
                {error}
              </p>
            )}

            {savedMessage && (
              <p
                role="status"
                className="rounded-md border border-[#087a56]/30 bg-[#e9f0eb] px-3.5 py-2.5 text-xs font-medium text-[#043927]"
              >
                {savedMessage}
              </p>
            )}

            <div className="flex items-center justify-between gap-4 border-t border-[#dfd8cb] pt-4">
              <span className="font-mono text-[11px] text-[#5d6a64] tabular-nums">
                {config?.updatedAt
                  ? `Last saved ${new Date(config.updatedAt).toLocaleString()}`
                  : ""}
              </span>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-10 rounded-md border border-[#d5a62e]/30 bg-gradient-to-r from-[#087a56] to-[#043927] px-5 py-2 text-xs font-semibold text-white transition-all hover:from-[#043927] hover:to-[#6b0f24] disabled:opacity-60 whitespace-nowrap"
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
