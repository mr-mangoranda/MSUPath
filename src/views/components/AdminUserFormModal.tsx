import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { validateAdminAccountForm } from "../../models/catalogModel";
import type { AdminAccount, AdminAccountFormValues, AdminRole } from "../../models/types";
import { FormField } from "./FormField";
import { ModalDialog } from "./ModalDialog";

interface AdminUserFormModalProps {
  open: boolean;
  account: AdminAccount | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: AdminAccountFormValues) => Promise<{ ok: boolean; error?: string }>;
}

const DEFAULT_VALUES: AdminAccountFormValues = {
  fullName: "",
  email: "",
  role: "admin",
  password: "",
};

export function AdminUserFormModal({
  open,
  account,
  isSaving,
  onClose,
  onSubmit,
}: AdminUserFormModalProps) {
  const [values, setValues] = useState<AdminAccountFormValues>(DEFAULT_VALUES);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const isEditing = Boolean(account);

  useEffect(() => {
    if (!open) return;
    setError("");
    setShowPassword(false);
    if (account) {
      setValues({
        fullName: account.fullName,
        email: account.email,
        role: account.role,
        password: "",
      });
    } else {
      setValues(DEFAULT_VALUES);
    }
  }, [open, account]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validateAdminAccountForm(values, isEditing);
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
      subtitle={isEditing ? "Update administrator" : "New administrator"}
      title={isEditing ? "Edit Administrator Account" : "Add Administrator Account"}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <FormField id="admin-user-fullname" label="Full name">
          <input
            id="admin-user-fullname"
            type="text"
            value={values.fullName}
            onChange={(e) => setValues((prev) => ({ ...prev, fullName: e.target.value }))}
            placeholder="e.g. Maria Santos"
            className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
            required
          />
        </FormField>

        <FormField id="admin-user-email" label="Administrator email">
          <input
            id="admin-user-email"
            type="email"
            autoComplete="off"
            value={values.email}
            onChange={(e) => setValues((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="registrar.staff@msumain.edu.ph"
            className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
            required
          />
        </FormField>

        <FormField id="admin-user-role" label="Portal role">
          <select
            id="admin-user-role"
            value={values.role}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, role: e.target.value as AdminRole }))
            }
            className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
          >
            <option value="admin">Catalog Admin — manage programs and SASE guidance</option>
            <option value="super_admin">
              Super Admin — full catalog, SASE, and administrator management
            </option>
          </select>
        </FormField>

        <FormField
          id="admin-user-password"
          label={isEditing ? "Reset password (optional)" : "Password"}
          helperText={
            isEditing
              ? "Leave blank to keep current password. Minimum 8 characters if replacing."
              : "Minimum 8 characters. Stored securely with per-account scrypt hashing."
          }
        >
          <div className="relative">
            <input
              id="admin-user-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={values.password}
              onChange={(e) => setValues((prev) => ({ ...prev, password: e.target.value }))}
              placeholder={isEditing ? "Leave blank to keep existing password" : "Create a strong password"}
              className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white py-2.5 pr-11 pl-3.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
              required={!isEditing}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-1 flex w-9 items-center justify-center text-[#5d6a64] hover:text-[#043927]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </FormField>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-[#800020]/25 bg-[#f8ecef] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
          >
            {error}
          </p>
        )}

        <div className="mt-2 flex items-center justify-end gap-3 border-t border-[#dfd8cb] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-md border border-[#dfd8cb] bg-white px-4 py-2 text-xs font-semibold text-[#17201c] transition-colors hover:bg-[#f4efe6] whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-10 rounded-md border border-[#d5a62e]/30 bg-gradient-to-r from-[#087a56] to-[#043927] px-5 py-2 text-xs font-semibold text-white transition-all hover:from-[#043927] hover:to-[#6b0f24] disabled:opacity-60 whitespace-nowrap"
          >
            {isSaving ? "Saving..." : isEditing ? "Save Changes" : "Create Administrator"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
