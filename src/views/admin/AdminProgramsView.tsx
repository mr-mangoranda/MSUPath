import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { useProgramsController } from "../../controllers/useProgramsController";
import {
  CATEGORIES,
  PROGRAM_STATUS_LABELS,
  formatScoreRequirementsSummary,
} from "../../models/catalogModel";
import type { Category, ProgramRecord, ProgramStatus } from "../../models/types";
import { AdminLayout } from "../components/AdminLayout";
import { ConfirmModal } from "../components/ConfirmModal";
import { ProgramFormModal } from "../components/ProgramFormModal";
import { StatusText } from "../components/StatusText";

export function AdminProgramsView() {
  const {
    programs,
    filteredPrograms,
    isLoading,
    isSaving,
    error,
    query,
    setQuery,
    categoryFilter,
    setCategoryFilter,
    statusFilter,
    setStatusFilter,
    clearFilters,
    createProgram,
    updateProgram,
    deleteProgram,
    addCourse,
    editCourse,
    removeCourse,
    saveScoreRule,
  } = useProgramsController();

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);
  const [deletingProgram, setDeletingProgram] = useState<ProgramRecord | null>(null);
  const [actionError, setActionError] = useState("");

  const editingProgram = editingProgramId
    ? programs.find((p) => p.id === editingProgramId) ?? null
    : null;

  const openCreateModal = () => {
    setEditingProgramId(null);
    setFormModalOpen(true);
  };

  const openEditModal = (program: ProgramRecord) => {
    setEditingProgramId(program.id);
    setFormModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingProgram) return;
    setActionError("");
    const result = await deleteProgram(deletingProgram.id);
    if (result.ok) {
      setDeletingProgram(null);
    } else if (result.error) {
      setActionError(result.error);
    }
  };

  const hasActiveFilters = Boolean(query) || categoryFilter !== "All" || statusFilter !== "All";

  return (
    <AdminLayout
      breadcrumb="Admin Portal / Catalog"
      title="Academic Programs"
      actions={
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#d5a62e]/30 bg-gradient-to-r from-[#087a56] to-[#043927] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_18px_rgba(4,57,39,0.16)] transition-all hover:from-[#043927] hover:to-[#6b0f24] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Program
        </button>
      }
    >
      {(error || actionError) && (
        <div
          role="alert"
          className="mb-5 rounded-md border border-[#800020]/25 bg-[#f8ecef] px-4 py-3 text-xs font-medium text-[#800020]"
        >
          {actionError || error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="editorial-surface rounded-lg p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_200px_210px]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#5d6a64]"
              aria-hidden="true"
            />
            <label htmlFor="admin-program-search" className="sr-only">
              Search programs
            </label>
            <input
              id="admin-program-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search programs by title or summary..."
              className="min-h-10 w-full rounded-md border border-[#dfd8cb] bg-white py-2 pr-3.5 pl-10 text-xs text-[#17201c] focus:border-[#087a56] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="admin-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as "All" | Category)}
              className="min-h-10 w-full rounded-md border border-[#dfd8cb] bg-white px-3 py-2 text-xs text-[#17201c] focus:border-[#087a56] focus:outline-none"
            >
              <option value="All">All categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.name} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-status-filter" className="sr-only">
              Filter by verification status
            </label>
            <select
              id="admin-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "All" | ProgramStatus)}
              className="min-h-10 w-full rounded-md border border-[#dfd8cb] bg-white px-3 py-2 text-xs text-[#17201c] focus:border-[#087a56] focus:outline-none"
            >
              <option value="All">All statuses</option>
              {(Object.keys(PROGRAM_STATUS_LABELS) as ProgramStatus[]).map((statusKey) => (
                <option key={statusKey} value={statusKey}>
                  {PROGRAM_STATUS_LABELS[statusKey]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-[#dfd8cb] pt-3 text-xs text-[#5d6a64]">
          <p className="tabular-nums">
            Showing <strong className="font-semibold text-[#043927]">{filteredPrograms.length}</strong>{" "}
            {filteredPrograms.length === 1 ? "program" : "programs"}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold text-[#6b0f24] underline underline-offset-4 hover:text-[#043927]"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Program Table */}
      <div className="editorial-surface mt-5 overflow-hidden rounded-lg">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="h-12 rounded bg-[#f4efe6]" />
            ))}
          </div>
        ) : filteredPrograms.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="font-editorial text-lg font-bold text-[#043927]">
              {hasActiveFilters ? "No programs match your filters" : "No programs in catalog"}
            </h2>
            <p className="mt-1 text-xs text-[#5d6a64]">
              {hasActiveFilters
                ? "Adjust your search or filter selections to view matching entries."
                : "Create the first academic program to make it available in the catalog."}
            </p>
            <div className="mt-5">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="min-h-10 rounded-md border border-[#dfd8cb] bg-white px-4 py-2 text-xs font-semibold text-[#043927] hover:bg-[#f4efe6]"
                >
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="min-h-10 rounded-md bg-gradient-to-r from-[#087a56] to-[#043927] px-4 py-2 text-xs font-semibold text-white hover:from-[#043927] hover:to-[#6b0f24]"
                >
                  Add Program
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#dfd8cb] bg-[#f4efe6]/70 text-[11px] font-semibold tracking-wide text-[#5d6a64] uppercase">
                  <th className="px-6 py-3.5">Program</th>
                  <th className="px-4 py-3.5">Academic Path & Courses</th>
                  <th className="px-4 py-3.5">Score Cutoffs</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Updated</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dfd8cb]">
                {filteredPrograms.map((program) => {
                  const courseCount = program.courses?.length ?? 0;
                  const cutoffs = formatScoreRequirementsSummary(program.scoreRequirements);
                  const rule = program.scoreRule;
                  return (
                    <tr key={program.id} className="transition-colors hover:bg-[#fbf9f5]">
                      <td className="max-w-sm px-6 py-3.5">
                        <div>
                          <p className="font-semibold text-[#043927]">{program.name}</p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-[#5d6a64]">
                            {program.description}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[#2f3b35] whitespace-nowrap">
                        <span>{program.category}</span>
                        <span className="mx-1.5 text-[#d5a62e]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#5d6a64]">{program.degree}</span>
                        <span className="mx-1.5 text-[#d5a62e]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-[11px] text-[#043927] tabular-nums">
                          {courseCount} {courseCount === 1 ? "course" : "courses"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums whitespace-nowrap">
                        {cutoffs.length > 0 ? (
                          <span className="text-[#043927]">{cutoffs.join(" · ")}</span>
                        ) : rule ? (
                          <span className="text-[#043927]">
                            SASE {rule.minTotalScore}/180 · M {rule.minMath}/40 · S {rule.minScience}/30
                          </span>
                        ) : (
                          <span className="text-[#5d6a64]">None set</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusText status={program.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-[11px] text-[#5d6a64] tabular-nums whitespace-nowrap">
                        {new Date(program.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(program)}
                            aria-label={`Edit ${program.name}`}
                            className="inline-flex min-h-8 items-center gap-1 rounded border border-[#dfd8cb] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#043927] transition-colors hover:border-[#087a56] hover:bg-[#e9f0eb]"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActionError("");
                              setDeletingProgram(program);
                            }}
                            aria-label={`Delete ${program.name}`}
                            className="inline-flex min-h-8 items-center gap-1 rounded border border-[#800020]/25 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#800020] transition-colors hover:bg-[#f8ecef]"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ProgramFormModal
        open={formModalOpen}
        program={editingProgram}
        isSaving={isSaving}
        onClose={() => setFormModalOpen(false)}
        onSubmit={(values) =>
          editingProgram ? updateProgram(editingProgram.id, values) : createProgram(values)
        }
        onSaveScoreRule={saveScoreRule}
        onAddCourse={addCourse}
        onEditCourse={editCourse}
        onRemoveCourse={removeCourse}
      />

      <ConfirmModal
        open={Boolean(deletingProgram)}
        title="Delete Program"
        message={
          deletingProgram
            ? `Remove "${deletingProgram.name}" from the MSUPath catalog? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Program"
        isBusy={isSaving}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeletingProgram(null)}
      />
    </AdminLayout>
  );
}
