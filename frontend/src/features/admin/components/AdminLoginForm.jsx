import { useEffect, useState } from "react";
import { FiAlertTriangle, FiKey, FiLock, FiLogIn, FiUser } from "react-icons/fi";
import { LoadingSpinner } from "../../certificate/components/LoadingSpinner";
import { getAdminAuthConfig } from "../utils/adminApi";

const INPUT_CLASS =
  "h-12 w-full rounded-2xl border border-white/15 bg-white/[0.06] pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#2A9D8F] focus:bg-white/[0.09] focus:shadow-[0_0_0_3px_rgba(42,157,143,0.16)]";

export function AdminLoginForm({ onSubmit, initialMessage = "" }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [totpRequired, setTotpRequired] = useState(false);
  const [error, setError] = useState(initialMessage);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialMessage) {
      setError(initialMessage);
    }
  }, [initialMessage]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    getAdminAuthConfig(controller.signal)
      .then((config) => {
        if (isActive) {
          setTotpRequired(config.totpRequired);
        }
      })
      .catch(() => {
        // Keep password-only login when the public auth config cannot be loaded.
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError("Username is required.");
      return;
    }
    if (!password) {
      setError("Password is required.");
      return;
    }

    const normalizedTotp = totp.trim();
    if (totpRequired && !/^\d{6}$/.test(normalizedTotp)) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const payload = { username: trimmedUsername, password };
      if (normalizedTotp) {
        payload.totp = normalizedTotp;
      }
      await onSubmit(payload);
    } catch (loginError) {
      setError(
        loginError instanceof Error && loginError.message
          ? loginError.message
          : "Unable to login. Please check your credentials and try again."
      );
      if (totpRequired) {
        setTotp("");
      }
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="admin-login-title"
      className="w-full max-w-md rounded-3xl border border-white/15 bg-[#0B1220]/85 p-7 text-white shadow-[0_30px_90px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:p-9"
    >
      <div className="mb-7 flex flex-col items-center text-center">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#2A9D8F]/40 bg-[#2A9D8F]/15 text-[#2A9D8F]">
          <FiLock className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4A261]">
          Jamia Academy
        </p>
        <h1
          id="admin-login-title"
          className="mt-2 font-[Poppins] text-3xl font-extrabold tracking-tight"
        >
          Admin Login
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-white/60">
          Sign in to issue, revoke, and manage certificates, courses, students,
          and settings.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div>
          <label
            htmlFor="admin-username"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-white/60"
          >
            Username <span aria-hidden="true" className="text-[#FF8A8A]">*</span>
            <span className="sr-only"> (required)</span>
          </label>
          <div className="relative">
            <FiUser
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
              aria-hidden="true"
            />
            <input
              id="admin-username"
              name="username"
              type="text"
              autoComplete="username"
              required
              aria-required="true"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Admin username"
              disabled={isSubmitting}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-white/60"
          >
            Password <span aria-hidden="true" className="text-[#FF8A8A]">*</span>
            <span className="sr-only"> (required)</span>
          </label>
          <div className="relative">
            <FiLock
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
              aria-hidden="true"
            />
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              aria-required="true"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Admin password"
              disabled={isSubmitting}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {totpRequired && (
          <div>
            <label
              htmlFor="admin-totp"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-white/60"
            >
              Authenticator Code <span aria-hidden="true" className="text-[#FF8A8A]">*</span>
              <span className="sr-only"> (required)</span>
            </label>
            <div className="relative">
              <FiKey
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                aria-hidden="true"
              />
              <input
                id="admin-totp"
                name="totp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                aria-required="true"
                value={totp}
                onChange={(event) =>
                  setTotp(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="6-digit code"
                disabled={isSubmitting}
                className={INPUT_CLASS}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-white/45">
              Enter the current code from your authenticator app.
            </p>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[#E63946]/40 bg-[#E63946]/10 px-3.5 py-3 text-xs leading-relaxed text-[#FFB4B9]"
          >
            <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#2A9D8F] to-[#1F7A71] px-6 text-sm font-bold text-white shadow-[0_8px_28px_rgba(42,157,143,0.3)] transition duration-200 hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4A261] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <LoadingSpinner className="h-4 w-4" />
              Logging In...
            </>
          ) : (
            <>
              <FiLogIn className="h-4 w-4" aria-hidden="true" />
              Login
            </>
          )}
        </button>
      </form>
    </section>
  );
}

export default AdminLoginForm;
