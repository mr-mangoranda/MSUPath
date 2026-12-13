import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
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
    <div className="min-h-dvh bg-[#fbf9f5] text-[#17201c] lg:grid lg:grid-cols-12">
      {/* Left Institutional Panel */}
      <aside className="editorial-ambient-dark relative flex flex-col justify-between overflow-hidden px-6 py-10 text-white sm:px-12 lg:col-span-5 lg:py-14">
        <img
          src={UNIPATH_ASSETS.campusHero}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-18 mix-blend-luminosity"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#022116]/95 via-[#043927]/72 to-[#4a0817]/75"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <BrandMark light subtitle="SYSTEM ADMINISTRATION" />
        </div>

        <div className="relative z-10 my-10 max-w-md lg:my-0">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e6c66d] uppercase">
            MSUPath Control Portal
          </p>
          <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-balance text-[#fbf9f5] sm:text-4xl">
            Curate programs and guide students with{" "}
            <em className="font-semibold text-[#e6c66d]">clarity</em>.
          </h1>
          <div className="my-6 h-0.5 w-20 bg-gradient-to-r from-[#d5a62e] to-transparent" />
          <p className="text-sm leading-relaxed text-[#e2eee5]/90">
            Manage academic degree listings, verify catalog descriptions, and maintain SASE
            guidance notices from a single protected workspace.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5 text-xs text-[#e2eee5]/80">
          <span>MSU Main Campus · Marawi City</span>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-semibold text-[#e6c66d] transition-colors hover:text-white whitespace-nowrap"
          >
            Open Student Explorer
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="flex flex-col justify-center bg-[radial-gradient(600px_circle_at_85%_15%,rgba(213,166,46,0.08),transparent_55%),radial-gradient(500px_circle_at_15%_90%,rgba(107,15,36,0.05),transparent_55%)] px-4 py-12 sm:px-10 lg:col-span-7 lg:px-16">
        <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-xl border border-[#d5a62e]/35 bg-gradient-to-b from-white to-[#fcfaf6] p-7 shadow-[0_26px_64px_rgba(4,36,24,0.1)] sm:p-10">
          <div
            aria-hidden="true"
            className="absolute top-0 right-6 left-6 h-[3px] rounded-b bg-gradient-to-r from-[#087a56] via-[#d5a62e] to-[#6b0f24]"
          />
          {isCheckingStatus ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading sign-in form">
              <div className="h-4 w-32 rounded bg-[#e9f0eb]" />
              <div className="h-8 w-64 rounded bg-[#e9f0eb]" />
              <div className="h-11 w-full rounded bg-[#f4efe6]" />
              <div className="h-11 w-full rounded bg-[#f4efe6]" />
              <div className="h-11 w-full rounded bg-[#e9f0eb]" />
            </div>
          ) : !authStatus ? (
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl font-bold tracking-tight text-[#043927]">
                Authentication Service Unavailable
              </h2>
              <p
                role="alert"
                className="rounded-md border border-[#800020]/25 bg-[#f8ecef] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
              >
                {error || "Unable to reach the admin authentication endpoint."}
              </p>
              <button
                type="button"
                onClick={() => void refreshAuthStatus()}
                className="min-h-11 w-full rounded-md bg-gradient-to-r from-[#087a56] to-[#043927] px-4 py-2.5 text-sm font-semibold text-white transition-all hover:from-[#043927] hover:to-[#6b0f24]"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              <div className="border-b border-[#dfd8cb] pb-5">
                <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-[#6b0f24] uppercase">
                  {isClaimMode ? (
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#087a56]" aria-hidden="true" />
                  ) : (
                    <LockKeyhole className="h-4 w-4 shrink-0 text-[#087a56]" aria-hidden="true" />
                  )}
                  <span>{isClaimMode ? "First-Run Admin Setup" : "Administrator Sign In"}</span>
                </div>
                <h2 className="font-editorial mt-2 text-3xl font-bold tracking-tight text-[#043927]">
                  {isClaimMode ? "Claim Administrator Access" : "Sign in to Admin Portal"}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5d6a64]">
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
                      className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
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
                    className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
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
                      className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white py-2.5 pr-11 pl-3.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
                      required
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
                      className="min-h-11 w-full rounded-md border border-[#dfd8cb] bg-white px-3.5 py-2.5 text-sm text-[#17201c] focus:border-[#087a56] focus:outline-none"
                      required
                    />
                  </FormField>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-md border border-[#800020]/25 bg-[#f8ecef] px-3.5 py-2.5 text-xs font-medium text-[#800020]"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-2 min-h-11 w-full rounded-md border border-[#d5a62e]/30 bg-gradient-to-r from-[#087a56] to-[#043927] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(4,57,39,0.18)] transition-all hover:from-[#043927] hover:to-[#6b0f24] disabled:opacity-60 whitespace-nowrap"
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

              <p className="mt-5 text-[11px] leading-relaxed text-[#5d6a64]">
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
