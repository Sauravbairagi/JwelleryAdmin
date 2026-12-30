"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Gem, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { authService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import { FormField, inputClass, inputErrorClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/format";

type AuthMode = "login" | "forgot" | "reset";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isHydrated } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState<AuthMode>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (isHydrated && isAuthenticated) {
      router.replace("/");
    }
  }, [isHydrated, isAuthenticated, router]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFormError(null);
    setFieldErrors({});
    setSuccessBanner(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setSuccessBanner(null);

    if (!email.trim() || !password) {
      setFieldErrors({
        ...(email.trim() ? {} : { email: "Email address is required." }),
        ...(password ? {} : { password: "Password is required." }),
      });
      return;
    }

    setLoading(true);
    try {
      await login({ email: email.trim(), password });
      toast.success("Welcome back", "Signed in to Aurelia Admin Atelier.");
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(err.getFieldErrorMap());
        setFormError(err.message);
      } else {
        setFormError(getErrorMessage(err, "Unable to sign in. Please check your credentials."));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setSuccessBanner(null);

    if (!email.trim()) {
      setFieldErrors({ email: "Please enter your administrator email address." });
      return;
    }

    setLoading(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      setSuccessBanner(
        res.message || "If an account exists for this email, a password reset link or token has been sent."
      );
      toast.success("Reset instructions sent");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(err.getFieldErrorMap());
        setFormError(err.message);
      } else {
        setFormError(getErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setSuccessBanner(null);

    const nextFieldErrors: Record<string, string> = {};
    if (!resetToken.trim()) nextFieldErrors.token = "Reset token is required.";
    if (!newPassword || newPassword.length < 8) {
      nextFieldErrors.password = "New password must be at least 8 characters.";
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setLoading(true);
    try {
      const res = await authService.resetPassword({
        token: resetToken.trim(),
        password: newPassword,
      });
      toast.success("Password updated", res.message || "You can now sign in with your new password.");
      setPassword("");
      setResetToken("");
      setNewPassword("");
      setMode("login");
      setSuccessBanner("Your password has been reset. Please sign in to continue.");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(err.getFieldErrorMap());
        setFormError(err.message);
      } else {
        setFormError(getErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-[100dvh] bg-[#FAF8F5] lg:grid-cols-12">
      {/* Left luxury editorial panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#141414] p-12 text-[#FAF8F5] lg:col-span-5 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-[#B89758]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#D9C49A]/10 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#B89758]/50 bg-[#B89758]/15 text-[#D9C49A]">
            <Gem className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <div>
            <p className="font-editorial text-2xl font-semibold tracking-[0.08em] text-white">
              AURELIA
            </p>
            <p className="text-[10px] uppercase tracking-[0.26em] text-[#D9C49A]/85">
              Fine Jewellery
            </p>
          </div>
        </div>

        <div className="relative max-w-md space-y-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D9C49A]">
            Internal Operations Portal
          </p>
          <h1 className="font-editorial text-5xl font-medium leading-[1.08] text-white">
            Precision stewardship for timeless Indian craftsmanship.
          </h1>
          <p className="text-sm leading-relaxed text-white/65">
            Manage live BIS gold rates, catalog pieces, bespoke orders, inventory audits,
            and storefront storytelling from one refined workspace.
          </p>
        </div>

        <div className="relative flex items-center gap-3 border-t border-white/10 pt-6 text-xs text-white/55">
          <ShieldCheck className="h-4 w-4 text-[#D9C49A]" />
          <span>Role-verified administrator access · Silent token rotation enabled</span>
        </div>
      </div>

      {/* Right auth form panel */}
      <div className="flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12 lg:col-span-7 lg:px-16">
        <div className="w-full max-w-md">
          {/* Mobile brand header */}
          <div className="mb-6 flex items-center gap-3 sm:mb-8 lg:hidden">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D9C49A] bg-white text-[#B89758]">
              <Gem className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <div>
              <p className="font-editorial text-2xl font-semibold tracking-[0.06em] text-[#141414]">
                AURELIA
              </p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#B89758]">
                Admin Atelier
              </p>
            </div>
          </div>

          <div className="aurelia-card rounded-2xl p-6 sm:rounded-3xl sm:p-10">
            <div className="mb-6 sm:mb-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B89758]">
                {mode === "login"
                  ? "Administrator Sign In"
                  : mode === "forgot"
                  ? "Account Recovery"
                  : "Reset Credentials"}
              </p>
              <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#141414] sm:text-3xl">
                {mode === "login"
                  ? "Welcome to Aurelia"
                  : mode === "forgot"
                  ? "Forgot your password?"
                  : "Set a new password"}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6B655D]">
                {mode === "login"
                  ? "Sign in with your administrator email to access the control panel."
                  : mode === "forgot"
                  ? "Enter your registered email and we will send recovery instructions."
                  : "Paste the reset token from your email and choose a strong password."}
              </p>
            </div>

            {formError && (
              <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                {formError}
              </div>
            )}

            {successBanner && (
              <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                {successBanner}
              </div>
            )}

            {mode === "login" && (
              <form onSubmit={handleLogin} className="space-y-4" noValidate>
                <FormField label="Email Address" htmlFor="login-email" error={fieldErrors.email} required>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@aureliajewellery.in"
                    className={cn(inputClass, fieldErrors.email && inputErrorClass)}
                  />
                </FormField>

                <FormField label="Password" htmlFor="login-password" error={fieldErrors.password} required>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={cn(inputClass, "pr-10", fieldErrors.password && inputErrorClass)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655D] hover:text-[#141414]"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </FormField>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="font-medium text-[#9A7B3E] transition hover:text-[#141414]"
                  >
                    Forgot password?
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("reset")}
                    className="text-[#6B655D] transition hover:text-[#141414]"
                  >
                    Have a reset token?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#141414] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-65"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Sign In to Atelier
                </button>
              </form>
            )}

            {mode === "forgot" && (
              <form onSubmit={handleForgotPassword} className="space-y-4" noValidate>
                <FormField label="Admin Email" htmlFor="forgot-email" error={fieldErrors.email} required>
                  <input
                    id="forgot-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@aureliajewellery.in"
                    className={cn(inputClass, fieldErrors.email && inputErrorClass)}
                  />
                </FormField>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#141414] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#2a2a2a] disabled:opacity-65"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Send Reset Instructions
                </button>

                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="inline-flex items-center gap-1 font-medium text-[#6B655D] hover:text-[#141414]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("reset")}
                    className="font-medium text-[#9A7B3E] hover:text-[#141414]"
                  >
                    Enter reset token
                  </button>
                </div>
              </form>
            )}

            {mode === "reset" && (
              <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
                <FormField label="Reset Token" htmlFor="reset-token" error={fieldErrors.token} required>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655D]" />
                    <input
                      id="reset-token"
                      type="text"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste token from email"
                      className={cn(inputClass, "pl-10", fieldErrors.token && inputErrorClass)}
                    />
                  </div>
                </FormField>

                <FormField label="New Password" htmlFor="reset-password" error={fieldErrors.password} required>
                  <input
                    id="reset-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className={cn(inputClass, fieldErrors.password && inputErrorClass)}
                  />
                </FormField>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#141414] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#2a2a2a] disabled:opacity-65"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Update Password
                </button>

                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="inline-flex items-center gap-1 pt-2 text-xs font-medium text-[#6B655D] hover:text-[#141414]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to sign in
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
