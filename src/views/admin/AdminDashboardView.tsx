import { ArrowRight, BookOpen, History, Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useProgramsController } from "../../controllers/useProgramsController";
import { PROGRAM_STATUS_LABELS } from "../../models/catalogModel";
import type { ProgramStatus } from "../../models/types";
import { AdminLayout } from "../components/AdminLayout";
import { StatusText } from "../components/StatusText";

function formatAuditStatus(status: string | null): string {
  if (!status) return "Unknown";
  if (status in PROGRAM_STATUS_LABELS) {
    return PROGRAM_STATUS_LABELS[status as ProgramStatus];
  }
  return status;
}

export function AdminDashboardView() {
  const { programs, auditLogs, recentAssessments, metrics, isLoading, error, reload } =
    useProgramsController();
  const navigate = useNavigate();

  const programNameById = new Map(programs.map((p) => [p.id, p.name]));

  const summaryCards = [
    {
      label: "Total Programs",
      value: metrics.total,
      note: `${metrics.verified} verified · ${metrics.pending} pending`,
    },
    {
      label: "Cataloged Courses",
      value: metrics.totalCourses,
      note: "Curriculum subjects across programs",
    },
    {
      label: "Student Assessments",
      value: metrics.totalAssessments,
      note: "Recent guidance evaluations logged",
    },
    {
      label: "Archived",
      value: metrics.archived,
      note: "Hidden from student view",
    },
  ];

  return (
    <AdminLayout
      breadcrumb="Admin Portal / Overview"
      title="Catalog Dashboard"
      actions={
        <Link
          to="/admin/programs"
          className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#d5a62e]/30 bg-gradient-to-r from-[#087a56] to-[#043927] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_18px_rgba(4,57,39,0.16)] transition-all hover:from-[#043927] hover:to-[#6b0f24] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Manage Programs
        </Link>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center justify-between gap-4 rounded-md border border-[#800020]/25 bg-[#f8ecef] px-4 py-3 text-xs font-medium text-[#800020]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void reload()}
            className="underline underline-offset-4 whitespace-nowrap"
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary Strip */}
      <section aria-label="Catalog summary metrics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {summaryCards.map((card, index) => (
          <div
            key={card.label}
            className="editorial-surface relative overflow-hidden rounded-lg p-5 transition-transform duration-200 hover:-translate-y-0.5"
          >
            <div
              aria-hidden="true"
              className={`absolute top-0 right-0 left-0 h-[2px] ${
                index === 0
                  ? "bg-gradient-to-r from-[#087a56] to-[#d5a62e]"
                  : index === 1
                    ? "bg-gradient-to-r from-[#d5a62e] to-[#087a56]"
                    : index === 2
                      ? "bg-gradient-to-r from-[#6b0f24] to-[#d5a62e]"
                      : "bg-[#dfd8cb]"
              }`}
            />
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[#5d6a64] uppercase">
              {card.label}
            </p>
            {isLoading ? (
              <div className="mt-3 h-8 w-12 rounded bg-[#e9f0eb]" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-[#043927] tabular-nums">
                {card.value}
              </p>
            )}
            <p className="mt-2 text-[11px] text-[#5d6a64]">{card.note}</p>
          </div>
        ))}
      </section>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Programs Table */}
        <section className="editorial-surface overflow-hidden rounded-lg lg:col-span-8">
          <div className="flex items-center justify-between gap-4 border-b border-[#dfd8cb] px-6 py-4">
            <div>
              <h2 className="font-editorial text-lg font-bold text-[#043927]">Catalog Entries</h2>
              <p className="mt-0.5 text-xs text-[#5d6a64]">
                Review verification status and recent updates across degree listings.
              </p>
            </div>
            <Link
              to="/admin/programs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6b0f24] hover:text-[#043927] whitespace-nowrap"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-3 p-6">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="h-10 rounded bg-[#f4efe6]" />
              ))}
            </div>
          ) : programs.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <BookOpen className="mx-auto h-7 w-7 text-[#5d6a64]" aria-hidden="true" />
              <h3 className="font-editorial mt-3 text-base font-bold text-[#043927]">
                No programs listed yet
              </h3>
              <p className="mt-1 text-xs text-[#5d6a64]">
                Add your first academic program to populate the catalog.
              </p>
              <button
                type="button"
                onClick={() => navigate("/admin/programs")}
                className="mt-4 min-h-10 rounded-md bg-gradient-to-r from-[#087a56] to-[#043927] px-4 py-2 text-xs font-semibold text-white hover:from-[#043927] hover:to-[#6b0f24]"
              >
                Add First Program
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#dfd8cb] bg-[#f4efe6]/70 text-[11px] font-semibold tracking-wide text-[#5d6a64] uppercase">
                    <th className="px-6 py-3">Program</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dfd8cb]">
                  {programs.slice(0, 6).map((program) => (
                    <tr key={program.id} className="transition-colors hover:bg-[#fbf9f5]">
                      <td className="px-6 py-3 font-semibold text-[#043927]">{program.name}</td>
                      <td className="px-4 py-3 text-[#5d6a64] whitespace-nowrap">
                        {program.category}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={program.status} />
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-[11px] text-[#5d6a64] tabular-nums whitespace-nowrap">
                        {new Date(program.updatedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Category Distribution */}
        <section className="editorial-surface overflow-hidden rounded-lg lg:col-span-4">
          <div className="border-b border-[#dfd8cb] px-6 py-4">
            <h2 className="font-editorial text-lg font-bold text-[#043927]">Programs by Path</h2>
            <p className="mt-0.5 text-xs text-[#5d6a64]">Distribution across academic areas.</p>
          </div>
          <ul className="divide-y divide-[#dfd8cb] px-6">
            {metrics.byCategory.map((item) => (
              <li
                key={item.name}
                className="flex items-center justify-between py-3.5 text-xs"
              >
                <span className="font-medium text-[#17201c]">{item.name}</span>
                <span className="font-mono font-semibold text-[#6b0f24] tabular-nums">
                  {item.count}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Program Status Audit Log & Recent Student Assessments */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="editorial-surface overflow-hidden rounded-lg lg:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-[#dfd8cb] px-6 py-4">
            <div>
              <h2 className="font-editorial text-lg font-bold text-[#043927]">Status Audit Log</h2>
              <p className="mt-0.5 text-xs text-[#5d6a64]">
                Automatic history of program verification status changes.
              </p>
            </div>
            <History className="h-4 w-4 text-[#6b0f24]" aria-hidden="true" />
          </div>

          {auditLogs.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-[#5d6a64]">
              No program status changes recorded yet. Updating a program&apos;s status logs an
              audit entry automatically.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#dfd8cb] bg-[#f4efe6]/70 text-[11px] font-semibold tracking-wide text-[#5d6a64] uppercase">
                    <th className="px-6 py-3">Program</th>
                    <th className="px-4 py-3">Transition</th>
                    <th className="px-6 py-3 text-right">Changed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dfd8cb]">
                  {auditLogs.slice(0, 8).map((log) => (
                    <tr key={log.id} className="transition-colors hover:bg-[#fbf9f5]">
                      <td className="px-6 py-3 font-semibold text-[#043927]">
                        {programNameById.get(log.programId) ?? log.programId}
                      </td>
                      <td className="px-4 py-3 text-[#2f3b35] whitespace-nowrap">
                        <span>{formatAuditStatus(log.oldStatus)}</span>
                        <span className="mx-1.5 text-[#d5a62e]" aria-hidden="true">
                          →
                        </span>
                        <span className="font-semibold text-[#043927]">
                          {formatAuditStatus(log.newStatus)}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-[11px] text-[#5d6a64] tabular-nums whitespace-nowrap">
                        {new Date(log.changedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="editorial-surface overflow-hidden rounded-lg lg:col-span-5">
          <div className="border-b border-[#dfd8cb] px-6 py-4">
            <h2 className="font-editorial text-lg font-bold text-[#043927]">Recent Assessments</h2>
            <p className="mt-0.5 text-xs text-[#5d6a64]">
              Latest score evaluations submitted through SASE Guidance.
            </p>
          </div>
          {recentAssessments.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-[#5d6a64]">
              No student assessments evaluated yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#dfd8cb] px-6">
              {recentAssessments.slice(0, 6).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#043927]">{item.studentName}</p>
                    <p className="mt-0.5 text-[11px] text-[#5d6a64]">
                      {item.preferredCategory ?? "All categories"} ·{" "}
                      {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[#087a56] tabular-nums">
                    {item.totalScore} / 180
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
