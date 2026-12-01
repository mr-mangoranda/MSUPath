import { ArrowRight, BookOpen, Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useProgramsController } from "../../controllers/useProgramsController";
import { AdminLayout } from "../components/AdminLayout";
import { StatusText } from "../components/StatusText";

export function AdminDashboardView() {
  const { programs, metrics, isLoading, error, reload } = useProgramsController();
  const navigate = useNavigate();

  const summaryCards = [
    { label: "Total Programs", value: metrics.total, note: "Active and archived entries" },
    { label: "Verified", value: metrics.verified, note: "Confirmed for student catalog" },
    { label: "Pending Review", value: metrics.pending, note: "Awaiting official confirmation" },
    { label: "Archived", value: metrics.archived, note: "Hidden from student view" },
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
    </AdminLayout>
  );
}
