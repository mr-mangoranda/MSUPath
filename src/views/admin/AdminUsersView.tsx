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
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#087a56] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#064e3b] whitespace-nowrap shrink-0"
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
          className="mb-5 rounded-md border border-[#e3c6ce] bg-[#f4e9ed] px-4 py-3 text-xs font-medium text-[#800020]"
        >
          {actionError || error}
        </div>
      )}

      {!isSuperAdmin && (
        <div className="mb-5 flex items-start gap-3 rounded-lg border border-[#d8e4da] bg-white px-4 py-3.5 text-xs text-[#34423b]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#087a56]" aria-hidden="true" />
          <p>
            You are signed in as a <strong className="font-semibold text-[#064e3b]">Catalog Admin</strong>.
            You can view the administrator roster, while creating, editing, or removing accounts
            requires a Super Admin account.
          </p>
        </div>
      )}

      {/* Search & Count Bar */}
      <div className="rounded-lg border border-[#d8e4da] bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#62716a]"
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
              className="min-h-10 w-full rounded-md border border-[#d8e4da] bg-white py-2 pr-3.5 pl-10 text-xs text-[#17251f] focus:border-[#087a56] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-4 text-xs text-[#62716a]">
            <p className="tabular-nums">
              Showing{" "}
              <strong className="font-semibold text-[#064e3b]">{filteredAccounts.length}</strong>{" "}
              {filteredAccounts.length === 1 ? "administrator" : "administrators"}
            </p>
            {hasQuery && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="font-semibold text-[#087a56] underline underline-offset-4 hover:text-[#064e3b]"
              >
                Clear search
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Administrator Roster Table */}
      <div className="mt-5 overflow-hidden rounded-lg border border-[#d8e4da] bg-white">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-12 rounded bg-[#f2f6f2]" />
            ))}
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="text-base font-semibold text-[#064e3b]">
              {hasQuery ? "No administrators match your search" : "No administrator accounts found"}
            </h2>
            <p className="mt-1 text-xs text-[#62716a]">
              {hasQuery
                ? "Try a different name, email address, or role filter."
                : "Create an administrator account to grant portal access."}
            </p>
            <div className="mt-5">
              {hasQuery ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="min-h-10 rounded-md border border-[#d8e4da] px-4 py-2 text-xs font-semibold text-[#064e3b] hover:bg-[#f2f6f2]"
                >
                  Clear Search
                </button>
              ) : (
                isSuperAdmin && (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="min-h-10 rounded-md bg-[#087a56] px-4 py-2 text-xs font-semibold text-white hover:bg-[#064e3b]"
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
                <tr className="border-b border-[#d8e4da] bg-[#f8faf7] text-[11px] font-semibold text-[#62716a]">
                  <th className="px-6 py-3.5">Full Name</th>
                  <th className="px-4 py-3.5">Email</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5 text-right">Created</th>
                  {isSuperAdmin && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d8e4da]">
                {filteredAccounts.map((account) => {
                  const isSelf =
                    account.email.toLowerCase() === currentAdminEmail.toLowerCase();
                  const isRoleSuper = account.role === "super_admin";

                  return (
                    <tr key={account.id} className="hover:bg-[#f8faf7]">
                      <td className="px-6 py-3.5 font-semibold text-[#064e3b] whitespace-nowrap">
                        <span>{account.fullName}</span>
                        {isSelf && (
                          <span className="ml-2 font-normal text-[#62716a]">(You)</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[#34423b] whitespace-nowrap">
                        {account.email}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            isRoleSuper ? "text-[#064e3b]" : "text-[#34423b]"
                          }`}
                        >
                          {isRoleSuper ? (
                            <ShieldCheck
                              className="h-3.5 w-3.5 shrink-0 text-[#087a56]"
                              aria-hidden="true"
                            />
                          ) : (
                            <UserCheck
                              className="h-3.5 w-3.5 shrink-0 text-[#62716a]"
                              aria-hidden="true"
                            />
                          )}
                          {ADMIN_ROLE_LABELS[account.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-[11px] text-[#62716a] tabular-nums whitespace-nowrap">
                        {new Date(account.createdAt).toLocaleDateString()}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-6 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(account)}
                              aria-label={`Edit ${account.fullName}`}
                              className="inline-flex min-h-8 items-center gap-1 rounded border border-[#d8e4da] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#064e3b] transition-colors hover:bg-[#e8f1ea]"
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
                              className="inline-flex min-h-8 items-center gap-1 rounded border border-[#e3c6ce] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#800020] transition-colors hover:bg-[#f4e9ed] disabled:cursor-not-allowed disabled:opacity-45"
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
