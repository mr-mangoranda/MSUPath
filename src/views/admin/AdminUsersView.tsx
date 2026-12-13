import { Lock, Pencil, Plus, Search, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import { useState } from "react";
import { useAdminUsersController } from "../../controllers/useAdminUsersController";
import { ADMIN_ROLE_LABELS } from "../../models/catalogModel";
import type { AdminAccount } from "../../models/types";
import { AdminLayout } from "../components/AdminLayout";
import { AdminUserFormModal } from "../components/AdminUserFormModal";
import { ConfirmModal } from "../components/ConfirmModal";

export function AdminUsersView() {
  const {
    filteredAccounts,
    currentAdminEmail,
    isSuperAdmin,
    query,
    setQuery,
    isLoading,
    isSaving,
    error,
    createAccount,
    updateAccount,
    deleteAccount,
  } = useAdminUsersController();

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AdminAccount | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<AdminAccount | null>(null);
  const [actionError, setActionError] = useState("");

  const openCreateModal = () => {
    setActionError("");
    setEditingAccount(null);
    setFormModalOpen(true);
  };

  const openEditModal = (account: AdminAccount) => {
    setActionError("");
    setEditingAccount(account);
    setFormModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingAccount) return;
    setActionError("");
    const result = await deleteAccount(deletingAccount.id);
    if (result.ok) {
      setDeletingAccount(null);
    } else if (result.error) {
      setActionError(result.error);
    }
  };

  const hasQuery = Boolean(query.trim());

  return (
    <AdminLayout
      breadcrumb="Admin Portal / Team"
      title="Administrators"
      actions={
        isSuperAdmin ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#d5a62e]/30 bg-gradient-to-r from-[#087a56] to-[#043927] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_18px_rgba(4,57,39,0.16)] transition-all hover:from-[#043927] hover:to-[#6b0f24] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Administrator
          </button>
        ) : undefined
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

      {!isSuperAdmin && (
        <div className="editorial-surface mb-5 flex items-start gap-3 rounded-lg px-4 py-3.5 text-xs text-[#2f3b35]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#6b0f24]" aria-hidden="true" />
          <p>
            You are signed in as a <strong className="font-semibold text-[#043927]">Catalog Admin</strong>.
            You can view the administrator roster, while creating, editing, or removing accounts
            requires a Super Admin account.
          </p>
        </div>
      )}

      {/* Search & Count Bar */}
      <div className="editorial-surface rounded-lg p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#5d6a64]"
              aria-hidden="true"
            />
            <label htmlFor="admin-users-search" className="sr-only">
              Search administrators
            </label>
            <input
              id="admin-users-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search administrators by name, email, or role..."
              className="min-h-10 w-full rounded-md border border-[#dfd8cb] bg-white py-2 pr-3.5 pl-10 text-xs text-[#17201c] focus:border-[#087a56] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-4 text-xs text-[#5d6a64]">
            <p className="tabular-nums">
              Showing{" "}
              <strong className="font-semibold text-[#043927]">{filteredAccounts.length}</strong>{" "}
              {filteredAccounts.length === 1 ? "administrator" : "administrators"}
            </p>
            {hasQuery && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="font-semibold text-[#6b0f24] underline underline-offset-4 hover:text-[#043927]"
              >
                Clear search
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Administrator Roster Table */}
      <div className="editorial-surface mt-5 overflow-hidden rounded-lg">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-12 rounded bg-[#f4efe6]" />
            ))}
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="font-editorial text-lg font-bold text-[#043927]">
              {hasQuery ? "No administrators match your search" : "No administrator accounts found"}
            </h2>
            <p className="mt-1 text-xs text-[#5d6a64]">
              {hasQuery
                ? "Try a different name, email address, or role filter."
                : "Create an administrator account to grant portal access."}
            </p>
            <div className="mt-5">
              {hasQuery ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="min-h-10 rounded-md border border-[#dfd8cb] bg-white px-4 py-2 text-xs font-semibold text-[#043927] hover:bg-[#f4efe6]"
                >
                  Clear Search
                </button>
              ) : (
                isSuperAdmin && (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="min-h-10 rounded-md bg-gradient-to-r from-[#087a56] to-[#043927] px-4 py-2 text-xs font-semibold text-white hover:from-[#043927] hover:to-[#6b0f24]"
                  >
                    Add Administrator
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#dfd8cb] bg-[#f4efe6]/70 text-[11px] font-semibold tracking-wide text-[#5d6a64] uppercase">
                  <th className="px-6 py-3.5">Full Name</th>
                  <th className="px-4 py-3.5">Email</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5 text-right">Created</th>
                  {isSuperAdmin && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dfd8cb]">
                {filteredAccounts.map((account) => {
                  const isSelf =
                    account.email.toLowerCase() === currentAdminEmail.toLowerCase();
                  const isRoleSuper = account.role === "super_admin";

                  return (
                    <tr key={account.id} className="transition-colors hover:bg-[#fbf9f5]">
                      <td className="px-6 py-3.5 font-semibold text-[#043927] whitespace-nowrap">
                        <span>{account.fullName}</span>
                        {isSelf && (
                          <span className="ml-2 font-normal text-[#5d6a64]">(You)</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[#2f3b35] whitespace-nowrap">
                        {account.email}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            isRoleSuper ? "text-[#043927]" : "text-[#2f3b35]"
                          }`}
                        >
                          {isRoleSuper ? (
                            <ShieldCheck
                              className="h-3.5 w-3.5 shrink-0 text-[#087a56]"
                              aria-hidden="true"
                            />
                          ) : (
                            <UserCheck
                              className="h-3.5 w-3.5 shrink-0 text-[#5d6a64]"
                              aria-hidden="true"
                            />
                          )}
                          {ADMIN_ROLE_LABELS[account.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-[11px] text-[#5d6a64] tabular-nums whitespace-nowrap">
                        {new Date(account.createdAt).toLocaleDateString()}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-6 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(account)}
                              aria-label={`Edit ${account.fullName}`}
                              className="inline-flex min-h-8 items-center gap-1 rounded border border-[#dfd8cb] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#043927] transition-colors hover:border-[#087a56] hover:bg-[#e9f0eb]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              title={
                                isSelf
                                  ? "You cannot delete your active session account"
                                  : `Delete ${account.fullName}`
                              }
                              onClick={() => {
                                setActionError("");
                                setDeletingAccount(account);
                              }}
                              aria-label={`Delete ${account.fullName}`}
                              className="inline-flex min-h-8 items-center gap-1 rounded border border-[#800020]/25 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#800020] transition-colors hover:bg-[#f8ecef] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AdminUserFormModal
        open={formModalOpen}
        account={editingAccount}
        isSaving={isSaving}
        onClose={() => setFormModalOpen(false)}
        onSubmit={(values) =>
          editingAccount ? updateAccount(editingAccount.id, values) : createAccount(values)
        }
      />

      <ConfirmModal
        open={Boolean(deletingAccount)}
        title="Remove Administrator"
        message={
          deletingAccount
            ? `Revoke portal access for "${deletingAccount.fullName}" (${deletingAccount.email})? They will no longer be able to sign in.`
            : ""
        }
        confirmLabel="Remove Administrator"
        isBusy={isSaving}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeletingAccount(null)}
      />
    </AdminLayout>
  );
}
