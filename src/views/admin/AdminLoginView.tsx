import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthController } from "../../controllers/useAuthController";
import { UNIPATH_ASSETS } from "../../models/catalogModel";
import { BrandMark } from "../components/BrandMark";
import { FormField } from "../components/FormField";

export function AdminLoginView() {
  const {
    authStatus,
    isCheckingStatus,
    isSubmitting,
    error,
    clearError,
    refreshAuthStatus,
    claimAccount,
    login,
  } = useAuthController();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const isClaimMode = authStatus?.mode === "claim";
  const isPasscodeMode = authStatus?.mode === "passcode";

  useEffect(() => {
    if (authStatus?.configuredEmail && !email) {
      setEmail(authStatus.configuredEmail);
    }
  }, [authStatus?.configuredEmail, email]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const ok = isClaimMode
      ? await claimAccount(fullName, email, password, confirmPassword)
      : await login(email, password);

    if (ok) {
      navigate("/admin/dashboard", { replace: true });
    }
  };

  return (
    <div className="min-h-dvh bg-[#f8faf7] text-[#17251f] lg:grid lg:grid-cols-12">
      {/* Left Institutional Panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#064e3b] px-6 py-10 text-white sm:px-12 lg:col-span-5 lg:py-14">
        <img
          src={UNIPATH_ASSETS.campusHero}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#032b20] via-[#064e3b]/85 to-[#064e3b]/90"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <BrandMark light subtitle="SYSTEM ADMINISTRATION" />
        </div>

        <div className="relative z-10 my-10 max-w-md lg:my-0">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#dce9df] uppercase">
            MSUPath Control Portal
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-balance text-white sm:text-4xl">
            Curate programs and guide students with clarity.
          </h1>
          <div className="my-6 h-0.5 w-16 bg-[#d5a62e]" />
          <p className="text-sm leading-relaxed text-[#dce9df]">
            Manage academic degree listings, verify catalog descriptions, and maintain SASE
            guidance notices from a single protected workspace.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5 text-xs text-[#bfd5c6]">
          <span>MSU Main Campus · Marawi City</span>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-semibold text-white transition-colors hover:text-[#cfe4d4] whitespace-nowrap"
          >
            Open Student Explorer
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="flex flex-col justify-center px-4 py-12 sm:px-10 lg:col-span-7 lg:px-16">
        <div className="mx-auto w-full max-w-md rounded-lg border border-[#d8e4da] bg-white p-7 shadow-sm sm:p-10">
          {isCheckingStatus ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading sign-in form">
              <div className="h-4 w-32 rounded bg-[#e8f1ea]" />
              <div className="h-8 w-64 rounded bg-[#e8f1ea]" />
              <div className="h-11 w-full rounded bg-[#f2f6f2]" />
              <div className="h-11 w-full rounded bg-[#f2f6f2]" />
              <div className="h-11 w-full rounded bg-[#e8f1ea]" />
            </div>
          ) : !authStatus ? (
            <div className="space-y-4">
              <h2 className="text-xl font-bold tracking-tight text-[#064e3b]">
                Authentication Service Unavailable
              </h2>
              <p role="alert" className="rounded-md border border-[#e3c6ce] bg-[#f4e9ed] px-3.5 py-2.5 text-xs font-medium text-[#800020]">
                {error || "Unable to reach the admin authentication endpoint."}
              </p>
              <button
                type="button"
                onClick={() => void refreshAuthStatus()}
                className="min-h-11 w-full rounded-md bg-[#087a56] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#064e3b]"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              <div className="border-b border-[#d8e4da] pb-5">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-[#087a56] uppercase">
                  {isClaimMode ? (
                    <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isClaimMode ? "First-Run Admin Setup" : "Administrator Sign In"}</span>
                </div>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#064e3b]">
                  {isClaimMode ? "Claim Administrator Access" : "Sign in to Admin Portal"}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#62716a]">
                  {isClaimMode
                    ? "No administrator password is set yet. Create the primary administrator account to unlock the portal."
                    : isPasscodeMode
                      ? "Enter your administrator email and the configured server passcode."
                      : "Enter your administrator email and password to manage the MSUPath catalog."}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4" noValidate>
                {isClaimMode && (
                  <FormField id="admin-fullname" label="Full name">
                    <input
                      id="admin-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        clearError();
                        setFullName(e.target.value);
                      }}
                      placeholder="Primary Administrator"
                      className="min-h-11 w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
                      required
                    />
                  </FormField>
                )}

                <FormField id="admin-email" label="Administrator email">
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      clearError();
                      setEmail(e.target.value);
                    }}
                    placeholder="admin@msumain.edu.ph"
                    className="min-h-11 w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
                    required
                  />
                </FormField>

                <FormField
                  id="admin-password"
                  label={isPasscodeMode ? "Administrator passcode" : "Password"}
                  helperText={
                    isClaimMode ? "Use at least 8 characters. Stored securely with scrypt." : undefined
                  }
                >
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={isClaimMode ? "new-password" : "current-password"}
                      value={password}
                      onChange={(e) => {
                        clearError();
                        setPassword(e.target.value);
                      }}
                      placeholder={
                        isClaimMode
                          ? "Create a strong password"
                          : isPasscodeMode
                            ? "Enter server passcode"
                            : "Enter your password"
                      }
                      className="min-h-11 w-full rounded-md border border-[#d8e4da] bg-white py-2.5 pr-11 pl-3.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute inset-y-0 right-1 flex w-9 items-center justify-center text-[#62716a] hover:text-[#064e3b]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </FormField>

                {isClaimMode && (
                  <FormField id="admin-confirm-password" label="Confirm password">
                    <input
                      id="admin-confirm-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        clearError();
                        setConfirmPassword(e.target.value);
                      }}
                      placeholder="Re-enter your password"
                      className="min-h-11 w-full rounded-md border border-[#d8e4da] bg-white px-3.5 py-2.5 text-sm text-[#17251f] focus:border-[#087a56] focus:outline-none"
                      required
                    />
                  </FormField>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-md border border-[#e3c6ce] bg-[#f4e9ed] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-2 min-h-11 w-full rounded-md bg-[#087a56] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#064e3b] disabled:opacity-60 whitespace-nowrap"
                >
                  {isSubmitting
                    ? isClaimMode
                      ? "Initializing Account..."
                      : "Signing In..."
                    : isClaimMode
                      ? "Create Admin Account & Continue"
                      : "Sign In to Admin Portal"}
                </button>
              </form>

              <p className="mt-5 text-[11px] leading-relaxed text-[#62716a]">
                Session credentials are verified on the server and held strictly in active memory
                for this browser session.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
