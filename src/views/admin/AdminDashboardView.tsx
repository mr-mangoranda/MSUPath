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
          className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#087a56] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#064e3b] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Manage Programs
        </Link>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center justify-between gap-4 rounded-md border border-[#e3c6ce] bg-[#f4e9ed] px-4 py-3 text-xs font-medium text-[#800020]"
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
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="rounded-lg border border-[#d8e4da] bg-white p-5"
          >
            <p className="text-xs font-medium text-[#62716a]">{card.label}</p>
            {isLoading ? (
              <div className="mt-3 h-8 w-12 rounded bg-[#e8f1ea]" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-[#064e3b] tabular-nums">
                {card.value}
              </p>
            )}
            <p className="mt-2 text-[11px] text-[#62716a]">{card.note}</p>
          </div>
        ))}
      </section>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Programs Table */}
        <section className="rounded-lg border border-[#d8e4da] bg-white lg:col-span-8">
          <div className="flex items-center justify-between gap-4 border-b border-[#d8e4da] px-6 py-4">
            <div>
              <h2 className="text-sm font-bold text-[#064e3b]">Catalog Entries</h2>
              <p className="mt-0.5 text-xs text-[#62716a]">
                Review verification status and recent updates across degree listings.
              </p>
            </div>
            <Link
              to="/admin/programs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#087a56] hover:text-[#064e3b] whitespace-nowrap"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-3 p-6">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="h-10 rounded bg-[#f2f6f2]" />
              ))}
            </div>
          ) : programs.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <BookOpen className="mx-auto h-7 w-7 text-[#62716a]" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-semibold text-[#064e3b]">No programs listed yet</h3>
              <p className="mt-1 text-xs text-[#62716a]">
                Add your first academic program to populate the catalog.
              </p>
              <button
                type="button"
                onClick={() => navigate("/admin/programs")}
                className="mt-4 min-h-10 rounded-md bg-[#087a56] px-4 py-2 text-xs font-semibold text-white hover:bg-[#064e3b]"
              >
                Add First Program
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#d8e4da] bg-[#f8faf7] text-[11px] font-semibold text-[#62716a]">
                    <th className="px-6 py-3">Program</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d8e4da]">
                  {programs.slice(0, 6).map((program) => (
                    <tr key={program.id} className="hover:bg-[#f8faf7]">
                      <td className="px-6 py-3 font-medium text-[#064e3b]">{program.name}</td>
                      <td className="px-4 py-3 text-[#62716a] whitespace-nowrap">
                        {program.category}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={program.status} />
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-[11px] text-[#62716a] tabular-nums whitespace-nowrap">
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
        <section className="rounded-lg border border-[#d8e4da] bg-white lg:col-span-4">
          <div className="border-b border-[#d8e4da] px-6 py-4">
            <h2 className="text-sm font-bold text-[#064e3b]">Programs by Path</h2>
            <p className="mt-0.5 text-xs text-[#62716a]">Distribution across academic areas.</p>
          </div>
          <ul className="divide-y divide-[#d8e4da] px-6">
            {metrics.byCategory.map((item) => (
              <li
                key={item.name}
                className="flex items-center justify-between py-3.5 text-xs"
              >
                <span className="font-medium text-[#17251f]">{item.name}</span>
                <span className="font-mono font-semibold text-[#064e3b] tabular-nums">
                  {item.count}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Program Status Audit Log & Recent Student Assessments */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-[#d8e4da] bg-white lg:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-[#d8e4da] px-6 py-4">
            <div>
              <h2 className="text-sm font-bold text-[#064e3b]">Status Audit Log</h2>
              <p className="mt-0.5 text-xs text-[#62716a]">
                Automatic history of program verification status changes.
              </p>
            </div>
            <History className="h-4 w-4 text-[#62716a]" aria-hidden="true" />
          </div>

          {auditLogs.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-[#62716a]">
              No program status changes recorded yet. Updating a program&apos;s status logs an
              audit entry automatically.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#d8e4da] bg-[#f8faf7] text-[11px] font-semibold text-[#62716a]">
                    <th className="px-6 py-3">Program</th>
                    <th className="px-4 py-3">Transition</th>
                    <th className="px-6 py-3 text-right">Changed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d8e4da]">
                  {auditLogs.slice(0, 8).map((log) => (
                    <tr key={log.id} className="hover:bg-[#f8faf7]">
                      <td className="px-6 py-3 font-medium text-[#064e3b]">
                        {programNameById.get(log.programId) ?? log.programId}
                      </td>
                      <td className="px-4 py-3 text-[#34423b] whitespace-nowrap">
                        <span>{formatAuditStatus(log.oldStatus)}</span>
                        <span className="mx-1.5 text-[#62716a]" aria-hidden="true">
                          →
                        </span>
                        <span className="font-semibold text-[#064e3b]">
                          {formatAuditStatus(log.newStatus)}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-[11px] text-[#62716a] tabular-nums whitespace-nowrap">
                        {new Date(log.changedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-lg border border-[#d8e4da] bg-white lg:col-span-5">
          <div className="border-b border-[#d8e4da] px-6 py-4">
            <h2 className="text-sm font-bold text-[#064e3b]">Recent Assessments</h2>
            <p className="mt-0.5 text-xs text-[#62716a]">
              Latest score evaluations submitted through SASE Guidance.
            </p>
          </div>
          {recentAssessments.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-[#62716a]">
              No student assessments evaluated yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#d8e4da] px-6">
              {recentAssessments.slice(0, 6).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#064e3b]">{item.studentName}</p>
                    <p className="mt-0.5 text-[11px] text-[#62716a]">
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
